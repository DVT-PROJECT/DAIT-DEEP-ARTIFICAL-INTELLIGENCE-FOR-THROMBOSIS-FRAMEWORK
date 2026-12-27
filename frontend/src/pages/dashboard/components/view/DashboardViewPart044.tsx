import { Box, Typography } from '@mui/material'
import { DashboardViewPart043 } from './DashboardViewPart043'
import type { LocalDirectoryEntry } from '../../types/localFiles'
import { useDashboardContext } from '../../DashboardContext'

export function DashboardViewPart044() {
  const model = useDashboardContext()
  return (
    <Box className="local-file-browser" aria-label="Folder contents">
      {(model.visibleLocalEntries as LocalDirectoryEntry[]).length
        ? (model.visibleLocalEntries as LocalDirectoryEntry[])
          .map((entry) => <DashboardViewPart043 key={entry.path} entry={entry} />)
        : <Typography variant="body2" color="text.secondary" sx={{ p: 1.5 }}>
          No files or folders match this search.
        </Typography>}
    </Box>
  )
}
