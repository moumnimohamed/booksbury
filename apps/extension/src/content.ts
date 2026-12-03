/**
 * Runs on every page (top frame only). Shows the round Dunkey button next to a
 * text selection and the in-page toasts. Both live in a closed Shadow DOM so the
 * site's CSS cannot reach them and theirs cannot reach the site.
 */
import { cleanCardText } from './cardText';
import { askBackground, type AddResult, type Toast, type ToContent } from './messages';
import { MAX_CARD_TEXT } from '@booksbury/shared';
import { FLOATING_BUTTON_KEY, readFloatingButtonEnabled } from './settings';
import { toastForResult } from './toasts';

const TAKEOVER_EVENT = 'dunkey-extension:takeover';
const BUTTON_SIZE = 32;
const BUTTON_GAP = 6;
const VIEWPORT_MARGIN = 8;
const SELECTION_DEBOUNCE_MS = 180;
const TOAST_DURATION_MS = 2500;

const STYLES = `
:host { all: initial; }
* { box-sizing: border-box; }
.layer {
  --sun: #ffcc00; --sun-pressed: #e6b800; --on-sun: #2a2000; --ink: #1f1b14; --ink-muted: #5b5345;
  --surface: #ffffff; --surface-100: #f5f4f1; --line: #e6e3dc; --danger: #b53d27;
  --shadow: 0 8px 24px rgba(20, 18, 14, 0.14);
  font-family: Nunito, ui-rounded, "SF Pro Rounded", "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif;
  -webkit-font-smoothing: antialiased;
}
@media (prefers-color-scheme: dark) {
  .layer { --ink: #f6f1e6; --ink-muted: #c7bead; --surface: #1c1b19; --surface-100: #2a2825; --line: #34312c; --danger: #ff9a85; --shadow: 0 8px 24px rgba(0, 0, 0, 0.5); }
}
.dunkey-button {
  position: fixed; top: 0; left: 0; width: ${BUTTON_SIZE}px; height: ${BUTTON_SIZE}px; margin: 0; padding: 0;
  display: grid; place-items: center; border-radius: 999px; border: 1px solid rgba(42, 32, 0, 0.16);
  background: var(--sun); color: var(--on-sun); box-shadow: var(--shadow); cursor: pointer;
  opacity: 0; transform: scale(0.6); pointer-events: none;
  transition: opacity 120ms ease, transform 160ms cubic-bezier(0.2, 0.9, 0.3, 1.3), background 120ms ease;
}
.dunkey-button.is-visible { opacity: 1; transform: scale(1); pointer-events: auto; }
.dunkey-button:hover { background: var(--sun-pressed); }
.dunkey-button:focus-visible { outline: 2px solid var(--ink); outline-offset: 2px; }
.dunkey-button.is-busy svg { animation: dunkey-spin 700ms linear infinite; }
.dunkey-button[aria-disabled="true"] { background: var(--surface-100); color: var(--ink-muted); border-color: var(--line); cursor: not-allowed; }
.dunkey-tip {
  position: fixed; top: 0; left: 0; max-width: 220px; padding: 6px 10px; border-radius: 10px;
  background: var(--ink); color: var(--surface); font-size: 12px; line-height: 16px; font-weight: 700;
  opacity: 0; pointer-events: none; transition: opacity 120ms ease;
}
.dunkey-button[aria-disabled="true"]:hover + .dunkey-tip,
.dunkey-button[aria-disabled="true"]:focus-visible + .dunkey-tip { opacity: 1; }
.dunkey-toast {
  position: fixed; right: 16px; bottom: 16px; width: max-content; max-width: min(340px, calc(100vw - 32px));
  display: flex; align-items: flex-start; gap: 12px; padding: 12px 16px 12px 12px;
  background: var(--surface); color: var(--ink); border: 1px solid var(--line); border-radius: 16px; box-shadow: var(--shadow);
  opacity: 0; transform: translateY(12px); pointer-events: none;
  transition: opacity 160ms ease, transform 200ms cubic-bezier(0.2, 0.9, 0.3, 1.2);
}
.dunkey-toast.is-visible { opacity: 1; transform: translateY(0); pointer-events: auto; }
.dunkey-toast-mark {
  flex: none; width: 28px; height: 28px; display: grid; place-items: center; border-radius: 999px;
  background: var(--sun); color: var(--on-sun);
}
.dunkey-toast[data-tone="info"] .dunkey-toast-mark { background: var(--surface-100); color: var(--ink); border: 1px solid var(--line); }
.dunkey-toast[data-tone="error"] .dunkey-toast-mark { background: var(--danger); color: var(--surface); }
.dunkey-toast-title { display: block; font-size: 14px; line-height: 20px; font-weight: 800; }
.dunkey-toast-detail { display: block; margin-top: 2px; font-size: 12px; line-height: 16px; font-weight: 600; color: var(--ink-muted); overflow-wrap: anywhere; }
.dunkey-toast-detail:empty { display: none; }
@keyframes dunkey-spin { to { transform: rotate(360deg); } }
@media (prefers-reduced-motion: reduce) {
  .dunkey-button, .dunkey-toast { transition: none; }
  .dunkey-button.is-busy svg { animation: none; }
}
`;

const ICONS = {
  plus: '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/></svg>',
  success:
    '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>',
  info: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 11v6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="7" r="1.6" fill="currentColor"/></svg>',
  error: '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 6v8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><circle cx="12" cy="18" r="1.6" fill="currentColor"/></svg>',
} as const;

const createLayer = () => {
  const host = document.createElement('dunkey-layer');
  host.style.cssText = 'all: initial; position: fixed; top: 0; left: 0; width: 0; height: 0; z-index: 2147483647;';
  const shadow = host.attachShadow({ mode: 'closed' });
  shadow.innerHTML = `
    <style>${STYLES}</style>
    <div class="layer">
      <button class="dunkey-button" type="button" aria-label="Add to Dunkey flashcards" title="Add to Dunkey flashcards">${ICONS.plus}</button>
      <span class="dunkey-tip" role="tooltip"></span>
      <div class="dunkey-toast" role="status" aria-live="polite">
        <span class="dunkey-toast-mark"></span>
        <span><span class="dunkey-toast-title"></span><span class="dunkey-toast-detail"></span></span>
      </div>
    </div>`;
  document.documentElement.append(host);

  const pick = <T extends Element>(selector: string): T => {
    const element = shadow.querySelector<T>(selector);
    if (!element) throw new Error(`Dunkey layer is missing ${selector}`);
    return element;
  };
  return {
    host,
    button: pick<HTMLButtonElement>('.dunkey-button'),
    tip: pick<HTMLSpanElement>('.dunkey-tip'),
    toast: pick<HTMLDivElement>('.dunkey-toast'),
    toastMark: pick<HTMLSpanElement>('.dunkey-toast-mark'),
    toastTitle: pick<HTMLSpanElement>('.dunkey-toast-title'),
    toastDetail: pick<HTMLSpanElement>('.dunkey-toast-detail'),
  };
};

type Layer = ReturnType<typeof createLayer>;

const isEditableSelection = (selection: Selection): boolean => {
  if (document.designMode === 'on') return true;
  const active = document.activeElement;
  if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement || active instanceof HTMLSelectElement) return true;
  if (active instanceof HTMLElement && active.isContentEditable) return true;
  const node = selection.anchorNode;
  const element = node instanceof Element ? node : node?.parentElement;
  return element instanceof HTMLElement && (element.isContentEditable || element.closest('input, textarea') !== null);
};

const startContentScript = () => {
  let layer: Layer | null = null;
  let isButtonEnabled = true;
  let isPointerDown = false;
  let selectedText = '';
  let dismissedText = '';
  let selectionTimer: number | undefined;
  let toastTimer: number | undefined;

  // The layer is only added to the page the first time something is shown.
  const ensureLayer = (): Layer => {
    if (layer?.host.isConnected) return layer;
    layer = createLayer();
    layer.button.addEventListener('mousedown', (event) => event.preventDefault());
    layer.button.addEventListener('click', () => void handleButtonClick());
    return layer;
  };

  const hideButton = () => {
    if (!layer) return;
    layer.button.classList.remove('is-visible', 'is-busy');
    selectedText = '';
  };

  const showToast = (toast: Toast) => {
    const { toast: element, toastMark, toastTitle, toastDetail } = ensureLayer();
    element.dataset.tone = toast.tone;
    element.setAttribute('role', toast.tone === 'error' ? 'alert' : 'status');
    toastMark.innerHTML = ICONS[toast.tone];
    toastTitle.textContent = toast.title;
    toastDetail.textContent = toast.detail ?? '';
    element.classList.add('is-visible');
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => element.classList.remove('is-visible'), TOAST_DURATION_MS);
  };

  const placeButton = (rect: DOMRect, text: string) => {
    const { button, tip } = ensureLayer();
    let left = rect.right + BUTTON_GAP;
    let top = rect.bottom + BUTTON_GAP;
    if (left + BUTTON_SIZE > window.innerWidth - VIEWPORT_MARGIN) left = window.innerWidth - VIEWPORT_MARGIN - BUTTON_SIZE;
    if (top + BUTTON_SIZE > window.innerHeight - VIEWPORT_MARGIN) top = rect.top - BUTTON_GAP - BUTTON_SIZE;
    left = Math.max(VIEWPORT_MARGIN, left);
    top = Math.max(VIEWPORT_MARGIN, top);
    button.style.left = `${left}px`;
    button.style.top = `${top}px`;

    // Too long for a card: the button stays, greyed out, and its tooltip says why,
    // so the limit is learned instead of the button silently not appearing.
    const isTooLong = text.length > MAX_CARD_TEXT;
    button.setAttribute('aria-disabled', String(isTooLong));
    const label = isTooLong
      ? `Too long for a card: ${text.length.toLocaleString('en')} of ${MAX_CARD_TEXT.toLocaleString('en')} characters`
      : 'Add to Dunkey flashcards';
    button.setAttribute('aria-label', label);
    button.title = isTooLong ? '' : label;
    tip.textContent = label;
    tip.style.left = `${Math.min(left, window.innerWidth - VIEWPORT_MARGIN - 220)}px`;
    tip.style.top = `${top + BUTTON_SIZE + BUTTON_GAP > window.innerHeight - 40 ? top - 40 : top + BUTTON_SIZE + BUTTON_GAP}px`;

    selectedText = text;
    button.classList.remove('is-busy');
    button.classList.add('is-visible');
  };

  const updateFromSelection = () => {
    const selection = window.getSelection();
    if (!isButtonEnabled || !selection || selection.isCollapsed || selection.rangeCount === 0) return hideButton();
    const text = cleanCardText(selection.toString());
    if (!text || text === dismissedText || isEditableSelection(selection)) return hideButton();

    const range = selection.getRangeAt(selection.rangeCount - 1);
    const rects = range.getClientRects();
    const rect = rects[rects.length - 1] ?? range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return hideButton();
    placeButton(rect, text);
  };

  const scheduleUpdate = (delay = SELECTION_DEBOUNCE_MS) => {
    window.clearTimeout(selectionTimer);
    selectionTimer = window.setTimeout(updateFromSelection, delay);
  };

  const handleButtonClick = async () => {
    const { button } = ensureLayer();
    const text = selectedText;
    if (!text || button.getAttribute('aria-disabled') === 'true' || button.classList.contains('is-busy')) return;
    button.classList.add('is-busy');
    let result: AddResult;
    try {
      result = await askBackground<AddResult>({ type: 'dunkey/add-selection', text });
    } catch {
      // The extension was reloaded or updated while this page stayed open.
      result = { ok: false, reason: 'error', message: 'Reload the page and try again.' };
    }
    hideButton();
    if (result.ok) {
      dismissedText = text;
      window.getSelection()?.removeAllRanges();
    }
    showToast(toastForResult(result));
  };

  const isInsideLayer = (event: Event) => layer !== null && event.composedPath().includes(layer.host);

  const pageListeners = new AbortController();
  const { signal } = pageListeners;

  document.addEventListener(
    'mousedown',
    (event) => {
      if (isInsideLayer(event)) return;
      isPointerDown = true;
      dismissedText = '';
      hideButton();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'mouseup',
    (event) => {
      isPointerDown = false;
      if (!isInsideLayer(event)) scheduleUpdate(60);
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'keydown',
    (event) => {
      if (event.key !== 'Escape' || !selectedText) return;
      dismissedText = selectedText;
      hideButton();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'keyup',
    (event) => {
      if (event.key !== 'Escape') scheduleUpdate();
    },
    { capture: true, signal },
  );
  document.addEventListener(
    'selectionchange',
    () => {
      if (!isPointerDown) scheduleUpdate();
    },
    { signal },
  );
  // Capture catches scrolling inside any scrollable element, not only the window.
  window.addEventListener('scroll', hideButton, { capture: true, passive: true, signal });
  window.addEventListener('resize', hideButton, { passive: true, signal });

  void readFloatingButtonEnabled().then((isEnabled) => {
    isButtonEnabled = isEnabled;
  });
  const handleStorageChange = (changes: Record<string, chrome.storage.StorageChange>, areaName: string) => {
    const change = changes[FLOATING_BUTTON_KEY];
    if (areaName !== 'sync' || !change) return;
    isButtonEnabled = change.newValue !== false;
    if (!isButtonEnabled) hideButton();
  };
  chrome.storage.onChanged.addListener(handleStorageChange);

  const handleMessage = (message: ToContent) => {
    if (message.type === 'dunkey/toast') showToast(message.toast);
    return false;
  };
  chrome.runtime.onMessage.addListener(handleMessage);

  const stop = () => {
    pageListeners.abort();
    window.clearTimeout(selectionTimer);
    window.clearTimeout(toastTimer);
    layer?.host.remove();
    try {
      chrome.storage.onChanged.removeListener(handleStorageChange);
      chrome.runtime.onMessage.removeListener(handleMessage);
    } catch {
      // The extension context is already gone (the extension was reloaded).
    }
  };
  document.addEventListener(TAKEOVER_EVENT, stop, { once: true, signal });
};

// The background injects this file again into tabs that need a toast, and an
// extension reload leaves the old copy orphaned in open tabs. Each new copy tells
// the older ones (they share the DOM) to remove their listeners and layer.
document.dispatchEvent(new CustomEvent(TAKEOVER_EVENT));
startContentScript();
