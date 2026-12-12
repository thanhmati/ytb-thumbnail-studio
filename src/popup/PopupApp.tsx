import React, { useEffect, useState } from 'react';
import {
  Download,
  ExternalLink,
  LayoutTemplate,
  Loader2,
  RefreshCw,
  Sparkles,
  Youtube,
} from 'lucide-react';
import { CREATOR_INFO, useI18n } from '../shared/i18n';
import { sendBackgroundMessage } from '../shared/messaging';
import type { UpdateStatus } from '../shared/types';

export const PopupApp: React.FC = () => {
  const { locale, setLocale, t } = useI18n();
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState<string | null>(null);

  const currentVersion =
    typeof chrome !== 'undefined' && chrome.runtime?.getManifest
      ? chrome.runtime.getManifest().version
      : '1.0.2';

  useEffect(() => {
    let active = true;
    const loadUpdate = async () => {
      const res = await sendBackgroundMessage<UpdateStatus>({ type: 'GET_UPDATE_STATUS' });
      if (active && res.ok && res.data) {
        setUpdateStatus(res.data);
      }
    };
    void loadUpdate();
    return () => {
      active = false;
    };
  }, []);

  const handleManualCheck = async () => {
    setChecking(true);
    setCheckFeedback(null);
    try {
      const res = await sendBackgroundMessage<UpdateStatus>({ type: 'CHECK_FOR_UPDATES' });
      if (res.ok && res.data) {
        setUpdateStatus(res.data);
        if (!res.data.hasUpdate) {
          setCheckFeedback(t('popupUpToDate'));
          window.setTimeout(() => setCheckFeedback(null), 3000);
        }
      } else {
        setCheckFeedback(t('popupCheckUpdateError'));
        window.setTimeout(() => setCheckFeedback(null), 3000);
      }
    } finally {
      setChecking(false);
    }
  };

  const openStudio = async () => {
    await chrome.tabs.create({ url: 'https://studio.youtube.com/' });
    window.close();
  };

  const openEditor = async () => {
    await sendBackgroundMessage({ type: 'OPEN_EDITOR_TAB', hash: '' });
    window.close();
  };

  const openCreatorChannel = async () => {
    await chrome.tabs.create({ url: CREATOR_INFO.channelUrl });
    window.close();
  };

  const openDownloadUpdate = async () => {
    const url =
      updateStatus?.downloadUrl ||
      'https://github.com/thanhmati/ytb-thumbnail-studio/releases/latest/download/thumbnail-studio-for-youtube-latest.zip';
    await chrome.tabs.create({ url });
  };

  const handleReloadExtension = () => {
    if (typeof chrome !== 'undefined' && chrome.runtime?.reload) {
      chrome.runtime.reload();
    }
  };

  return (
    <div className="p-4 space-y-3.5 text-xs bg-[#0f0f0f] text-[#f1f1f1]">
      {/* Header + Language switcher */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="./icons/icon-48.png"
            alt="Thumbnail Studio"
            className="w-8 h-8 rounded-lg shadow shrink-0"
          />
          <div className="min-w-0">
            <h1 className="text-sm font-bold text-white leading-tight truncate">
              {t('appName')}
            </h1>
            <p className="text-[11px] text-zinc-400 truncate">{t('appTagline')}</p>
          </div>
        </div>

        <div className="flex bg-zinc-900 rounded-lg p-0.5 border border-zinc-800 shrink-0">
          {(['vi', 'en'] as const).map((lang) => (
            <button
              key={lang}
              type="button"
              onClick={() => setLocale(lang)}
              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase cursor-pointer transition ${
                locale === lang ? 'bg-red-600 text-white' : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {lang}
            </button>
          ))}
        </div>
      </div>

      {/* Update Available Banner (only shown when a newer version is detected) */}
      {updateStatus?.hasUpdate && (
        <div className="rounded-xl p-3 border bg-amber-500/10 border-amber-500/35 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="font-bold text-amber-200 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              {t('popupUpdateAvailable')} v{updateStatus.latestVersion}
            </div>
            <span className="text-[10px] font-mono text-zinc-400">v{currentVersion}</span>
          </div>

          {updateStatus.notes && (
            <p className="text-[11px] text-amber-100/80 leading-snug">{updateStatus.notes}</p>
          )}

          <div className="grid grid-cols-2 gap-1.5 pt-0.5">
            <button
              type="button"
              onClick={() => void openDownloadUpdate()}
              className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-zinc-950 font-bold text-[11px] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              {t('popupDownloadUpdate')}
            </button>
            <button
              type="button"
              onClick={handleReloadExtension}
              className="flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-semibold text-[11px] border border-white/10 cursor-pointer"
            >
              <RefreshCw className="w-3 h-3" />
              {t('popupReloadExt')}
            </button>
          </div>

          <p className="text-[10.5px] text-zinc-400 leading-snug">{t('popupUpdateHint')}</p>
        </div>
      )}

      {/* Quick Actions */}
      <div className="space-y-2">
        <button
          type="button"
          onClick={() => void openStudio()}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold cursor-pointer"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          {t('popupOpenStudio')}
        </button>

        <button
          type="button"
          onClick={() => void openEditor()}
          className="w-full flex items-center justify-center gap-2 py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-100 font-medium cursor-pointer border border-white/10"
        >
          <LayoutTemplate className="w-3.5 h-3.5 text-amber-400" />
          {t('popupOpenEditor')}
        </button>
      </div>

      <p className="text-[11px] text-zinc-400 leading-relaxed">{t('popupHowTo')}</p>

      {/* Version & Manual Update Check Row */}
      <div className="flex items-center justify-between gap-2 text-[11px] text-zinc-500 pt-1">
        <span className="font-mono">v{currentVersion}</span>
        {checkFeedback ? (
          <span className="text-emerald-400 font-medium">{checkFeedback}</span>
        ) : (
          <button
            type="button"
            disabled={checking}
            onClick={() => void handleManualCheck()}
            className="inline-flex items-center gap-1 text-zinc-400 hover:text-white cursor-pointer disabled:opacity-50"
          >
            {checking ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            {checking ? t('popupCheckingUpdate') : t('popupCheckUpdate')}
          </button>
        )}
      </div>

      {/* Subtle Creator Credit Footer */}
      <div className="pt-2.5 border-t border-zinc-800/90 flex items-center justify-between gap-2 text-[11px]">
        <div className="text-zinc-500 min-w-0 truncate">
          {t('popupCreatedBy')}{' '}
          <span className="text-zinc-300 font-medium">{CREATOR_INFO.authorName}</span>
        </div>
        <button
          type="button"
          onClick={() => void openCreatorChannel()}
          className="inline-flex items-center gap-1 text-red-400 hover:text-red-300 font-semibold shrink-0 cursor-pointer"
        >
          <Youtube className="w-3.5 h-3.5" />
          {CREATOR_INFO.channelName}
        </button>
      </div>
    </div>
  );
};
