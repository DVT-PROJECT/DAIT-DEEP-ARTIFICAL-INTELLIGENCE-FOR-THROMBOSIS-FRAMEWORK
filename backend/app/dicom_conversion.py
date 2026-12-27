from __future__ import annotations

from datetime import datetime, timezone
from io import BytesIO
from zoneinfo import ZoneInfo

import numpy as np
from PIL import Image
from pydicom import dcmread
from pydicom.dataset import FileDataset, FileMetaDataset
from pydicom.errors import InvalidDicomError
from pydicom.pixels import iter_pixels
from pydicom.uid import ExplicitVRLittleEndian, SecondaryCaptureImageStorage, generate_uid

from .settings import settings


def create_secondary_capture(
    image_bytes: bytes,
    *,
    patient_name: str,
    patient_id: str,
    age: int,
    sex: str | None,
    height_cm: float | None,
    weight_kg: float | None,
    notes: str | None,
    study_uid: str,
    series_uid: str,
    study_number: int,
    instance_number: int,
    source_filename: str,
    created_at: datetime,
) -> bytes:
    with Image.open(BytesIO(image_bytes)) as source:
        image = source.convert("RGB")
        pixels = image.tobytes()
        width, height = image.size

    instance_uid = generate_uid()
    file_meta = FileMetaDataset()
    file_meta.MediaStorageSOPClassUID = SecondaryCaptureImageStorage
    file_meta.MediaStorageSOPInstanceUID = instance_uid
    file_meta.TransferSyntaxUID = ExplicitVRLittleEndian
    file_meta.ImplementationClassUID = generate_uid()

    dataset = FileDataset(None, {}, file_meta=file_meta, preamble=b"\0" * 128)
    dataset.SpecificCharacterSet = "ISO_IR 192"
    dataset.SOPClassUID = SecondaryCaptureImageStorage
    dataset.SOPInstanceUID = instance_uid
    dataset.StudyInstanceUID = study_uid
    dataset.SeriesInstanceUID = series_uid
    dataset.Modality = "OT"
    dataset.ConversionType = "WSD"
    dataset.ImageType = ["DERIVED", "SECONDARY"]
    dataset.SeriesNumber = 1
    dataset.InstanceNumber = instance_number
    dataset.StudyID = str(study_number)
    dataset.StudyDescription = "DAIT AI-assisted vascular screening"
    utc_created_at = created_at.replace(tzinfo=timezone.utc) if created_at.tzinfo is None else created_at
    app_created_at = utc_created_at.astimezone(ZoneInfo(settings.app_timezone))
    dataset.StudyDate = app_created_at.strftime("%Y%m%d")
    dataset.StudyTime = app_created_at.strftime("%H%M%S.%f")
    dataset.ContentDate = app_created_at.strftime("%Y%m%d")
    dataset.ContentTime = app_created_at.strftime("%H%M%S.%f")
    dataset.TimezoneOffsetFromUTC = app_created_at.strftime("%z")
    dataset.PatientName = patient_name
    dataset.PatientID = patient_id
    dataset.PatientAge = f"{age:03d}Y"
    if sex in {"M", "F", "O"}:
        dataset.PatientSex = sex
    if height_cm is not None:
        dataset.PatientSize = f"{height_cm / 100:.3f}"
    if weight_kg is not None:
        dataset.PatientWeight = f"{weight_kg:.2f}"
    private = dataset.private_block(0x0011, "DAIT_PATIENT_FIELDS", create=True)
    if notes:
        private.add_new(0x01, "UT", notes)

    dataset.ImageComments = f"Converted from {source_filename}"[:1024]
    dataset.BurnedInAnnotation = "YES"
    dataset.SamplesPerPixel = 3
    dataset.PhotometricInterpretation = "RGB"
    dataset.PlanarConfiguration = 0
    dataset.Rows = height
    dataset.Columns = width
    dataset.BitsAllocated = 8
    dataset.BitsStored = 8
    dataset.HighBit = 7
    dataset.PixelRepresentation = 0
    dataset.PixelData = pixels + (b"\0" if len(pixels) % 2 else b"")

    output = BytesIO()
    dataset.save_as(output, implicit_vr=False, little_endian=True, enforce_file_format=True)
    return output.getvalue()


def dicom_to_png_frames(
    source_bytes: bytes,
    *,
    max_frames: int = 10,
    max_total_output_bytes: int = 250 * 1024 * 1024,
    frame_offset: int = 0,
    frame_limit: int | None = None,
) -> list[tuple[bytes, int, int]]:
    if max_frames < 1:
        raise ValueError("The maximum frame count must be at least one.")
    if max_total_output_bytes < 1:
        raise ValueError("The maximum converted output size must be at least one byte.")
    if frame_offset < 0:
        raise ValueError("The DICOM frame offset cannot be negative.")
    if frame_limit is not None and frame_limit < 1:
        raise ValueError("The DICOM frame limit must be at least one.")

    try:
        dataset = dcmread(BytesIO(source_bytes))
    except InvalidDicomError as exc:
        raise ValueError("The file is not a readable DICOM object.") from exc

    try:
        frame_count = int(getattr(dataset, "NumberOfFrames", 1))
    except (TypeError, ValueError) as exc:
        raise ValueError("The DICOM frame count is invalid.") from exc
    if frame_count < 1:
        raise ValueError("The DICOM frame count is invalid.")
    if frame_count > max_frames:
        if max_frames == 1:
            raise ValueError("Multi-frame DICOM files are not supported; export one frame at a time.")
        raise ValueError(
            f"The DICOM exceeds the maximum supported frame count of {max_frames}. "
            "Split it into smaller DICOM files."
        )
    if frame_offset >= frame_count:
        raise ValueError("The DICOM frame offset is outside the available frame range.")
    selected_frame_count = min(frame_limit or frame_count, frame_count - frame_offset)
    if "PixelData" not in dataset:
        raise ValueError("The DICOM file does not contain image pixels.")
    try:
        rows = int(dataset.Rows)
        columns = int(dataset.Columns)
        samples_per_pixel = int(getattr(dataset, "SamplesPerPixel", 1))
    except (AttributeError, TypeError, ValueError) as exc:
        raise ValueError("The DICOM image dimensions are invalid.") from exc
    if rows < 1 or columns < 1 or samples_per_pixel < 1:
        raise ValueError("The DICOM image dimensions are invalid.")
    if rows * columns * samples_per_pixel > 16_000_000:
        raise ValueError("The DICOM image dimensions exceed the supported pixel limit.")

    photometric = str(getattr(dataset, "PhotometricInterpretation", ""))
    if samples_per_pixel == 1 and photometric not in {"MONOCHROME1", "MONOCHROME2"}:
        raise ValueError("The DICOM grayscale or palette encoding is not supported.")

    def to_uint8(values: np.ndarray) -> np.ndarray:
        if values.dtype == np.uint8:
            return values
        values = values.astype(np.float32)
        low, high = np.percentile(values, (1, 99))
        if high <= low:
            low, high = float(values.min()), float(values.max())
        if high <= low:
            return np.zeros(values.shape, dtype=np.uint8)
        return np.clip((values - low) * (255.0 / (high - low)), 0, 255).astype(np.uint8)

    def decoded_frames():
        try:
            yield from iter_pixels(
                dataset,
                indices=range(frame_offset, frame_offset + selected_frame_count),
            )
        except (AttributeError, ImportError, NotImplementedError, RuntimeError, ValueError) as exc:
            raise ValueError(
                "The DICOM pixel encoding is not supported. Use an uncompressed or browser-decodable DICOM file."
            ) from exc

    converted_frames = []
    converted_bytes = 0
    for frame in decoded_frames():
        frame = np.asarray(frame)
        if frame.shape[:2] != (rows, columns):
            raise ValueError("The DICOM frame pixel layout is not supported.")
        if frame.ndim == 2 and samples_per_pixel == 1:
            frame = to_uint8(frame)
            if photometric == "MONOCHROME1":
                frame = 255 - frame
            image = Image.fromarray(frame, mode="L")
        elif frame.ndim == 3 and frame.shape[-1] in {3, 4}:
            frame = to_uint8(frame[..., :3])
            image = Image.fromarray(frame, mode="RGB")
        else:
            raise ValueError("The DICOM pixel layout is not supported.")

        image = image.convert("RGB")
        width, height = image.size
        output = BytesIO()
        image.save(output, format="PNG")
        png_bytes = output.getvalue()
        converted_bytes += len(png_bytes)
        if converted_bytes > max_total_output_bytes:
            raise ValueError("Decoded DICOM frames exceed the supported conversion output size limit.")
        converted_frames.append((png_bytes, width, height))

    if len(converted_frames) != selected_frame_count:
        raise ValueError("The selected DICOM frame count does not match its decoded image data.")
    return converted_frames


def dicom_to_png(source_bytes: bytes) -> tuple[bytes, int, int]:
    return dicom_to_png_frames(source_bytes, max_frames=1)[0]
