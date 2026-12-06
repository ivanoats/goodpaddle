import { css } from '../../styled-system/css';
import { container } from '../../styled-system/patterns';
export const shell = container({
  maxWidth: '1320px',
  px: 'clamp(1rem, 4vw, 4rem)',
});
export const header = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '4',
  py: '6',
  borderBottomWidth: '1px',
  borderColor: 'border',
});
export const brand = css({
  display: 'inline-flex',
  alignItems: 'center',
  gap: '0.12em',
  whiteSpace: 'nowrap',
  fontSize: 'clamp(1.5rem, 3vw, 2rem)',
  fontWeight: '700',
  textDecoration: 'none',
  color: 'ink',
  letterSpacing: '-0.04em',
});
export const nav = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4',
  alignItems: 'center',
  '& a': { minHeight: '44px', display: 'inline-flex', alignItems: 'center' },
});
export const hero = css({
  display: 'grid',
  gridTemplateColumns: 'minmax(0, 1fr)',
  gap: '6',
  pt: 'clamp(2rem, 5vw, 4rem)',
});
export const eyebrow = css({ color: 'ink.muted', fontSize: 'bodySm' });
export const title = css({
  fontFamily: 'var(--journal-display)',
  fontSize: 'clamp(3rem, 7.5vw, 7rem)',
  lineHeight: '0.98',
  letterSpacing: '-0.055em',
  fontWeight: '400',
  minWidth: '0',
  overflowWrap: 'break-word',
  textWrap: 'balance',
});
export const intro = css({
  color: 'ink.muted',
  fontSize: 'clamp(1rem, 1.7vw, 1.35rem)',
  lineHeight: '1.45',
  maxWidth: '42ch',
});
export const photo = css({
  width: '100%',
  height: { base: '300px', md: '500px' },
  objectFit: 'cover',
  borderRadius: 'lg',
});
export const prose = css({
  maxWidth: '68ch',
  mx: 'auto',
  py: '12',
  fontSize: 'body',
  lineHeight: '1.8',
  overflowWrap: 'anywhere',
  '& > * + *': { mt: '6' },
  '& h2': {
    fontSize: 'displayLg',
    fontWeight: '600',
    lineHeight: '1.2',
    letterSpacing: '-0.03em',
  },
  '& h3': { fontSize: 'displaySm', fontWeight: '600' },
  '& ul': { listStyleType: 'disc', pl: '6' },
  '& ol': { listStyleType: 'decimal', pl: '6' },
  '& blockquote': {
    borderLeftWidth: '3px',
    borderColor: 'accent',
    pl: '6',
    color: 'ink.muted',
  },
  '& pre': { overflowX: 'auto', p: '4', borderRadius: 'sm' },
  '& table': {
    display: 'block',
    overflowX: 'auto',
    borderCollapse: 'collapse',
  },
  '& th, & td': { borderWidth: '1px', borderColor: 'border', p: '2' },
  '& img': { maxWidth: '100%', height: 'auto' },
});
export const footer = css({
  mt: '12',
  py: '8',
  borderTopWidth: '1px',
  borderColor: 'border',
  display: 'flex',
  flexWrap: 'wrap',
  justifyContent: 'space-between',
  gap: '6',
  color: 'ink.muted',
  fontSize: 'bodySm',
});
export const theme = css({
  display: 'flex',
  flexWrap: 'wrap',
  gap: '4',
  '& label': {
    display: 'inline-flex',
    gap: '2',
    alignItems: 'center',
    minHeight: '44px',
    cursor: 'pointer',
  },
});

export const pageHeader = css({
  py: 'clamp(3rem, 8vw, 7rem)',
  borderBottomWidth: '1px',
  borderColor: 'border',
  '& p': { mt: '5' },
});

export const carousel = css({ display: 'block', minWidth: '0' });
export const carouselPhoto = css({
  display: 'block',
  width: '100%',
  height: 'auto',
  aspectRatio: { base: '4 / 3', md: '2.65 / 1' },
  objectPosition: 'center',
  objectFit: 'cover',
  touchAction: 'pan-y pinch-zoom',
  userSelect: 'none',
});
export const carouselControls = css({
  minHeight: '60px',
  pt: '3',
  '& > div:not([hidden])': {
    display: 'flex',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: '4',
  },
  '& button': {
    width: '44px',
    height: '44px',
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: '1px',
    borderColor: 'border',
    borderRadius: 'full',
    background: 'surface.100',
    color: 'ink',
    fontSize: 'displaySm',
    cursor: 'pointer',
    _hover: { background: 'surface.200' },
    _focusVisible: {
      outline: '2px solid',
      outlineColor: 'accent',
      outlineOffset: '3px',
    },
  },
  '& [data-counter]': {
    color: 'ink.muted',
    fontSize: 'bodySm',
    fontVariantNumeric: 'tabular-nums',
  },
});
export const srOnly = css({ srOnly: true });
