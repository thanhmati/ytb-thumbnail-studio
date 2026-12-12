import React, { useEffect, useRef, useState } from 'react';
import Konva from 'konva';
import {
  Ellipse,
  Group,
  Image as KonvaImage,
  Layer as KonvaLayer,
  Line,
  Rect,
  Stage,
  Text as KonvaText,
  Transformer,
} from 'react-konva';
import { useI18n } from '../../shared/i18n';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type DesignDocument,
  type ImageLayer,
  type Layer,
  type ShapeLayer,
  type TextLayer,
} from '../../shared/types';
import type { VariableContext } from '../../shared/variables';
import {
  computeGradientPoints,
  computeImageFitRect,
  getKonvaFontStyle,
  getRenderedText,
  loadHtmlImage,
} from '../utils/renderCanvas';

interface CanvasStageProps {
  design: DesignDocument;
  videoThumbnailDataUrl?: string;
  variableContext?: VariableContext;
  selectedLayerId: string | null;
  showSafeZone: boolean;
  durationText?: string;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayer: (layerId: string, patch: Partial<Layer>, recordHistory?: boolean) => void;
  onDoubleClickText?: (layerId: string) => void;
}

function useLoadedImage(src?: string): HTMLImageElement | null {
  const [img, setImg] = useState<HTMLImageElement | null>(null);

  useEffect(() => {
    let active = true;
    if (!src) {
      setImg(null);
      return;
    }
    const load = async () => {
      try {
        const loaded = await loadHtmlImage(src);
        if (active) setImg(loaded);
      } catch {
        if (active) setImg(null);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [src]);

  return img;
}

const ImageLayerNode: React.FC<{
  layer: ImageLayer;
  isSelected: boolean;
  onSelect: () => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (node: Konva.Node) => void;
}> = ({ layer, onSelect, onDragMove, onDragEnd, onTransformEnd }) => {
  const img = useLoadedImage(layer.src);
  if (!img) return null;

  return (
    <Group
      id={layer.id}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      opacity={layer.opacity}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={(e) => onTransformEnd(e.target)}
      clipFunc={
        layer.cornerRadius > 0
          ? (ctx) => {
              const r = Math.min(layer.cornerRadius, layer.width / 2, layer.height / 2);
              ctx.beginPath();
              ctx.roundRect(0, 0, layer.width, layer.height, r);
              ctx.closePath();
            }
          : undefined
      }
    >
      <KonvaImage
        image={img}
        x={0}
        y={0}
        width={layer.width}
        height={layer.height}
        shadowEnabled={layer.shadowEnabled}
        shadowColor={layer.shadowColor}
        shadowBlur={layer.shadowBlur}
        shadowOffsetX={0}
        shadowOffsetY={6}
      />
    </Group>
  );
};

const TextLayerNode: React.FC<{
  layer: TextLayer;
  variableContext?: VariableContext;
  onSelect: () => void;
  onDoubleClick?: () => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (node: Konva.Node) => void;
}> = ({
  layer,
  variableContext,
  onSelect,
  onDoubleClick,
  onDragMove,
  onDragEnd,
  onTransformEnd,
}) => {
  const textRef = useRef<Konva.Text | null>(null);
  const [measuredTextHeight, setMeasuredTextHeight] = useState(layer.height);

  const displayText = getRenderedText(layer, variableContext);
  const padX = layer.backgroundEnabled ? layer.backgroundPaddingX : 0;
  const padY = layer.backgroundEnabled ? layer.backgroundPaddingY : 0;
  const innerWidth = Math.max(40, layer.width - padX * 2);

  useEffect(() => {
    if (textRef.current) {
      setMeasuredTextHeight(textRef.current.height());
    }
  }, [
    displayText,
    layer.fontFamily,
    layer.fontSize,
    layer.fontWeight,
    layer.fontStyle,
    layer.lineHeight,
    layer.letterSpacing,
    innerWidth,
  ]);

  const boxHeight = layer.backgroundEnabled
    ? Math.max(layer.height, measuredTextHeight + padY * 2)
    : Math.max(layer.height, measuredTextHeight);

  const textY = layer.backgroundEnabled
    ? Math.max(padY, (boxHeight - measuredTextHeight) / 2)
    : 0;

  return (
    <Group
      id={layer.id}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={boxHeight}
      rotation={layer.rotation}
      opacity={layer.opacity}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDblClick={onDoubleClick}
      onDblTap={onDoubleClick}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={(e) => onTransformEnd(e.target)}
    >
      {/* Invisible hit target when no background pill is set */}
      {!layer.backgroundEnabled && (
        <Rect x={0} y={0} width={layer.width} height={boxHeight} fill="rgba(0,0,0,0.001)" />
      )}
      {layer.backgroundEnabled && (
        <Rect
          x={0}
          y={0}
          width={layer.width}
          height={boxHeight}
          fill={layer.backgroundColor}
          cornerRadius={layer.backgroundRadius}
          shadowEnabled={layer.shadowEnabled}
          shadowColor={layer.shadowColor}
          shadowBlur={layer.shadowBlur}
          shadowOffsetX={layer.shadowOffsetX}
          shadowOffsetY={layer.shadowOffsetY}
        />
      )}
      <KonvaText
        ref={textRef}
        x={padX}
        y={textY}
        width={innerWidth}
        text={displayText}
        fontFamily={layer.fontFamily}
        fontSize={layer.fontSize}
        fontStyle={getKonvaFontStyle(layer)}
        align={layer.align}
        fill={layer.fill}
        stroke={layer.strokeWidth > 0 ? layer.stroke : undefined}
        strokeWidth={layer.strokeWidth}
        fillAfterStrokeEnabled
        lineJoin="round"
        lineHeight={layer.lineHeight}
        letterSpacing={layer.letterSpacing}
        wrap="word"
        shadowEnabled={layer.shadowEnabled && !layer.backgroundEnabled}
        shadowColor={layer.shadowColor}
        shadowBlur={layer.shadowBlur}
        shadowOffsetX={layer.shadowOffsetX}
        shadowOffsetY={layer.shadowOffsetY}
      />
    </Group>
  );
};

const ShapeLayerNode: React.FC<{
  layer: ShapeLayer;
  onSelect: () => void;
  onDragMove: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) => void;
  onTransformEnd: (node: Konva.Node) => void;
}> = ({ layer, onSelect, onDragMove, onDragEnd, onTransformEnd }) => {
  if (layer.shapeType === 'circle') {
    const rx = layer.width / 2;
    const ry = layer.height / 2;
    return (
      <Ellipse
        id={layer.id}
        x={layer.x + rx}
        y={layer.y + ry}
        radiusX={rx}
        radiusY={ry}
        rotation={layer.rotation}
        opacity={layer.opacity}
        fill={layer.gradientEnabled ? undefined : layer.fill}
        fillLinearGradientStartPoint={layer.gradientEnabled ? { x: -rx, y: -ry } : undefined}
        fillLinearGradientEndPoint={layer.gradientEnabled ? { x: rx, y: ry } : undefined}
        fillLinearGradientColorStops={
          layer.gradientEnabled ? [0, layer.gradientStart, 1, layer.gradientEnd] : undefined
        }
        stroke={layer.strokeWidth > 0 ? layer.stroke : undefined}
        strokeWidth={layer.strokeWidth}
        draggable={!layer.locked}
        onClick={onSelect}
        onTap={onSelect}
        onDragMove={onDragMove}
        onDragEnd={onDragEnd}
        onTransformEnd={(e) => onTransformEnd(e.target)}
      />
    );
  }

  return (
    <Rect
      id={layer.id}
      x={layer.x}
      y={layer.y}
      width={layer.width}
      height={layer.height}
      rotation={layer.rotation}
      opacity={layer.opacity}
      cornerRadius={layer.cornerRadius}
      fill={layer.gradientEnabled ? undefined : layer.fill}
      fillLinearGradientStartPoint={layer.gradientEnabled ? { x: 0, y: 0 } : undefined}
      fillLinearGradientEndPoint={
        layer.gradientEnabled ? { x: layer.width, y: layer.height } : undefined
      }
      fillLinearGradientColorStops={
        layer.gradientEnabled ? [0, layer.gradientStart, 1, layer.gradientEnd] : undefined
      }
      stroke={layer.strokeWidth > 0 ? layer.stroke : undefined}
      strokeWidth={layer.strokeWidth}
      draggable={!layer.locked}
      onClick={onSelect}
      onTap={onSelect}
      onDragMove={onDragMove}
      onDragEnd={onDragEnd}
      onTransformEnd={(e) => onTransformEnd(e.target)}
    />
  );
};

export const CanvasStage: React.FC<CanvasStageProps> = ({
  design,
  videoThumbnailDataUrl,
  variableContext,
  selectedLayerId,
  showSafeZone,
  durationText = '12:34',
  onSelectLayer,
  onUpdateLayer,
  onDoubleClickText,
}) => {
  const { t } = useI18n();
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<Konva.Stage | null>(null);
  const transformerRef = useRef<Konva.Transformer | null>(null);
  const [scale, setScale] = useState(0.55);
  const [guides, setGuides] = useState<{ v: number | null; h: number | null }>({
    v: null,
    h: null,
  });

  // Redraw Konva stage once bundled fonts finish loading so text metrics are exact
  useEffect(() => {
    let active = true;
    const waitForFonts = async () => {
      if (typeof document === 'undefined' || !('fonts' in document)) return;
      await document.fonts.ready;
      if (active && stageRef.current) {
        stageRef.current.batchDraw();
      }
    };
    void waitForFonts();
    return () => {
      active = false;
    };
  }, []);

  const bgSrc =
    design.background.type === 'video'
      ? videoThumbnailDataUrl
      : design.background.type === 'image'
        ? design.background.imageDataUrl
        : undefined;
  const bgImg = useLoadedImage(bgSrc);

  // Responsive fit to container
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const recalc = () => {
      const rect = el.getBoundingClientRect();
      const pad = 24;
      const availW = Math.max(320, rect.width - pad);
      const availH = Math.max(180, rect.height - pad);
      const nextScale = Math.min(availW / CANVAS_WIDTH, availH / CANVAS_HEIGHT, 1);
      setScale(nextScale);
    };

    recalc();
    const ro = new ResizeObserver(recalc);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Attach Transformer to currently selected unlocked visible layer
  useEffect(() => {
    const tr = transformerRef.current;
    const stage = stageRef.current;
    if (!tr || !stage) return;

    const layer = design.layers.find((l) => l.id === selectedLayerId);
    if (!layer || !layer.visible || layer.locked) {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
      return;
    }

    const node = stage.findOne(`#${CSS.escape(layer.id)}`);
    if (node) {
      tr.nodes([node]);
      tr.getLayer()?.batchDraw();
    } else {
      tr.nodes([]);
      tr.getLayer()?.batchDraw();
    }
  }, [selectedLayerId, design.layers]);

  const handleStageMouseDown = (e: Konva.KonvaEventObject<MouseEvent | TouchEvent>) => {
    const clickedOnEmpty =
      e.target === e.target.getStage() || e.target.name() === 'canvas-bg-hit';
    if (clickedOnEmpty) {
      onSelectLayer(null);
    }
  };

  const snapDrag = (layer: Layer, e: Konva.KonvaEventObject<DragEvent>) => {
    const node = e.target;
    const threshold = 10;
    let vGuide: number | null = null;
    let hGuide: number | null = null;

    if (layer.type === 'shape' && layer.shapeType === 'circle') {
      const cx = node.x();
      const cy = node.y();
      if (Math.abs(cx - CANVAS_WIDTH / 2) < threshold) {
        node.x(CANVAS_WIDTH / 2);
        vGuide = CANVAS_WIDTH / 2;
      }
      if (Math.abs(cy - CANVAS_HEIGHT / 2) < threshold) {
        node.y(CANVAS_HEIGHT / 2);
        hGuide = CANVAS_HEIGHT / 2;
      }
    } else {
      const centerX = node.x() + layer.width / 2;
      const centerY = node.y() + layer.height / 2;
      if (Math.abs(centerX - CANVAS_WIDTH / 2) < threshold) {
        node.x(CANVAS_WIDTH / 2 - layer.width / 2);
        vGuide = CANVAS_WIDTH / 2;
      } else if (Math.abs(node.x() - 56) < threshold) {
        node.x(56);
        vGuide = 56;
      }
      if (Math.abs(centerY - CANVAS_HEIGHT / 2) < threshold) {
        node.y(CANVAS_HEIGHT / 2 - layer.height / 2);
        hGuide = CANVAS_HEIGHT / 2;
      } else if (Math.abs(node.y() - 52) < threshold) {
        node.y(52);
        hGuide = 52;
      }
    }

    setGuides({ v: vGuide, h: hGuide });
  };

  const handleDragEnd = (layer: Layer, e: Konva.KonvaEventObject<DragEvent>) => {
    setGuides({ v: null, h: null });
    const node = e.target;
    if (layer.type === 'shape' && layer.shapeType === 'circle') {
      onUpdateLayer(layer.id, {
        x: Math.round(node.x() - layer.width / 2),
        y: Math.round(node.y() - layer.height / 2),
      });
    } else {
      onUpdateLayer(layer.id, {
        x: Math.round(node.x()),
        y: Math.round(node.y()),
      });
    }
  };

  const handleTransformEnd = (layer: Layer, node: Konva.Node) => {
    const scaleX = node.scaleX();
    const scaleY = node.scaleY();
    node.scaleX(1);
    node.scaleY(1);

    if (layer.type === 'shape' && layer.shapeType === 'circle') {
      const nextW = Math.max(24, Math.round(layer.width * scaleX));
      const nextH = Math.max(24, Math.round(layer.height * scaleY));
      onUpdateLayer(layer.id, {
        x: Math.round(node.x() - nextW / 2),
        y: Math.round(node.y() - nextH / 2),
        width: nextW,
        height: nextH,
        rotation: Math.round(node.rotation()),
      });
      return;
    }

    const nextW = Math.max(40, Math.round(layer.width * scaleX));
    const nextH = Math.max(30, Math.round(layer.height * scaleY));
    onUpdateLayer(layer.id, {
      x: Math.round(node.x()),
      y: Math.round(node.y()),
      width: nextW,
      height: nextH,
      rotation: Math.round(node.rotation()),
    });
  };

  const bgGradient = computeGradientPoints(
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    design.background.gradientAngle,
  );
  const bgFitRect = bgImg
    ? computeImageFitRect(
        bgImg.naturalWidth || bgImg.width,
        bgImg.naturalHeight || bgImg.height,
        CANVAS_WIDTH,
        CANVAS_HEIGHT,
        design.background.fit,
      )
    : null;

  return (
    <div
      ref={wrapperRef}
      className="relative flex-1 min-h-[260px] flex items-center justify-center overflow-hidden bg-[#0b0b0d] select-none p-3"
    >
      <div
        className="relative rounded-xl overflow-hidden shadow-2xl ring-1 ring-white/15 checker-bg"
        style={{
          width: Math.round(CANVAS_WIDTH * scale),
          height: Math.round(CANVAS_HEIGHT * scale),
        }}
      >
        <Stage
          ref={stageRef}
          width={Math.round(CANVAS_WIDTH * scale)}
          height={Math.round(CANVAS_HEIGHT * scale)}
          scaleX={scale}
          scaleY={scale}
          onMouseDown={handleStageMouseDown}
          onTouchStart={handleStageMouseDown}
        >
          {/* Background Layer */}
          <KonvaLayer>
            <Rect
              name="canvas-bg-hit"
              x={0}
              y={0}
              width={CANVAS_WIDTH}
              height={CANVAS_HEIGHT}
              fill={design.background.type === 'gradient' ? undefined : design.background.color}
              fillLinearGradientStartPoint={
                design.background.type === 'gradient' ? bgGradient.start : undefined
              }
              fillLinearGradientEndPoint={
                design.background.type === 'gradient' ? bgGradient.end : undefined
              }
              fillLinearGradientColorStops={
                design.background.type === 'gradient'
                  ? [0, design.background.gradientStart, 1, design.background.gradientEnd]
                  : undefined
              }
            />

            {bgImg && bgFitRect && (
              <KonvaImage
                name="canvas-bg-hit"
                image={bgImg}
                x={bgFitRect.x}
                y={bgFitRect.y}
                width={bgFitRect.width}
                height={bgFitRect.height}
              />
            )}

            {design.background.overlayOpacity > 0 && (
              <Rect
                name="canvas-bg-hit"
                x={0}
                y={0}
                width={CANVAS_WIDTH}
                height={CANVAS_HEIGHT}
                fill={design.background.overlayColor}
                opacity={design.background.overlayOpacity}
              />
            )}
          </KonvaLayer>

          {/* User Layers */}
          <KonvaLayer>
            {design.layers.map((layer) => {
              if (!layer.visible) return null;
              if (layer.type === 'shape') {
                return (
                  <ShapeLayerNode
                    key={layer.id}
                    layer={layer}
                    onSelect={() => onSelectLayer(layer.id)}
                    onDragMove={(e) => snapDrag(layer, e)}
                    onDragEnd={(e) => handleDragEnd(layer, e)}
                    onTransformEnd={(node) => handleTransformEnd(layer, node)}
                  />
                );
              }
              if (layer.type === 'image') {
                return (
                  <ImageLayerNode
                    key={layer.id}
                    layer={layer}
                    isSelected={selectedLayerId === layer.id}
                    onSelect={() => onSelectLayer(layer.id)}
                    onDragMove={(e) => snapDrag(layer, e)}
                    onDragEnd={(e) => handleDragEnd(layer, e)}
                    onTransformEnd={(node) => handleTransformEnd(layer, node)}
                  />
                );
              }
              return (
                <TextLayerNode
                  key={layer.id}
                  layer={layer}
                  variableContext={variableContext}
                  onSelect={() => onSelectLayer(layer.id)}
                  onDoubleClick={() => onDoubleClickText?.(layer.id)}
                  onDragMove={(e) => snapDrag(layer, e)}
                  onDragEnd={(e) => handleDragEnd(layer, e)}
                  onTransformEnd={(node) => handleTransformEnd(layer, node)}
                />
              );
            })}

            {/* Snap guidelines */}
            {guides.v !== null && (
              <Line
                points={[guides.v, 0, guides.v, CANVAS_HEIGHT]}
                stroke="#38bdf8"
                strokeWidth={2}
                dash={[8, 6]}
                listening={false}
              />
            )}
            {guides.h !== null && (
              <Line
                points={[0, guides.h, CANVAS_WIDTH, guides.h]}
                stroke="#38bdf8"
                strokeWidth={2}
                dash={[8, 6]}
                listening={false}
              />
            )}

            <Transformer
              ref={transformerRef}
              rotateEnabled
              borderStroke="#38bdf8"
              borderStrokeWidth={2}
              anchorStroke="#38bdf8"
              anchorFill="#0f172a"
              anchorSize={12}
              anchorCornerRadius={3}
              keepRatio={false}
              boundBoxFunc={(oldBox, newBox) => {
                if (newBox.width < 24 || newBox.height < 24) return oldBox;
                return newBox;
              }}
            />
          </KonvaLayer>

          {/* YouTube Safe-Zone Overlay (non-interactive, excluded from export) */}
          {showSafeZone && (
            <KonvaLayer listening={false}>
              {/* Outer 4% safe margin */}
              <Rect
                x={48}
                y={36}
                width={CANVAS_WIDTH - 96}
                height={CANVAS_HEIGHT - 72}
                stroke="rgba(255,255,255,0.28)"
                strokeWidth={2}
                dash={[10, 8]}
              />
              {/* Bottom-right YouTube duration timestamp danger zone */}
              <Rect
                x={CANVAS_WIDTH - 216}
                y={CANVAS_HEIGHT - 96}
                width={192}
                height={72}
                cornerRadius={12}
                fill="rgba(239, 68, 68, 0.25)"
                stroke="#f87171"
                strokeWidth={3}
                dash={[8, 6]}
              />
              <Rect
                x={CANVAS_WIDTH - 168}
                y={CANVAS_HEIGHT - 84}
                width={132}
                height={48}
                cornerRadius={8}
                fill="rgba(0, 0, 0, 0.85)"
              />
              <KonvaText
                x={CANVAS_WIDTH - 168}
                y={CANVAS_HEIGHT - 72}
                width={132}
                align="center"
                text={durationText || '12:34'}
                fontFamily="Roboto"
                fontSize={28}
                fontStyle="700"
                fill="#ffffff"
              />
              <KonvaText
                x={CANVAS_WIDTH - 468}
                y={CANVAS_HEIGHT - 128}
                width={420}
                align="right"
                text={t('safeZoneWarning')}
                fontFamily="Roboto, system-ui, sans-serif"
                fontSize={18}
                fontStyle="700"
                fill="#fca5a5"
              />
            </KonvaLayer>
          )}
        </Stage>
      </div>

      {/* Resolution indicator pill */}
      <div className="pointer-events-none absolute bottom-2 left-3 text-[11px] text-zinc-400 bg-zinc-900/80 px-2.5 py-1 rounded-full border border-white/10">
        1280 × 720 (16:9) • Zoom {Math.round(scale * 100)}%
      </div>
    </div>
  );
};
