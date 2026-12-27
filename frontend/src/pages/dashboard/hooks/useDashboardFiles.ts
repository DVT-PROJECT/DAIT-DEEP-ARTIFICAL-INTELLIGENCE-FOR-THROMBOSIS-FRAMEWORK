import { useRef, useState } from 'react';
import type { CompletedScanBatch } from '../types/records';
import type { LocalDirectoryListing } from '../types/localFiles';
import { LOCAL_DIRECTORY_PREVIEW_LIMIT } from '../constants';

type StorageKeys = { activeFolder: string; folderPicker: string; activePatient: string };

export function useDashboardFiles(keys: StorageKeys) {
  const [files, setFiles] = useState<File[]>([]);
  const [localPath, setLocalPath] = useState(() => (
    typeof window !== 'undefined' ? window.localStorage.getItem(keys.activeFolder) ?? '' : ''
  ));
  const [localDirectory, setLocalDirectory] = useState<LocalDirectoryListing | null>(null);
  const [localFileSearch, setLocalFileSearch] = useState('');
  const [selectedLocalPaths, setSelectedLocalPaths] = useState<Set<string>>(new Set());
  const [localRangeStart, setLocalRangeStart] = useState(0);
  const [localRangeFilter, setLocalRangeFilter] = useState<number | null>(null);
  const [localFilterAnchor, setLocalFilterAnchor] = useState<HTMLElement | null>(null);
  const [folderPickerOpen, setFolderPickerOpen] = useState(() => (
    typeof window !== 'undefined'
      && window.localStorage.getItem(keys.folderPicker) === 'true'
      && window.localStorage.getItem(keys.activePatient) !== null
  ));
  const [localBrowserBusy, setLocalBrowserBusy] = useState(false);
  const [localBrowserMessage, setLocalBrowserMessage] = useState('');
  const [localPathRequiredError, setLocalPathRequiredError] = useState(false);
  const [analyzeRequirements, setAnalyzeRequirements] = useState<string[]>([]);
  const [completedBatches, setCompletedBatches] = useState<CompletedScanBatch[]>([]);
  const [queueRunning, setQueueRunning] = useState(false);
  const localFilePathByQueueItem = useRef(new WeakMap<File, string>());
  const localStudyGroupByQueueItem = useRef(new WeakMap<File, string>());
  const normalizedLocalSearch = localFileSearch.trim().toLowerCase();
  const matchingLocalEntries = (localDirectory?.entries ?? []).filter((entry) => (
    entry.name.toLowerCase().includes(normalizedLocalSearch)
  ));
  const matchingLocalFiles = matchingLocalEntries.filter((entry) => (
    entry.kind !== 'directory' && entry.kind !== 'unsupported'
  ));
  const localRangeCount = Math.ceil(matchingLocalEntries.length / LOCAL_DIRECTORY_PREVIEW_LIMIT);
  const localRangeIndex = Math.floor(localRangeStart / LOCAL_DIRECTORY_PREVIEW_LIMIT);
  const localRangePages = [...new Set([
    0, Math.max(0, localRangeIndex - 1), localRangeIndex,
    Math.min(Math.max(0, localRangeCount - 1), localRangeIndex + 1),
    Math.max(0, localRangeCount - 1),
  ])].filter((index) => index >= 0 && index < localRangeCount);
  const visibleLocalEntries = matchingLocalEntries.slice(localRangeStart, localRangeStart + LOCAL_DIRECTORY_PREVIEW_LIMIT);
  return {
    files, setFiles, localPath, setLocalPath, localDirectory, setLocalDirectory,
    localFileSearch, setLocalFileSearch, selectedLocalPaths, setSelectedLocalPaths,
    localRangeStart, setLocalRangeStart, localRangeFilter, setLocalRangeFilter,
    localFilterAnchor, setLocalFilterAnchor, folderPickerOpen, setFolderPickerOpen,
    localBrowserBusy, setLocalBrowserBusy, localBrowserMessage, setLocalBrowserMessage,
    localPathRequiredError, setLocalPathRequiredError, analyzeRequirements, setAnalyzeRequirements,
    completedBatches, setCompletedBatches, queueRunning, setQueueRunning, localFilePathByQueueItem,
    localStudyGroupByQueueItem,
    matchingLocalEntries, matchingLocalFiles, localRangeCount, localRangeIndex, localRangePages,
    visibleLocalEntries,
  };
}
