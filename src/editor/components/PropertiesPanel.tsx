import React, { useRef } from 'react';
import {
  AlignCenter,
  AlignHorizontalJustifyCenter,
  AlignLeft,
  AlignRight,
  AlignVerticalJustifyCenter,
  Palette,
  Sparkles,
  Upload,
} from 'lucide-react';
import { BUNDLED_FONTS } from '../../shared/fonts';
import { useI18n, type TranslationKey } from '../../shared/i18n';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  type BackgroundConfig,
  type BackgroundType,
  type FontWeight,
  type ImageLayer,
  type Layer,
  type ShapeLayer,
  type TextLayer,
} from '../../shared/types';
import { TEMPLATE_VARIABLE_HINTS } from '../../shared/variables';

interface PropertiesPanelProps {
  background: BackgroundConfig;
  selectedLayer: Layer | null;
  textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
  onUpdateBackground: (patch: Partial<BackgroundConfig>) => void;
  onUploadBackgroundFile: (file: File) => void;
  onUpdateLayer: (layerId: string, patch: Partial<Layer>, recordHistory?: boolean) => void;
  onReplaceImageLayerFile: (layerId: string, file: File) => void;
}

const COLOR_SWATCHES = [
  '#ffffff',
  '#facc15',
  '#fb923c',
  '#ef4444',
  '#34d399',
  '#38bdf8',
  '#a78bfa',
  '#09090b',
];

const GRADIENT_PRESETS = [
  { label: 'Emerald Tech', start: '#0b1120', end: '#064e3b', angle: 135 },
  { label: 'Crimson Nest', start: '#180912', end: '#4c0519', angle: 130 },
  { label: 'Indigo Code', start: '#0f172a', end: '#312e81', angle: 135 },
  { label: 'Slate Carbon', start: '#18181b', end: '#09090b', angle: 180 },
  { label: 'Ocean Cyan', start: '#082f49', end: '#134e4a', angle: 120 },
];

const TEXT_QUICK_STYLES: Array<{ labelKey: TranslationKey; patch: Partial<TextLayer> }> = [
  {
    labelKey: 'styleWhiteStroke',
    patch: {
      fill: '#ffffff',
      stroke: '#000000',
      strokeWidth: 10,
      backgroundEnabled: false,
      shadowEnabled: true,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowBlur: 18,
    },
  },
  {
    labelKey: 'styleYellowCtr',
    patch: {
      fill: '#facc15',
      stroke: '#000000',
      strokeWidth: 12,
      backgroundEnabled: false,
      shadowEnabled: true,
      shadowColor: 'rgba(0,0,0,0.9)',
      shadowBlur: 20,
    },
  },
  {
    labelKey: 'styleYellowBadge',
    patch: {
      fill: '#0f172a',
      strokeWidth: 0,
      backgroundEnabled: true,
      backgroundColor: '#facc15',
      backgroundRadius: 16,
      backgroundPaddingX: 22,
      backgroundPaddingY: 12,
    },
  },
  {
    labelKey: 'styleRedBadge',
    patch: {
      fill: '#ffffff',
      strokeWidth: 0,
      backgroundEnabled: true,
      backgroundColor: '#dc2626',
      backgroundRadius: 14,
      backgroundPaddingX: 22,
      backgroundPaddingY: 12,
    },
  },
];

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  background,
  selectedLayer,
  textAreaRef,
  onUpdateBackground,
  onUploadBackgroundFile,
  onUpdateLayer,
  onReplaceImageLayerFile,
}) => {
  const { t } = useI18n();
  const bgFileRef = useRef<HTMLInputElement | null>(null);
  const imgFileRef = useRef<HTMLInputElement | null>(null);

  if (!selectedLayer) {
    const bgTabs: Array<{ id: BackgroundType; label: string }> = [
      { id: 'video', label: t('bgTypeVideo') },
      { id: 'image', label: t('bgTypeImage') },
      { id: 'gradient', label: t('bgTypeGradient') },
      { id: 'solid', label: t('bgTypeSolid') },
    ];

    return (
      <aside className="w-[300px] shrink-0 border-l border-zinc-800 bg-[#141417] overflow-y-auto p-3.5 space-y-4">
        <div className="flex items-center gap-2 pb-2 border-b border-zinc-800">
          <Palette className="w-4 h-4 text-red-400" />
          <h2 className="text-sm font-semibold">{t('bgPropertiesTitle')}</h2>
        </div>

        <div>
          <label className="block text-xs text-zinc-400 mb-1.5">{t('bgSourceLabel')}</label>
          <div className="grid grid-cols-2 gap-1.5">
            {bgTabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => onUpdateBackground({ type: tab.id })}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition cursor-pointer ${
                  background.type === tab.id
                    ? 'bg-red-500/20 border-red-500/60 text-white'
                    : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {background.type === 'image' && (
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => bgFileRef.current?.click()}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white border border-white/10 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              {t('chooseBgImage')}
            </button>
            <input
              ref={bgFileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) onUploadBackgroundFile(f);
                e.target.value = '';
              }}
            />
          </div>
        )}

        {(background.type === 'video' || background.type === 'image') && (
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t('bgFitLabel')}</label>
            <div className="grid grid-cols-2 gap-1.5">
              {(['cover', 'contain'] as const).map((fit) => (
                <button
                  key={fit}
                  type="button"
                  onClick={() => onUpdateBackground({ fit })}
                  className={`py-1.5 rounded-lg text-xs border cursor-pointer ${
                    background.fit === fit
                      ? 'bg-zinc-800 border-zinc-600 text-white'
                      : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                  }`}
                >
                  {fit === 'cover' ? t('bgFitCover') : t('bgFitContain')}
                </button>
              ))}
            </div>
          </div>
        )}

        {background.type === 'solid' && (
          <div>
            <label className="block text-xs text-zinc-400 mb-1.5">{t('bgColorLabel')}</label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={background.color}
                onChange={(e) => onUpdateBackground({ color: e.target.value })}
                className="w-10 h-9 rounded cursor-pointer bg-transparent border border-zinc-700"
              />
              <input
                type="text"
                value={background.color}
                onChange={(e) => onUpdateBackground({ color: e.target.value })}
                className="flex-1 bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-mono"
              />
            </div>
          </div>
        )}

        {background.type === 'gradient' && (
          <div className="space-y-3">
            <div>
              <label className="block text-xs text-zinc-400 mb-1.5">
                {t('gradientPresetsLabel')}
              </label>
              <div className="grid grid-cols-5 gap-1.5">
                {GRADIENT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    title={preset.label}
                    onClick={() =>
                      onUpdateBackground({
                        gradientStart: preset.start,
                        gradientEnd: preset.end,
                        gradientAngle: preset.angle,
                      })
                    }
                    className="h-8 rounded-md border border-white/15 cursor-pointer"
                    style={{
                      background: `linear-gradient(${preset.angle}deg, ${preset.start}, ${preset.end})`,
                    }}
                  />
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">{t('gradientStart')}</label>
                <input
                  type="color"
                  value={background.gradientStart}
                  onChange={(e) => onUpdateBackground({ gradientStart: e.target.value })}
                  className="w-full h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
                />
              </div>
              <div>
                <label className="block text-[11px] text-zinc-400 mb-1">{t('gradientEnd')}</label>
                <input
                  type="color"
                  value={background.gradientEnd}
                  onChange={(e) => onUpdateBackground({ gradientEnd: e.target.value })}
                  className="w-full h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
                />
              </div>
            </div>
            <div>
              <div className="flex justify-between text-xs text-zinc-400 mb-1">
                <span>{t('gradientAngle')}</span>
                <span>{background.gradientAngle}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={background.gradientAngle}
                onChange={(e) => onUpdateBackground({ gradientAngle: Number(e.target.value) })}
                className="w-full"
              />
            </div>
          </div>
        )}

        {/* Overlay tint */}
        <div className="pt-3 border-t border-zinc-800 space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-medium text-zinc-300">{t('darkOverlayLabel')}</label>
            <span className="text-xs text-zinc-400">
              {Math.round(background.overlayOpacity * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={85}
            value={Math.round(background.overlayOpacity * 100)}
            onChange={(e) => onUpdateBackground({ overlayOpacity: Number(e.target.value) / 100 })}
            className="w-full"
          />
          <div className="flex items-center gap-2">
            <span className="text-xs text-zinc-400">{t('overlayColorLabel')}</span>
            <input
              type="color"
              value={background.overlayColor}
              onChange={(e) => onUpdateBackground({ overlayColor: e.target.value })}
              className="w-8 h-7 rounded bg-transparent border border-zinc-700 cursor-pointer"
            />
          </div>
        </div>
      </aside>
    );
  }

  const update = (patch: Partial<Layer>, recordHistory = true) =>
    onUpdateLayer(selectedLayer.id, patch, recordHistory);

  const centerHorizontal = () =>
    update({ x: Math.round((CANVAS_WIDTH - selectedLayer.width) / 2) });
  const centerVertical = () =>
    update({ y: Math.round((CANVAS_HEIGHT - selectedLayer.height) / 2) });

  return (
    <aside className="w-[300px] shrink-0 border-l border-zinc-800 bg-[#141417] overflow-y-auto p-3.5 space-y-4">
      <div className="pb-2 border-b border-zinc-800 space-y-2">
        <label className="block text-[11px] text-zinc-400">{t('layerNameLabel')}</label>
        <input
          type="text"
          value={selectedLayer.name}
          onChange={(e) => update({ name: e.target.value }, false)}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
        />
      </div>

      {selectedLayer.type === 'text' && (
        <TextInspector
          layer={selectedLayer}
          textAreaRef={textAreaRef}
          onUpdate={(patch, rec) => update(patch, rec)}
        />
      )}

      {selectedLayer.type === 'shape' && (
        <ShapeInspector layer={selectedLayer} onUpdate={(patch, rec) => update(patch, rec)} />
      )}

      {selectedLayer.type === 'image' && (
        <div className="space-y-3">
          <button
            type="button"
            onClick={() => imgFileRef.current?.click()}
            className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            {t('replaceImageBtn')}
          </button>
          <input
            ref={imgFileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onReplaceImageLayerFile(selectedLayer.id, f);
              e.target.value = '';
            }}
          />

          <div>
            <div className="flex justify-between text-xs text-zinc-400 mb-1">
              <span>{t('borderRadiusLabel')}</span>
              <span>{(selectedLayer as ImageLayer).cornerRadius}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={120}
              value={(selectedLayer as ImageLayer).cornerRadius}
              onChange={(e) => update({ cornerRadius: Number(e.target.value) })}
              className="w-full"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={(selectedLayer as ImageLayer).shadowEnabled}
              onChange={(e) => update({ shadowEnabled: e.target.checked })}
            />
            {t('shadowLabel')}
          </label>
        </div>
      )}

      {/* Transform & alignment */}
      <div className="pt-3 border-t border-zinc-800 space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-zinc-400">{t('positionSizeLabel')}</span>
          <div className="flex gap-1">
            <button
              type="button"
              title={t('centerH')}
              onClick={centerHorizontal}
              className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            >
              <AlignHorizontalJustifyCenter className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              title={t('centerV')}
              onClick={centerVertical}
              className="p-1.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 cursor-pointer"
            >
              <AlignVerticalJustifyCenter className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 text-xs">
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-500">X</span>
            <input
              type="number"
              value={Math.round(selectedLayer.x)}
              onChange={(e) => update({ x: Number(e.target.value) })}
              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-500">Y</span>
            <input
              type="number"
              value={Math.round(selectedLayer.y)}
              onChange={(e) => update({ y: Number(e.target.value) })}
              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-500">{t('widthShort')}</span>
            <input
              type="number"
              min={24}
              value={Math.round(selectedLayer.width)}
              onChange={(e) => update({ width: Math.max(24, Number(e.target.value)) })}
              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono"
            />
          </label>
          <label className="space-y-1">
            <span className="text-[11px] text-zinc-500">{t('heightShort')}</span>
            <input
              type="number"
              min={24}
              value={Math.round(selectedLayer.height)}
              onChange={(e) => update({ height: Math.max(24, Number(e.target.value)) })}
              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2 py-1 font-mono"
            />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
              <span>{t('rotationLabel')}</span>
              <span>{Math.round(selectedLayer.rotation)}°</span>
            </div>
            <input
              type="range"
              min={-45}
              max={45}
              value={Math.round(selectedLayer.rotation)}
              onChange={(e) => update({ rotation: Number(e.target.value) })}
              className="w-full"
            />
          </div>
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
              <span>{t('opacityLabel')}</span>
              <span>{Math.round(selectedLayer.opacity * 100)}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round(selectedLayer.opacity * 100)}
              onChange={(e) => update({ opacity: Number(e.target.value) / 100 })}
              className="w-full"
            />
          </div>
        </div>
      </div>
    </aside>
  );
};

const TextInspector: React.FC<{
  layer: TextLayer;
  textAreaRef?: React.RefObject<HTMLTextAreaElement | null>;
  onUpdate: (patch: Partial<TextLayer>, recordHistory?: boolean) => void;
}> = ({ layer, textAreaRef, onUpdate }) => {
  const { t } = useI18n();
  const activeFont = BUNDLED_FONTS.find((f) => f.family === layer.fontFamily) ?? BUNDLED_FONTS[0];

  const insertToken = (token: string) => {
    onUpdate({ text: layer.text ? `${layer.text} ${token}` : token });
  };

  return (
    <div className="space-y-3.5">
      <div>
        <label className="block text-xs text-zinc-400 mb-1">{t('textContentLabel')}</label>
        <textarea
          ref={textAreaRef}
          rows={3}
          value={layer.text}
          onChange={(e) => onUpdate({ text: e.target.value })}
          placeholder={t('textContentPlaceholder')}
          className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-red-500"
        />
        <div className="mt-1.5 flex flex-wrap gap-1">
          {TEMPLATE_VARIABLE_HINTS.slice(0, 4).map((item) => (
            <button
              key={item.token}
              type="button"
              title={item.label}
              onClick={() => insertToken(item.token)}
              className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] font-mono text-amber-300 cursor-pointer border border-white/5"
            >
              +{item.token}
            </button>
          ))}
        </div>
      </div>

      <div>
        <div className="text-[11px] text-zinc-400 mb-1.5 flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-amber-400" />
          {t('quickTextStyles')}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {TEXT_QUICK_STYLES.map((preset) => (
            <button
              key={preset.labelKey}
              type="button"
              onClick={() => onUpdate(preset.patch)}
              className="px-2 py-1.5 rounded-md bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-200 cursor-pointer"
            >
              {t(preset.labelKey)}
            </button>
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <div>
          <label className="block text-[11px] text-zinc-400 mb-1">{t('fontFamilyLabel')}</label>
          <select
            value={layer.fontFamily}
            onChange={(e) => {
              const nextFont = BUNDLED_FONTS.find((f) => f.family === e.target.value);
              const nextWeight: FontWeight =
                nextFont && !nextFont.weights.includes(layer.fontWeight)
                  ? nextFont.weights[nextFont.weights.length - 1]
                  : layer.fontWeight;
              onUpdate({ fontFamily: e.target.value, fontWeight: nextWeight });
            }}
            className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
          >
            {BUNDLED_FONTS.map((f) => (
              <option key={f.family} value={f.family}>
                {f.label}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">{t('fontWeightLabel')}</label>
            <select
              value={layer.fontWeight}
              onChange={(e) => onUpdate({ fontWeight: e.target.value as FontWeight })}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs"
            >
              {activeFont.weights.map((w) => (
                <option key={w} value={w}>
                  {w}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] text-zinc-400 mb-1">{t('fontSizeLabel')}</label>
            <input
              type="number"
              min={16}
              max={240}
              value={layer.fontSize}
              onChange={(e) => onUpdate({ fontSize: Math.max(16, Number(e.target.value)) })}
              className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs font-mono"
            />
          </div>
        </div>

        <input
          type="range"
          min={18}
          max={180}
          value={layer.fontSize}
          onChange={(e) => onUpdate({ fontSize: Number(e.target.value) })}
          className="w-full"
        />

        <div className="flex items-center justify-between gap-1">
          <div className="flex bg-zinc-900 rounded-lg p-0.5 border border-zinc-800">
            {(['left', 'center', 'right'] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => onUpdate({ align })}
                className={`p-1.5 rounded cursor-pointer ${
                  layer.align === align ? 'bg-zinc-700 text-white' : 'text-zinc-400'
                }`}
              >
                {align === 'left' && <AlignLeft className="w-3.5 h-3.5" />}
                {align === 'center' && <AlignCenter className="w-3.5 h-3.5" />}
                {align === 'right' && <AlignRight className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>

          <div className="flex gap-1">
            <button
              type="button"
              onClick={() => onUpdate({ uppercase: !layer.uppercase })}
              className={`px-2 py-1 rounded-lg text-xs font-bold border cursor-pointer ${
                layer.uppercase
                  ? 'bg-red-500/20 border-red-500/50 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              AA
            </button>
            <button
              type="button"
              onClick={() =>
                onUpdate({ fontStyle: layer.fontStyle === 'italic' ? 'normal' : 'italic' })
              }
              className={`px-2.5 py-1 rounded-lg text-xs italic font-serif border cursor-pointer ${
                layer.fontStyle === 'italic'
                  ? 'bg-red-500/20 border-red-500/50 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              I
            </button>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        <label className="block text-[11px] text-zinc-400">{t('textColorLabel')}</label>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={layer.fill}
            onChange={(e) => onUpdate({ fill: e.target.value })}
            className="w-9 h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
          />
          <div className="flex flex-wrap gap-1">
            {COLOR_SWATCHES.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => onUpdate({ fill: c })}
                className="w-5 h-5 rounded-full border border-white/25 cursor-pointer"
                style={{ backgroundColor: c }}
              />
            ))}
          </div>
        </div>
      </div>

      <div className="space-y-1.5 pt-2 border-t border-zinc-800">
        <div className="flex items-center justify-between text-xs">
          <span className="text-zinc-300">{t('strokeLabel')}</span>
          <span className="text-zinc-400">{layer.strokeWidth}px</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={layer.stroke}
            onChange={(e) => onUpdate({ stroke: e.target.value })}
            className="w-8 h-7 rounded bg-transparent border border-zinc-700 cursor-pointer"
          />
          <input
            type="range"
            min={0}
            max={24}
            value={layer.strokeWidth}
            onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
            className="flex-1"
          />
        </div>
      </div>

      <div className="space-y-2 pt-2 border-t border-zinc-800">
        <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
          <span>{t('pillBgLabel')}</span>
          <input
            type="checkbox"
            checked={layer.backgroundEnabled}
            onChange={(e) => onUpdate({ backgroundEnabled: e.target.checked })}
          />
        </label>
        {layer.backgroundEnabled && (
          <div className="space-y-2 pl-2 border-l-2 border-zinc-800">
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={layer.backgroundColor}
                onChange={(e) => onUpdate({ backgroundColor: e.target.value })}
                className="w-8 h-7 rounded bg-transparent border border-zinc-700 cursor-pointer"
              />
              <div className="flex flex-wrap gap-1">
                {['#facc15', '#dc2626', '#10b981', '#2563eb', '#9333ea', '#18181b'].map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onUpdate({ backgroundColor: c })}
                    className="w-5 h-5 rounded border border-white/20 cursor-pointer"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
            </div>
            <div>
              <div className="flex justify-between text-[11px] text-zinc-400">
                <span>{t('borderRadiusLabel')}</span>
                <span>{layer.backgroundRadius}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={64}
                value={layer.backgroundRadius}
                onChange={(e) => onUpdate({ backgroundRadius: Number(e.target.value) })}
                className="w-full"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <span className="text-[11px] text-zinc-400">Padding X</span>
                <input
                  type="range"
                  min={4}
                  max={60}
                  value={layer.backgroundPaddingX}
                  onChange={(e) => onUpdate({ backgroundPaddingX: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
              <div>
                <span className="text-[11px] text-zinc-400">Padding Y</span>
                <input
                  type="range"
                  min={4}
                  max={40}
                  value={layer.backgroundPaddingY}
                  onChange={(e) => onUpdate({ backgroundPaddingY: Number(e.target.value) })}
                  className="w-full"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="space-y-1.5 pt-2 border-t border-zinc-800">
        <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
          <span>{t('shadowLabel')}</span>
          <input
            type="checkbox"
            checked={layer.shadowEnabled}
            onChange={(e) => onUpdate({ shadowEnabled: e.target.checked })}
          />
        </label>
        {layer.shadowEnabled && (
          <div>
            <div className="flex justify-between text-[11px] text-zinc-400">
              <span>{t('shadowBlurLabel')}</span>
              <span>{layer.shadowBlur}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={48}
              value={layer.shadowBlur}
              onChange={(e) => onUpdate({ shadowBlur: Number(e.target.value) })}
              className="w-full"
            />
          </div>
        )}
      </div>
    </div>
  );
};

const ShapeInspector: React.FC<{
  layer: ShapeLayer;
  onUpdate: (patch: Partial<ShapeLayer>, recordHistory?: boolean) => void;
}> = ({ layer, onUpdate }) => {
  const { t } = useI18n();
  return (
    <div className="space-y-3">
      <div>
        <label className="block text-[11px] text-zinc-400 mb-1">{t('shapeTypeLabel')}</label>
        <div className="grid grid-cols-2 gap-1.5">
          {(['rect', 'circle'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => onUpdate({ shapeType: st })}
              className={`py-1.5 rounded-lg text-xs border cursor-pointer ${
                layer.shapeType === st
                  ? 'bg-red-500/20 border-red-500/60 text-white'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              {st === 'rect' ? t('shapeRect') : t('shapeCircle')}
            </button>
          ))}
        </div>
      </div>

      <label className="flex items-center justify-between text-xs text-zinc-300 cursor-pointer">
        <span>{t('useGradient')}</span>
        <input
          type="checkbox"
          checked={layer.gradientEnabled}
          onChange={(e) => onUpdate({ gradientEnabled: e.target.checked })}
        />
      </label>

      {layer.gradientEnabled ? (
        <div className="grid grid-cols-2 gap-2">
          <div>
            <span className="text-[11px] text-zinc-400 block mb-1">{t('color1')}</span>
            <input
              type="color"
              value={layer.gradientStart}
              onChange={(e) => onUpdate({ gradientStart: e.target.value })}
              className="w-full h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
            />
          </div>
          <div>
            <span className="text-[11px] text-zinc-400 block mb-1">{t('color2')}</span>
            <input
              type="color"
              value={layer.gradientEnd}
              onChange={(e) => onUpdate({ gradientEnd: e.target.value })}
              className="w-full h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
            />
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-2">
          <span className="text-xs text-zinc-400">{t('fillColorLabel')}</span>
          <input
            type="color"
            value={layer.fill}
            onChange={(e) => onUpdate({ fill: e.target.value })}
            className="w-9 h-8 rounded bg-transparent border border-zinc-700 cursor-pointer"
          />
        </div>
      )}

      {layer.shapeType === 'rect' && (
        <div>
          <div className="flex justify-between text-[11px] text-zinc-400 mb-1">
            <span>{t('borderRadiusLabel')}</span>
            <span>{layer.cornerRadius}px</span>
          </div>
          <input
            type="range"
            min={0}
            max={120}
            value={layer.cornerRadius}
            onChange={(e) => onUpdate({ cornerRadius: Number(e.target.value) })}
            className="w-full"
          />
        </div>
      )}

      <div className="space-y-1.5">
        <div className="flex justify-between text-[11px] text-zinc-400">
          <span>{t('borderLabel')}</span>
          <span>{layer.strokeWidth}px</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="color"
            value={layer.stroke}
            onChange={(e) => onUpdate({ stroke: e.target.value })}
            className="w-8 h-7 rounded bg-transparent border border-zinc-700 cursor-pointer"
          />
          <input
            type="range"
            min={0}
            max={20}
            value={layer.strokeWidth}
            onChange={(e) => onUpdate({ strokeWidth: Number(e.target.value) })}
            className="flex-1"
          />
        </div>
      </div>
    </div>
  );
};
