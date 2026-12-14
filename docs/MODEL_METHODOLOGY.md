# Model & Detection Methodology

SandShield AI clearly separates **working baseline algorithms**, **transparent heuristic scoring**, and **planned deep-learning integrations**. No model accuracy figures are fabricated.

## 1. Active Change-Detection Engine (`BaselineCVChangeDetector`)

Implemented in `backend/app/services/change_detection.py`:

1. **Input Validation & Dimension Check**:
   - Verifies PNG/JPEG/TIFF format, readable image headers, and resolution bounds (`64×64` to `4096×4096`).
   - Resamples the recent image if dimensions differ and surfaces a validation warning.
2. **Registration / Alignment Check**:
   - Computes spatial translation `(dx, dy)` using OpenCV Hanning-windowed phase correlation (`cv2.phaseCorrelate`).
   - Automatically applies sub-pixel/small-offset affine warp correction when offset is within 8% of scene width and correlation response > 0.15; otherwise warns of scene misalignment.
3. **Cloud/Glint Screening & Illumination Normalization**:
   - Masks extreme-brightness / low-saturation pixels (`V > 235, S < 28` in HSV) as potential cloud or specular water glint.
   - Aligns per-channel median and standard deviation softly so seasonal sun-angle shifts do not overwhelm change scoring.
4. **Multi-Cue Difference Scoring**:
   - Computes perceptual CIE LAB distance (`0.65 * |ΔL| + 0.35 * Δab`).
   - Computes a bare-sand / dry-sediment spectral proxy `((0.6R + 0.4G) - B) / ((0.6R + 0.4G) + B + 15)` and tracks `|ΔSandIndex|`.
   - Combines LAB delta and spectral sand delta, zeroes cloud/glint masks, and applies an adaptive median + MAD threshold modulated by user sensitivity.
5. **Morphological Filtering & Region Extraction**:
   - Applies elliptical morphological opening and closing to eliminate isolated pixel speckle.
   - Extracts contiguous contours above minimum area threshold, outputs bounding boxes, estimated area (`pixels × GSD²`), and renders a heatmap + annotated overlay PNG.

### What Confidence Score Means Here
The returned `statistical_confidence` (25–91) measures **signal-to-noise separation** between flagged regions and background delta variance, penalized by cloud/glint percentage and registration shift. It is **not** a supervised classification accuracy metric.

## 2. Explainable Risk Scoring Engine (`compute_explainable_risk`)

Implemented in `backend/app/services/risk_engine.py`:
- **0–100 Weighted Heuristic Index** across 6 configurable factors:
  1. Detected Change Magnitude (default 25%)
  2. Multi-Temporal Persistence (default 15%)
  3. Active River Channel Proximity (default 20%)
  4. Permission Boundary Relationship (default 20%)
  5. Historical Stretch Activity (default 10%)
  6. Imagery & Signal Reliability (default 10%)
- Risk Tiers: `low` (<35), `medium` (35–57.9), `high` (58–77.9), `critical` (≥78).

## 3. Planned Deep-Learning Integration (`PlannedDeepModelAdapter`)

`BaseChangeDetector` provides an abstract interface so a trained PyTorch **Siamese U-Net** or **ChangeFormer** (and Sentinel-1 SAR interferometric coherence pipeline) can be swapped in cleanly once labeled ground-truth river mining datasets are curated.
