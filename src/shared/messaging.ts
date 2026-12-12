import type { BackgroundRequest, BackgroundResponse } from './types';

export function isExtensionContext(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.runtime?.id);
}

export async function sendBackgroundMessage<T = unknown>(
  message: BackgroundRequest,
): Promise<BackgroundResponse<T>> {
  if (!isExtensionContext()) {
    return {
      ok: false,
      error: 'Extension chưa chạy trong môi trường Chrome Extension.',
      code: 'UNKNOWN',
    };
  }

  try {
    const response = (await chrome.runtime.sendMessage(message)) as BackgroundResponse<T> | undefined;
    if (!response) {
      return {
        ok: false,
        error: 'Không nhận được phản hồi từ Background Service Worker.',
        code: 'UNKNOWN',
      };
    }
    return response;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      error: msg,
      code: 'UNKNOWN',
    };
  }
}
