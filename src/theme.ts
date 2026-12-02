export const theme = {
  colors: {
    bg: '#0C0B0E', // preto-tinta, nunca #000
    surface: '#16141A',
    surfaceHi: '#25222B',
    line: '#2B2731',
    lineStrong: '#3A3542',
    text: '#F4F2F6', // branco-neve, nunca #FFF
    muted: '#9A93A3',
    violet: '#A57CFF', // única cor de ação
    violetDeep: '#4B2A9E',
    violetGlow: 'rgba(165,124,255,0.22)',
    danger: '#E5626A',
    scrim: 'rgba(12,11,14,0.66)',
    surfaceGlass: 'rgba(22,20,26,0.78)',
    barGlass: 'rgba(24,22,28,0.94)',
    headerGlass: 'rgba(12,11,14,0.97)',
  },
  fonts: { display: 'InstrumentSerif_400Regular', body: 'Manrope_400Regular', medium: 'Manrope_500Medium', bold: 'Manrope_700Bold' },
  radius: { card: 20, button: 14, slot: 14 },
  space: { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, section: 40 },
  touch: 48,
} as const;
