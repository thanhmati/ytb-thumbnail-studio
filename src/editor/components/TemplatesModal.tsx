import React, { useEffect, useRef, useState } from 'react';
import { Download, FolderPlus, Trash2, Upload, X } from 'lucide-react';
import {
  deleteTemplate,
  exportTemplatesJson,
  importTemplatesJson,
  saveTemplate,
} from '../../shared/db';
import { useI18n } from '../../shared/i18n';
import type { DesignDocument, ThumbnailTemplate } from '../../shared/types';
import { renderDesignOffscreen } from '../utils/renderCanvas';

interface TemplatesModalProps {
  open: boolean;
  templates: ThumbnailTemplate[];
  currentDesign: DesignDocument;
  sampleTitle: string;
  onClose: () => void;
  onRefreshTemplates: () => Promise<void>;
  onApplyTemplate: (template: ThumbnailTemplate, keepVideoBg: boolean) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const TemplatesModal: React.FC<TemplatesModalProps> = ({
  open,
  templates,
  currentDesign,
  sampleTitle,
  onClose,
  onRefreshTemplates,
  onApplyTemplate,
  onToast,
}) => {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const importRef = useRef<HTMLInputElement | null>(null);
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [keepVideoBg, setKeepVideoBg] = useState(false);
  const [thumbs, setThumbs] = useState<Record<string, string>>({});

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    const renderAll = async () => {
      for (const tpl of templates) {
        if (cancelled) return;
        const rendered = await renderDesignOffscreen(tpl.design, {
          variableContext: {
            title: sampleTitle || 'Spring Boot Microservices Tutorial',
            episode: 1,
            index: 1,
            total: 10,
          },
          preferredFormat: 'jpeg',
          pixelRatio: 0.28,
        });
        if (!cancelled) {
          setThumbs((prev) => ({ ...prev, [tpl.id]: rendered.dataUrl }));
        }
      }
    };
    void renderAll();
    return () => {
      cancelled = true;
    };
  }, [open, templates, sampleTitle]);

  const handleSaveCurrent = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) {
      onToast(t('toastTemplateNameRequired'), 'error');
      return;
    }
    const now = Date.now();
    await saveTemplate({
      id: `tpl-${now}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmed,
      category: newCategory.trim() || t('defaultCategory'),
      createdAt: now,
      updatedAt: now,
      design: structuredClone(currentDesign),
    });
    setNewName('');
    await onRefreshTemplates();
    onToast(`${t('toastTemplateSaved')} "${trimmed}"!`, 'success');
  };

  const handleDelete = async (tpl: ThumbnailTemplate) => {
    await deleteTemplate(tpl.id);
    await onRefreshTemplates();
    onToast(`${t('toastTemplateDeleted')} "${tpl.name}".`, 'info');
  };

  const handleExport = async () => {
    const json = await exportTemplatesJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `thumbnail-studio-templates-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast(t('toastJsonExported'), 'success');
  };

  const handleImport = async (file: File) => {
    try {
      const text = await file.text();
      const count = await importTemplatesJson(text);
      await onRefreshTemplates();
      onToast(`${t('toastJsonImported')} (${count})`, 'success');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid JSON file.', 'error');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="templates-modal-title"
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = '';
        onClose();
      }}
      className="w-[860px]"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-800">
        <h1 id="templates-modal-title" className="text-base font-bold text-white">
          {t('templatesModalTitle')}
        </h1>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExport()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> {t('exportJson')}
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> {t('importJson')}
          </button>
          <input
            ref={importRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void handleImport(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            aria-label={t('closeEditorLabel')}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <form
        onSubmit={(e) => void handleSaveCurrent(e)}
        className="px-5 py-3 bg-zinc-900/70 border-b border-zinc-800 flex flex-wrap items-center gap-2.5"
      >
        <input
          type="text"
          value={newName}
          onChange={(e) => setNewName(e.target.value)}
          placeholder={t('saveTemplatePlaceholder')}
          className="flex-1 min-w-[220px] bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-white"
        />
        <input
          type="text"
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value)}
          placeholder={t('categoryPlaceholder')}
          className="w-40 bg-zinc-950 border border-zinc-700 rounded-lg px-3 py-1.5 text-xs text-white"
        />
        <button
          type="submit"
          className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-xs font-semibold text-white cursor-pointer"
        >
          <FolderPlus className="w-3.5 h-3.5" />
          {t('saveCurrentBtn')}
        </button>
      </form>

      <div className="p-5 overflow-y-auto flex-1 space-y-3">
        <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
          <input
            type="checkbox"
            checked={keepVideoBg}
            onChange={(e) => setKeepVideoBg(e.target.checked)}
          />
          {t('keepVideoBgCheckbox')}
        </label>

        {templates.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 bg-zinc-900/40 py-12 px-6 text-center space-y-1.5">
            <div className="text-sm font-semibold text-zinc-200">{t('emptyTemplatesTitle')}</div>
            <p className="text-xs text-zinc-500">{t('emptyTemplatesDesc')}</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="rounded-xl border border-zinc-800 bg-[#121215] overflow-hidden flex flex-col hover:border-zinc-600 transition"
              >
                <div className="aspect-video bg-zinc-950 relative overflow-hidden">
                  {thumbs[tpl.id] ? (
                    <img
                      src={thumbs[tpl.id]}
                      alt={tpl.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                      {t('loadingPreview')}
                    </div>
                  )}
                </div>
                <div className="p-3 flex-1 flex flex-col gap-2">
                  <div>
                    <div className="text-xs font-semibold text-white truncate">{tpl.name}</div>
                    <div className="text-[11px] text-zinc-500">
                      {tpl.category} • {tpl.design.layers.length} {t('layerCountUnit')}
                    </div>
                  </div>
                  <div className="mt-auto flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onApplyTemplate(tpl, keepVideoBg);
                        onClose();
                      }}
                      className="flex-1 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-600 text-xs font-semibold text-white transition cursor-pointer"
                    >
                      {t('applyBtn')}
                    </button>
                    <button
                      type="button"
                      title={t('deleteTemplateTitle')}
                      onClick={() => void handleDelete(tpl)}
                      className="p-1.5 rounded-lg bg-zinc-900 hover:bg-red-500/20 text-zinc-400 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </dialog>
  );
};
