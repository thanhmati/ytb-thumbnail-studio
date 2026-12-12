import type {
  BackgroundRequest,
  BackgroundResponse,
  StudioContentRequest,
  UpdateStatus,
} from '../shared/types';
import { isNewerVersion } from '../shared/version';

const UPDATE_ALARM_NAME = 'check-extension-update';
const UPDATE_STORAGE_KEY = 'ytb_thumb_update_status_v1';
const VERSION_MANIFEST_URL =
  'https://thanhmati.github.io/ytb-thumbnail-studio/version.json';
const FALLBACK_DOWNLOAD_URL =
  'https://github.com/thanhmati/ytb-thumbnail-studio/releases/latest/download/thumbnail-studio-for-youtube-latest.zip';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function applyUpdateBadge(hasUpdate: boolean): Promise<void> {
  try {
    if (hasUpdate) {
      await chrome.action.setBadgeText({ text: 'NEW' });
      await chrome.action.setBadgeBackgroundColor({ color: '#dc2626' });
    } else {
      await chrome.action.setBadgeText({ text: '' });
    }
  } catch {
    // Non-fatal
  }
}

async function checkForUpdates(): Promise<BackgroundResponse<UpdateStatus>> {
  const currentVersion = chrome.runtime.getManifest().version;
  try {
    const res = await fetch(`${VERSION_MANIFEST_URL}?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!res.ok) {
      return {
        ok: false,
        error: `HTTP ${res.status}`,
        code: 'NETWORK',
      };
    }

    const payload = (await res.json()) as {
      version?: string;
      downloadUrl?: string;
      notes?: string;
    };

    const latestVersion = (payload.version || currentVersion).trim();
    const hasUpdate = isNewerVersion(latestVersion, currentVersion);
    const status: UpdateStatus = {
      currentVersion,
      latestVersion,
      hasUpdate,
      downloadUrl: payload.downloadUrl || FALLBACK_DOWNLOAD_URL,
      notes: payload.notes,
      checkedAt: Date.now(),
    };

    await chrome.storage.local.set({ [UPDATE_STORAGE_KEY]: status });
    await applyUpdateBadge(hasUpdate);

    return { ok: true, data: status };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : String(err),
      code: 'NETWORK',
    };
  }
}

async function getStoredUpdateStatus(): Promise<BackgroundResponse<UpdateStatus>> {
  const currentVersion = chrome.runtime.getManifest().version;
  const stored = await chrome.storage.local.get(UPDATE_STORAGE_KEY);
  const cached = stored[UPDATE_STORAGE_KEY] as UpdateStatus | undefined;

  if (cached && cached.checkedAt && Date.now() - cached.checkedAt < 6 * 60 * 60 * 1000) {
    // Re-evaluate against current manifest version in case the user just updated & reloaded
    const hasUpdate = isNewerVersion(cached.latestVersion, currentVersion);
    const normalized: UpdateStatus = {
      ...cached,
      currentVersion,
      hasUpdate,
    };
    await applyUpdateBadge(hasUpdate);
    return { ok: true, data: normalized };
  }

  return checkForUpdates();
}

async function scheduleUpdateAlarm(): Promise<void> {
  try {
    await chrome.alarms.create(UPDATE_ALARM_NAME, {
      delayInMinutes: 1,
      periodInMinutes: 60 * 24,
    });
  } catch {
    // Ignore alarm scheduling errors
  }
}

chrome.runtime.onInstalled.addListener(() => {
  void scheduleUpdateAlarm();
  void checkForUpdates();
});

chrome.runtime.onStartup.addListener(() => {
  void scheduleUpdateAlarm();
  void checkForUpdates();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === UPDATE_ALARM_NAME) {
    void checkForUpdates();
  }
});

function waitForTabComplete(tabId: number, timeoutMs = 30_000): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
      reject(new Error('YouTube Studio took too long to load.'));
    }, timeoutMs);

    const cleanup = () => {
      clearTimeout(timer);
      chrome.tabs.onUpdated.removeListener(onUpdated);
      chrome.tabs.onRemoved.removeListener(onRemoved);
    };

    const onUpdated = (updatedTabId: number, changeInfo: chrome.tabs.TabChangeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        cleanup();
        resolve();
      }
    };

    const onRemoved = (removedTabId: number) => {
      if (removedTabId === tabId) {
        cleanup();
        reject(new Error('Background Studio tab was closed before upload completed.'));
      }
    };

    chrome.tabs.onUpdated.addListener(onUpdated);
    chrome.tabs.onRemoved.addListener(onRemoved);
  });
}

async function sendToTabWithRetry<T>(
  tabId: number,
  message: StudioContentRequest,
  maxAttempts = 12,
): Promise<BackgroundResponse<T>> {
  let lastError = 'Could not communicate with YouTube Studio tab.';

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const response = (await chrome.tabs.sendMessage(tabId, message)) as
        | BackgroundResponse<T>
        | undefined;
      if (response) return response;
    } catch (err) {
      lastError = err instanceof Error ? err.message : String(err);
    }
    await sleep(350);
  }

  return {
    ok: false,
    error: lastError,
    code: 'TIMEOUT',
  };
}

async function handleStudioUpload(
  videoId: string,
  base64Data: string,
  mimeType: 'image/jpeg' | 'image/png',
  senderTabId?: number,
): Promise<BackgroundResponse<{ videoId: string }>> {
  if (typeof senderTabId === 'number') {
    try {
      const checkRes = (await chrome.tabs.sendMessage(senderTabId, {
        type: 'STUDIO_CHECK_ON_EDIT_PAGE',
        videoId,
      } satisfies StudioContentRequest)) as BackgroundResponse<{ onEditPage: boolean }> | undefined;

      if (checkRes?.ok && checkRes.data?.onEditPage) {
        return await sendToTabWithRetry<{ videoId: string }>(
          senderTabId,
          {
            type: 'STUDIO_EXECUTE_UPLOAD',
            videoId,
            base64Data,
            mimeType,
          },
          3,
        );
      }
    } catch {
      // Fall through to background tab upload
    }
  }

  const editUrl = `https://studio.youtube.com/video/${encodeURIComponent(videoId)}/edit`;
  let bgTabId: number | undefined;

  try {
    const createdTab = await chrome.tabs.create({
      url: editUrl,
      active: false,
    });
    bgTabId = createdTab.id;

    if (typeof bgTabId !== 'number') {
      return {
        ok: false,
        error: 'Could not open YouTube Studio background tab.',
        code: 'UNKNOWN',
      };
    }

    await waitForTabComplete(bgTabId, 30_000);
    await sleep(450);

    return await sendToTabWithRetry<{ videoId: string }>(
      bgTabId,
      {
        type: 'STUDIO_EXECUTE_UPLOAD',
        videoId,
        base64Data,
        mimeType,
      },
      15,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: msg,
      code: 'TIMEOUT',
    };
  } finally {
    if (typeof bgTabId === 'number') {
      try {
        await chrome.tabs.remove(bgTabId);
      } catch {
        // Tab may already be closed
      }
    }
  }
}

async function blobToDataUrl(blob: Blob): Promise<string> {
  const buf = await blob.arrayBuffer();
  const bytes = new Uint8Array(buf);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  const mime = blob.type || 'image/jpeg';
  return `data:${mime};base64,${btoa(binary)}`;
}

async function handleFetchImageDataUrl(
  url: string,
  videoId?: string,
): Promise<BackgroundResponse<{ dataUrl: string }>> {
  const candidates: string[] = [];
  if (videoId) {
    candidates.push(`https://i.ytimg.com/vi/${videoId}/maxresdefault.jpg`);
    candidates.push(`https://i.ytimg.com/vi/${videoId}/sddefault.jpg`);
    candidates.push(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
  }
  if (url && !candidates.includes(url)) {
    candidates.push(url);
  }

  for (const candidate of candidates) {
    try {
      const res = await fetch(candidate, { cache: 'no-store' });
      if (!res.ok) continue;
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.startsWith('image/')) continue;
      const blob = await res.blob();
      if (candidate.includes('maxresdefault') && blob.size < 2500) continue;
      const dataUrl = await blobToDataUrl(blob);
      return { ok: true, data: { dataUrl } };
    } catch {
      // Try next candidate
    }
  }

  return {
    ok: false,
    error: 'Could not load current video thumbnail.',
    code: 'NETWORK',
  };
}

chrome.runtime.onMessage.addListener((message: BackgroundRequest, sender, sendResponse) => {
  (async () => {
    try {
      switch (message.type) {
        case 'UPLOAD_THUMBNAIL': {
          sendResponse(
            await handleStudioUpload(
              message.videoId,
              message.base64Data,
              message.mimeType,
              sender.tab?.id,
            ),
          );
          return;
        }
        case 'FETCH_IMAGE_DATA_URL': {
          sendResponse(await handleFetchImageDataUrl(message.url, message.videoId));
          return;
        }
        case 'OPEN_EDITOR_TAB': {
          const targetUrl = chrome.runtime.getURL(`editor.html${message.hash ?? ''}`);
          await chrome.tabs.create({ url: targetUrl });
          sendResponse({ ok: true });
          return;
        }
        case 'GET_UPDATE_STATUS': {
          sendResponse(await getStoredUpdateStatus());
          return;
        }
        case 'CHECK_FOR_UPDATES': {
          sendResponse(await checkForUpdates());
          return;
        }
        default: {
          sendResponse({ ok: false, error: 'Unsupported message type', code: 'UNKNOWN' });
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      sendResponse({ ok: false, error: msg, code: 'UNKNOWN' });
    }
  })();

  return true;
});
