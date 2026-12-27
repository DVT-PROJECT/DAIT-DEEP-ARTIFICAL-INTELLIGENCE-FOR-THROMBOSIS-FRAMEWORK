import { isSupportedDicomFile, isSupportedImageFile, isSupportedVideoFile } from './fileFormats';
import { videoToJpegFrames } from './videoToJpegFrames';

export async function normalizeUpload(file: File): Promise<File[]> {
  if (isSupportedImageFile(file)) return [file];
  if (isSupportedVideoFile(file)) return videoToJpegFrames(file);
  if (isSupportedDicomFile(file)) return [file];
  throw new Error('Unsupported file format. Choose JPG, PNG, GIF, BMP, TIFF, WebP, DICOM, or MP4, WebM, MOV, or M4V video.');
}
