from abc import ABC, abstractmethod
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path
from typing import Any, Dict, List, Tuple
import uuid

import cv2
import numpy as np
from PIL import Image, UnidentifiedImageError


SUPPORTED_FORMATS = {"PNG", "JPEG", "JPG", "TIFF", "WEBP"}
MIN_DIMENSION = 64
MAX_DIMENSION = 4096


@dataclass
class ImageValidationReport:
    valid: bool
    before_dimensions: Tuple[int, int]
    after_dimensions: Tuple[int, int]
    dimensions_matched: bool
    alignment_shift_px: Tuple[float, float]
    alignment_applied: bool
    alignment_quality: str
    cloud_glint_pct: float
    illumination_normalized: bool
    warnings: List[str]


@dataclass
class ChangeDetectionResult:
    methodology: str
    is_baseline_model: bool
    validation: ImageValidationReport
    changed_pixels: int
    total_pixels: int
    change_ratio_pct: float
    estimated_area_m2: float
    exposed_sand_delta_pct: float
    statistical_confidence: float
    regions: List[Dict[str, Any]]
    before_filename: str
    after_filename: str
    overlay_filename: str
    heatmap_filename: str
    summary: str
    limitations: List[str]


class BaseChangeDetector(ABC):
    """Modular interface so baseline CV differencing can be swapped for trained Siamese/U-Net models."""

    @abstractmethod
    def analyze(
        self,
        before_bytes: bytes,
        after_bytes: bytes,
        output_dir: Path,
        gsd_meters: float = 10.0,
        sensitivity: float = 0.5,
    ) -> ChangeDetectionResult:
        raise NotImplementedError


class PlannedDeepModelAdapter(BaseChangeDetector):
    """
    Placeholder adapter for a future trained Siamese U-Net / ChangeFormer PyTorch model.
    Not active unless verified model weights are provided.
    """

    def __init__(self, weights_path: Path):
        self.weights_path = weights_path

    def analyze(
        self,
        before_bytes: bytes,
        after_bytes: bytes,
        output_dir: Path,
        gsd_meters: float = 10.0,
        sensitivity: float = 0.5,
    ) -> ChangeDetectionResult:
        if not self.weights_path.exists():
            raise NotImplementedError(
                "No trained deep-learning weights are installed. Use BaselineCVChangeDetector."
            )
        raise NotImplementedError("Trained model inference hook requires dataset-specific calibration.")


class BaselineCVChangeDetector(BaseChangeDetector):
    """
    Transparent OpenCV + NumPy baseline multi-temporal change detector.
    Combines:
      1. Image format & dimension validation
      2. Phase-correlation registration check & sub-pixel shift correction
      3. Robust channel luminance normalization (mitigates seasonal lighting offset)
      4. LAB perceptual delta + exposed sand/sediment spectral proxy (R-B)/(R+B)
      5. Cloud/glint screening heuristic
      6. Morphological noise filtering & connected region extraction
    """

    METHODOLOGY_NAME = (
        "Baseline Computer Vision Differencing (Phase-Correlation Alignment + "
        "LAB Intensity & Sand-Index Proxy + Morphological Filtering)"
    )

    def _decode_image(self, raw_bytes: bytes, label: str) -> Tuple[np.ndarray, Tuple[int, int]]:
        if not raw_bytes:
            raise ValueError(f"{label} image payload is empty.")
        try:
            with Image.open(BytesIO(raw_bytes)) as img:
                fmt = (img.format or "").upper()
                if fmt not in SUPPORTED_FORMATS:
                    raise ValueError(
                        f"{label} image format '{fmt or 'unknown'}' is unsupported. Use PNG, JPEG, or TIFF."
                    )
                rgb = img.convert("RGB")
                w, h = rgb.size
                if w < MIN_DIMENSION or h < MIN_DIMENSION:
                    raise ValueError(
                        f"{label} image dimensions ({w}x{h}) are smaller than minimum {MIN_DIMENSION}x{MIN_DIMENSION}."
                    )
                if w > MAX_DIMENSION or h > MAX_DIMENSION:
                    raise ValueError(
                        f"{label} image dimensions ({w}x{h}) exceed maximum {MAX_DIMENSION}x{MAX_DIMENSION}."
                    )
                arr = np.array(rgb, dtype=np.uint8)
                return arr, (w, h)
        except UnidentifiedImageError as exc:
            raise ValueError(f"{label} file is not a valid image.") from exc

    def _align_after_to_before(
        self, before_rgb: np.ndarray, after_rgb: np.ndarray
    ) -> Tuple[np.ndarray, Tuple[float, float], bool, str]:
        before_gray = cv2.cvtColor(before_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)
        after_gray = cv2.cvtColor(after_rgb, cv2.COLOR_RGB2GRAY).astype(np.float32)

        hann = cv2.createHanningWindow((before_gray.shape[1], before_gray.shape[0]), cv2.CV_32F)
        shift, response = cv2.phaseCorrelate(before_gray, after_gray, hann)
        dx, dy = float(shift[0]), float(shift[1])
        shift_mag = float(np.hypot(dx, dy))

        # Only warp small plausible registration offsets (< 8% of width); larger shifts usually indicate unaligned scenes
        max_correctable = min(before_gray.shape[0], before_gray.shape[1]) * 0.08
        if 0.6 <= shift_mag <= max_correctable and response > 0.15:
            warp_mat = np.float32([[1, 0, -dx], [0, 1, -dy]])
            aligned = cv2.warpAffine(
                after_rgb,
                warp_mat,
                (before_rgb.shape[1], before_rgb.shape[0]),
                flags=cv2.INTER_LINEAR,
                borderMode=cv2.BORDER_REFLECT_101,
            )
            quality = "Corrected via phase correlation"
            return aligned, (round(dx, 2), round(dy, 2)), True, quality

        if shift_mag > max_correctable:
            quality = "High shift detected — potential scene misalignment"
        else:
            quality = "Aligned within sub-pixel tolerance"
        return after_rgb, (round(dx, 2), round(dy, 2)), False, quality

    def _normalize_illumination(self, before_rgb: np.ndarray, after_rgb: np.ndarray) -> np.ndarray:
        """Match global median and robust IQR spread per channel so seasonal sun angle does not dominate."""
        b = before_rgb.astype(np.float32)
        a = after_rgb.astype(np.float32)
        norm = np.empty_like(a)
        for c in range(3):
            b_med = np.median(b[:, :, c])
            a_med = np.median(a[:, :, c])
            b_std = max(float(np.std(b[:, :, c])), 1.0)
            a_std = max(float(np.std(a[:, :, c])), 1.0)
            # Softly blend 60% toward before statistics to preserve real high-contrast anomalies
            target = (a[:, :, c] - a_med) * (0.6 * (b_std / a_std) + 0.4) + (0.6 * b_med + 0.4 * a_med)
            norm[:, :, c] = np.clip(target, 0, 255)
        return norm.astype(np.uint8)

    def _sand_index(self, rgb: np.ndarray) -> np.ndarray:
        r = rgb[:, :, 0].astype(np.float32)
        g = rgb[:, :, 1].astype(np.float32)
        b = rgb[:, :, 2].astype(np.float32)
        # Bare sand / dry sediment typically exhibits higher Red+Green vs Blue reflectance
        return ((0.6 * r + 0.4 * g) - b) / ((0.6 * r + 0.4 * g) + b + 15.0)

    def _cloud_glint_mask(self, rgb: np.ndarray) -> np.ndarray:
        hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
        saturation = hsv[:, :, 1]
        value = hsv[:, :, 2]
        # Very bright and near-achromatic pixels suggest clouds or specular sunglint rather than sand
        return (value > 235) & (saturation < 28)

    def analyze(
        self,
        before_bytes: bytes,
        after_bytes: bytes,
        output_dir: Path,
        gsd_meters: float = 10.0,
        sensitivity: float = 0.5,
    ) -> ChangeDetectionResult:
        output_dir.mkdir(parents=True, exist_ok=True)
        before_rgb, before_dims = self._decode_image(before_bytes, "Earlier (Before)")
        after_rgb, after_dims = self._decode_image(after_bytes, "Recent (After)")

        warnings: List[str] = []
        dims_matched = before_dims == after_dims
        if not dims_matched:
            warnings.append(
                f"Input dimensions differed ({before_dims[0]}x{before_dims[1]} vs {after_dims[0]}x{after_dims[1]}); "
                "recent image was resampled to match the earlier observation."
            )
            after_rgb = cv2.resize(after_rgb, before_dims, interpolation=cv2.INTER_AREA)

        aligned_after, shift_px, alignment_applied, alignment_quality = self._align_after_to_before(
            before_rgb, after_rgb
        )
        if abs(shift_px[0]) > 15 or abs(shift_px[1]) > 15:
            warnings.append(
                f"Estimated scene shift ({shift_px[0]}px, {shift_px[1]}px) is elevated; verify georeferencing."
            )

        cloud_mask = self._cloud_glint_mask(before_rgb) | self._cloud_glint_mask(aligned_after)
        cloud_glint_pct = float(np.mean(cloud_mask) * 100.0)
        if cloud_glint_pct > 5.0:
            warnings.append(
                f"Detected {cloud_glint_pct:.1f}% high-brightness/low-saturation pixels (potential cloud or water glint)."
            )

        after_norm = self._normalize_illumination(before_rgb, aligned_after)

        before_blur = cv2.GaussianBlur(before_rgb, (5, 5), 0)
        after_blur = cv2.GaussianBlur(after_norm, (5, 5), 0)

        before_lab = cv2.cvtColor(before_blur, cv2.COLOR_RGB2LAB).astype(np.float32)
        after_lab = cv2.cvtColor(after_blur, cv2.COLOR_RGB2LAB).astype(np.float32)

        delta_l = np.abs(after_lab[:, :, 0] - before_lab[:, :, 0])
        delta_ab = np.hypot(after_lab[:, :, 1] - before_lab[:, :, 1], after_lab[:, :, 2] - before_lab[:, :, 2])
        lab_dist = 0.65 * delta_l + 0.35 * delta_ab

        sand_before = self._sand_index(before_blur)
        sand_after = self._sand_index(after_blur)
        sand_delta = sand_after - sand_before

        # Combined change signal: perceptual LAB difference boosted by bare-sand spectral shift
        combined_score = lab_dist + 28.0 * np.abs(sand_delta)
        combined_score[cloud_mask] = 0.0

        # Adaptive threshold based on image baseline noise + user sensitivity (0.1..0.9)
        sens = float(np.clip(sensitivity, 0.1, 0.9))
        med_noise = float(np.median(combined_score))
        mad_noise = float(np.median(np.abs(combined_score - med_noise))) + 1e-3
        threshold = max(24.0, med_noise + (5.8 - 2.6 * sens) * mad_noise)

        raw_mask = (combined_score > threshold).astype(np.uint8) * 255
        kernel_open = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (5, 5))
        kernel_close = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9))
        clean_mask = cv2.morphologyEx(raw_mask, cv2.MORPH_OPEN, kernel_open)
        clean_mask = cv2.morphologyEx(clean_mask, cv2.MORPH_CLOSE, kernel_close)

        contours, _ = cv2.findContours(clean_mask, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        h, w = before_rgb.shape[:2]
        total_pixels = h * w
        min_region_px = max(60, int(total_pixels * 0.0006))

        filtered_mask = np.zeros_like(clean_mask)
        regions: List[Dict[str, Any]] = []

        valid_contours = [c for c in contours if cv2.contourArea(c) >= min_region_px]
        valid_contours.sort(key=cv2.contourArea, reverse=True)

        for idx, cnt in enumerate(valid_contours[:12], start=1):
            area_px = int(cv2.contourArea(cnt))
            x, y, bw, bh = cv2.boundingRect(cnt)
            cv2.drawContours(filtered_mask, [cnt], -1, 255, thickness=cv2.FILLED)

            region_slice = slice(y, y + bh), slice(x, x + bw)
            mean_delta = float(np.mean(combined_score[region_slice]))
            mean_sand_delta = float(np.mean(sand_delta[region_slice]))

            # Heuristic cue classification (never claiming legal proof)
            if mean_sand_delta < -0.06:
                hint = "Potential pit excavation / wet scar darkening"
            elif mean_sand_delta > 0.06:
                hint = "Exposed sandbar expansion / sediment disturbance"
            else:
                hint = "Significant surface texture / morphological shift"

            regions.append(
                {
                    "region_id": f"R{idx}",
                    "bbox": [int(x), int(y), int(bw), int(bh)],
                    "area_px": area_px,
                    "area_m2": round(area_px * (gsd_meters ** 2), 1),
                    "mean_intensity_delta": round(mean_delta, 2),
                    "sand_index_delta": round(mean_sand_delta, 4),
                    "label_hint": hint,
                }
            )

        changed_pixels = int(np.count_nonzero(filtered_mask))
        change_ratio_pct = round((changed_pixels / total_pixels) * 100.0, 2)
        estimated_area_m2 = round(changed_pixels * (gsd_meters ** 2), 1)

        sand_mask_before = sand_before > 0.08
        sand_mask_after = sand_after > 0.08
        sand_pct_before = float(np.mean(sand_mask_before) * 100.0)
        sand_pct_after = float(np.mean(sand_mask_after) * 100.0)
        exposed_sand_delta_pct = round(sand_pct_after - sand_pct_before, 2)

        # Statistical separation confidence (SNR-based, NOT trained-model accuracy)
        if changed_pixels > 0:
            fg_mean = float(np.mean(combined_score[filtered_mask > 0]))
            bg_vals = combined_score[filtered_mask == 0]
            bg_mean = float(np.mean(bg_vals)) if bg_vals.size > 0 else med_noise
            bg_std = float(np.std(bg_vals)) + 1e-3 if bg_vals.size > 0 else mad_noise
            z_sep = (fg_mean - bg_mean) / bg_std
            raw_conf = 45.0 + min(42.0, z_sep * 8.5) - min(15.0, cloud_glint_pct * 0.8)
            if abs(shift_px[0]) > 15 or abs(shift_px[1]) > 15:
                raw_conf -= 12.0
            statistical_confidence = round(float(np.clip(raw_conf, 25.0, 91.0)), 1)
        else:
            # No detected change means no evidence signal; do not report high confidence.
            statistical_confidence = 0.0

        # Render Heatmap PNG
        norm_heat = np.clip((combined_score / max(threshold * 2.4, 60.0)) * 255.0, 0, 255).astype(np.uint8)
        heat_color_bgr = cv2.applyColorMap(norm_heat, cv2.COLORMAP_INFERNO)
        heat_color_rgb = cv2.cvtColor(heat_color_bgr, cv2.COLOR_BGR2RGB)
        base_gray = cv2.cvtColor(cv2.cvtColor(aligned_after, cv2.COLOR_RGB2GRAY), cv2.COLOR_GRAY2RGB)
        heatmap_blend = cv2.addWeighted(base_gray, 0.42, heat_color_rgb, 0.58, 0)

        # Render Annotated Overlay PNG
        overlay_img = aligned_after.copy()
        tint = overlay_img.copy()
        tint[filtered_mask > 0] = [239, 68, 68]  # rose/crimson highlight for suspicious regions
        overlay_img = cv2.addWeighted(overlay_img, 0.68, tint, 0.32, 0)

        for reg in regions:
            x, y, bw, bh = reg["bbox"]
            cv2.rectangle(overlay_img, (x, y), (x + bw, y + bh), (6, 182, 212), 2)
            label = f"{reg['region_id']} ({reg['area_m2']/10000:.2f}ha)"
            cv2.rectangle(overlay_img, (x, max(0, y - 20)), (min(w, x + len(label) * 8 + 8), y), (6, 182, 212), -1)
            cv2.putText(
                overlay_img,
                label,
                (x + 4, max(14, y - 5)),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.42,
                (6, 13, 24),
                1,
                cv2.LINE_AA,
            )

        run_id = uuid.uuid4().hex[:10]
        before_file = f"cmp_{run_id}_before.png"
        after_file = f"cmp_{run_id}_after.png"
        overlay_file = f"cmp_{run_id}_overlay.png"
        heatmap_file = f"cmp_{run_id}_heatmap.png"

        Image.fromarray(before_rgb).save(output_dir / before_file, format="PNG")
        Image.fromarray(aligned_after).save(output_dir / after_file, format="PNG")
        Image.fromarray(overlay_img).save(output_dir / overlay_file, format="PNG")
        Image.fromarray(heatmap_blend).save(output_dir / heatmap_file, format="PNG")

        if regions:
            summary = (
                f"Baseline CV differencing flagged {len(regions)} contiguous change region(s) covering "
                f"{change_ratio_pct:.2f}% of the scene (~{estimated_area_m2/10000:.2f} ha at {gsd_meters}m GSD). "
                f"Exposed sand proxy shifted by {exposed_sand_delta_pct:+.2f}%. "
                "Human review is required to distinguish potential excavation from seasonal river dynamics."
            )
        else:
            summary = (
                "No contiguous change regions exceeded the baseline CV threshold after illumination normalization "
                "and morphological filtering."
            )

        validation = ImageValidationReport(
            valid=True,
            before_dimensions=before_dims,
            after_dimensions=after_dims,
            dimensions_matched=dims_matched,
            alignment_shift_px=shift_px,
            alignment_applied=alignment_applied,
            alignment_quality=alignment_quality,
            cloud_glint_pct=round(cloud_glint_pct, 2),
            illumination_normalized=True,
            warnings=warnings,
        )

        limitations = [
            "Uses deterministic baseline CV differencing rather than a trained semantic segmentation model.",
            "Cannot independently separate authorized dredging, monsoon sediment redistribution, or water-level drop.",
            "Estimated area assumes uniform ground sampling distance (GSD) across the input raster.",
        ]

        return ChangeDetectionResult(
            methodology=self.METHODOLOGY_NAME,
            is_baseline_model=True,
            validation=validation,
            changed_pixels=changed_pixels,
            total_pixels=total_pixels,
            change_ratio_pct=change_ratio_pct,
            estimated_area_m2=estimated_area_m2,
            exposed_sand_delta_pct=exposed_sand_delta_pct,
            statistical_confidence=statistical_confidence,
            regions=regions,
            before_filename=before_file,
            after_filename=after_file,
            overlay_filename=overlay_file,
            heatmap_filename=heatmap_file,
            summary=summary,
            limitations=limitations,
        )
