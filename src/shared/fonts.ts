import type { FontWeight } from './types';

export interface FontOption {
  family: string;
  label: string;
  hint: string;
  weights: FontWeight[];
}

export const BUNDLED_FONTS: FontOption[] = [
  {
    family: 'Be Vietnam Pro',
    label: 'Be Vietnam Pro',
    hint: 'Hiện đại, sắc nét cho tiếng Việt',
    weights: ['400', '600', '700', '800', '900'],
  },
  {
    family: 'Montserrat',
    label: 'Montserrat',
    hint: 'Tiêu đề đậm, hình khối cân đối',
    weights: ['600', '700', '800', '900'],
  },
  {
    family: 'Oswald',
    label: 'Oswald',
    hint: 'Chữ cao gọn, chuẩn thumbnail YouTube',
    weights: ['500', '600', '700'],
  },
  {
    family: 'Anton',
    label: 'Anton',
    hint: 'Siêu đậm, nổi bật cực mạnh',
    weights: ['400'],
  },
  {
    family: 'Roboto',
    label: 'Roboto',
    hint: 'Font gốc của YouTube, dễ đọc',
    weights: ['400', '500', '700', '900'],
  },
  {
    family: 'JetBrains Mono',
    label: 'JetBrains Mono',
    hint: 'Phong cách lập trình / code',
    weights: ['500', '700', '800'],
  },
];

export async function ensureFontsLoaded(): Promise<void> {
  if (typeof document === 'undefined' || !('fonts' in document)) return;
  try {
    await document.fonts.ready;
    await Promise.allSettled(
      BUNDLED_FONTS.flatMap((font) =>
        font.weights.map((weight) => document.fonts.load(`${weight} 48px "${font.family}"`)),
      ),
    );
  } catch {
    // Non-fatal in non-browser/test environments
  }
}
