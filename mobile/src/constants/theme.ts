
/**
 * Jargo look & feel for the worker app.
 * Big text, big targets, strong contrast: many users are new to smartphones
 * and read Dutch slowly.
 */
export const C = {
  navy: '#0B2541',
  navyDeep: '#071A2E',
  navySoft: '#1D4B6D',
  green: '#13A86F',
  greenBright: '#24C787',
  greenSoft: '#DCF8ED',
  greenWash: '#EFFBF6',
  ink: '#13293D',
  muted: '#566A7E',
  line: '#E3E9ED',
  canvas: '#F4F7F6',
  white: '#FFFFFF',
  amber: '#9A6A00',
  amberSoft: '#FFF1CC',
  red: '#C8372D',
  redSoft: '#FFE9E7',
} as const;

export const F = {
  display: 'Manrope_800ExtraBold',
  displayBold: 'Manrope_700Bold',
  body: 'DMSans_400Regular',
  bodyMedium: 'DMSans_500Medium',
  bodyBold: 'DMSans_700Bold',
} as const;

export const S = {
  /** Side padding of every screen. */
  gutter: 20,
  radius: 20,
  radiusSmall: 14,
  /** Minimum height of anything you can tap. */
  tap: 56,
} as const;

export const shadow = {
  shadowColor: '#092137',
  shadowOpacity: 0.08,
  shadowRadius: 14,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
} as const;
