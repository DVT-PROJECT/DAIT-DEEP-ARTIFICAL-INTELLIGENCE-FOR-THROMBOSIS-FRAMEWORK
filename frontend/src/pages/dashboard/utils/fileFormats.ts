const SUPPORTED_IMAGE_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/bmp', 'image/x-ms-bmp',
  'image/x-bmp', 'image/tiff', 'image/x-tiff', 'image/webp',
]);
const SUPPORTED_VIDEO_TYPES = new Set(['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v']);
const VIDEO_EXTENSIONS = /\.(mp4|webm|mov|m4v)$/i;
const DICOM_EXTENSIONS = /\.(dcm|dicom)$/i;
const IMAGE_EXTENSIONS = /\.(jpe?g|png|gif|bmp|dib|tiff?|webp)$/i;

export function isSupportedImageFile(file: File): boolean {
  return IMAGE_EXTENSIONS.test(file.name)
    && (!file.type || file.type === 'application/octet-stream' || SUPPORTED_IMAGE_TYPES.has(file.type));
}

export function isSupportedVideoFile(file: File): boolean {
  return VIDEO_EXTENSIONS.test(file.name)
    && (!file.type || file.type === 'application/octet-stream' || SUPPORTED_VIDEO_TYPES.has(file.type));
}

export function isSupportedDicomFile(file: File): boolean {
  return DICOM_EXTENSIONS.test(file.name)
    && (!file.type || file.type === 'application/octet-stream' || file.type === 'application/dicom');
}
