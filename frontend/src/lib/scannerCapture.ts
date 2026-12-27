export type ScannerFolderEntry = {
  kind: 'file' | 'directory';
  name: string;
  lastModified?: number;
  getFile?: () => Promise<File>;
  values?: () => AsyncIterable<ScannerFolderEntry>;
};

export type CapturedScannerFrame = {
  file: File;
  path: string;
  signature: string;
  sourcePath?: string;
  sourceSignature?: string;
};

export type ScannerFolderHandle = {
  name: string;
  values: () => AsyncIterable<ScannerFolderEntry>;
};

export type ScannerCaptureSession = {
  patientId: number;
  studyId?: number;
  folder: ScannerFolderHandle | null;
  localPath?: string | null;
  localWatchPaused?: boolean;
  localMonitorError?: string | null;
  pendingFrames: CapturedScannerFrame[];
  processedSignatures: Record<string, string>;
  processedSourceSignatures?: Record<string, string>;
};

export type LocalWatchFile = {
  name: string;
  path: string;
  kind: 'image' | 'video' | 'dicom';
  media_type: string;
  size: number;
  modified_ns: string;
};

export type LocalWatchListing = {
  path: string;
  files: LocalWatchFile[];
  scanned_entries: number;
  unsupported_files: number;
  truncated: boolean;
  max_entries: number;
  max_files: number;
};

export async function collectWatchFolderImages(
  directory: ScannerFolderHandle,
  parentPath = '',
): Promise<CapturedScannerFrame[]> {
  const images: CapturedScannerFrame[] = [];
  for await (const entry of directory.values()) {
    const path = parentPath ? `${parentPath}/${entry.name}` : entry.name;
    if (entry.kind === 'directory' && entry.values) {
      images.push(...await collectWatchFolderImages({ name: entry.name, values: entry.values }, path));
    } else if (entry.kind === 'file' && entry.getFile && /\.(jpe?g|png|gif)$/i.test(entry.name)) {
      const file = await entry.getFile();
      images.push({
        file,
        path,
        signature: `${file.size}:${file.lastModified}`,
      });
    }
  }
  return images;
}
