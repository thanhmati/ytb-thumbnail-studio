import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CheckCircle2,
  Download,
  Edit3,
  LayoutTemplate,
  Loader2,
  RefreshCw,
  RotateCcw,
  UploadCloud,
} from 'lucide-react';
import { saveVideoProject } from '../../shared/db';
import { useI18n } from '../../shared/i18n';
import { sendBackgroundMessage } from '../../shared/messaging';
import type {
  BulkVideoOverride,
  DesignDocument,
  TextLayer,
  ThumbnailTemplate,
  VideoItem,
} from '../../shared/types';
import { resolveTemplateText, splitVideoTitle, type VariableContext } from '../../shared/variables';
import { renderDesignOffscreen } from '../utils/renderCanvas';

interface BulkModeViewProps {
  initialVideos: VideoItem[];
  templates: ThumbnailTemplate[];
  videoThumbCache: Record<string, string>;
  onEnsureVideoThumb: (video: VideoItem) => Promise<string | undefined>;
  onSwitchToDesigner: () => void;
  onEditSingleVideo: (video: VideoItem, resolvedDesign: DesignDocument) => void;
  onThumbnailsUploaded: (updates: Array<{ videoId: string; dataUrl: string }>) => void;
  onToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

type UploadStatus = 'idle' | 'uploading' | 'success' | 'error';

interface RowStatus {
  status: UploadStatus;
  error?: string;
}

export const BulkModeView: React.FC<BulkModeViewProps> = ({
  initialVideos,
  templates,
  videoThumbCache,
  onEnsureVideoThumb,
  onSwitchToDesigner,
  onEditSingleVideo,
  onThumbnailsUploaded,
  onToast,
}) => {
  const { t } = useI18n();
  const [videos, setVideos] = useState<VideoItem[]>(initialVideos);
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>('');
  const [startEpisode, setStartEpisode] = useState<number>(1);
  const [overrides, setOverrides] = useState<Record<string, BulkVideoOverride>>({});
  const [activeVideoId, setActiveVideoId] = useState<string | null>(
    initialVideos[0]?.videoId ?? null,
  );
  const [previews, setPreviews] = useState<Record<string, string>>({});
  const [renderingPreviews, setRenderingPreviews] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, RowStatus>>({});
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number }>({
    done: 0,
    total: 0,
  });
  const [dragIndex, setDragIndex] = useState<number | null>(null);

  useEffect(() => {
    setVideos(initialVideos);
    if (initialVideos.length > 0 && !activeVideoId) {
      setActiveVideoId(initialVideos[0].videoId);
    }
  }, [initialVideos, activeVideoId]);

  // Clear selection if the chosen template was deleted
  useEffect(() => {
    if (selectedTemplateId && !templates.some((tpl) => tpl.id === selectedTemplateId)) {
      setSelectedTemplateId('');
    }
  }, [templates, selectedTemplateId]);

  const selectedTemplate = useMemo(
    () => templates.find((tpl) => tpl.id === selectedTemplateId) ?? null,
    [templates, selectedTemplateId],
  );

  const baseDesign: DesignDocument | null = selectedTemplate ? selectedTemplate.design : null;

  const textLayers = useMemo(
    () => (baseDesign ? baseDesign.layers.filter((l): l is TextLayer => l.type === 'text') : []),
    [baseDesign],
  );

  const templateUsesEpisode = useMemo(
    () => textLayers.some((l) => l.text.includes('{{ep}}') || l.text.includes('{{ep2}}')),
    [textLayers],
  );

  const templateUsesShortTitle = useMemo(
    () => textLayers.some((l) => l.text.includes('{{shortTitle}}')),
    [textLayers],
  );

  const buildVideoContext = (video: VideoItem, idx: number): VariableContext => {
    const ov = overrides[video.videoId];
    const parsed = splitVideoTitle(video.title);
    const episode = ov?.customEpisode ?? startEpisode + idx;
    return {
      title: ov?.customTitle ?? video.title,
      shortTitle: ov?.customShortTitle ?? parsed.shortTitle,
      series: parsed.series,
      episode,
      index: idx + 1,
      total: videos.length,
    };
  };

  const buildResolvedDesignForVideo = (
    design: DesignDocument,
    video: VideoItem,
    idx: number,
  ): DesignDocument => {
    const ctx = buildVideoContext(video, idx);
    const ov = overrides[video.videoId];
    const cloned = structuredClone(design);
    cloned.layers = cloned.layers.map((layer) => {
      if (layer.type !== 'text') return layer;
      const customText = ov?.textOverrides?.[layer.id];
      const textSource = customText !== undefined ? customText : layer.text;
      return {
        ...layer,
        text: resolveTemplateText(textSource, ctx),
      };
    });
    return cloned;
  };

  // Preload original thumbnails when no template selected, or render template previews when chosen
  useEffect(() => {
    let cancelled = false;

    if (!baseDesign) {
      setPreviews({});
      setRenderingPreviews(false);
      const loadOriginals = async () => {
        for (const v of videos) {
          if (cancelled) return;
          if (!videoThumbCache[v.videoId]) {
            await onEnsureVideoThumb(v);
          }
        }
      };
      void loadOriginals();
      return () => {
        cancelled = true;
      };
    }

    const timer = window.setTimeout(async () => {
      setRenderingPreviews(true);
      try {
        for (let i = 0; i < videos.length; i++) {
          if (cancelled) return;
          const v = videos[i];
          let thumbDataUrl: string | undefined = videoThumbCache[v.videoId];
          if (baseDesign.background.type === 'video' && !thumbDataUrl) {
            thumbDataUrl = await onEnsureVideoThumb(v);
          }
          if (cancelled) return;
          const resolved = buildResolvedDesignForVideo(baseDesign, v, i);
          const rendered = await renderDesignOffscreen(resolved, {
            videoThumbnailDataUrl: thumbDataUrl,
            preferredFormat: 'jpeg',
            pixelRatio: 0.35,
          });
          if (!cancelled) {
            setPreviews((prev) => ({ ...prev, [v.videoId]: rendered.dataUrl }));
          }
        }
      } finally {
        if (!cancelled) setRenderingPreviews(false);
      }
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videos, baseDesign, startEpisode, overrides, videoThumbCache]);

  const moveVideo = (idx: number, delta: number) => {
    const target = idx + delta;
    if (target < 0 || target >= videos.length) return;
    setVideos((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(target, 0, item);
      return copy;
    });
  };

  const reverseOrder = () => {
    setVideos((prev) => [...prev].reverse());
    onToast(t('toastReversed'), 'info');
  };

  const updateOverride = (videoId: string, patch: Partial<BulkVideoOverride>) => {
    setOverrides((prev) => ({
      ...prev,
      [videoId]: {
        ...prev[videoId],
        ...patch,
      },
    }));
  };

  const updateLayerTextOverride = (videoId: string, layerId: string, text: string) => {
    setOverrides((prev) => ({
      ...prev,
      [videoId]: {
        ...prev[videoId],
        textOverrides: {
          ...(prev[videoId]?.textOverrides ?? {}),
          [layerId]: text,
        },
      },
    }));
  };

  const resetVideoOverride = (videoId: string) => {
    setOverrides((prev) => {
      const next = { ...prev };
      delete next[videoId];
      return next;
    });
  };

  const uploadBatch = async (onlyFailed = false) => {
    if (!baseDesign) {
      onToast(t('toastSelectTemplateFirst'), 'error');
      return;
    }

    const targets = videos
      .map((video, idx) => ({ video, idx }))
      .filter(({ video }) => !onlyFailed || statuses[video.videoId]?.status === 'error');

    if (targets.length === 0) return;

    setIsUploading(true);
    setUploadProgress({ done: 0, total: targets.length });
    let successCount = 0;
    let failCount = 0;

    for (let i = 0; i < targets.length; i++) {
      const { video, idx } = targets[i];
      setStatuses((prev) => ({ ...prev, [video.videoId]: { status: 'uploading' } }));

      try {
        let thumbDataUrl: string | undefined = videoThumbCache[video.videoId];
        if (baseDesign.background.type === 'video' && !thumbDataUrl) {
          thumbDataUrl = await onEnsureVideoThumb(video);
        }

        const resolvedDesign = buildResolvedDesignForVideo(baseDesign, video, idx);
        const rendered = await renderDesignOffscreen(resolvedDesign, {
          videoThumbnailDataUrl: thumbDataUrl,
          preferredFormat: 'jpeg',
          pixelRatio: 1,
        });

        const res = await sendBackgroundMessage({
          type: 'UPLOAD_THUMBNAIL',
          videoId: video.videoId,
          base64Data: rendered.base64,
          mimeType: rendered.mimeType,
        });

        if (res.ok) {
          successCount++;
          await saveVideoProject(video.videoId, video.title, resolvedDesign);
          setStatuses((prev) => ({ ...prev, [video.videoId]: { status: 'success' } }));
          onThumbnailsUploaded([{ videoId: video.videoId, dataUrl: rendered.dataUrl }]);
        } else {
          failCount++;
          setStatuses((prev) => ({
            ...prev,
            [video.videoId]: { status: 'error', error: res.error || t('toastUploadFailed') },
          }));
        }
      } catch (err) {
        failCount++;
        const msg = err instanceof Error ? err.message : String(err);
        setStatuses((prev) => ({
          ...prev,
          [video.videoId]: { status: 'error', error: msg },
        }));
      }

      setUploadProgress({ done: i + 1, total: targets.length });
    }

    setIsUploading(false);
    if (successCount > 0 && failCount === 0) {
      onToast(`${t('toastBulkAllSuccess')} (${successCount}/${targets.length})`, 'success');
    } else if (failCount > 0) {
      onToast(`${t('toastBulkPartial')} (${successCount}/${targets.length})`, 'error');
    }
  };

  const downloadAllLocal = async () => {
    if (!baseDesign) {
      onToast(t('toastSelectTemplateFirst'), 'error');
      return;
    }

    onToast(t('toastBulkStartDownload'), 'info');
    for (let i = 0; i < videos.length; i++) {
      const video = videos[i];
      let thumbDataUrl: string | undefined = videoThumbCache[video.videoId];
      if (baseDesign.background.type === 'video' && !thumbDataUrl) {
        thumbDataUrl = await onEnsureVideoThumb(video);
      }
      const resolved = buildResolvedDesignForVideo(baseDesign, video, i);
      const rendered = await renderDesignOffscreen(resolved, {
        videoThumbnailDataUrl: thumbDataUrl,
        preferredFormat: 'jpeg',
        pixelRatio: 1,
      });
      const ep = overrides[video.videoId]?.customEpisode ?? startEpisode + i;
      const a = document.createElement('a');
      a.href = rendered.dataUrl;
      a.download = `thumb-ep${String(ep).padStart(2, '0')}-${video.videoId}.jpg`;
      a.click();
      await new Promise((r) => setTimeout(r, 150));
    }
    onToast(t('toastBulkDownloadDone'), 'success');
  };

  const activeIdx = videos.findIndex((v) => v.videoId === activeVideoId);
  const activeVideo = activeIdx >= 0 ? videos[activeIdx] : null;
  const activeCtx = activeVideo ? buildVideoContext(activeVideo, activeIdx) : null;
  const failedCount = Object.values(statuses).filter((s) => s.status === 'error').length;

  return (
    <div className="flex-1 flex flex-col overflow-hidden bg-[#0f0f12]">
      {/* Bulk Toolbar */}
      <div className="px-4 py-3 border-b border-zinc-800 bg-[#141417] flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <label className="text-xs text-zinc-400">{t('bulkTemplateLabel')}</label>
          <select
            value={selectedTemplateId}
            onChange={(e) => {
              setSelectedTemplateId(e.target.value);
              setOverrides({});
            }}
            className={`bg-zinc-900 border rounded-lg px-2.5 py-1.5 text-xs text-white min-w-[230px] ${
              selectedTemplate ? 'border-zinc-700' : 'border-amber-500/60'
            }`}
          >
            <option value="">{t('bulkSelectTemplatePlaceholder')}</option>
            {templates.map((tpl) => (
              <option key={tpl.id} value={tpl.id}>
                {tpl.name} ({tpl.category})
              </option>
            ))}
          </select>
        </div>

        {templateUsesEpisode && (
          <div className="flex items-center gap-2">
            <label className="text-xs text-zinc-400">{t('bulkStartEpisode')}</label>
            <input
              type="number"
              min={0}
              value={startEpisode}
              onChange={(e) => setStartEpisode(Math.max(0, Number(e.target.value)))}
              className="w-16 bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1.5 text-xs font-mono text-white"
            />
          </div>
        )}

        <button
          type="button"
          onClick={reverseOrder}
          title={t('bulkReverseTitle')}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-200 cursor-pointer border border-white/5"
        >
          <ArrowUpDown className="w-3.5 h-3.5 text-amber-400" />
          {t('bulkReverseBtn')}
        </button>

        <div className="flex-1" />

        {failedCount > 0 && !isUploading && (
          <button
            type="button"
            onClick={() => void uploadBatch(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-xs font-semibold text-amber-300 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t('bulkRetryFailed')} ({failedCount})
          </button>
        )}

        <button
          type="button"
          disabled={!baseDesign || isUploading || videos.length === 0}
          onClick={() => void downloadAllLocal()}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-xs font-medium text-zinc-200 cursor-pointer border border-white/10"
        >
          <Download className="w-3.5 h-3.5" />
          {t('bulkDownloadAll')}
        </button>

        <button
          type="button"
          disabled={!baseDesign || isUploading || videos.length === 0}
          onClick={() => void uploadBatch(false)}
          className="flex items-center gap-2 px-4 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-45 text-xs font-semibold text-white cursor-pointer shadow-lg shadow-red-900/30"
        >
          {isUploading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              {t('bulkUpdatingProgress')} {uploadProgress.done}/{uploadProgress.total}...
            </>
          ) : (
            <>
              <UploadCloud className="w-4 h-4" />
              {t('bulkUpdateAll')} ({videos.length})
            </>
          )}
        </button>
      </div>

      {isUploading && uploadProgress.total > 0 && (
        <div className="h-1 bg-zinc-900 w-full overflow-hidden">
          <div
            className="h-full bg-red-500 transition-all duration-300"
            style={{ width: `${Math.round((uploadProgress.done / uploadProgress.total) * 100)}%` }}
          />
        </div>
      )}

      <div className="flex-1 flex overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Prompt banner when user has no templates OR hasn't chosen one yet */}
          {templates.length === 0 ? (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5 max-w-2xl">
                <div className="text-xs font-bold text-amber-200 flex items-center gap-1.5">
                  <LayoutTemplate className="w-4 h-4 text-amber-400" />
                  {t('bulkNoTemplatesCreatedTitle')}
                </div>
                <p className="text-xs text-amber-100/80 leading-relaxed">
                  {t('bulkNoTemplatesCreatedDesc')}
                </p>
              </div>
              <button
                type="button"
                onClick={onSwitchToDesigner}
                className="px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-xs font-bold text-zinc-950 cursor-pointer shrink-0"
              >
                {t('bulkCreateTemplateBtn')}
              </button>
            </div>
          ) : !selectedTemplate ? (
            <div className="rounded-xl border border-zinc-700 bg-zinc-900/80 p-4 space-y-2.5">
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <LayoutTemplate className="w-4 h-4 text-amber-400" />
                {t('bulkNoTemplateSelectedTitle')}
              </div>
              <p className="text-xs text-zinc-400">{t('bulkNoTemplateSelectedDesc')}</p>
              <div className="flex flex-wrap gap-2 pt-1">
                {templates.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      setSelectedTemplateId(tpl.id);
                      setOverrides({});
                    }}
                    className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-red-600 text-xs font-medium text-zinc-100 border border-white/10 transition cursor-pointer"
                  >
                    {tpl.name}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-between">
              <p className="text-xs text-zinc-400">{t('bulkHint')}</p>
              {renderingPreviews && (
                <span className="flex items-center gap-1 text-xs text-zinc-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> {t('bulkRenderingPreviews')}
                </span>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
            {videos.map((video, idx) => {
              const ctx = buildVideoContext(video, idx);
              const isSelected = activeVideoId === video.videoId;
              const rowStatus = statuses[video.videoId];
              const hasOverride = Boolean(overrides[video.videoId]);
              const displayThumb = baseDesign
                ? previews[video.videoId]
                : videoThumbCache[video.videoId] || video.thumbnailUrl;

              return (
                <div
                  key={video.videoId}
                  draggable
                  onDragStart={() => setDragIndex(idx)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (dragIndex !== null && dragIndex !== idx) {
                      setVideos((prev) => {
                        const copy = [...prev];
                        const [moved] = copy.splice(dragIndex, 1);
                        copy.splice(idx, 0, moved);
                        return copy;
                      });
                    }
                    setDragIndex(null);
                  }}
                  onClick={() => setActiveVideoId(video.videoId)}
                  className={`rounded-xl overflow-hidden border transition cursor-pointer flex flex-col bg-[#16161a] ${
                    isSelected
                      ? 'border-red-500 ring-1 ring-red-500/40'
                      : 'border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <div className="relative aspect-video bg-zinc-950 overflow-hidden">
                    {displayThumb ? (
                      <img
                        src={displayThumb}
                        alt={video.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-xs text-zinc-500">
                        {t('rendering')}
                      </div>
                    )}

                    {hasOverride && (
                      <span className="absolute top-2 right-2 px-1.5 py-0.5 rounded bg-sky-500/90 text-white text-[10px] font-semibold">
                        {t('bulkCustomBadge')}
                      </span>
                    )}

                    {video.duration && (
                      <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/85 text-white text-[10px] font-semibold">
                        {video.duration}
                      </span>
                    )}

                    {rowStatus?.status === 'uploading' && (
                      <div className="absolute inset-0 bg-black/65 flex items-center justify-center gap-2 text-xs text-white font-medium">
                        <Loader2 className="w-4 h-4 animate-spin text-red-400" />
                        {t('bulkUploading')}
                      </div>
                    )}
                    {rowStatus?.status === 'success' && (
                      <div className="absolute bottom-2 left-2 flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-600/95 text-white text-[11px] font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> {t('bulkSaved')}
                      </div>
                    )}
                  </div>

                  <div className="p-2.5 flex-1 flex flex-col gap-1.5">
                    <div className="text-xs font-medium text-zinc-100 line-clamp-2 leading-snug">
                      {video.title}
                    </div>

                    {rowStatus?.status === 'error' && (
                      <div className="text-[11px] text-red-400 bg-red-500/10 border border-red-500/20 rounded px-2 py-1 flex items-start gap-1">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span className="line-clamp-2">{rowStatus.error}</span>
                      </div>
                    )}

                    <div className="mt-auto pt-1.5 flex items-center justify-between border-t border-zinc-800/80">
                      <div className="flex items-center gap-1.5">
                        {templateUsesEpisode && (
                          <span className="px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-300 text-[10px] font-mono font-bold border border-amber-400/30">
                            #{String(ctx.episode).padStart(2, '0')}
                          </span>
                        )}
                        <span className="text-[10px] font-mono text-zinc-500">{video.videoId}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={idx === 0}
                          title={t('bulkMoveEarlier')}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveVideo(idx, -1);
                          }}
                          className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 cursor-pointer"
                        >
                          <ArrowUp className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          disabled={idx === videos.length - 1}
                          title={t('bulkMoveLater')}
                          onClick={(e) => {
                            e.stopPropagation();
                            moveVideo(idx, 1);
                          }}
                          className="p-1 rounded bg-zinc-800 hover:bg-zinc-700 disabled:opacity-30 text-zinc-300 cursor-pointer"
                        >
                          <ArrowDown className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Right sidebar: per-video customization only after a template is selected */}
        <aside className="w-[320px] shrink-0 border-l border-zinc-800 bg-[#141417] overflow-y-auto p-3.5 space-y-4">
          {!baseDesign ? (
            <div className="text-xs text-zinc-500 text-center py-10 px-3 space-y-2">
              <LayoutTemplate className="w-7 h-7 text-zinc-600 mx-auto" />
              <p className="leading-relaxed">{t('bulkSelectTemplateFirstSidebar')}</p>
            </div>
          ) : activeVideo && activeCtx ? (
            <>
              <div className="flex items-center justify-between pb-2 border-b border-zinc-800">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-zinc-300 truncate">
                  {t('bulkCustomizeTitle')}
                  {templateUsesEpisode ? ` #${String(activeCtx.episode).padStart(2, '0')}` : ''}
                </h3>
                {overrides[activeVideo.videoId] && (
                  <button
                    type="button"
                    onClick={() => resetVideoOverride(activeVideo.videoId)}
                    className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white cursor-pointer shrink-0"
                  >
                    <RotateCcw className="w-3 h-3" /> {t('bulkResetOverride')}
                  </button>
                )}
              </div>

              <div className="rounded-lg overflow-hidden aspect-video bg-zinc-950 border border-white/10">
                {previews[activeVideo.videoId] && (
                  <img
                    src={previews[activeVideo.videoId]}
                    alt={activeVideo.title}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="space-y-2.5">
                {templateUsesEpisode && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      {t('bulkCustomEpisodeLabel')} (<code className="text-amber-300">{'{{ep}}'}</code> /{' '}
                      <code className="text-amber-300">{'{{ep2}}'}</code>)
                    </label>
                    <input
                      type="number"
                      min={0}
                      value={activeCtx.episode}
                      onChange={(e) =>
                        updateOverride(activeVideo.videoId, {
                          customEpisode: Math.max(0, Number(e.target.value)),
                        })
                      }
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs font-mono text-white"
                    />
                  </div>
                )}

                {templateUsesShortTitle && (
                  <div>
                    <label className="block text-[11px] text-zinc-400 mb-1">
                      {t('bulkCustomShortTitleLabel')} (
                      <code className="text-amber-300">{'{{shortTitle}}'}</code>)
                    </label>
                    <textarea
                      rows={2}
                      value={activeCtx.shortTitle ?? ''}
                      onChange={(e) =>
                        updateOverride(activeVideo.videoId, { customShortTitle: e.target.value })
                      }
                      className="w-full bg-zinc-900 border border-zinc-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                    />
                  </div>
                )}

                {textLayers.length > 0 && (
                  <div className="pt-2 border-t border-zinc-800 space-y-2.5">
                    <div className="text-[11px] font-medium text-zinc-400">
                      {t('bulkOverrideLayersHeading')}
                    </div>
                    {textLayers.map((layer) => {
                      const overrideVal = overrides[activeVideo.videoId]?.textOverrides?.[layer.id];
                      const currentVal =
                        overrideVal !== undefined
                          ? overrideVal
                          : resolveTemplateText(layer.text, activeCtx);
                      return (
                        <div key={layer.id}>
                          <label className="block text-[11px] text-zinc-400 mb-1">
                            {layer.name}
                          </label>
                          <textarea
                            rows={2}
                            value={currentVal}
                            onChange={(e) =>
                              updateLayerTextOverride(activeVideo.videoId, layer.id, e.target.value)
                            }
                            className="w-full bg-zinc-900 border border-zinc-800 focus:border-red-500 rounded-lg px-2.5 py-1.5 text-xs text-white focus:outline-none"
                          />
                        </div>
                      );
                    })}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onEditSingleVideo(
                      activeVideo,
                      buildResolvedDesignForVideo(baseDesign, activeVideo, activeIdx),
                    )
                  }
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-white border border-white/10 cursor-pointer mt-2"
                >
                  <Edit3 className="w-3.5 h-3.5 text-amber-400" />
                  {t('bulkOpenInSingleBtn')}
                </button>
              </div>
            </>
          ) : (
            <div className="text-xs text-zinc-500 text-center py-8">
              {t('bulkSelectVideoPrompt')}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
};
