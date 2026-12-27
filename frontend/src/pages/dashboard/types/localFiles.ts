export type LocalDirectoryEntry = {
  name: string;
  path: string;
  kind: 'directory' | 'image' | 'video' | 'dicom' | 'unsupported';
  media_type?: string;
  size?: number;
  supported_files?: number;
  unsupported_files?: number;
  summary_truncated?: boolean;
  summary_limit?: number;
  summary_depth_limit?: number;
};

export type LocalDirectoryListing = {
  path: string;
  parent: string | null;
  entries: LocalDirectoryEntry[];
  truncated: boolean;
  total_files?: number;
  total_folders?: number;
  unsupported_files?: number;
};
