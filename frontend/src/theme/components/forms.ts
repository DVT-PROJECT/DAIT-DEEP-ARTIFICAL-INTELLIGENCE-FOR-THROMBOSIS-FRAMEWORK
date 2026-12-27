export const formComponents = {
  MuiButton: {
    styleOverrides: {
      root: {
        textTransform: 'none',
        fontWeight: 700,
        borderRadius: 12,
        minHeight: 44,
        paddingInline: 18,
        transition: 'transform 180ms ease, box-shadow 180ms ease, background-color 180ms ease, border-color 180ms ease',
        '&:focus-visible': { outline: '3px solid rgba(225, 90, 103, 0.65)', outlineOffset: 3 },
        '&.Mui-disabled': {
          color: 'rgba(240, 242, 243, 0.48)',
          borderColor: 'rgba(240, 242, 243, 0.14)',
          backgroundColor: 'rgba(240, 242, 243, 0.06)',
        },
      },
      contained: {
        color: '#ffffff',
        background: '#bd3948',
        boxShadow: '0 4px 14px rgba(189, 57, 72, 0.24)',
        '&:hover': {
          color: '#ffffff',
          background: '#9f2e3b',
          boxShadow: '0 6px 18px rgba(189, 57, 72, 0.3)',
        },
      },
      outlined: {
        borderWidth: 1.5,
        borderColor: '#747d84',
        color: '#e5e8ea',
        backgroundColor: 'rgba(255,255,255,0.025)',
        '&:hover': {
          borderColor: '#d74a59',
          color: '#ffffff',
          backgroundColor: 'rgba(189, 57, 72, 0.12)',
        },
      },
    },
  },
  MuiTextField: {
    styleOverrides: {
      root: {
        '& .MuiOutlinedInput-root': {
          borderRadius: 8,
          backgroundColor: '#171a1e',
          '& fieldset': { borderColor: '#50575d' },
          '&:hover fieldset': { borderColor: '#899198' },
          '&.Mui-focused fieldset': {
            borderColor: '#d74a59',
            boxShadow: '0 0 0 3px rgba(215, 74, 89, 0.16)',
          },
        },
      },
    },
  },
}
