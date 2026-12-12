export interface VariableContext {
  title: string;
  shortTitle?: string;
  series?: string;
  episode: number;
  index: number;
  total: number;
}

/**
 * Splits a YouTube video title into main title and series suffix.
 * Example: "Cài đặt Kong Gateway với Docker | Spring Boot Microservices"
 *  -> shortTitle: "Cài đặt Kong Gateway với Docker"
 *  -> series: "Spring Boot Microservices"
 */
export function splitVideoTitle(rawTitle: string): { shortTitle: string; series: string } {
  const cleaned = rawTitle.trim();
  if (!cleaned) return { shortTitle: '', series: '' };

  const separators = [' | ', '｜', ' — ', ' – '];
  for (const sep of separators) {
    const idx = cleaned.indexOf(sep);
    if (idx > 0) {
      return {
        shortTitle: cleaned.slice(0, idx).trim(),
        series: cleaned.slice(idx + sep.length).trim(),
      };
    }
  }

  // Fallback: pipe without surrounding spaces
  const pipeIdx = cleaned.indexOf('|');
  if (pipeIdx > 0) {
    return {
      shortTitle: cleaned.slice(0, pipeIdx).trim(),
      series: cleaned.slice(pipeIdx + 1).trim(),
    };
  }

  return { shortTitle: cleaned, series: '' };
}

export function resolveTemplateText(template: string, ctx: VariableContext): string {
  const parsed = splitVideoTitle(ctx.title);
  const shortTitle = ctx.shortTitle?.trim() || parsed.shortTitle || ctx.title;
  const series = ctx.series?.trim() ?? parsed.series;
  const ep = Math.max(0, Math.floor(ctx.episode));
  const ep2 = String(ep).padStart(2, '0');

  return template
    .replaceAll('{{title}}', ctx.title)
    .replaceAll('{{shortTitle}}', shortTitle)
    .replaceAll('{{series}}', series)
    .replaceAll('{{ep2}}', ep2)
    .replaceAll('{{ep}}', String(ep))
    .replaceAll('{{index}}', String(ctx.index))
    .replaceAll('{{total}}', String(ctx.total));
}

export const TEMPLATE_VARIABLE_HINTS = [
  { token: '{{shortTitle}}', label: 'Tiêu đề chính (trước dấu |)' },
  { token: '{{title}}', label: 'Tiêu đề đầy đủ' },
  { token: '{{series}}', label: 'Tên series (sau dấu |)' },
  { token: '{{ep2}}', label: 'Số tập 2 chữ số (01, 02...)' },
  { token: '{{ep}}', label: 'Số tập (1, 2...)' },
] as const;
