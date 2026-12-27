import { Button, Checkbox, IconButton, Stack, Tooltip, Typography } from '@mui/material'
import FolderOpenRoundedIcon from '@mui/icons-material/FolderOpenRounded'
import CreateNewFolderRoundedIcon from '@mui/icons-material/CreateNewFolderRounded'
import DeleteForeverRoundedIcon from '@mui/icons-material/DeleteForeverRounded'
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded'
import { MAX_LOCAL_SELECTION_FILES } from '../../constants'
import type { LocalDirectoryEntry } from '../../types/localFiles'
import { useDashboardContext } from '../../DashboardContext'
import { getLocalFileStatus } from '../../utils/localFileStatus'

export function DashboardViewPart043({ entry }: { entry: LocalDirectoryEntry }) {
  const model = useDashboardContext()
  const { isDirectory, unsupported, supported, rowClass, statusText, directoryLabel } =
    getLocalFileStatus(entry)
  return (
    <Stack className={`local-file-row ${rowClass}`} direction="row" spacing={1} alignItems="center">
      {isDirectory ? <Tooltip title={statusText}>
        <FolderOpenRoundedIcon fontSize="small" sx={{ color: supported ? '#15803d' : unsupported ? '#b42318' : '#f4c542' }} />
      </Tooltip> : unsupported ? (
        <Tooltip title={statusText}><ErrorOutlineRoundedIcon fontSize="small" color="error" /></Tooltip>
      ) : (
        <Checkbox size="small" checked={model.selectedLocalPaths.has(entry.path)}
          onChange={(event) => {
            const isSelected = model.selectedLocalPaths.has(entry.path)
            if (event.target.checked && !isSelected
              && model.selectedLocalPaths.size >= MAX_LOCAL_SELECTION_FILES) {
              model.setLocalBrowserMessage(`Select no more than ${MAX_LOCAL_SELECTION_FILES} files at a time.`)
              return
            }
            model.setSelectedLocalPaths((current: Set<string>) => {
              const next = new Set(current)
              if (event.target.checked) next.add(entry.path)
              else next.delete(entry.path)
              return next
            })
            model.setLocalBrowserMessage('')
          }} inputProps={{ 'aria-label': `Select ${entry.name}` }} />
      )}
      {isDirectory ? (
        <Tooltip title={statusText}>
        <Button className="local-file-name" variant="text"
          onClick={() => void model.browseLocalPath(entry.path)} disabled={model.localBrowserBusy}>
          {entry.name}
        </Button>
        </Tooltip>
      ) : <Tooltip title={`${entry.name} — ${statusText}`}>
        <Typography className="local-file-name" variant="body2" title={entry.name}>{entry.name}</Typography>
      </Tooltip>}
      {isDirectory && supported && <Tooltip title="Add supported frames from this folder">
        <IconButton size="small" color="primary" aria-label="Add folder frames"
        onClick={() => void model.addLocalFolderFrames(entry)}
        disabled={model.localBrowserBusy || model.busy || model.queueRunning || model.preparingUpload
          || Boolean(model.watchedFolder) || model.folderPendingCount > 0}>
          <CreateNewFolderRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>}
      {supported && <>
        <Tooltip title={statusText}>
          <Typography className="local-file-type" variant="caption">
            {entry.kind.toUpperCase()} · {((entry.size ?? 0) / (1024 * 1024)).toFixed(1)} MB · SUPPORTED
          </Typography>
        </Tooltip>
      </>}
      {!isDirectory && <IconButton size="small"
        aria-label={unsupported ? `Explain unsupported file ${entry.name}` : `Remove ${entry.name} from selection`}
        title={unsupported ? statusText : 'Remove from selection'}
        onClick={() => {
          if (unsupported) {
            model.setLocalBrowserMessage(statusText)
            return
          }
          model.setSelectedLocalPaths((current: Set<string>) => {
            const next = new Set(current)
            next.delete(entry.path)
            return next
          })
        }}
        sx={{ color: unsupported || model.selectedLocalPaths.has(entry.path) ? '#b42318' : '#94a3b8',
          '&:hover': { backgroundColor: 'rgba(180, 35, 24, 0.08)' } }}>
        <DeleteForeverRoundedIcon fontSize="small" />
      </IconButton>}
      {unsupported && <Typography className="local-file-type" variant="caption">
        {isDirectory ? directoryLabel : `UNSUPPORTED · ${((entry.size ?? 0) / (1024 * 1024)).toFixed(1)} MB`}
      </Typography>}
      {isDirectory && !unsupported && !supported && directoryLabel && (
        <Typography className="local-file-type" variant="caption">{directoryLabel}</Typography>
      )}
      {isDirectory && supported && <Typography className="local-file-type" variant="caption">
        {directoryLabel}
      </Typography>}
    </Stack>
  )
}
