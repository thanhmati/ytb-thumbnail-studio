import type { DesignDocument } from './types';

export function createDefaultDesign(): DesignDocument {
  return {
    background: {
      type: 'video',
      color: '#0f172a',
      gradientStart: '#0f172a',
      gradientEnd: '#1e1b4b',
      gradientAngle: 135,
      overlayColor: '#000000',
      overlayOpacity: 0,
      fit: 'cover',
    },
    layers: [],
  };
}
