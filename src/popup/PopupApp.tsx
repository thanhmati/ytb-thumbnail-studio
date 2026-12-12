import React from 'react';
import { CheckCircle2, ExternalLink, LayoutTemplate, Youtube } from 'lucide-react';
import { CREATOR_INFO, useI18n } from '../shared/i18n';
import { sendBackgroundMessage } from '../shared/messaging';

export const PopupApp: React.FC = () => {
  const { locale, setLocale, t } = useI18n();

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

  return (
    <div className="p-4 space-y-3.5 text-xs bg-[#0f0f0f] text-[#f1f1f1]">
      {/* Header + Language switcher */}
      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-zinc-800">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-red-500 to-rose-700 flex items-center justify-center font-black text-xs text-white shadow shrink-0">
            TS
          </div>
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

      {/* Zero-OAuth Ready Status Card */}
      <div className="rounded-xl p-3 border bg-emerald-500/10 border-emerald-500/30 flex items-center gap-2.5">
        <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
        <div className="min-w-0">
          <div className="font-semibold text-white">{t('popupReadyTitle')}</div>
          <div className="text-[11px] text-zinc-300 leading-snug mt-0.5">
            {t('popupReadyDesc')}
          </div>
        </div>
      </div>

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
