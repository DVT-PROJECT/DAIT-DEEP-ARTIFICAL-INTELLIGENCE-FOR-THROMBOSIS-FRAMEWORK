import { Box, Typography } from '@mui/material'
import logoUrl from '../../assets/dait-logo.png'
import loaderArtworkUrl from '../../assets/dvt-ultrasound-loader.jpg'

export function LoadingIntro() {
  return (
    <Box className="loading-intro-page">
      <Box component="img" src={loaderArtworkUrl} alt="" className="loading-artwork" />
      <Box className="loading-intro-logo"><Box component="img" src={logoUrl} alt="DAIT" /></Box>
      <Typography className="loading-intro-name">DAIT</Typography>
      <Typography className="loading-intro-caption">DVT AI assistance</Typography>
    </Box>
  )
}
