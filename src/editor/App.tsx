import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  LayoutGrid,
  LayoutTemplate,
  Loader2,
  Redo2,
  RotateCcw,
  ShieldCheck,
  Undo2,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  deleteVideoProject,
  getVideoProject,
  listTemplates,
  saveVideoProject,
} from '../shared/db';
import { ensureFontsLoaded } from '../shared/fonts';
import { CREATOR_INFO, useI18n } from '../shared/i18n';
import { sendBackgroundMessage } from '../shared/messaging';
import { createDefaultDesign } from '../shared/starterTemplates';
import type {
  BackgroundConfig,
  BridgeToEditorMessage,
  BridgeToStudioMessage,
  DesignDocument,
  EditorInitPayload,
  ImageLayer,
  Layer,
  ShapeLayer,
  TextLayer,
  ThumbnailTemplate,
  VideoItem,
} from '../shared/types';
import { resolveTemplateText, type VariableContext } from '../shared/variables';
import { BulkModeView } from './components/BulkModeView';
import { CanvasStage } from './components/CanvasStage';
import { LayerPanel } from './components/LayerPanel';
import { PropertiesPanel } from './components/PropertiesPanel';
import { TemplatesModal } from './components/TemplatesModal';
import { YouTubePreview } from './components/YouTubePreview';
import { useHistory } from './utils/history';
import { loadHtmlImage, renderDesignOffscreen } from './utils/renderCanvas';

const DEMO_VIDEO: VideoItem = {
  videoId: 'demo-preview',
  title: 'Cài đặt Kong Gateway với Docker | Spring Boot Microservices',
  thumbnailUrl: '',
  duration: '13:51',
};

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Could not read image file.'));
    reader.readAsDataURL(file);
  });
}

export const App: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const isModalMode = useMemo(
    () => new URLSearchParams(window.location.search).get('mode') === 'modal',
    [],
  );

  const [workspaceMode, setWorkspaceMode] = useState<'single' | 'bulk'>('single');
  const [videos, setVideos] = useState<VideoItem[]>([DEMO_VIDEO]);
  const [activeVideoIndex, setActiveVideoIndex] = useState(0);
  const [channelNameHint, setChannelNameHint] = useState<string>(CREATOR_INFO.channelName);
  const [episodeNumber, setEpisodeNumber] = useState(1);

  const designHistory = useHistory<DesignDocument>(createDefaultDesign());
  const design = designHistory.present;

  const [selectedLayerId, setSelectedLayerId] = useState<string | null>(null);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [showYtPreview, setShowYtPreview] = useState(true);
  const [restoredFromHistory, setRestoredFromHistory] = useState(false);

  const [templates, setTemplates] = useState<ThumbnailTemplate[]>([]);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [videoThumbCache, setVideoThumbCache] = useState<Record<string, string>>({});
  const [livePreviewUrl, setLivePreviewUrl] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    type: 'success' | 'error' | 'info';
  } | null>(null);

  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const activeVideo = videos[activeVideoIndex] ?? DEMO_VIDEO;
  const isRealVideo = activeVideo.videoId !== DEMO_VIDEO.videoId;

  const showToast = useCallback(
    (message: string, type: 'success' | 'error' | 'info' = 'info') => {
      setToast({ message, type });
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = window.setTimeout(() => setToast(null), 3800);
    },
    [],
  );

  const postToStudio = useCallback(
    (message: BridgeToStudioMessage) => {
      if (isModalMode && window.parent && window.parent !== window) {
        window.parent.postMessage(message, 'https://studio.youtube.com');
      }
    },
    [isModalMode],
  );

  const refreshTemplates = useCallback(async () => {
    const list = await listTemplates();
    setTemplates(list);
  }, []);

  const ensureVideoThumb = useCallback(
    async (video: VideoItem): Promise<string | undefined> => {
      if (!video.videoId || video.videoId === DEMO_VIDEO.videoId) return undefined;
      if (videoThumbCache[video.videoId]) return videoThumbCache[video.videoId];

      const res = await sendBackgroundMessage<{ dataUrl: string }>({
        type: 'FETCH_IMAGE_DATA_URL',
        url: video.thumbnailUrl,
        videoId: video.videoId,
      });

      if (res.ok && res.data?.dataUrl) {
        setVideoThumbCache((prev) => ({ ...prev, [video.videoId]: res.data!.dataUrl }));
        return res.data.dataUrl;
      }
      return undefined;
    },
    [videoThumbCache],
  );

  const loadVideoDesign = useCallback(
    async (video: VideoItem) => {
      void ensureVideoThumb(video);
      if (video.videoId === DEMO_VIDEO.videoId) {
        setRestoredFromHistory(false);
        return;
      }
      const saved = await getVideoProject(video.videoId);
      if (saved?.design) {
        designHistory.reset(structuredClone(saved.design));
        setSelectedLayerId(saved.design.layers[0]?.id ?? null);
        setRestoredFromHistory(true);
      } else {
        const fresh = createDefaultDesign();
        designHistory.reset(fresh);
        setSelectedLayerId(null);
        setRestoredFromHistory(false);
      }
    },
    [designHistory, ensureVideoThumb],
  );

  useEffect(() => {
    void ensureFontsLoaded();
    void refreshTemplates();

    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://studio.youtube.com') return;
      const data = event.data as BridgeToEditorMessage | undefined;
      if (!data || data.type !== 'YTB_THUMB_INIT') return;

      const payload: EditorInitPayload = data.payload;
      if (payload.channelName) setChannelNameHint(payload.channelName);
      if (payload.videos.length > 0) {
        setVideos(payload.videos);
        setActiveVideoIndex(0);
        setWorkspaceMode(payload.mode);
        if (payload.mode === 'single') {
          void loadVideoDesign(payload.videos[0]);
        } else {
          void ensureVideoThumb(payload.videos[0]);
        }
      }
    };

    window.addEventListener('message', onMessage);
    if (isModalMode) {
      postToStudio({ type: 'YTB_THUMB_READY' });
    }
    return () => window.removeEventListener('message', onMessage);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isModalMode]);

  const variableContext: VariableContext = useMemo(
    () => ({
      title: activeVideo.title,
      episode: episodeNumber,
      index: activeVideoIndex + 1,
      total: videos.length,
    }),
    [activeVideo.title, episodeNumber, activeVideoIndex, videos.length],
  );

  useEffect(() => {
    if (workspaceMode !== 'single' || !showYtPreview) return;
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      try {
        const rendered = await renderDesignOffscreen(design, {
          videoThumbnailDataUrl: videoThumbCache[activeVideo.videoId],
          variableContext,
          preferredFormat: 'jpeg',
          pixelRatio: 0.35,
        });
        if (!cancelled) setLivePreviewUrl(rendered.dataUrl);
      } catch {
        // Ignore transient render errors
      }
    }, 220);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [design, videoThumbCache, activeVideo.videoId, variableContext, workspaceMode, showYtPreview]);

  const updateBackground = useCallback(
    (patch: Partial<BackgroundConfig>) => {
      designHistory.set((prev) => ({
        ...prev,
        background: { ...prev.background, ...patch },
      }));
    },
    [designHistory],
  );

  const updateLayer = useCallback(
    (layerId: string, patch: Partial<Layer>, recordHistory = true) => {
      designHistory.set(
        (prev) => ({
          ...prev,
          layers: prev.layers.map((l) =>
            l.id === layerId ? ({ ...l, ...patch } as Layer) : l,
          ),
        }),
        recordHistory,
      );
    },
    [designHistory],
  );

  const addTextLayer = useCallback(() => {
    const id = `text-${Date.now()}`;
    const next: TextLayer = {
      id,
      type: 'text',
      name: t('newTextLayerName'),
      text: t('newTextDefault'),
      x: 120,
      y: 260,
      width: 780,
      height: 120,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'Be Vietnam Pro',
      fontSize: 72,
      fontWeight: '900',
      fontStyle: 'normal',
      align: 'left',
      fill: '#ffffff',
      stroke: '#000000',
      strokeWidth: 10,
      shadowEnabled: true,
      shadowColor: 'rgba(0,0,0,0.85)',
      shadowBlur: 18,
      shadowOffsetX: 0,
      shadowOffsetY: 6,
      backgroundEnabled: false,
      backgroundColor: '#000000',
      backgroundPaddingX: 20,
      backgroundPaddingY: 12,
      backgroundRadius: 14,
      lineHeight: 1.15,
      letterSpacing: 0,
      uppercase: false,
    };
    designHistory.set((prev) => ({ ...prev, layers: [...prev.layers, next] }));
    setSelectedLayerId(id);
  }, [designHistory, t]);

  const addBadgeLayer = useCallback(() => {
    const id = `badge-${Date.now()}`;
    const next: TextLayer = {
      id,
      type: 'text',
      name: t('newBadgeLayerName'),
      text: '#{{ep2}}',
      x: 56,
      y: 52,
      width: 210,
      height: 78,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      fontFamily: 'JetBrains Mono',
      fontSize: 48,
      fontWeight: '800',
      fontStyle: 'normal',
      align: 'center',
      fill: '#0f172a',
      stroke: '#000000',
      strokeWidth: 0,
      shadowEnabled: true,
      shadowColor: 'rgba(0,0,0,0.45)',
      shadowBlur: 18,
      shadowOffsetX: 0,
      shadowOffsetY: 6,
      backgroundEnabled: true,
      backgroundColor: '#facc15',
      backgroundPaddingX: 24,
      backgroundPaddingY: 12,
      backgroundRadius: 16,
      lineHeight: 1.1,
      letterSpacing: 1,
      uppercase: true,
    };
    designHistory.set((prev) => ({ ...prev, layers: [...prev.layers, next] }));
    setSelectedLayerId(id);
  }, [designHistory, t]);

  const addShapeLayer = useCallback(() => {
    const id = `shape-${Date.now()}`;
    const next: ShapeLayer = {
      id,
      type: 'shape',
      name: t('newShapeLayerName'),
      shapeType: 'rect',
      x: 80,
      y: 80,
      width: 340,
      height: 110,
      rotation: 0,
      opacity: 0.92,
      visible: true,
      locked: false,
      fill: '#dc2626',
      gradientEnabled: false,
      gradientStart: '#ef4444',
      gradientEnd: '#991b1b',
      stroke: '#ffffff',
      strokeWidth: 0,
      cornerRadius: 18,
    };
    designHistory.set((prev) => ({ ...prev, layers: [...prev.layers, next] }));
    setSelectedLayerId(id);
  }, [designHistory, t]);

  const addImageFromFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        const img = await loadHtmlImage(dataUrl);
        const maxSide = 360;
        const scale = Math.min(maxSide / img.width, maxSide / img.height, 1);
        const id = `img-${Date.now()}`;
        const next: ImageLayer = {
          id,
          type: 'image',
          name: file.name.replace(/\.[^.]+$/, '') || t('newImageFallbackName'),
          src: dataUrl,
          x: 860,
          y: 80,
          width: Math.max(64, Math.round(img.width * scale)),
          height: Math.max(64, Math.round(img.height * scale)),
          rotation: 0,
          opacity: 1,
          visible: true,
          locked: false,
          cornerRadius: 12,
          shadowEnabled: true,
          shadowColor: 'rgba(0,0,0,0.65)',
          shadowBlur: 18,
        };
        designHistory.set((prev) => ({ ...prev, layers: [...prev.layers, next] }));
        setSelectedLayerId(id);
        showToast(t('toastImageInserted'), 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : t('toastExportError'), 'error');
      }
    },
    [designHistory, showToast, t],
  );

  const uploadBackgroundFile = useCallback(
    async (file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        updateBackground({ type: 'image', imageDataUrl: dataUrl });
        showToast(t('toastBgUpdated'), 'success');
      } catch {
        showToast(t('toastExportError'), 'error');
      }
    },
    [updateBackground, showToast, t],
  );

  const replaceImageLayerFile = useCallback(
    async (layerId: string, file: File) => {
      try {
        const dataUrl = await readFileAsDataUrl(file);
        updateLayer(layerId, { src: dataUrl });
      } catch {
        showToast(t('toastExportError'), 'error');
      }
    },
    [updateLayer, showToast, t],
  );

  const moveLayer = useCallback(
    (id: string, direction: 'up' | 'down') => {
      designHistory.set((prev) => {
        const idx = prev.layers.findIndex((l) => l.id === id);
        if (idx < 0) return prev;
        const target = direction === 'up' ? idx + 1 : idx - 1;
        if (target < 0 || target >= prev.layers.length) return prev;
        const next = [...prev.layers];
        const [item] = next.splice(idx, 1);
        next.splice(target, 0, item);
        return { ...prev, layers: next };
      });
    },
    [designHistory],
  );

  const duplicateLayer = useCallback(
    (id: string) => {
      designHistory.set((prev) => {
        const source = prev.layers.find((l) => l.id === id);
        if (!source) return prev;
        const copy: Layer = {
          ...structuredClone(source),
          id: `${source.type}-${Date.now()}`,
          name: `${source.name} ${t('copySuffix')}`,
          x: source.x + 28,
          y: source.y + 28,
        };
        setSelectedLayerId(copy.id);
        return { ...prev, layers: [...prev.layers, copy] };
      });
    },
    [designHistory, t],
  );

  const deleteLayer = useCallback(
    (id: string) => {
      designHistory.set((prev) => ({
        ...prev,
        layers: prev.layers.filter((l) => l.id !== id),
      }));
      setSelectedLayerId((curr) => (curr === id ? null : curr));
    },
    [designHistory],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingField =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT' ||
        target?.isContentEditable;

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        if (isEditingField) return;
        e.preventDefault();
        if (e.shiftKey) {
          designHistory.redo();
        } else {
          designHistory.undo();
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'y') {
        if (isEditingField) return;
        e.preventDefault();
        designHistory.redo();
        return;
      }

      if (isEditingField || workspaceMode !== 'single') return;

      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedLayerId) {
        e.preventDefault();
        deleteLayer(selectedLayerId);
        return;
      }

      if (
        selectedLayerId &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        const layer = design.layers.find((l) => l.id === selectedLayerId);
        if (!layer || layer.locked) return;
        e.preventDefault();
        const step = e.shiftKey ? 10 : 2;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        updateLayer(selectedLayerId, { x: layer.x + dx, y: layer.y + dy }, false);
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      if (workspaceMode !== 'single') return;
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            e.preventDefault();
            void addImageFromFile(file);
            return;
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    workspaceMode,
    selectedLayerId,
    design.layers,
    designHistory,
    deleteLayer,
    updateLayer,
    addImageFromFile,
  ]);

  const handleDownloadCurrent = async () => {
    try {
      const rendered = await renderDesignOffscreen(design, {
        videoThumbnailDataUrl: videoThumbCache[activeVideo.videoId],
        variableContext,
        preferredFormat: 'jpeg',
        pixelRatio: 1,
      });
      const a = document.createElement('a');
      a.href = rendered.dataUrl;
      a.download = `thumbnail-${activeVideo.videoId}.${rendered.mimeType === 'image/png' ? 'png' : 'jpg'}`;
      a.click();
      showToast(
        `${t('toastDownloadDone')} (${Math.round(rendered.byteSize / 1024)} KB).`,
        'success',
      );
    } catch {
      showToast(t('toastExportError'), 'error');
    }
  };

  const handleUploadCurrentToYouTube = async () => {
    if (!isRealVideo) {
      showToast(t('toastDemoMode'), 'info');
      return;
    }

    setUploading(true);
    try {
      const rendered = await renderDesignOffscreen(design, {
        videoThumbnailDataUrl: videoThumbCache[activeVideo.videoId],
        variableContext,
        preferredFormat: 'jpeg',
        pixelRatio: 1,
      });

      const res = await sendBackgroundMessage({
        type: 'UPLOAD_THUMBNAIL',
        videoId: activeVideo.videoId,
        base64Data: rendered.base64,
        mimeType: rendered.mimeType,
      });

      if (!res.ok) {
        showToast(res.error || t('toastUploadFailed'), 'error');
        return;
      }

      const resolvedToSave: DesignDocument = {
        ...structuredClone(design),
        layers: design.layers.map((l) =>
          l.type === 'text' ? { ...l, text: resolveTemplateText(l.text, variableContext) } : l,
        ),
      };
      await saveVideoProject(activeVideo.videoId, activeVideo.title, resolvedToSave);
      setRestoredFromHistory(true);

      postToStudio({
        type: 'YTB_THUMB_UPDATED',
        updates: [{ videoId: activeVideo.videoId, dataUrl: rendered.dataUrl }],
      });

      showToast(
        `${t('toastUploadSuccess')} (${Math.round(rendered.byteSize / 1024)} KB)!`,
        'success',
      );

      if (isModalMode && videos.length === 1) {
        window.setTimeout(() => postToStudio({ type: 'YTB_THUMB_CLOSE' }), 900);
      }
    } finally {
      setUploading(false);
    }
  };

  const handleApplyTemplate = (template: ThumbnailTemplate, keepVideoBg: boolean) => {
    const cloned = structuredClone(template.design);
    if (keepVideoBg) {
      cloned.background = {
        ...design.background,
        type: 'video',
      };
    }
    designHistory.set(cloned);
    setSelectedLayerId(cloned.layers[0]?.id ?? null);
    showToast(`${t('toastTemplateApplied')} "${template.name}".`, 'success');
  };

  const handleResetVideoProject = async () => {
    if (isRealVideo) {
      await deleteVideoProject(activeVideo.videoId);
    }
    const fresh = createDefaultDesign();
    designHistory.set(fresh);
    setSelectedLayerId(null);
    setRestoredFromHistory(false);
    showToast(t('toastResetVideo'), 'info');
  };

  const selectedLayer = design.layers.find((l) => l.id === selectedLayerId) ?? null;

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#0f0f0f] text-[#f1f1f1]">
      {/* Top Header Bar */}
      <header className="h-14 shrink-0 border-b border-zinc-800 bg-[#16161a] px-3.5 flex items-center gap-3">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center font-black text-xs text-white shadow">
            TS
          </div>
          <div className="leading-tight hidden sm:block">
            <div className="text-xs font-bold text-white">{t('appName')}</div>
            <div className="text-[10px] text-zinc-400 truncate max-w-[210px]">
              {activeVideo.title}
            </div>
          </div>
        </div>

        {videos.length > 1 && (
          <div className="flex bg-zinc-900 p-0.5 rounded-lg border border-zinc-800 shrink-0">
            <button
              type="button"
              onClick={() => setWorkspaceMode('single')}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                workspaceMode === 'single'
                  ? 'bg-zinc-700 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {t('modeSingle')}
            </button>
            <button
              type="button"
              onClick={() => setWorkspaceMode('bulk')}
              className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium transition cursor-pointer ${
                workspaceMode === 'bulk'
                  ? 'bg-red-600 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              {t('modeBulk')} ({videos.length})
            </button>
          </div>
        )}

        {workspaceMode === 'single' && (
          <div className="flex items-center gap-1.5">
            <div className="flex bg-zinc-900 rounded-lg border border-zinc-800 p-0.5">
              <button
                type="button"
                disabled={!designHistory.canUndo}
                title={t('undoTitle')}
                onClick={designHistory.undo}
                className="p-1.5 rounded hover:bg-zinc-800 disabled:opacity-30 text-zinc-200 cursor-pointer"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                disabled={!designHistory.canRedo}
                title={t('redoTitle')}
                onClick={designHistory.redo}
                className="p-1.5 rounded hover:bg-zinc-800 disabled:opacity-30 text-zinc-200 cursor-pointer"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="hidden lg:flex items-center gap-1 bg-zinc-900 border border-zinc-800 rounded-lg px-2 py-1">
              <span className="text-[11px] text-zinc-400">{t('episodeShort')}</span>
              <input
                type="number"
                min={0}
                value={episodeNumber}
                onChange={(e) => setEpisodeNumber(Math.max(0, Number(e.target.value)))}
                className="w-11 bg-transparent text-xs font-mono text-amber-300 focus:outline-none"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowSafeZone((v) => !v)}
              title={t('safeZoneTitle')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                showSafeZone
                  ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('safeZoneBtn')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowYtPreview((v) => !v)}
              title={t('previewYtTitle')}
              className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs border cursor-pointer ${
                showYtPreview
                  ? 'bg-sky-500/15 border-sky-500/40 text-sky-300'
                  : 'bg-zinc-900 border-zinc-800 text-zinc-400'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('previewYtBtn')}</span>
            </button>
          </div>
        )}

        <div className="flex-1" />

        {/* Language Switcher */}
        <div className="flex bg-zinc-900 rounded-lg p-0.5 border border-zinc-800 shrink-0">
          {(['vi', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLocale(lang)}
              className={`px-2 py-1 rounded text-[10px] font-bold uppercase cursor-pointer transition ${
                locale === lang ? 'bg-zinc-700 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setTemplatesOpen(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-100 cursor-pointer border border-white/10"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden sm:inline">{t('templatesBtn')}</span>
        </button>

        {workspaceMode === 'single' && (
          <>
            <button
              type="button"
              onClick={() => void handleDownloadCurrent()}
              title={t('downloadTitle')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs font-medium text-zinc-200 cursor-pointer border border-white/10"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden md:inline">{t('downloadBtn')}</span>
            </button>

            <button
              type="button"
              disabled={uploading}
              onClick={() => void handleUploadCurrentToYouTube()}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 disabled:opacity-50 text-xs font-semibold text-white cursor-pointer shadow-lg shadow-red-900/30"
            >
              {uploading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <UploadCloud className="w-4 h-4" />
              )}
              {uploading ? t('savingBtn') : t('saveToYouTubeBtn')}
            </button>
          </>
        )}

        {isModalMode && (
          <button
            type="button"
            aria-label={t('closeEditorLabel')}
            onClick={() => postToStudio({ type: 'YTB_THUMB_CLOSE' })}
            className="p-1.5 rounded-lg hover:bg-zinc-800 text-zinc-400 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </header>

      {workspaceMode === 'single' && restoredFromHistory && (
        <div className="px-4 py-1.5 bg-sky-500/10 border-b border-sky-500/20 flex items-center justify-between text-xs text-sky-200">
          <span className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-sky-400" />
            {t('restoredBanner')}
          </span>
          <button
            type="button"
            onClick={() => void handleResetVideoProject()}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-sky-500/20 hover:bg-sky-500/30 text-[11px] font-medium cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" /> {t('resetFromOriginal')}
          </button>
        </div>
      )}

      {workspaceMode === 'bulk' ? (
        <BulkModeView
          initialVideos={videos}
          templates={templates}
          videoThumbCache={videoThumbCache}
          onEnsureVideoThumb={ensureVideoThumb}
          onSwitchToDesigner={() => setWorkspaceMode('single')}
          onEditSingleVideo={(video, resolvedDesign) => {
            const idx = videos.findIndex((v) => v.videoId === video.videoId);
            if (idx >= 0) setActiveVideoIndex(idx);
            designHistory.reset(resolvedDesign);
            setSelectedLayerId(resolvedDesign.layers[0]?.id ?? null);
            setWorkspaceMode('single');
          }}
          onThumbnailsUploaded={(updates) => {
            postToStudio({ type: 'YTB_THUMB_UPDATED', updates });
          }}
          onToast={showToast}
        />
      ) : (
        <div className="flex-1 flex overflow-hidden">
          <LayerPanel
            layers={design.layers}
            selectedLayerId={selectedLayerId}
            onSelectLayer={setSelectedLayerId}
            onAddText={addTextLayer}
            onAddBadge={addBadgeLayer}
            onAddShape={addShapeLayer}
            onAddImageFile={(f) => void addImageFromFile(f)}
            onToggleVisible={(id) => {
              const target = design.layers.find((l) => l.id === id);
              if (target) updateLayer(id, { visible: !target.visible });
            }}
            onToggleLock={(id) => {
              const target = design.layers.find((l) => l.id === id);
              if (target) updateLayer(id, { locked: !target.locked });
            }}
            onMoveLayer={moveLayer}
            onDuplicateLayer={duplicateLayer}
            onDeleteLayer={deleteLayer}
          />

          <main className="flex-1 flex flex-col min-w-0 overflow-hidden">
            <CanvasStage
              design={design}
              videoThumbnailDataUrl={videoThumbCache[activeVideo.videoId]}
              variableContext={variableContext}
              selectedLayerId={selectedLayerId}
              showSafeZone={showSafeZone}
              durationText={activeVideo.duration || '12:34'}
              onSelectLayer={setSelectedLayerId}
              onUpdateLayer={updateLayer}
              onDoubleClickText={(layerId) => {
                setSelectedLayerId(layerId);
                window.setTimeout(() => textAreaRef.current?.focus(), 30);
              }}
            />

            {showYtPreview && (
              <YouTubePreview
                previewDataUrl={livePreviewUrl}
                videoTitle={activeVideo.title}
                channelName={channelNameHint}
                duration={activeVideo.duration || '12:34'}
              />
            )}
          </main>

          <PropertiesPanel
            background={design.background}
            selectedLayer={selectedLayer}
            textAreaRef={textAreaRef}
            onUpdateBackground={updateBackground}
            onUploadBackgroundFile={(f) => void uploadBackgroundFile(f)}
            onUpdateLayer={updateLayer}
            onReplaceImageLayerFile={(id, f) => void replaceImageLayerFile(id, f)}
          />
        </div>
      )}

      <TemplatesModal
        open={templatesOpen}
        templates={templates}
        currentDesign={design}
        sampleTitle={activeVideo.title}
        onClose={() => setTemplatesOpen(false)}
        onRefreshTemplates={refreshTemplates}
        onApplyTemplate={handleApplyTemplate}
        onToast={showToast}
      />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-4 right-4 z-50 px-4 py-2.5 rounded-xl text-xs font-medium shadow-2xl border max-w-md ${
            toast.type === 'success'
              ? 'bg-emerald-950/95 border-emerald-500/50 text-emerald-100'
              : toast.type === 'error'
                ? 'bg-red-950/95 border-red-500/50 text-red-100'
                : 'bg-zinc-900/95 border-zinc-700 text-zinc-100'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
};
