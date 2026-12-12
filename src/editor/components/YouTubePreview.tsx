import React from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import { useI18n } from '../../shared/i18n';

interface YouTubePreviewProps {
  previewDataUrl: string | null;
  videoTitle: string;
  channelName: string;
  duration?: string;
}

export const YouTubePreview: React.FC<YouTubePreviewProps> = ({
  previewDataUrl,
  videoTitle,
  channelName,
  duration = '12:34',
}) => {
  const { t } = useI18n();

  return (
    <div className="border-t border-zinc-800 bg-[#111114] px-4 py-3 flex items-center gap-5 overflow-x-auto shrink-0">
      <div className="shrink-0">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 mb-1">
          {t('ytPreviewHeading')}
        </div>
        <p className="text-[11px] text-zinc-500 max-w-[148px] leading-snug">
          {t('ytPreviewDesc')}
        </p>
      </div>

      {/* Desktop Home Feed Preview */}
      <div className="shrink-0 flex items-start gap-2.5">
        <div className="w-[248px]">
          <div className="flex items-center gap-1 text-[10px] text-zinc-500 mb-1">
            <Monitor className="w-3 h-3" /> {t('desktopFeed')}
          </div>
          <div className="rounded-lg overflow-hidden bg-zinc-900 relative aspect-video border border-white/10">
            {previewDataUrl ? (
              <img src={previewDataUrl} alt="Desktop preview" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-[11px] text-zinc-500">
                {t('rendering')}
              </div>
            )}
            <span className="absolute bottom-1.5 right-1.5 bg-black/85 text-white text-[10px] font-semibold px-1.5 py-0.5 rounded">
              {duration}
            </span>
          </div>
          <div className="mt-1.5 flex gap-2">
            <div className="w-7 h-7 rounded-full bg-blue-600 text-[10px] font-bold flex items-center justify-center shrink-0">
              &lt;/&gt;
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-zinc-100 line-clamp-2 leading-tight">
                {videoTitle || t('sampleVideoTitle')}
              </div>
              <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                {channelName} • {t('sampleViewsDesktop')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Suggested / Small List Preview */}
      <div className="shrink-0">
        <div className="flex items-center gap-1 text-[10px] text-zinc-500 mb-1">
          <Smartphone className="w-3 h-3" /> {t('mobileFeed')}
        </div>
        <div className="flex gap-2.5 w-[290px] bg-zinc-900/60 p-2 rounded-lg border border-white/5">
          <div className="w-[144px] shrink-0 rounded-md overflow-hidden relative aspect-video bg-zinc-950">
            {previewDataUrl ? (
              <img src={previewDataUrl} alt="Mobile preview" className="w-full h-full object-cover" />
            ) : (
              <div className="w-full h-full bg-zinc-900" />
            )}
            <span className="absolute bottom-1 right-1 bg-black/85 text-white text-[9px] font-semibold px-1 py-0.5 rounded">
              {duration}
            </span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[11px] font-semibold text-zinc-100 line-clamp-2 leading-snug">
              {videoTitle || t('sampleVideoTitle')}
            </div>
            <div className="text-[10px] text-zinc-400 truncate mt-1">{channelName}</div>
            <div className="text-[10px] text-zinc-500">{t('sampleViewsMobile')}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
