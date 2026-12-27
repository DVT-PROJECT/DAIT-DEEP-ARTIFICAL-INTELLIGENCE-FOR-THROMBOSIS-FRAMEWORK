export const baseComponents = {
  MuiCssBaseline: {
    styleOverrides: {
      body: {
        minHeight: '100vh',
        background: 'linear-gradient(140deg, #292d32 0%, #191c20 48%, #101215 100%)',
        color: '#f0f2f3',
      },
    },
  },
  MuiAppBar: {
    styleOverrides: {
      root: {
        background: 'rgba(19, 22, 25, 0.96)',
        borderBottom: '1px solid #383d42',
      },
    },
  },
  MuiTableRow: {
    styleOverrides: {
      root: {
        transition: 'background-color 160ms ease',
        '&:hover': { backgroundColor: 'rgba(225, 90, 103, 0.07)' },
      },
    },
  },
}
