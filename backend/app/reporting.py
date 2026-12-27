from io import BytesIO
from pathlib import Path
import sys

from reportlab.lib.colors import HexColor, white
from reportlab.lib.pagesizes import A4
from reportlab.lib.units import cm
from reportlab.lib.utils import simpleSplit
from reportlab.pdfgen import canvas


_PROJECT_ROOT = Path(__file__).resolve().parents[2]


def _report_asset_path(filename: str) -> Path:
    if getattr(sys, "frozen", False):
        asset_dir = Path(getattr(sys, "_MEIPASS")) / "report_assets"
    else:
        asset_dir = _PROJECT_ROOT / "frontend" / "src" / "assets"
    path = asset_dir / filename
    if not path.is_file():
        raise FileNotFoundError(f"Required report asset is missing: {path}")
    return path

_NAVY = "#123c68"
_BLUE = "#1e5b98"
_TEAL = "#0b8291"
_TEXT = "#192b3a"
_MUTED = "#536777"
_PALE_BLUE = "#edf5fc"
_PALE_GREY = "#f4f7f9"
_RED = "#bf303b"
_PALE_RED = "#fff1f2"


def _wrapped_lines(text: str, font: str, size: int, max_width: float) -> list[str]:
    lines: list[str] = []
    for paragraph in str(text).splitlines() or [""]:
        lines.extend(simpleSplit(paragraph, font, size, max_width) or [""])
    return lines


def _reporter_name(full_name: str, role: str) -> str:
    name = full_name.strip()
    if role in {"doctor", "radiologist"} and not name.lower().startswith("dr."):
        return f"Dr. {name}"
    return name


class _ReportLayout:
    def __init__(self, report_canvas: canvas.Canvas, width: float, height: float):
        self.canvas = report_canvas
        self.width = width
        self.height = height
        self.margin = 1.55 * cm
        self.content_width = width - 2 * self.margin
        self.bottom_limit = 1.75 * cm
        self.page_number = 1
        self.y = height - 2.65 * cm
        self._draw_chrome()

    def _draw_chrome(self) -> None:
        self.canvas.drawImage(
            str(_report_asset_path("body.jpg")),
            0,
            0,
            width=self.width,
            height=self.height,
            mask="auto",
        )
        header_height = 1.65 * cm
        self.canvas.setFillColor(HexColor(_NAVY))
        self.canvas.rect(0, self.height - header_height, self.width, header_height, fill=1, stroke=0)
        self.canvas.drawImage(
            str(_report_asset_path("dait-logo.png")),
            self.margin,
            self.height - 1.48 * cm,
            width=1.28 * cm,
            height=1.28 * cm,
            preserveAspectRatio=True,
            anchor="c",
            mask="auto",
        )
        self.canvas.setFillColor(white)
        self.canvas.setFont("Helvetica-Bold", 11)
        self.canvas.drawString(self.margin + 1.48 * cm, self.height - 0.72 * cm, "DAIT  |  VASCULAR IMAGING")
        self.canvas.setFont("Helvetica", 8)
        self.canvas.drawString(
            self.margin + 1.48 * cm,
            self.height - 1.15 * cm,
            "AI-ASSISTED VENOUS ULTRASOUND SCREENING",
        )

        self.canvas.setFillColor(white)
        self.canvas.setFont("Helvetica-Bold", 8)
        self.canvas.drawRightString(
            self.width - self.margin,
            self.height - 1.12 * cm,
            f"PAGE {self.page_number}",
        )

    def next_page(self) -> None:
        self.canvas.showPage()
        self.page_number += 1
        self.y = self.height - 2.65 * cm
        self._draw_chrome()

    def ensure_space(self, required: float) -> None:
        if self.y - required < self.bottom_limit:
            self.next_page()

    def write_text(
        self,
        text: str,
        *,
        font: str = "Helvetica",
        size: int = 9,
        color: str = _TEXT,
        leading: float = 0.43 * cm,
        indent: float = 0,
    ) -> None:
        lines = _wrapped_lines(text, font, size, self.content_width - indent)
        self.canvas.setFont(font, size)
        self.canvas.setFillColor(HexColor(color))
        for line in lines:
            self.ensure_space(leading)
            self.canvas.drawString(self.margin + indent, self.y, line)
            self.y -= leading

    def section(self, text: str) -> None:
        height = 0.67 * cm
        section_gap = 0.35 * cm
        self.ensure_space(height + section_gap)
        self.canvas.setFillColor(HexColor(_NAVY))
        self.canvas.roundRect(
            self.margin,
            self.y - height,
            self.content_width,
            height,
            0.12 * cm,
            fill=1,
            stroke=0,
        )
        self.canvas.setFillColor(white)
        self.canvas.setFont("Helvetica-Bold", 9.5)
        self.canvas.drawString(self.margin + 0.28 * cm, self.y - 0.44 * cm, text.upper())
        self.y -= height + section_gap

    def key_value_grid(self, lines: list[str], columns: int = 2) -> None:
        entries: list[tuple[str, str]] = []
        for line in lines:
            label, separator, value = line.partition(":")
            entries.append((label.strip() if separator else "Detail", value.strip() if separator else line.strip()))
        if not entries:
            entries = [("Details", "Not provided")]

        gap = 0.16 * cm
        cell_width = (self.content_width - (columns - 1) * gap) / columns
        row_gap = 0.12 * cm
        for start in range(0, len(entries), columns):
            row = entries[start:start + columns]
            wrapped_values = [
                _wrapped_lines(value, "Helvetica", 9, cell_width - 0.45 * cm)
                for _label, value in row
            ]
            row_height = max(
                1.08 * cm,
                0.62 * cm + max(len(value_lines) for value_lines in wrapped_values) * 0.36 * cm,
            )
            self.ensure_space(row_height)
            for column, ((label, _value), value_lines) in enumerate(zip(row, wrapped_values)):
                x = self.margin + column * (cell_width + gap)
                self.canvas.setFillColor(HexColor(_PALE_BLUE))
                self.canvas.setStrokeColor(HexColor("#c4d9ec"))
                self.canvas.roundRect(
                    x,
                    self.y - row_height,
                    cell_width,
                    row_height,
                    0.1 * cm,
                    fill=1,
                    stroke=1,
                )
                self.canvas.setFillColor(HexColor(_TEAL))
                self.canvas.setFont("Helvetica-Bold", 7.5)
                self.canvas.drawString(x + 0.22 * cm, self.y - 0.32 * cm, label.upper())
                self.canvas.setFillColor(HexColor(_TEXT))
                self.canvas.setFont("Helvetica", 9)
                value_y = self.y - 0.65 * cm
                for value_line in value_lines:
                    self.canvas.drawString(x + 0.22 * cm, value_y, value_line)
                    value_y -= 0.36 * cm
            self.y -= row_height + row_gap

    def paragraph_card(
        self,
        text: str,
        *,
        fill: str = "#ffffff",
        accent: str = _TEAL,
        color: str = _TEXT,
        font: str = "Helvetica",
        size: int = 9,
        leading: float = 0.43 * cm,
        justify: bool = False,
    ) -> None:
        line_width = self.content_width - 0.75 * cm
        paragraphs = [
            simpleSplit(paragraph, font, size, line_width) or [""]
            for paragraph in (str(text).splitlines() or [""])
        ]
        lines = [
            (line, justify and line_index < len(paragraph_lines) - 1)
            for paragraph_lines in paragraphs
            for line_index, line in enumerate(paragraph_lines)
        ]
        padding = 0.22 * cm
        while lines:
            available_lines = int((self.y - self.bottom_limit - 2 * padding) / leading)
            if available_lines < 1:
                self.next_page()
                continue
            chunk = lines[:available_lines]
            card_height = len(chunk) * leading + 2 * padding
            self.canvas.setFillColor(HexColor(fill))
            self.canvas.setStrokeColor(HexColor("#c8d8e6"))
            self.canvas.roundRect(
                self.margin,
                self.y - card_height,
                self.content_width,
                card_height,
                0.11 * cm,
                fill=1,
                stroke=1,
            )
            self.canvas.setFillColor(HexColor(accent))
            self.canvas.roundRect(
                self.margin,
                self.y - card_height,
                0.12 * cm,
                card_height,
                0.06 * cm,
                fill=1,
                stroke=0,
            )
            self.canvas.setFillColor(HexColor(color))
            line_y = self.y - padding - 0.31 * cm
            for line, justify_line in chunk:
                text = self.canvas.beginText(self.margin + 0.32 * cm, line_y)
                text.setFont(font, size)
                if justify_line and " " in line:
                    text_width = self.canvas.stringWidth(line, font, size)
                    spaces = line.count(" ")
                    text.setWordSpace(max(0, (line_width - text_width) / spaces))
                text.textLine(line)
                self.canvas.drawText(text)
                line_y -= leading
            self.y -= card_height + 0.16 * cm
            lines = lines[len(chunk):]

    def bullet_list(
        self,
        items: list[str],
        *,
        font: str = "Helvetica",
        size: int = 9,
        color: str = _TEXT,
        accent: str = _TEAL,
        leading: float = 0.43 * cm,
    ) -> None:
        for item in items:
            lines = _wrapped_lines(item, font, size, self.content_width - 0.82 * cm)
            block_height = len(lines) * leading + 0.12 * cm
            self.ensure_space(block_height)
            self.canvas.setFillColor(HexColor(accent))
            self.canvas.circle(self.margin + 0.14 * cm, self.y - 0.12 * cm, 0.055 * cm, fill=1, stroke=0)
            self.canvas.setFillColor(HexColor(color))
            self.canvas.setFont(font, size)
            for line in lines:
                self.canvas.drawString(self.margin + 0.34 * cm, self.y, line)
                self.y -= leading
            self.y -= 0.12 * cm

    def report_signature_block(
        self,
        reported_by: str,
        report_date: str,
        *,
        at_current_position: bool = False,
    ) -> None:
        panel_height = 2.25 * cm
        panel_gap = 0.45 * cm
        if at_current_position:
            self.ensure_space(panel_height + panel_gap)
            panel_top = self.y - panel_gap
            panel_bottom = panel_top - panel_height
        else:
            panel_bottom = self.bottom_limit
            panel_top = panel_bottom + panel_height
            if self.y < panel_top + panel_gap:
                self.next_page()

        self.canvas.setFillColor(white)
        self.canvas.setStrokeColor(HexColor("#c4d9ec"))
        self.canvas.roundRect(
            self.margin,
            panel_bottom,
            self.content_width,
            panel_height,
            0.1 * cm,
            fill=1,
            stroke=1,
        )
        first_divider_x = self.margin + self.content_width * 0.34
        second_divider_x = self.margin + self.content_width * 0.67
        self.canvas.setStrokeColor(HexColor("#9aafc1"))
        self.canvas.setLineWidth(0.8)
        for divider_x in (first_divider_x, second_divider_x):
            self.canvas.line(divider_x, panel_bottom + 0.18 * cm, divider_x, panel_top - 0.18 * cm)

        label_y = panel_top - 0.42 * cm
        self.canvas.setFillColor(HexColor(_MUTED))
        self.canvas.setFont("Helvetica-Bold", 7.5)
        self.canvas.drawString(self.margin + 0.24 * cm, label_y, "REPORTED BY")
        self.canvas.drawString(first_divider_x + 0.22 * cm, label_y, "REPORT DATE & TIME")
        self.canvas.drawString(second_divider_x + 0.22 * cm, label_y, "SIGNATURE")

        name_lines = _wrapped_lines(
            reported_by,
            "Helvetica-Bold",
            8.5,
            first_divider_x - self.margin - 0.48 * cm,
        )
        self.canvas.setFillColor(HexColor(_TEXT))
        self.canvas.setFont("Helvetica-Bold", 8.5)
        name_y = panel_top - 0.92 * cm
        for line in name_lines:
            self.canvas.drawString(self.margin + 0.24 * cm, name_y, line)
            name_y -= 0.35 * cm
        self.canvas.setFont("Helvetica", 8)
        date_lines = _wrapped_lines(
            report_date,
            "Helvetica",
            8,
            second_divider_x - first_divider_x - 0.42 * cm,
        )
        date_y = panel_top - 0.92 * cm
        for line in date_lines:
            self.canvas.drawString(first_divider_x + 0.22 * cm, date_y, line)
            date_y -= 0.35 * cm

        signature_left = second_divider_x + 0.22 * cm
        signature_right = self.width - self.margin - 0.22 * cm
        signature_line_y = panel_bottom + 0.62 * cm
        self.canvas.setStrokeColor(HexColor(_TEXT))
        self.canvas.setLineWidth(0.6)
        self.canvas.line(signature_left, signature_line_y, signature_right, signature_line_y)
        self.canvas.setFillColor(HexColor(_MUTED))
        self.canvas.setFont("Helvetica", 7.5)
        self.canvas.drawString(signature_left, panel_bottom + 0.3 * cm, reported_by)
        if at_current_position:
            self.y = panel_bottom - panel_gap


def _new_layout(buffer: BytesIO) -> tuple[canvas.Canvas, _ReportLayout]:
    report_canvas = canvas.Canvas(buffer, pagesize=A4)
    width, height = A4
    return report_canvas, _ReportLayout(report_canvas, width, height)


def build_study_report_pdf(
    *,
    patient_lines: list[str],
    notes: str | None,
    summary_lines: list[str],
    screening_result: str,
    user_feedback: list[str],
    reported_by: str,
    reporter_role: str,
    report_date: str,
) -> bytes:
    buffer = BytesIO()
    report_canvas, layout = _new_layout(buffer)

    layout.section("Patient information")
    layout.key_value_grid(patient_lines)

    layout.section("Clinical history and indication")
    layout.paragraph_card(
        notes.strip() if notes and notes.strip() else "No clinical notes provided.",
        fill="#ffffff",
        accent=_BLUE,
        size=8,
        leading=0.38 * cm,
        justify=True,
    )

    layout.section("Study summary")
    layout.key_value_grid(summary_lines, columns=2)

    has_thrombus_signal = "possible thrombus signal" in screening_result.lower()
    layout.section("AI prediction across analyzed images")
    layout.paragraph_card(
        screening_result,
        fill=_PALE_RED if has_thrombus_signal else _PALE_BLUE,
        accent=_RED if has_thrombus_signal else _BLUE,
        color="#7f1d1d" if has_thrombus_signal else _TEXT,
        font="Helvetica-Bold",
        size=8,
        leading=0.36 * cm,
    )

    layout.section("Doctor-reviewed result and prescription")
    layout.key_value_grid(user_feedback, columns=2)

    layout.ensure_space(5.2 * cm)
    layout.section("Important clinical note")
    layout.paragraph_card(
        "This AI screening result is decision support, not a diagnosis. "
        "A negative screen does not rule out disease. Correlate with the complete ultrasound examination "
        "and clinical findings with a qualified clinician.",
        fill=_PALE_GREY,
        accent=_MUTED,
        color=_MUTED,
        size=7,
        leading=0.32 * cm,
        justify=True,
    )
    layout.report_signature_block(
        _reporter_name(reported_by, reporter_role),
        report_date,
        at_current_position=True,
    )

    report_canvas.save()
    return buffer.getvalue()


def build_collection_report_pdf(
    *,
    title: str,
    generated_at: str,
    generated_by: str,
    reporter_role: str,
    sections: list[dict[str, object]],
) -> bytes:
    buffer = BytesIO()
    report_canvas, layout = _new_layout(buffer)

    for index, section in enumerate(sections, start=1):
        if index > 1:
            layout.next_page()

        layout.write_text(title, font="Helvetica-Bold", size=18, color=_NAVY, leading=0.72 * cm)
        layout.write_text(
            f"Patient {index} of {len(sections)} | Generated: {generated_at} | Prepared by: {generated_by}",
            size=8,
            color=_MUTED,
            leading=0.48 * cm,
        )

        layout.section("Patient information")
        patient_lines = section.get("patient_lines", [])
        layout.key_value_grid(
            patient_lines if isinstance(patient_lines, list) else [],
            columns=3,
        )

        layout.section("Clinical history and indication")
        notes = section.get("notes")
        layout.paragraph_card(
            str(notes) if notes else "No clinical notes provided.",
            accent=_BLUE,
            size=8,
            leading=0.35 * cm,
        )

        layout.section("Doctor-reviewed study results and prescriptions")
        studies = section.get("studies", [])
        if isinstance(studies, list) and studies:
            for study in studies:
                if not isinstance(study, dict):
                    continue
                study_text = "\n".join((
                    str(study.get("details", "Study details unavailable")),
                    f"AI PREDICTION: {study.get('screening', 'Not available')}",
                    f"DOCTOR'S FINAL RESULT: {study.get('result', 'Not provided')}",
                    f"DOCTOR'S PRESCRIPTION: {study.get('prescription', 'Not provided')}",
                ))
                layout.paragraph_card(
                    study_text,
                    fill=_PALE_BLUE,
                    accent=_TEAL,
                    size=8,
                    leading=0.33 * cm,
                )
        else:
            layout.write_text("No studies recorded.", size=8)

        layout.ensure_space(4.3 * cm)
        layout.write_text(
            "IMPORTANT CLINICAL NOTE",
            font="Helvetica-Bold",
            size=7.5,
            color=_MUTED,
            leading=0.35 * cm,
        )
        layout.paragraph_card(
            "AI screening is decision support, not a diagnosis. A negative screen does not exclude DVT. "
            "Review the complete ultrasound examination and clinical findings.",
            fill=_PALE_GREY,
            accent=_MUTED,
            color=_MUTED,
            size=7,
            leading=0.3 * cm,
            justify=True,
        )
        layout.report_signature_block(
            _reporter_name(generated_by, reporter_role),
            generated_at,
        )

    report_canvas.save()
    return buffer.getvalue()
