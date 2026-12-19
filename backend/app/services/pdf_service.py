from datetime import datetime, timezone
from io import BytesIO
import json
from pathlib import Path
from xml.sax.saxutils import escape

from PIL import Image as PILImage
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image as RLImage
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

from app.core.config import settings
from app.db.models import DetectionRecord


def _esc(value) -> str:
    """Escape text before ReportLab parses it as Paragraph markup."""
    return escape(str(value if value is not None else ""))


def _fit_image(path: Path, max_w_mm: float = 55.0, max_h_mm: float = 42.0) -> RLImage:
    """Scale an image to fit the box and keep its aspect ratio."""
    with PILImage.open(path) as im:
        w_px, h_px = im.size
    max_w = max_w_mm * mm
    max_h = max_h_mm * mm
    scale = min(max_w / float(w_px), max_h / float(h_px))
    return RLImage(str(path), width=w_px * scale, height=h_px * scale)


def generate_evidence_pdf(detection: DetectionRecord, storage_dir: Path) -> bytes:
    """Generate a downloadable PDF evidence dossier for a detection record using ReportLab."""
    buffer = BytesIO()
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        rightMargin=16 * mm,
        leftMargin=16 * mm,
        topMargin=16 * mm,
        bottomMargin=16 * mm,
        title=f"SandShield AI Evidence Package - {detection.detection_code}",
    )

    styles = getSampleStyleSheet()
    title_style = ParagraphStyle(
        "SandTitle",
        parent=styles["Heading1"],
        fontSize=17,
        leading=21,
        textColor=colors.HexColor("#0f172a"),
        spaceAfter=4,
    )
    subtitle_style = ParagraphStyle(
        "SandSubtitle",
        parent=styles["Normal"],
        fontSize=9.5,
        textColor=colors.HexColor("#0e7490"),
        spaceAfter=10,
    )
    section_style = ParagraphStyle(
        "SandSection",
        parent=styles["Heading2"],
        fontSize=11.5,
        leading=15,
        textColor=colors.HexColor("#0f172a"),
        spaceBefore=10,
        spaceAfter=5,
    )
    body_style = ParagraphStyle(
        "SandBody",
        parent=styles["Normal"],
        fontSize=9,
        leading=13,
        textColor=colors.HexColor("#1e293b"),
    )
    disclaimer_style = ParagraphStyle(
        "SandDisclaimer",
        parent=styles["Normal"],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#991b1b"),
    )

    story = []
    generated_at = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    demo_badge = " [DEMONSTRATION DATA]" if detection.is_demo else ""

    story.append(Paragraph(f"SANDSHIELD AI — GEOSPATIAL EVIDENCE DOSSIER{demo_badge}", title_style))
    story.append(
        Paragraph(
            f"Protecting River Ecosystems Through Intelligent Geospatial Surveillance | "
            f"Report ID: <b>{_esc(detection.detection_code)}</b> | Generated: {generated_at}",
            subtitle_style,
        )
    )

    # Human Verification Disclaimer Banner
    disclaimer_table = Table(
        [[Paragraph(f"<b>IMPORTANT NOTICE:</b> {_esc(settings.DISCLAIMER_TEXT)} This document is an analytical triage brief and does NOT constitute official legal proof.", disclaimer_style)]],
        colWidths=[178 * mm],
    )
    disclaimer_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), colors.HexColor("#fef2f2")),
                ("BOX", (0, 0), (-1, -1), 0.75, colors.HexColor("#dc2626")),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(disclaimer_table)
    story.append(Spacer(1, 8))

    # Location & Metadata Summary Table
    story.append(Paragraph("1. Location & Observation Metadata", section_style))
    meta_rows = [
        ["Detection ID", detection.detection_code, "Verification Status", detection.inspection_status],
        ["Location Name", detection.location_name, "River / District", f"{detection.river_name} / {detection.district}"],
        ["Coordinates", f"{detection.latitude:.5f}, {detection.longitude:.5f}", "Observation Window", f"{detection.before_date} to {detection.after_date}"],
        ["Estimated Change Area", f"{detection.change_area_m2:,.1f} m² ({detection.change_area_m2/10000:.2f} ha)", "Sand Index Shift", f"{detection.exposed_sand_delta_pct:+.2f}%"],
        ["Risk Score & Tier", f"{detection.risk_score:.1f} / 100 ({detection.risk_category.upper()})", "Statistical Confidence", f"{detection.confidence_score:.1f} / 100"],
        ["Permission Check", detection.permission_status, "Matched Zone Code", detection.matched_zone_code or "None"],
    ]
    meta_table = Table(meta_rows, colWidths=[36 * mm, 53 * mm, 36 * mm, 53 * mm])
    meta_table.setStyle(
        TableStyle(
            [
                ("FONTNAME", (0, 0), (-1, -1), "Helvetica"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("BACKGROUND", (0, 0), (0, -1), colors.HexColor("#f1f5f9")),
                ("BACKGROUND", (2, 0), (2, -1), colors.HexColor("#f1f5f9")),
                ("FONTNAME", (0, 0), (0, -1), "Helvetica-Bold"),
                ("FONTNAME", (2, 0), (2, -1), "Helvetica-Bold"),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(meta_table)

    # Supporting Satellite Imagery
    story.append(Paragraph("2. Multi-Temporal Satellite Imagery & Change Overlay", section_style))
    img_paths = [
        ("Before Observation", storage_dir / "images" / detection.before_image_file),
        ("After Observation", storage_dir / "images" / detection.after_image_file),
        ("Detected Change Overlay", storage_dir / "images" / detection.overlay_image_file),
    ]
    img_cells = []
    caption_cells = []
    for label, p in img_paths:
        caption_cells.append(Paragraph(f"<b>{label}</b>", body_style))
        if p.exists():
            try:
                img_cells.append(_fit_image(p))
            except Exception:
                img_cells.append(Paragraph("Image unavailable", body_style))
        else:
            img_cells.append(Paragraph("Image unavailable", body_style))

    img_table = Table([caption_cells, img_cells], colWidths=[59 * mm, 59 * mm, 59 * mm])
    img_table.setStyle(
        TableStyle(
            [
                ("ALIGN", (0, 0), (-1, -1), "CENTER"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ("BOX", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#e2e8f0")),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(img_table)

    # Analysis Methodology & Findings
    story.append(Paragraph("3. Analysis Methodology & Findings", section_style))
    story.append(Paragraph(f"<b>Methodology:</b> {_esc(detection.methodology)}", body_style))
    story.append(Spacer(1, 3))
    story.append(Paragraph(f"<b>Findings Summary:</b> {_esc(detection.summary)}", body_style))

    # Risk Factor Breakdown
    story.append(Paragraph("4. Explainable Risk Factor Breakdown", section_style))
    factors = json.loads(detection.factor_breakdown_json)
    factor_rows = [["Factor", "Score / Max", "Analytical Explanation"]]
    for f in factors:
        factor_rows.append(
            [
                f.get("label", ""),
                f"{f.get('score', 0):.1f} / {f.get('max_score', 0):.1f}",
                Paragraph(_esc(f.get("explanation", "")), body_style),
            ]
        )
    factor_table = Table(factor_rows, colWidths=[46 * mm, 24 * mm, 108 * mm])
    factor_table.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#0f172a")),
                ("TEXTCOLOR", (0, 0), (-1, 0), colors.white),
                ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
                ("FONTSIZE", (0, 0), (-1, -1), 8),
                ("GRID", (0, 0), (-1, -1), 0.4, colors.HexColor("#cbd5e1")),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(factor_table)

    # Limitations
    story.append(Paragraph("5. Limitations & Human Verification Requirement", section_style))
    story.append(Paragraph(_esc(detection.uncertainty_notes), body_style))

    doc.build(story)
    return buffer.getvalue()
