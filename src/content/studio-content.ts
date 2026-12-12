import {
  detectInitialLocale,
  readStoredLocale,
  tFor,
  type Locale,
} from '../shared/i18n-core';
import type {
  BackgroundResponse,
  BridgeToEditorMessage,
  BridgeToStudioMessage,
  EditorInitPayload,
  StudioContentRequest,
  VideoItem,
} from '../shared/types';

const VIDEO_ID_REGEX = /\/video\/([a-zA-Z0-9_-]{11})(?:\/|\?|$)/;
const ROW_BTN_ATTR = 'data-ytb-thumb-btn';
const DETAIL_BTN_ID = 'ytb-thumb-detail-edit-btn';
const SHADOW_HOST_ID = 'ytb-thumb-studio-shadow-host';

const EXTENSION_ORIGIN = new URL(chrome.runtime.getURL('')).origin;

let activeLocale: Locale = detectInitialLocale();
let shadowRoot: ShadowRoot | null = null;
let modalDialog: HTMLDialogElement | null = null;
let modalIframe: HTMLIFrameElement | null = null;
let bulkBarEl: HTMLDivElement | null = null;
let bulkCountSpan: HTMLSpanElement | null = null;
let bulkActionBtn: HTMLButtonElement | null = null;
let pendingInitPayload: EditorInitPayload | null = null;
let scanScheduled = false;

void (async () => {
  activeLocale = await readStoredLocale();
  refreshInjectedLabels();
})();

if (typeof chrome !== 'undefined' && chrome.storage?.onChanged) {
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== 'local') return;
    const next = changes.ytb_thumb_locale_v1?.newValue;
    if (next === 'vi' || next === 'en') {
      activeLocale = next;
      refreshInjectedLabels();
    }
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractVideoIdFromUrl(url?: string | null): string | null {
  if (!url) return null;
  const match = url.match(VIDEO_ID_REGEX);
  return match ? match[1] : null;
}

function getChannelNameFromStudio(): string {
  const candidates = [
    '#entity-name',
    'ytcp-navigation-drawer #entity-name',
    '.entity-name.style-scope.ytcp-navigation-drawer',
  ];
  for (const selector of candidates) {
    const el = document.querySelector(selector);
    const text = el?.textContent?.trim();
    if (text) return text;
  }
  return activeLocale === 'vi' ? 'Kênh của bạn' : 'Your Channel';
}

function querySelectorAllDeep<T extends Element = Element>(
  root: Document | ShadowRoot | Element,
  selector: string,
): T[] {
  const results: T[] = [];
  const visited = new Set<Node>();

  const walk = (node: Document | ShadowRoot | Element) => {
    if (visited.has(node)) return;
    visited.add(node);

    try {
      const matched = node.querySelectorAll<T>(selector);
      for (const el of matched) results.push(el);
    } catch {
      // Ignore invalid selector edge cases
    }

    const children = node.querySelectorAll('*');
    for (const el of children) {
      if (el.shadowRoot) {
        walk(el.shadowRoot);
      }
    }
  };

  walk(root);
  return results;
}

function querySelectorDeep<T extends Element = Element>(
  root: Document | ShadowRoot | Element,
  selector: string,
): T | null {
  const all = querySelectorAllDeep<T>(root, selector);
  return all[0] ?? null;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function isSaveButtonDisabled(btn: Element): boolean {
  if (btn.hasAttribute('disabled') || btn.getAttribute('aria-disabled') === 'true') {
    return true;
  }
  const innerBtn =
    btn.shadowRoot?.querySelector<HTMLButtonElement>('button') ??
    btn.querySelector<HTMLButtonElement>('button');
  if (innerBtn) {
    return innerBtn.disabled || innerBtn.getAttribute('aria-disabled') === 'true';
  }
  return false;
}

function clickSaveButton(btn: Element): void {
  const innerBtn =
    btn.shadowRoot?.querySelector<HTMLButtonElement>('button') ??
    btn.querySelector<HTMLButtonElement>('button');
  if (innerBtn) {
    innerBtn.click();
    return;
  }
  (btn as HTMLElement).click();
}

function findThumbnailFileInput(): HTMLInputElement | null {
  // Prioritize file inputs inside YouTube Studio's thumbnail editor / uploader
  const editorRoots = querySelectorAllDeep(
    document,
    'ytcp-video-thumbnail-editor, ytcp-thumbnail-uploader, ytcp-still-picker',
  );
  for (const root of editorRoots) {
    const input =
      querySelectorDeep<HTMLInputElement>(root, 'input#file-loader[type="file"]') ??
      querySelectorDeep<HTMLInputElement>(root, 'input[type="file"][accept*="image"]') ??
      querySelectorDeep<HTMLInputElement>(root, 'input[type="file"]');
    if (input) return input;
  }

  // Broad fallback on /video/<id>/edit page
  return (
    querySelectorDeep<HTMLInputElement>(document, 'input#file-loader[type="file"]') ??
    querySelectorDeep<HTMLInputElement>(document, 'input[type="file"][accept*="image"]')
  );
}

function isPageMetadataHydrated(): boolean {
  const titleBox =
    querySelectorDeep<HTMLElement>(document, 'ytcp-social-suggestions-textbox #textbox') ??
    querySelectorDeep<HTMLElement>(document, '#title-textarea #textbox');
  if (titleBox && (titleBox.textContent?.trim().length ?? 0) > 0) {
    return true;
  }
  const thumbImg = querySelectorDeep<HTMLImageElement>(
    document,
    'ytcp-video-thumbnail-editor img[src], ytcp-thumbnail-uploader img[src]',
  );
  return Boolean(thumbImg && thumbImg.naturalWidth > 0);
}

function getVisibleToastText(): string | null {
  const toasts = querySelectorAllDeep<HTMLElement>(
    document,
    'tp-yt-paper-toast, ytcp-toast, paper-toast',
  );
  for (const toast of toasts) {
    const isOpened =
      toast.hasAttribute('opened') ||
      (toast as HTMLElement & { opened?: boolean }).opened === true ||
      toast.classList.contains('paper-toast-open');
    if (!isOpened) continue;
    const text = toast.textContent?.trim();
    if (text) return text;
  }
  return null;
}

function hasActiveProgressBar(): boolean {
  const bars = querySelectorAllDeep<HTMLElement>(
    document,
    'tp-yt-paper-progress[indeterminate], ytcp-progress-bar[indeterminate]',
  );
  for (const bar of bars) {
    if (bar.hasAttribute('hidden') || bar.hasAttribute('disabled')) continue;
    const style = getComputedStyle(bar);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      continue;
    }
    const rect = bar.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      return true;
    }
  }
  return false;
}

async function executeStudioUpload(
  videoId: string,
  base64Data: string,
  mimeType: 'image/jpeg' | 'image/png',
): Promise<BackgroundResponse<{ videoId: string }>> {
  const currentId = extractVideoIdFromUrl(window.location.pathname);
  if (currentId !== videoId) {
    return {
      ok: false,
      error:
        activeLocale === 'vi'
          ? 'Không đúng trang chỉnh sửa video trên YouTube Studio.'
          : 'YouTube Studio did not navigate to the target video edit page.',
      code: 'NOT_FOUND',
    };
  }

  // 1. Wait up to 20s for BOTH video metadata hydration AND thumbnail file input
  //    (Prevents YouTube Studio's initial metadata fetch from overwriting our injected file)
  let fileInput: HTMLInputElement | null = null;
  let firstInputSeenAt = 0;
  const inputDeadline = Date.now() + 20_000;

  while (Date.now() < inputDeadline) {
    fileInput = findThumbnailFileInput();
    if (fileInput) {
      if (!firstInputSeenAt) firstInputSeenAt = Date.now();
      const hydrated = isPageMetadataHydrated();
      const saveExists = Boolean(
        querySelectorDeep(document, 'ytcp-button#save') ?? querySelectorDeep(document, '#save'),
      );
      if ((hydrated && saveExists) || Date.now() - firstInputSeenAt > 4_000) {
        break;
      }
    }
    await sleep(300);
  }

  if (!fileInput) {
    return {
      ok: false,
      error:
        activeLocale === 'vi'
          ? 'Không tìm thấy ô upload thumbnail trên YouTube Studio. Hãy kiểm tra kênh đã xác minh số điện thoại hoặc video không phải Shorts bị hạn chế.'
          : 'Thumbnail upload input was not found in YouTube Studio. Make sure custom thumbnails are enabled for this channel and video.',
      code: 'FORBIDDEN',
    };
  }

  // Brief settle so Polymer bindings finish attaching listeners
  await sleep(400);

  // 2. Inject rendered thumbnail File into <input type="file">
  const bytes = base64ToUint8Array(base64Data);
  const ext = mimeType === 'image/png' ? 'png' : 'jpg';
  const file = new File([bytes.buffer as ArrayBuffer], `thumbnail-${videoId}.${ext}`, {
    type: mimeType,
  });

  const dt = new DataTransfer();
  dt.items.add(file);
  fileInput.files = dt.files;
  fileInput.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
  fileInput.dispatchEvent(new Event('change', { bubbles: true, composed: true }));

  // 3. Wait up to 15s for YouTube Studio's #save button to become enabled
  let saveBtn: Element | null = null;
  const enableDeadline = Date.now() + 15_000;
  while (Date.now() < enableDeadline) {
    const candidate =
      querySelectorDeep(document, 'ytcp-button#save') ?? querySelectorDeep(document, '#save');
    if (candidate && !isSaveButtonDisabled(candidate)) {
      saveBtn = candidate;
      break;
    }
    await sleep(250);
  }

  if (!saveBtn) {
    return {
      ok: false,
      error:
        activeLocale === 'vi'
          ? 'YouTube Studio chưa kích hoạt nút Lưu sau khi nạp ảnh. Hãy thử lại hoặc tải ảnh về upload thủ công.'
          : 'YouTube Studio did not enable the Save button after loading the image. Please retry or download the image.',
      code: 'TIMEOUT',
    };
  }

  // Snapshot any pre-existing toast before clicking Save
  const toastBeforeSave = getVisibleToastText();
  const clickedAt = Date.now();

  // 4. Click Save
  clickSaveButton(saveBtn);

  // 5. Wait for ACTUAL YouTube Studio save completion!
  //    CRITICAL: YouTube Studio disables #save IMMEDIATELY upon click while the
  //    metadata_update network request is still in-flight (1.5s-5s). Closing the
  //    background tab early aborts the upload!
  //    We confirm completion via:
  //      (a) A new YouTube Studio confirmation toast appears AND #save stays disabled, OR
  //      (b) Both #save and #discard are disabled, no progress bar is active, AND
  //          at least 4s have elapsed with 2s continuous idle state.
  await sleep(1_200);
  const saveDeadline = Date.now() + 30_000;
  let idleSince = 0;
  let confirmedSaved = false;

  while (Date.now() < saveDeadline) {
    const currentSave =
      querySelectorDeep(document, 'ytcp-button#save') ?? querySelectorDeep(document, '#save');
    const currentDiscard =
      querySelectorDeep(document, 'ytcp-button#discard') ?? querySelectorDeep(document, '#discard');

    const saveDisabled = !currentSave || isSaveButtonDisabled(currentSave);
    const discardDisabled = !currentDiscard || isSaveButtonDisabled(currentDiscard);
    const progressActive = hasActiveProgressBar();
    const toastNow = getVisibleToastText();
    const hasNewToast = Boolean(toastNow && toastNow !== toastBeforeSave);

    // If a new toast popped up and #save stays disabled, YouTube Studio confirmed the save!
    if (hasNewToast && saveDisabled) {
      await sleep(900);
      const stillDisabled = !currentSave || isSaveButtonDisabled(currentSave);
      if (stillDisabled) {
        confirmedSaved = true;
        break;
      }
    }

    // If #save re-enabled after > 2s, the save request likely failed on Studio
    if (!saveDisabled && Date.now() - clickedAt > 2_500 && hasNewToast) {
      return {
        ok: false,
        error:
          toastNow ||
          (activeLocale === 'vi'
            ? 'YouTube Studio không thể lưu thumbnail này.'
            : 'YouTube Studio rejected saving this thumbnail.'),
        code: 'FORBIDDEN',
      };
    }

    // Fallback completion detector: both Save & Discard disabled + no active loading bar
    if (saveDisabled && discardDisabled && !progressActive) {
      if (!idleSince) idleSince = Date.now();
      if (Date.now() - clickedAt >= 3_800 && Date.now() - idleSince >= 1_500) {
        confirmedSaved = true;
        break;
      }
    } else {
      idleSince = 0;
    }

    await sleep(300);
  }

  if (!confirmedSaved) {
    return {
      ok: false,
      error:
        activeLocale === 'vi'
          ? 'Quá thời gian chờ YouTube Studio xác nhận lưu thumbnail. Vui lòng thử lại.'
          : 'Timed out waiting for YouTube Studio to confirm saving the thumbnail.',
      code: 'TIMEOUT',
    };
  }

  // Final grace delay before background tab closes
  await sleep(700);
  return { ok: true, data: { videoId } };
}

function isRowChecked(row: Element): boolean {
  const checkboxLit = row.querySelector('ytcp-checkbox-lit');
  if (checkboxLit) {
    if (
      checkboxLit.hasAttribute('checked') ||
      checkboxLit.getAttribute('aria-checked') === 'true'
    ) {
      return true;
    }
    const inner = checkboxLit.shadowRoot?.querySelector('[role="checkbox"], #checkbox');
    if (inner?.getAttribute('aria-checked') === 'true') return true;
  }

  const roleCheckbox = row.querySelector('[role="checkbox"]');
  if (roleCheckbox?.getAttribute('aria-checked') === 'true') return true;

  const nativeInput = row.querySelector('input[type="checkbox"]') as HTMLInputElement | null;
  if (nativeInput?.checked) return true;

  return false;
}

function extractVideoFromRow(row: Element): VideoItem | null {
  const anchor =
    row.querySelector<HTMLAnchorElement>('a#thumbnail-anchor') ??
    row.querySelector<HTMLAnchorElement>('a#video-title') ??
    row.querySelector<HTMLAnchorElement>('a[href*="/video/"]');

  const videoId = extractVideoIdFromUrl(anchor?.getAttribute('href') ?? anchor?.href);
  if (!videoId) return null;

  const titleEl = row.querySelector('#video-title');
  const title =
    titleEl?.textContent?.trim() ||
    anchor?.getAttribute('aria-label')?.trim() ||
    `Video ${videoId}`;

  const imgEl =
    row.querySelector<HTMLImageElement>('ytcp-thumbnail img') ??
    row.querySelector<HTMLImageElement>('img#img') ??
    row.querySelector<HTMLImageElement>('img');
  const thumbnailUrl = imgEl?.src || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;

  const durationEl =
    row.querySelector('.label.style-scope.ytcp-thumbnail') ??
    row.querySelector('#video-length');
  const duration = durationEl?.textContent?.trim() || undefined;

  return {
    videoId,
    title,
    thumbnailUrl,
    duration,
  };
}

function refreshInjectedLabels(): void {
  document.querySelectorAll<HTMLButtonElement>(`[${ROW_BTN_ATTR}="1"]`).forEach((btn) => {
    btn.textContent = tFor(activeLocale, 'studioInlineEdit');
    btn.title = tFor(activeLocale, 'studioInlineEditTitle');
  });

  const detailBtn = document.getElementById(DETAIL_BTN_ID);
  if (detailBtn) {
    detailBtn.textContent = tFor(activeLocale, 'studioDetailEdit');
  }

  if (bulkActionBtn) {
    bulkActionBtn.textContent = tFor(activeLocale, 'studioBulkAction');
  }
  updateBulkFloatingBar();
}

function ensureShadowOverlayHost(): void {
  if (shadowRoot && document.getElementById(SHADOW_HOST_ID)) return;

  const host = document.createElement('div');
  host.id = SHADOW_HOST_ID;
  host.style.position = 'fixed';
  host.style.zIndex = '2147483640';
  host.style.pointerEvents = 'none';
  host.style.inset = '0';
  document.body.appendChild(host);

  shadowRoot = host.attachShadow({ mode: 'open' });

  const style = document.createElement('style');
  style.textContent = `
    :host {
      all: initial;
      font-family: "Roboto", system-ui, -apple-system, sans-serif;
    }

    dialog {
      padding: 0;
      margin: auto;
      border: 1px solid rgba(255, 255, 255, 0.14);
      border-radius: 16px;
      background: #0f0f0f;
      width: min(96vw, 1540px);
      height: min(94vh, 960px);
      max-width: 98vw;
      max-height: 96vh;
      overflow: hidden;
      box-shadow: 0 30px 90px rgba(0, 0, 0, 0.82);
      pointer-events: auto;
    }

    dialog[open] {
      display: flex;
      flex-direction: column;
    }

    dialog:modal {
      overscroll-behavior: contain;
    }

    dialog::backdrop {
      background: rgba(0, 0, 0, 0.72);
      backdrop-filter: blur(4px);
      overflow: hidden;
      overscroll-behavior: contain;
    }

    iframe {
      width: 100%;
      height: 100%;
      border: 0;
      display: block;
      background: #0f0f0f;
    }

    .bulk-pill {
      position: fixed;
      bottom: 24px;
      left: 50%;
      transform: translateX(-50%);
      pointer-events: auto;
      display: none;
      align-items: center;
      gap: 12px;
      background: #18181b;
      color: #f4f4f5;
      border: 1px solid rgba(239, 68, 68, 0.45);
      border-radius: 999px;
      padding: 8px 10px 8px 18px;
      box-shadow: 0 18px 45px rgba(0, 0, 0, 0.65);
      font-size: 13px;
      font-weight: 500;
    }

    .bulk-pill.visible {
      display: flex;
    }

    .bulk-btn {
      appearance: none;
      border: 0;
      border-radius: 999px;
      background: linear-gradient(135deg, #ef4444, #dc2626);
      color: #ffffff;
      font-weight: 700;
      font-size: 12px;
      padding: 8px 16px;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
      transition: transform 0.12s ease, filter 0.12s ease;
    }

    .bulk-btn:hover {
      filter: brightness(1.1);
      transform: translateY(-1px);
    }
  `;

  modalDialog = document.createElement('dialog');
  modalDialog.setAttribute('aria-label', 'Thumbnail Studio for YouTube');
  modalDialog.addEventListener('close', () => {
    if (modalIframe) modalIframe.src = 'about:blank';
    pendingInitPayload = null;
  });

  modalIframe = document.createElement('iframe');
  modalIframe.allow = 'clipboard-read; clipboard-write';
  modalIframe.title = 'Thumbnail Studio Editor';
  modalDialog.appendChild(modalIframe);

  bulkBarEl = document.createElement('div');
  bulkBarEl.className = 'bulk-pill';

  bulkCountSpan = document.createElement('span');
  bulkCountSpan.textContent = '';

  bulkActionBtn = document.createElement('button');
  bulkActionBtn.type = 'button';
  bulkActionBtn.className = 'bulk-btn';
  bulkActionBtn.textContent = tFor(activeLocale, 'studioBulkAction');
  bulkActionBtn.addEventListener('click', () => {
    const selected = collectSelectedVideos();
    if (selected.length === 0) return;
    openEditorModal({
      mode: selected.length > 1 ? 'bulk' : 'single',
      videos: selected,
      channelName: getChannelNameFromStudio(),
    });
  });

  bulkBarEl.append(bulkCountSpan, bulkActionBtn);
  shadowRoot.append(style, modalDialog, bulkBarEl);
}

function openEditorModal(payload: EditorInitPayload): void {
  ensureShadowOverlayHost();
  if (!modalDialog || !modalIframe) return;

  pendingInitPayload = payload;
  modalIframe.src = chrome.runtime.getURL('editor.html?mode=modal');

  if (!modalDialog.open) {
    modalDialog.showModal();
  }
}

function closeEditorModal(): void {
  if (modalDialog?.open) {
    modalDialog.close();
  }
}

function applyUpdatedThumbnailsToStudioDom(
  updates: Array<{ videoId: string; dataUrl: string }>,
): void {
  const byId = new Map(updates.map((u) => [u.videoId, u.dataUrl]));

  const rows = document.querySelectorAll('ytcp-video-row');
  rows.forEach((row) => {
    const info = extractVideoFromRow(row);
    if (!info) return;
    const nextUrl = byId.get(info.videoId);
    if (!nextUrl) return;
    const imgs = row.querySelectorAll<HTMLImageElement>('ytcp-thumbnail img, img#img');
    imgs.forEach((img) => {
      img.removeAttribute('srcset');
      img.src = nextUrl;
    });
  });

  const pageVideoId = extractVideoIdFromUrl(window.location.pathname);
  if (pageVideoId && byId.has(pageVideoId)) {
    const nextUrl = byId.get(pageVideoId)!;
    const detailImgs = document.querySelectorAll<HTMLImageElement>(
      'ytcp-video-thumbnail-editor img, ytcp-thumbnail-uploader img, #player-thumbnail img',
    );
    detailImgs.forEach((img) => {
      img.removeAttribute('srcset');
      img.src = nextUrl;
    });
  }
}

function collectSelectedVideos(): VideoItem[] {
  const rows = Array.from(document.querySelectorAll('ytcp-video-row'));
  const selected: VideoItem[] = [];
  for (const row of rows) {
    if (!isRowChecked(row)) continue;
    const info = extractVideoFromRow(row);
    if (info) selected.push(info);
  }
  return selected;
}

function updateBulkFloatingBar(): void {
  if (!bulkBarEl || !bulkCountSpan) return;
  const selected = collectSelectedVideos();
  if (selected.length > 0) {
    bulkCountSpan.textContent = `${tFor(activeLocale, 'studioSelectedPrefix')} ${selected.length} ${tFor(activeLocale, 'studioSelectedSuffix')}`;
    bulkBarEl.classList.add('visible');
  } else {
    bulkBarEl.classList.remove('visible');
  }
}

function createInlineEditButton(label: string): HTMLButtonElement {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = label;
  btn.setAttribute(ROW_BTN_ATTR, '1');
  btn.style.cssText = [
    'position: absolute',
    'top: 4px',
    'left: 4px',
    'z-index: 25',
    'padding: 3px 7px',
    'border-radius: 6px',
    'border: 1px solid rgba(255,255,255,0.22)',
    'background: rgba(15, 15, 18, 0.88)',
    'color: #ffffff',
    'font-size: 11px',
    'font-weight: 700',
    'line-height: 1.2',
    'cursor: pointer',
    'backdrop-filter: blur(4px)',
    'box-shadow: 0 2px 8px rgba(0,0,0,0.45)',
    'transition: background 0.15s ease, transform 0.12s ease',
  ].join(';');

  btn.addEventListener('mouseenter', () => {
    btn.style.background = '#dc2626';
    btn.style.transform = 'scale(1.03)';
  });
  btn.addEventListener('mouseleave', () => {
    btn.style.background = 'rgba(15, 15, 18, 0.88)';
    btn.style.transform = 'scale(1)';
  });

  return btn;
}

async function injectRowButtons(): Promise<void> {
  const rows = Array.from(document.querySelectorAll('ytcp-video-row'));
  const BATCH_SIZE = 20;

  for (let i = 0; i < rows.length; i += BATCH_SIZE) {
    const batch = rows.slice(i, i + BATCH_SIZE);
    await new Promise<void>((resolve) => {
      requestAnimationFrame(() => {
        for (const row of batch) {
          if (row.querySelector(`[${ROW_BTN_ATTR}="1"]`)) continue;
          const video = extractVideoFromRow(row);
          if (!video) continue;

          const container =
            row.querySelector<HTMLElement>('#video-thumbnail-container') ??
            row.querySelector<HTMLElement>('ytcp-thumbnail') ??
            row.querySelector<HTMLElement>('a#thumbnail-anchor');
          if (!container) continue;

          if (getComputedStyle(container).position === 'static') {
            container.style.position = 'relative';
          }

          const btn = createInlineEditButton(tFor(activeLocale, 'studioInlineEdit'));
          btn.title = tFor(activeLocale, 'studioInlineEditTitle');
          btn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const freshInfo = extractVideoFromRow(row) ?? video;
            openEditorModal({
              mode: 'single',
              videos: [freshInfo],
              channelName: getChannelNameFromStudio(),
            });
          });

          container.appendChild(btn);
        }
        resolve();
      });
    });

    const sched = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
    if (sched?.yield) {
      await sched.yield();
    }
  }
}

function injectVideoDetailButton(): void {
  const videoId = extractVideoIdFromUrl(window.location.pathname);
  if (!videoId) return;
  if (document.getElementById(DETAIL_BTN_ID)) return;

  const editorSection =
    document.querySelector<HTMLElement>('ytcp-video-thumbnail-editor') ??
    document.querySelector<HTMLElement>('#thumbnail-editor');
  if (!editorSection) return;

  const btn = document.createElement('button');
  btn.id = DETAIL_BTN_ID;
  btn.type = 'button';
  btn.textContent = tFor(activeLocale, 'studioDetailEdit');
  btn.style.cssText = [
    'margin: 8px 0 12px 0',
    'padding: 8px 14px',
    'border-radius: 8px',
    'border: 1px solid rgba(239, 68, 68, 0.5)',
    'background: linear-gradient(135deg, #dc2626, #b91c1c)',
    'color: #ffffff',
    'font-size: 13px',
    'font-weight: 700',
    'cursor: pointer',
    'display: inline-flex',
    'align-items: center',
    'gap: 6px',
    'box-shadow: 0 4px 14px rgba(220, 38, 38, 0.35)',
  ].join(';');

  btn.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    const titleBox =
      document.querySelector<HTMLElement>('ytcp-social-suggestions-textbox #textbox') ??
      document.querySelector<HTMLElement>('#title-textarea #textbox');
    const title = titleBox?.textContent?.trim() || `Video ${videoId}`;
    const thumbImg = editorSection.querySelector<HTMLImageElement>('img');
    openEditorModal({
      mode: 'single',
      videos: [
        {
          videoId,
          title,
          thumbnailUrl: thumbImg?.src || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        },
      ],
      channelName: getChannelNameFromStudio(),
    });
  });

  editorSection.prepend(btn);
}

function scheduleScan(): void {
  if (scanScheduled) return;
  scanScheduled = true;
  window.setTimeout(async () => {
    scanScheduled = false;
    ensureShadowOverlayHost();
    await injectRowButtons();
    injectVideoDetailButton();
    updateBulkFloatingBar();
  }, 160);
}

// Listen for messages from Service Worker (background tab / same-tab upload)
chrome.runtime.onMessage.addListener((message: StudioContentRequest, _sender, sendResponse) => {
  if (!message || typeof message !== 'object') return false;

  if (message.type === 'STUDIO_CHECK_ON_EDIT_PAGE') {
    const onEditPage = extractVideoIdFromUrl(window.location.pathname) === message.videoId;
    sendResponse({ ok: true, data: { onEditPage } });
    return false;
  }

  if (message.type === 'STUDIO_EXECUTE_UPLOAD') {
    (async () => {
      try {
        const result = await executeStudioUpload(
          message.videoId,
          message.base64Data,
          message.mimeType,
        );
        sendResponse(result);
      } catch (err) {
        sendResponse({
          ok: false,
          error: err instanceof Error ? err.message : String(err),
          code: 'UNKNOWN',
        });
      }
    })();
    return true;
  }

  return false;
});

// Listen for messages from our extension editor iframe
window.addEventListener('message', (event: MessageEvent) => {
  if (event.origin !== EXTENSION_ORIGIN) return;
  const msg = event.data as BridgeToStudioMessage | undefined;
  if (!msg || typeof msg !== 'object') return;

  if (msg.type === 'YTB_THUMB_READY' && pendingInitPayload && modalIframe?.contentWindow) {
    const out: BridgeToEditorMessage = {
      type: 'YTB_THUMB_INIT',
      payload: pendingInitPayload,
    };
    modalIframe.contentWindow.postMessage(out, EXTENSION_ORIGIN);
    return;
  }

  if (msg.type === 'YTB_THUMB_CLOSE') {
    closeEditorModal();
    return;
  }

  if (msg.type === 'YTB_THUMB_UPDATED' && Array.isArray(msg.updates)) {
    applyUpdatedThumbnailsToStudioDom(msg.updates);
  }
});

// Observe dynamic YouTube Studio DOM changes & checkbox clicks
const observer = new MutationObserver(() => {
  scheduleScan();
});

observer.observe(document.body, {
  childList: true,
  subtree: true,
  attributes: true,
  attributeFilter: ['checked', 'aria-checked'],
});

document.addEventListener('click', () => {
  window.setTimeout(updateBulkFloatingBar, 80);
});

window.addEventListener('popstate', scheduleScan);
window.addEventListener('yt-navigate-finish', scheduleScan);

// Initial scan
scheduleScan();
