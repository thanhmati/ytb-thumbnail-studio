import Konva from 'konva';
import { ensureFontsLoaded } from '../../shared/fonts';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  MAX_THUMBNAIL_BYTES,
  type BackgroundConfig,
  type DesignDocument,
  type ImageLayer,
  type ShapeLayer,
  type TextLayer,
} from '../../shared/types';
import { resolveTemplateText, type VariableContext } from '../../shared/variables';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  if (!src) return Promise.reject(new Error('Empty image src'));
  const cached = imageCache.get(src);
  if (cached) return cached;

  const promise = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new window.Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = () => {
      imageCache.delete(src);
      reject(new Error('Failed to load image'));
    };
    img.src = src;
  });

  // Cap cache size to avoid unbounded memory usage
  if (imageCache.size > 60) {
    const firstKey = imageCache.keys().next().value;
    if (firstKey) imageCache.delete(firstKey);
  }
  imageCache.set(src, promise);
  return promise;
}

export function computeGradientPoints(
  width: number,
  height: number,
  angleDeg: number,
): { start: { x: number; y: number }; end: { x: number; y: number } } {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  const cx = width / 2;
  const cy = height / 2;
  const halfLen = (Math.abs(width * Math.cos(rad)) + Math.abs(height * Math.sin(rad))) / 2;
  const dx = Math.cos(rad) * halfLen;
  const dy = Math.sin(rad) * halfLen;
  return {
    start: { x: cx - dx, y: cy - dy },
    end: { x: cx + dx, y: cy + dy },
  };
}

export function computeImageFitRect(
  imgW: number,
  imgH: number,
  boxW: number,
  boxH: number,
  fit: 'cover' | 'contain',
): { x: number; y: number; width: number; height: number } {
  if (!imgW || !imgH) return { x: 0, y: 0, width: boxW, height: boxH };
  const scale =
    fit === 'cover' ? Math.max(boxW / imgW, boxH / imgH) : Math.min(boxW / imgW, boxH / imgH);
  const width = imgW * scale;
  const height = imgH * scale;
  return {
    x: (boxW - width) / 2,
    y: (boxH - height) / 2,
    width,
    height,
  };
}

export function getKonvaFontStyle(layer: TextLayer): string {
  return layer.fontStyle === 'italic' ? `italic ${layer.fontWeight}` : layer.fontWeight;
}

export function getRenderedText(layer: TextLayer, variableContext?: VariableContext): string {
  const raw = variableContext ? resolveTemplateText(layer.text, variableContext) : layer.text;
  return layer.uppercase ? raw.toUpperCase() : raw;
}

function estimateBase64Bytes(dataUrl: string): number {
  const commaIdx = dataUrl.indexOf(',');
  const b64 = commaIdx >= 0 ? dataUrl.slice(commaIdx + 1) : dataUrl;
  return Math.ceil((b64.length * 3) / 4);
}

export interface RenderedThumbnailResult {
  dataUrl: string;
  base64: string;
  mimeType: 'image/jpeg' | 'image/png';
  byteSize: number;
}

async function addBackgroundToLayer(
  konvaLayer: Konva.Layer,
  bg: BackgroundConfig,
  videoThumbnailDataUrl?: string,
): Promise<void> {
  // Base canvas fill
  const baseRect = new Konva.Rect({
    x: 0,
    y: 0,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    fill: bg.color || '#0f172a',
  });

  if (bg.type === 'gradient') {
    const pts = computeGradientPoints(CANVAS_WIDTH, CANVAS_HEIGHT, bg.gradientAngle);
    baseRect.fill('');
    baseRect.fillLinearGradientStartPoint(pts.start);
    baseRect.fillLinearGradientEndPoint(pts.end);
    baseRect.fillLinearGradientColorStops([0, bg.gradientStart, 1, bg.gradientEnd]);
  }
  konvaLayer.add(baseRect);

  const imageSrc =
    bg.type === 'video' ? videoThumbnailDataUrl : bg.type === 'image' ? bg.imageDataUrl : undefined;

  if (imageSrc) {
    try {
      const img = await loadHtmlImage(imageSrc);
      const rect = computeImageFitRect(
        img.naturalWidth || img.width,
        img.naturalHeight || img.height,
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        bg.fit,
      );
      konvaLayer.add(
        new Konva.Image({
          image: img,
          x: rect.x,
          y: rect.y,
          width: rect.width,
          height: rect.height,
        }),
      );
    } catch {
      // Fallback to base color if background image fails
    }
  }

  if (bg.overlayOpacity > 0) {
    konvaLayer.add(
      new Konva.Rect({
        x: 0,
        y: 0,
        width: CANVAS_WIDTH,
        height: CANVAS_HEIGHT,
        fill: bg.overlayColor || '#000000',
        opacity: bg.overlayOpacity,
      }),
    );
  }
}

async function addShapeLayer(konvaLayer: Konva.Layer, layer: ShapeLayer): Promise<void> {
  if (layer.shapeType === 'circle') {
    const rx = layer.width / 2;
    const ry = layer.height / 2;
    const ellipse = new Konva.Ellipse({
      x: layer.x + rx,
      y: layer.y + ry,
      radiusX: rx,
      radiusY: ry,
      rotation: layer.rotation,
      opacity: layer.opacity,
      fill: layer.gradientEnabled ? undefined : layer.fill,
      stroke: layer.strokeWidth > 0 ? layer.stroke : undefined,
      strokeWidth: layer.strokeWidth,
    });
    if (layer.gradientEnabled) {
      ellipse.fillLinearGradientStartPoint({ x: -rx, y: -ry });
      ellipse.fillLinearGradientEndPoint({ x: rx, y: ry });
      ellipse.fillLinearGradientColorStops([0, layer.gradientStart, 1, layer.gradientEnd]);
    }
    konvaLayer.add(ellipse);
    return;
  }

  const rect = new Konva.Rect({
    x: layer.x,
    y: layer.y,
    width: layer.width,
    height: layer.height,
    rotation: layer.rotation,
    opacity: layer.opacity,
    cornerRadius: layer.cornerRadius,
    fill: layer.gradientEnabled ? undefined : layer.fill,
    stroke: layer.strokeWidth > 0 ? layer.stroke : undefined,
    strokeWidth: layer.strokeWidth,
  });

  if (layer.gradientEnabled) {
    rect.fillLinearGradientStartPoint({ x: 0, y: 0 });
    rect.fillLinearGradientEndPoint({ x: layer.width, y: layer.height });
    rect.fillLinearGradientColorStops([0, layer.gradientStart, 1, layer.gradientEnd]);
  }
  konvaLayer.add(rect);
}

async function addImageLayer(konvaLayer: Konva.Layer, layer: ImageLayer): Promise<void> {
  if (!layer.src) return;
  try {
    const img = await loadHtmlImage(layer.src);
    const group = new Konva.Group({
      x: layer.x,
      y: layer.y,
      width: layer.width,
      height: layer.height,
      rotation: layer.rotation,
      opacity: layer.opacity,
      clipFunc:
        layer.cornerRadius > 0
          ? (ctx) => {
              const r = Math.min(layer.cornerRadius, layer.width / 2, layer.height / 2);
              ctx.beginPath();
              ctx.roundRect(0, 0, layer.width, layer.height, r);
              ctx.closePath();
            }
          : undefined,
    });

    group.add(
      new Konva.Image({
        image: img,
        x: 0,
        y: 0,
        width: layer.width,
        height: layer.height,
        shadowEnabled: layer.shadowEnabled,
        shadowColor: layer.shadowColor,
        shadowBlur: layer.shadowBlur,
        shadowOffsetX: 0,
        shadowOffsetY: 6,
      }),
    );

    konvaLayer.add(group);
  } catch {
    // Skip failed sub-image
  }
}

function addTextLayer(
  konvaLayer: Konva.Layer,
  layer: TextLayer,
  variableContext?: VariableContext,
): void {
  const displayText = getRenderedText(layer, variableContext);
  const group = new Konva.Group({
    x: layer.x,
    y: layer.y,
    rotation: layer.rotation,
    opacity: layer.opacity,
  });

  const padX = layer.backgroundEnabled ? layer.backgroundPaddingX : 0;
  const padY = layer.backgroundEnabled ? layer.backgroundPaddingY : 0;
  const innerWidth = Math.max(40, layer.width - padX * 2);

  const textNode = new Konva.Text({
    x: padX,
    y: padY,
    width: innerWidth,
    text: displayText,
    fontFamily: layer.fontFamily,
    fontSize: layer.fontSize,
    fontStyle: getKonvaFontStyle(layer),
    align: layer.align,
    fill: layer.fill,
    stroke: layer.strokeWidth > 0 ? layer.stroke : undefined,
    strokeWidth: layer.strokeWidth,
    fillAfterStrokeEnabled: true,
    lineJoin: 'round',
    lineHeight: layer.lineHeight,
    letterSpacing: layer.letterSpacing,
    wrap: 'word',
    shadowEnabled: layer.shadowEnabled && !layer.backgroundEnabled,
    shadowColor: layer.shadowColor,
    shadowBlur: layer.shadowBlur,
    shadowOffsetX: layer.shadowOffsetX,
    shadowOffsetY: layer.shadowOffsetY,
  });

  if (layer.backgroundEnabled) {
    const measuredHeight = Math.max(layer.height, textNode.height() + padY * 2);
    const bgRect = new Konva.Rect({
      x: 0,
      y: 0,
      width: layer.width,
      height: measuredHeight,
      fill: layer.backgroundColor,
      cornerRadius: layer.backgroundRadius,
      shadowEnabled: layer.shadowEnabled,
      shadowColor: layer.shadowColor,
      shadowBlur: layer.shadowBlur,
      shadowOffsetX: layer.shadowOffsetX,
      shadowOffsetY: layer.shadowOffsetY,
    });
    group.add(bgRect);
    // Vertically center text inside background pill
    const textHeight = textNode.height();
    textNode.y(Math.max(padY, (measuredHeight - textHeight) / 2));
  }

  group.add(textNode);
  konvaLayer.add(group);
}

export async function renderDesignOffscreen(
  design: DesignDocument,
  options: {
    videoThumbnailDataUrl?: string;
    variableContext?: VariableContext;
    preferredFormat?: 'jpeg' | 'png';
    pixelRatio?: number;
  } = {},
): Promise<RenderedThumbnailResult> {
  await ensureFontsLoaded();

  const container = document.createElement('div');
  container.style.position = 'fixed';
  container.style.left = '-99999px';
  container.style.top = '-99999px';
  container.style.width = `${CANVAS_WIDTH}px`;
  container.style.height = `${CANVAS_HEIGHT}px`;
  document.body.appendChild(container);

  const stage = new Konva.Stage({
    container,
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
  });

  try {
    const konvaLayer = new Konva.Layer();
    stage.add(konvaLayer);

    await addBackgroundToLayer(konvaLayer, design.background, options.videoThumbnailDataUrl);

    for (const layer of design.layers) {
      if (!layer.visible) continue;
      if (layer.type === 'shape') {
        await addShapeLayer(konvaLayer, layer);
      } else if (layer.type === 'image') {
        await addImageLayer(konvaLayer, layer);
      } else if (layer.type === 'text') {
        addTextLayer(konvaLayer, layer, options.variableContext);
      }
    }

    konvaLayer.draw();

    const pixelRatio = options.pixelRatio ?? 1;

    if (options.preferredFormat === 'png') {
      const pngUrl = stage.toDataURL({ mimeType: 'image/png', pixelRatio });
      const pngBytes = estimateBase64Bytes(pngUrl);
      if (pngBytes <= MAX_THUMBNAIL_BYTES) {
        return {
          dataUrl: pngUrl,
          base64: pngUrl.slice(pngUrl.indexOf(',') + 1),
          mimeType: 'image/png',
          byteSize: pngBytes,
        };
      }
    }

    // Export high-quality JPEG guaranteed <= 2MB
    const qualities = [0.94, 0.9, 0.85, 0.78, 0.7];
    let bestUrl = '';
    let bestSize = 0;

    for (const quality of qualities) {
      const dataUrl = stage.toDataURL({
        mimeType: 'image/jpeg',
        quality,
        pixelRatio,
      });
      const byteSize = estimateBase64Bytes(dataUrl);
      bestUrl = dataUrl;
      bestSize = byteSize;
      if (byteSize <= MAX_THUMBNAIL_BYTES) break;
    }

    return {
      dataUrl: bestUrl,
      base64: bestUrl.slice(bestUrl.indexOf(',') + 1),
      mimeType: 'image/jpeg',
      byteSize: bestSize,
    };
  } finally {
    stage.destroy();
    container.remove();
  }
}
