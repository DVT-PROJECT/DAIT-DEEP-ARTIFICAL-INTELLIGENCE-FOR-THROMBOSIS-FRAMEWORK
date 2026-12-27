import type { LocalDirectoryEntry } from '../types/localFiles';

export function getLocalFileStatus(entry: LocalDirectoryEntry) {
  const isDirectory = entry.kind === 'directory';
  const supportedCount = entry.supported_files ?? 0;
  const unsupportedCount = entry.unsupported_files ?? 0;
  const containsSupported = isDirectory && supportedCount > 0;
  const containsOnlyUnsupported = isDirectory && !containsSupported
    && unsupportedCount > 0 && !entry.summary_truncated;
  const unsupported = entry.kind === 'unsupported' || containsOnlyUnsupported;
  const supported = containsSupported || (!isDirectory && !unsupported);
  const folderSummary = `${supportedCount} supported and ${unsupportedCount} unsupported files found in this folder tree.`;
  const limitedSummary = `Check incomplete: at most ${entry.summary_limit ?? 10000} entries and ${entry.summary_depth_limit ?? 10} nested levels are inspected.`;
  const statusText = isDirectory
    ? entry.summary_truncated ? `${folderSummary} ${limitedSummary}`
      : containsOnlyUnsupported ? `No supported media found; ${unsupportedCount} unsupported files found.`
        : folderSummary
    : unsupported
      ? 'Unsupported extension. Supported: JPG/JPEG, PNG, GIF, BMP, TIFF, WebP, DICOM, MP4, WebM, MOV, M4V.'
      : `Supported ${entry.kind} file.`;
  const directoryLabel = containsSupported
    ? `SUPPORTED · ${supportedCount}`
    : unsupported ? `UNSUPPORTED · ${unsupportedCount}`
      : entry.summary_truncated ? 'CHECK LIMITED' : '';

  return {
    isDirectory,
    unsupported,
    supported,
    rowClass: unsupported ? 'local-file-row--unsupported' : supported ? 'local-file-row--supported' : '',
    statusText,
    directoryLabel,
  };
}
