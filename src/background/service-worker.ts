import type {
  BackgroundRequest,
  BackgroundResponse,
  StudioContentRequest,
} from '../shared/types';

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
  // Fast path: if the user is already on /video/<videoId>/edit, upload directly on that tab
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

  // Standard path: open video edit page in a background tab, upload & save, then close tab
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
    // Allow Polymer components on YouTube Studio a brief moment to initialize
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
      // YouTube placeholder 404 image for maxresdefault is tiny (< 2.5KB)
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
