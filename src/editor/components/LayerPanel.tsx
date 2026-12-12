import React, { useRef } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Lock,
  Plus,
  Square,
  Trash2,
  Type,
  Unlock,
} from 'lucide-react';
import { useI18n } from '../../shared/i18n';
import type { Layer } from '../../shared/types';

interface LayerPanelProps {
  layers: Layer[];
  selectedLayerId: string | null;
  onSelectLayer: (id: string | null) => void;
  onAddText: () => void;
  onAddBadge: () => void;
  onAddShape: () => void;
  onAddImageFile: (file: File) => void;
  onToggleVisible: (id: string) => void;
  onToggleLock: (id: string) => void;
  onMoveLayer: (id: string, direction: 'up' | 'down') => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
}

export const LayerPanel: React.FC<LayerPanelProps> = ({
  layers,
  selectedLayerId,
  onSelectLayer,
  onAddText,
  onAddBadge,
  onAddShape,
  onAddImageFile,
  onToggleVisible,
  onToggleLock,
  onMoveLayer,
  onDuplicateLayer,
  onDeleteLayer,
}) => {
  const { t } = useI18n();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const orderedLayers = [...layers].reverse();

  return (
    <aside className="w-[248px] shrink-0 border-r border-zinc-800 bg-[#141417] flex flex-col overflow-hidden">
      <div className="p-3 border-b border-zinc-800">
        <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2.5 flex items-center gap-1.5">
          <Plus className="w-3.5 h-3.5 text-red-400" />
          {t('addElementHeading')}
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={onAddText}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition cursor-pointer border border-white/5"
          >
            <Type className="w-3.5 h-3.5 text-amber-400" />
            {t('addText')}
          </button>
          <button
            type="button"
            onClick={onAddBadge}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition cursor-pointer border border-white/5"
          >
            <span className="inline-flex items-center justify-center text-[10px] font-bold px-1 rounded bg-amber-400 text-black">
              #1
            </span>
            {t('addBadge')}
          </button>
          <button
            type="button"
            onClick={onAddShape}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition cursor-pointer border border-white/5"
          >
            <Square className="w-3.5 h-3.5 text-emerald-400" />
            {t('addShape')}
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-lg bg-zinc-800/90 hover:bg-zinc-700 text-xs font-medium text-zinc-100 transition cursor-pointer border border-white/5"
          >
            <ImageIcon className="w-3.5 h-3.5 text-sky-400" />
            {t('addImage')}
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onAddImageFile(file);
            e.target.value = '';
          }}
        />
        <p className="mt-2 text-[11px] text-zinc-500">
          {t('pasteHintPrefix')}{' '}
          <kbd className="px-1 py-0.5 rounded bg-zinc-800 text-zinc-300">Ctrl/Cmd+V</kbd>
        </p>
      </div>

      {/* Layer list */}
      <div className="px-3 pt-2.5 pb-1.5 flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5" />
          {t('layersHeading')} ({layers.length})
        </span>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-1">
        {orderedLayers.length === 0 ? (
          <div className="text-xs text-zinc-500 text-center py-6 px-3">{t('emptyLayers')}</div>
        ) : (
          orderedLayers.map((layer, revIdx) => {
            const isSelected = selectedLayerId === layer.id;
            const isTop = revIdx === 0;
            const isBottom = revIdx === orderedLayers.length - 1;

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`group rounded-lg px-2 py-2 border transition cursor-pointer ${
                  isSelected
                    ? 'bg-red-500/15 border-red-500/50 text-white'
                    : 'bg-zinc-900/70 border-transparent hover:border-zinc-700 text-zinc-300'
                }`}
              >
                <div className="flex items-center gap-1.5">
                  {layer.type === 'text' && <Type className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  {layer.type === 'shape' && (
                    <Square className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  )}
                  {layer.type === 'image' && (
                    <ImageIcon className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                  )}

                  <span
                    className={`text-xs font-medium truncate flex-1 ${
                      !layer.visible ? 'opacity-45 line-through' : ''
                    }`}
                  >
                    {layer.name}
                  </span>

                  <button
                    type="button"
                    title={layer.visible ? t('hideLayer') : t('showLayer')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisible(layer.id);
                    }}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {layer.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <button
                    type="button"
                    title={layer.locked ? t('unlockLayer') : t('lockLayer')}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleLock(layer.id);
                    }}
                    className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {layer.locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5" />
                    )}
                  </button>
                </div>

                {isSelected && (
                  <div className="mt-1.5 pt-1.5 border-t border-white/10 flex items-center justify-end gap-1">
                    <button
                      type="button"
                      disabled={isTop}
                      title={t('moveUp')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'up');
                      }}
                      className="p-1 rounded hover:bg-zinc-800 disabled:opacity-30 text-zinc-300 cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={isBottom}
                      title={t('moveDown')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onMoveLayer(layer.id, 'down');
                      }}
                      className="p-1 rounded hover:bg-zinc-800 disabled:opacity-30 text-zinc-300 cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={t('duplicate')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDuplicateLayer(layer.id);
                      }}
                      className="p-1 rounded hover:bg-zinc-800 text-zinc-300 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title={t('deleteLayer')}
                      onClick={(e) => {
                        e.stopPropagation();
                        onDeleteLayer(layer.id);
                      }}
                      className="p-1 rounded hover:bg-red-500/20 text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Background selector */}
      <div className="p-2 border-t border-zinc-800">
        <button
          type="button"
          onClick={() => onSelectLayer(null)}
          className={`w-full flex items-center gap-2 px-2.5 py-2 rounded-lg text-xs font-medium border transition cursor-pointer ${
            selectedLayerId === null
              ? 'bg-red-500/15 border-red-500/50 text-white'
              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-700 text-zinc-300'
          }`}
        >
          <ImageIcon className="w-4 h-4 text-zinc-400" />
          <span className="flex-1 text-left">{t('backgroundLayer')}</span>
        </button>
      </div>
    </aside>
  );
};
