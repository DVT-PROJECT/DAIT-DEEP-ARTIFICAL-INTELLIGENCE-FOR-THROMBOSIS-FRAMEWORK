const whiteSurface = {
  color: '#111827',
  backgroundColor: '#ffffff',
  backgroundImage: 'none',
  border: '1px solid #d7e1e8',
}

export const surfaceComponents = {
  MuiPaper: {
    styleOverrides: {
      root: {
        border: '1px solid #383d42',
        backgroundColor: '#22262b',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.18)',
        transition: 'border-color 180ms ease, box-shadow 180ms ease',
        '&:hover': {
          borderColor: '#51585e',
          boxShadow: '0 9px 26px rgba(0, 0, 0, 0.22)',
        },
      },
    },
  },
  MuiDialog: {
    styleOverrides: {
      paper: {
        ...whiteSurface,
        '& .MuiTypography-root': { color: '#111827' },
        '& .MuiTypography-colorTextSecondary': { color: '#475569' },
        '& .MuiButton-text, & .MuiButton-outlined': { color: '#111827' },
        '& .MuiButton-contained': { color: '#ffffff' },
      },
    },
  },
  MuiMenu: { styleOverrides: { paper: { ...whiteSurface } } },
  MuiPopover: { styleOverrides: { paper: { ...whiteSurface } } },
  MuiMenuItem: {
    styleOverrides: {
      root: {
        color: '#111827',
        '&:hover': { backgroundColor: '#f1f5f9' },
        '&.Mui-selected': {
          color: '#111827',
          backgroundColor: '#e8f2fb',
          '&:hover': { backgroundColor: '#dcecf8' },
        },
      },
    },
  },
  MuiSnackbarContent: {
    styleOverrides: {
      root: {
        color: '#111827',
        backgroundColor: '#ffffff',
        border: '1px solid #d7e1e8',
        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)',
      },
      message: { color: '#111827' },
      action: { color: '#111827' },
    },
  },
  MuiTooltip: {
    styleOverrides: {
      tooltip: {
        color: '#111827',
        backgroundColor: '#ffffff',
        border: '1px solid #d7e1e8',
        boxShadow: '0 4px 14px rgba(15, 23, 42, 0.16)',
      },
      arrow: { color: '#ffffff' },
    },
  },
}
