import { Button } from '@mui/material';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import { useDashboardContext } from '../../DashboardContext';
export function DashboardViewPart008() {
    const model = useDashboardContext();
    return (<>
                          <Button className="dashboard-action-btn" variant="outlined" startIcon={<AddRoundedIcon />} aria-label="Add study media" title="Add ultrasound media to this patient" onClick={() => {
            model.setFolderPickerOpen(true);
            window.localStorage.setItem(model.folderPickerOpenStorageKey, 'true');
        }}>
                            Add study
                          </Button>
                          <Button className="dashboard-action-btn" variant="outlined" onClick={() => {
            model.setPatientId(null);
            model.setCompletedBatches([]);
            model.setFiles([]);
            model.setWatchedFolder(null);
            model.pendingFolderFiles.current = [];
            model.observedFolderFiles.current.clear();
            model.seenFolderFiles.current.clear();
            model.processedFolderFiles.current.clear();
            model.setFolderPendingCount(0);
            model.setLocalPath('');
            window.localStorage.removeItem(model.activeFolderPathStorageKey);
            model.setLocalDirectory(null);
            model.setLocalFileSearch('');
            model.setSelectedLocalPaths(new Set());
            model.setLocalRangeFilter(null);
            model.setLocalRangeStart(0);
            model.setLocalBrowserMessage('');
            model.setFolderPickerOpen(false);
            window.localStorage.removeItem(model.activePatientStorageKey);
            window.localStorage.removeItem(model.folderPickerOpenStorageKey);
            window.localStorage.removeItem('dait.folderPickerOpen');
            model.onScannerSessionChange(null);
            model.setPatientName('');
            model.setPatientAge('');
            model.setPatientSex('');
            model.setHeightCm('');
            model.setHeightUnit('ft');
            model.setWeightKg('');
            model.setWeightUnit('kg');
            model.setDvtYear('');
            model.setNotes('');
        }}>
                            New Patient
                          </Button>
                        </>);
}
