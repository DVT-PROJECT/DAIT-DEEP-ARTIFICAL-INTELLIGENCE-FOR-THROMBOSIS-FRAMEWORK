import { useState } from 'react'
import { IconButton, InputAdornment, TextField } from '@mui/material'
import VisibilityOffRoundedIcon from '@mui/icons-material/VisibilityOffRounded'
import VisibilityRoundedIcon from '@mui/icons-material/VisibilityRounded'
import { profileFieldSx } from './styles'

type Props = {
  label: string
  value: string
  autoComplete: string
  onChange: (value: string) => void
  error?: boolean
  helperText?: string
  toggleDisabled?: boolean
}

export function PasswordField({ label, value, autoComplete, onChange, error, helperText, toggleDisabled }: Props) {
  const [visible, setVisible] = useState(false)
  return (
    <TextField
      label={label}
      type={visible ? 'text' : 'password'}
      autoComplete={autoComplete}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      sx={profileFieldSx}
      error={error}
      helperText={helperText}
      InputProps={{
        endAdornment: (
          <InputAdornment position="end">
            <IconButton
              type="button"
              aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
              onClick={() => setVisible((current) => !current)}
              edge="end"
              disabled={toggleDisabled}
            >
              {visible ? <VisibilityOffRoundedIcon /> : <VisibilityRoundedIcon />}
            </IconButton>
          </InputAdornment>
        ),
      }}
    />
  )
}
