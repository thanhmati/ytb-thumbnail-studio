import { describe, expect, it } from 'vitest';
import { resolveTemplateText, splitVideoTitle } from './variables';
import { createDefaultDesign } from './starterTemplates';

describe('splitVideoTitle', () => {
  it('splits standard YouTube series titles using pipe separator', () => {
    const res = splitVideoTitle('Cài đặt Kong Gateway với Docker | Spring Boot Microservices');
    expect(res.shortTitle).toBe('Cài đặt Kong Gateway với Docker');
    expect(res.series).toBe('Spring Boot Microservices');
  });

  it('handles titles without separator gracefully', () => {
    const res = splitVideoTitle('Cách Nâng Cấp Gemini Pro 3 Tháng Miễn Phí Mới Nhất 2026');
    expect(res.shortTitle).toBe('Cách Nâng Cấp Gemini Pro 3 Tháng Miễn Phí Mới Nhất 2026');
    expect(res.series).toBe('');
  });
});

describe('resolveTemplateText', () => {
  it('replaces dynamic variables accurately including zero-padded episode numbers', () => {
    const output = resolveTemplateText('TẬP {{ep2}} (#{{ep}}) - {{shortTitle}} [{{series}}]', {
      title: 'Circuit Breaker với Resilience4j | Spring Boot Microservices',
      episode: 4,
      index: 4,
      total: 12,
    });
    expect(output).toBe('TẬP 04 (#4) - Circuit Breaker với Resilience4j [Spring Boot Microservices]');
  });

  it('respects custom shortTitle overrides', () => {
    const output = resolveTemplateText('{{shortTitle}} - Bài {{ep2}}', {
      title: 'Distributed tracing service với Zipkin và Sleuth | Spring Boot Microservices',
      shortTitle: 'Distributed Tracing với Zipkin',
      episode: 12,
      index: 1,
      total: 5,
    });
    expect(output).toBe('Distributed Tracing với Zipkin - Bài 12');
  });
});

describe('createDefaultDesign', () => {
  it('returns a clean default design with original video thumbnail and no layers', () => {
    const def = createDefaultDesign();
    expect(def.background.type).toBe('video');
    expect(def.background.overlayOpacity).toBe(0);
    expect(def.layers).toEqual([]);
  });
});
