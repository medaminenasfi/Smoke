export const colorTokens = {
  light: {
    background: '#F6F8F7',
    surface: '#FFFFFF',
    text: '#18231E',
    muted: '#56645D',
    primary: '#246B52',
    focus: '#005FCC',
    border: '#DCE5DF',
    danger: '#B42318',
  },
  dark: {
    background: '#101713',
    surface: '#1B2520',
    text: '#F2F6F3',
    muted: '#B4C0B8',
    primary: '#7CC9A6',
    focus: '#8AB4F8',
    border: '#35433B',
    danger: '#FF8A80',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const typography = {
  title: 30,
  heading: 22,
  body: 16,
  caption: 14,
  eyebrow: 12,
} as const;
