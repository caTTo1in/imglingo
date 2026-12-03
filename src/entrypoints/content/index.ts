import { extractPageContext } from '../../core/context';
import { analyzeImageElement } from '../../core/imageClassifier';
import { getOcrLangShortLabel, OCR_LANGUAGES } from '../../core/languages';
import {
  applySvgTranslations,
  collectSvgTextEntries,
  exportSvgDataUrl,
  getSvgTranslationState,
  setSvgDisplayMode,
} from '../../core/svg/translator';
import type { TranslationSettings } from '../../core/types';
import { getUiStrings } from '../../utils/i18n';
import {
  requestFetchImageDataUrl,
  requestTranslateImage,
  requestTranslateSvgTexts,
  type ContentCommand,
} from '../../utils/messaging';
import { loadSettings, onSettingsChanged } from '../../utils/storage';
import { EDITOR_SHADOW_STYLES, FineTuneEditor } from './editor';
import { loadCleanImage, OverlayManager } from './overlay';

type TranslatableTarget = HTMLImageElement | SVGSVGElement;

const SHADOW_STYLES = `
  :host {
    all: initial;
  }
  .il-overlay-layer {
    position: fixed;
    inset: 0;
    pointer-events: none;
    z-index: 2147483640;
  }
  .il-toolbar {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 2147483645;
    display: none;
    align-items: center;
    gap: 4px;
    padding: 4px 6px;
    border-radius: 999px;
    background: rgba(15, 23, 42, 0.88);
    backdrop-filter: blur(8px);
    -webkit-backdrop-filter: blur(8px);
    border: 1px solid rgba(255, 255, 255, 0.14);
    box-shadow: 0 6px 20px rgba(0, 0, 0, 0.24);
    font-family: "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
    font-size: 12px;
    color: #f8fafc;
    user-select: none;
    pointer-events: auto;
  }
  .il-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: #f8fafc;
    font-size: 12px;
    font-weight: 500;
    line-height: 1;
    padding: 5px 9px;
    border-radius: 999px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 5px;
    transition: background 120ms ease, color 120ms ease;
    white-space: nowrap;
  }
  .il-btn:hover {
    background: rgba(255, 255, 255, 0.16);
  }
  .il-btn-primary {
    background: #2563eb;
    color: #ffffff;
  }
  .il-btn-primary:hover {
    background: #1d4ed8;
  }
  .il-btn-success {
    background: #059669;
    color: #ffffff;
  }
  .il-btn-success:hover {
    background: #047857;
  }
  .il-btn-icon {
    padding: 5px 7px;
  }
  .il-btn:disabled {
    opacity: 0.72;
    cursor: wait;
  }
  .il-badge {
    font-size: 10px;
    padding: 2px 5px;
    border-radius: 4px;
    background: rgba(56, 189, 248, 0.22);
    color: #7dd3fc;
    font-weight: 600;
  }
  .il-spinner {
    width: 11px;
    height: 11px;
    border: 2px solid rgba(255, 255, 255, 0.35);
    border-top-color: #ffffff;
    border-radius: 50%;
    animation: il-spin 700ms linear infinite;
  }
  @keyframes il-spin {
    to { transform: rotate(360deg); }
  }
  .il-toast {
    position: fixed;
    right: 20px;
    bottom: 20px;
    z-index: 2147483647;
    max-width: 360px;
    padding: 10px 14px;
    border-radius: 10px;
    background: rgba(15, 23, 42, 0.94);
    color: #f8fafc;
    border: 1px solid rgba(255, 255, 255, 0.12);
    box-shadow: 0 10px 28px rgba(0, 0, 0, 0.28);
    font-family: "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
    font-size: 13px;
    line-height: 1.45;
    opacity: 0;
    transform: translateY(8px);
    transition: opacity 180ms ease, transform 180ms ease;
    pointer-events: none;
  }
  .il-toast.show {
    opacity: 1;
    transform: translateY(0);
  }
  .il-toast.error {
    background: rgba(127, 29, 29, 0.95);
    border-color: rgba(248, 113, 113, 0.35);
  }
  .il-lang-select {
    appearance: none;
    background: rgba(255, 255, 255, 0.12);
    color: #e2e8f0;
    border: 1px solid rgba(255, 255, 255, 0.18);
    border-radius: 999px;
    padding: 4px 8px;
    font-size: 11.5px;
    font-family: inherit;
    cursor: pointer;
    outline: none;
    max-width: 108px;
  }
  .il-lang-select:hover {
    background: rgba(255, 255, 255, 0.22);
    color: #ffffff;
  }
  .il-lang-select option {
    background: #0f172a;
    color: #f8fafc;
  }
`;

function tryLocalCanvasDataUrl(img: HTMLImageElement): string | null {
  try {
    const w = img.naturalWidth || img.width;
    const h = img.naturalHeight || img.height;
    if (w < 2 || h < 2) return null;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL('image/png');
  } catch {
    return null;
  }
}

function downloadDataUrl(dataUrl: string, filename: string): void {
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export default defineContentScript({
  matches: ['<all_urls>'],
  runAt: 'document_idle',

  async main() {
    if (document.getElementById('imglingo-shadow-host')) return;

    let settings: TranslationSettings = await loadSettings();
    onSettingsChanged((next) => {
      settings = next;
      if (!settings.enableHoverBadge) {
        hideToolbar();
      }
    });

    // Mount isolated Shadow DOM host
    const host = document.createElement('div');
    host.id = 'imglingo-shadow-host';
    document.documentElement.appendChild(host);
    const shadow = host.attachShadow({ mode: 'open' });

    const styleEl = document.createElement('style');
    styleEl.textContent = `${SHADOW_STYLES}\n${EDITOR_SHADOW_STYLES}`;
    shadow.appendChild(styleEl);

    const overlayLayer = document.createElement('div');
    overlayLayer.className = 'il-overlay-layer';
    shadow.appendChild(overlayLayer);

    const fineTuneEditor = new FineTuneEditor(shadow);

    const toolbar = document.createElement('div');
    toolbar.className = 'il-toolbar';
    shadow.appendChild(toolbar);

    const toast = document.createElement('div');
    toast.className = 'il-toast';
    shadow.appendChild(toast);

    const overlayManager = new OverlayManager(overlayLayer);
    const translatedSvgs = new Set<SVGSVGElement>();
    const busyTargets = new WeakSet<TranslatableTarget>();
    const imageLangMap = new WeakMap<HTMLImageElement, string>();
    const imageModeMap = new WeakMap<HTMLImageElement, 'ocr-llm' | 'vlm'>();

    let hoveredTarget: TranslatableTarget | null = null;
    let pointerInsideToolbar = false;
    let hideTimer: number | null = null;
    let toastTimer: number | null = null;

    function showToast(message: string, isError = false): void {
      toast.textContent = message;
      toast.className = `il-toast show${isError ? ' error' : ''}`;
      if (toastTimer !== null) window.clearTimeout(toastTimer);
      toastTimer = window.setTimeout(() => {
        toast.classList.remove('show');
      }, isError ? 4200 : 2600);
    }

    function isEligibleTarget(el: Element | null): TranslatableTarget | null {
      if (!el) return null;

      const img = el instanceof HTMLImageElement ? el : el.closest('img');
      if (img && img.src) {
        const rect = img.getBoundingClientRect();
        if (rect.width >= settings.minImageSize && rect.height >= settings.minImageSize) {
          return img;
        }
      }

      if (settings.enableSvgTranslation) {
        const svg = el instanceof SVGSVGElement ? el : el.closest('svg');
        if (svg) {
          const rect = svg.getBoundingClientRect();
          if (
            rect.width >= settings.minImageSize &&
            rect.height >= settings.minImageSize &&
            svg.querySelectorAll('text').length > 0
          ) {
            return svg;
          }
        }
      }

      return null;
    }

    function positionToolbar(target: TranslatableTarget): void {
      const rect = target.getBoundingClientRect();
      if (rect.width < 10 || rect.height < 10) {
        hideToolbar();
        return;
      }

      toolbar.style.display = 'inline-flex';
      const tbRect = toolbar.getBoundingClientRect();
      const top = Math.max(8, Math.min(window.innerHeight - tbRect.height - 8, rect.top + 8));
      const left = Math.max(
        8,
        Math.min(window.innerWidth - tbRect.width - 8, rect.right - tbRect.width - 8),
      );
      toolbar.style.transform = `translate3d(${left}px, ${top}px, 0)`;
    }

    function hideToolbar(): void {
      if (fineTuneEditor.targetImage) return;
      toolbar.style.display = 'none';
      hoveredTarget = null;
    }

    function scheduleHideToolbar(): void {
      if (fineTuneEditor.targetImage) return;
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        if (!pointerInsideToolbar && !fineTuneEditor.targetImage) {
          hideToolbar();
        }
      }, 240);
    }

    function renderToolbarFor(target: TranslatableTarget): void {
      toolbar.innerHTML = '';
      const t = getUiStrings(settings.uiLocale);

      const isBusy = busyTargets.has(target);
      if (isBusy) {
        const loadingBtn = document.createElement('button');
        loadingBtn.className = 'il-btn il-btn-primary';
        loadingBtn.disabled = true;
        loadingBtn.innerHTML = `<span class="il-spinner"></span><span>${t.translating}</span>`;
        toolbar.appendChild(loadingBtn);
        positionToolbar(target);
        return;
      }

      const isSvg = target instanceof SVGSVGElement;
      const isEditingThis = !isSvg && fineTuneEditor.isOpenFor(target);

      if (isEditingThis) {
        const addBtn = document.createElement('button');
        addBtn.className = 'il-btn';
        addBtn.textContent = t.addBoxBtn;
        addBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          fineTuneEditor.addRegion();
        });
        toolbar.appendChild(addBtn);

        const doneBtn = document.createElement('button');
        doneBtn.className = 'il-btn il-btn-success';
        doneBtn.textContent = t.doneFineTuneBtn;
        doneBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          fineTuneEditor.close();
        });
        toolbar.appendChild(doneBtn);

        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'il-btn il-btn-icon';
        downloadBtn.textContent = '⬇';
        downloadBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const url = overlayManager.exportPngDataUrl(target);
          if (url) {
            downloadDataUrl(url, `imglingo-translated-${Date.now()}.png`);
            showToast(t.toastExportPng);
          }
        });
        toolbar.appendChild(downloadBtn);

        positionToolbar(target);
        return;
      }

      const isTranslated = isSvg
        ? Boolean(getSvgTranslationState(target))
        : overlayManager.has(target);

      if (!isTranslated) {
        const translateBtn = document.createElement('button');
        translateBtn.className = 'il-btn il-btn-primary';
        translateBtn.innerHTML = isSvg
          ? `<span>${t.translateSvgBtn}</span><span class="il-badge">${t.losslessBadge}</span>`
          : `<span>${t.translateImgBtn}</span>`;
        translateBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          void handleTranslate(target);
        });
        toolbar.appendChild(translateBtn);
      } else {
        const showingTranslated = isSvg
          ? Boolean(getSvgTranslationState(target)?.showingTranslated)
          : Boolean(overlayManager.get(target)?.showingTranslated);

        const toggleBtn = document.createElement('button');
        toggleBtn.className = 'il-btn il-btn-primary';
        toggleBtn.textContent = showingTranslated ? t.showOriginalBtn : t.showTranslatedBtn;
        toggleBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isSvg) {
            setSvgDisplayMode(target, !showingTranslated);
          } else {
            overlayManager.toggle(target);
          }
          renderToolbarFor(target);
        });
        toolbar.appendChild(toggleBtn);

        if (!isSvg) {
          const detectedCode = imageLangMap.get(target) ?? 'eng';
          const langSelect = document.createElement('select');
          langSelect.className = 'il-lang-select';
          langSelect.title = `${t.srcPrefix}${getOcrLangShortLabel(detectedCode)}`;

          const quickLangs = OCR_LANGUAGES.slice(0, 18);
          const hasCurrent = quickLangs.some((l) => l.code === detectedCode);
          if (!hasCurrent) {
            const curOpt = document.createElement('option');
            curOpt.value = detectedCode;
            curOpt.textContent = `${t.srcPrefix}${detectedCode}`;
            langSelect.appendChild(curOpt);
          }
          for (const lang of quickLangs) {
            const opt = document.createElement('option');
            opt.value = lang.code;
            opt.textContent = `${t.srcPrefix}${lang.label.split(' (')[0]}`;
            langSelect.appendChild(opt);
          }
          langSelect.value = detectedCode;
          langSelect.addEventListener('click', (e) => e.stopPropagation());
          langSelect.addEventListener('change', (e) => {
            e.stopPropagation();
            const nextLang = langSelect.value;
            void handleTranslate(target, {
              ocrLangOverride: nextLang,
              pipelineOverride: 'ocr-llm',
              forceRefresh: true,
            });
          });
          toolbar.appendChild(langSelect);

          const currentMode = imageModeMap.get(target) ?? 'ocr-llm';
          const switchModeBtn = document.createElement('button');
          switchModeBtn.className = 'il-btn';
          switchModeBtn.textContent = currentMode === 'vlm' ? t.ocrRetryBtn : t.vlmRetryBtn;
          switchModeBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const nextPipeline = currentMode === 'vlm' ? 'ocr-llm' : 'vlm';
            void handleTranslate(target, {
              pipelineOverride: nextPipeline,
              forceRefresh: true,
            });
          });
          toolbar.appendChild(switchModeBtn);

          const editBtn = document.createElement('button');
          editBtn.className = 'il-btn';
          editBtn.textContent = t.fineTuneBtn;
          editBtn.addEventListener('click', (e) => {
            e.preventDefault();
            e.stopPropagation();
            const record = overlayManager.get(target);
            if (!record) return;
            if (!record.showingTranslated) {
              overlayManager.toggle(target);
            }
            hoveredTarget = target;
            fineTuneEditor.open(
              target,
              record.regions,
              {
                onChange: (nextRegions) => {
                  overlayManager.updateRegions(target, nextRegions);
                },
                onClose: () => {
                  if (hoveredTarget === target) {
                    renderToolbarFor(target);
                  } else {
                    hideToolbar();
                  }
                },
              },
              settings.uiLocale,
            );
            renderToolbarFor(target);
            showToast(t.toastFineTuneEnter);
          });
          toolbar.appendChild(editBtn);
        }

        const downloadBtn = document.createElement('button');
        downloadBtn.className = 'il-btn il-btn-icon';
        downloadBtn.textContent = '⬇';
        downloadBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isSvg) {
            downloadDataUrl(exportSvgDataUrl(target), `imglingo-translated-${Date.now()}.svg`);
            showToast(t.toastExportSvg);
          } else {
            const url = overlayManager.exportPngDataUrl(target);
            if (url) {
              downloadDataUrl(url, `imglingo-translated-${Date.now()}.png`);
              showToast(t.toastExportPng);
            }
          }
        });
        toolbar.appendChild(downloadBtn);

        const clearBtn = document.createElement('button');
        clearBtn.className = 'il-btn il-btn-icon';
        clearBtn.textContent = '✕';
        clearBtn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          if (isSvg) {
            setSvgDisplayMode(target, false);
            translatedSvgs.delete(target);
          } else {
            overlayManager.remove(target);
          }
          renderToolbarFor(target);
        });
        toolbar.appendChild(clearBtn);
      }

      positionToolbar(target);
    }

    async function handleTranslate(
      target: TranslatableTarget,
      options?: {
        ocrLangOverride?: string;
        pipelineOverride?: 'ocr-llm' | 'vlm';
        forceRefresh?: boolean;
      },
    ): Promise<void> {
      if (busyTargets.has(target)) return;
      busyTargets.add(target);
      if (hoveredTarget === target) {
        renderToolbarFor(target);
      }

      try {
        const t = getUiStrings(settings.uiLocale);
        const context = extractPageContext(target);

        if (target instanceof SVGSVGElement) {
          const entries = collectSvgTextEntries(target);
          if (entries.length === 0) {
            showToast(t.toastSvgEmpty, true);
            return;
          }

          const translations = await requestTranslateSvgTexts(
            entries.map((e) => e.originalText),
            context,
          );
          applySvgTranslations(target, entries, translations);
          translatedSvgs.add(target);
          showToast(t.toastSvgDone(entries.length));
        } else {
          const imgUrl = target.currentSrc || target.src;
          const dataUrl = imgUrl.startsWith('blob:')
            ? tryLocalCanvasDataUrl(target) ?? (await requestFetchImageDataUrl(imgUrl))
            : await requestFetchImageDataUrl(imgUrl);

          // Fast (<5ms) local visual pre-analysis to classify diagram vs poster/photo
          const sourceImg = await loadCleanImage(dataUrl);
          const visualProfile = analyzeImageElement(sourceImg);
          const result = await requestTranslateImage(dataUrl, context, {
            ...options,
            sceneKind: visualProfile.kind,
          });

          if (result.detectedOcrLang) {
            imageLangMap.set(target, result.detectedOcrLang);
          }
          imageModeMap.set(target, result.pipelineMode === 'vlm' ? 'vlm' : 'ocr-llm');

          if (result.regions.length === 0) {
            showToast(
              visualProfile.kind === 'poster_photo'
                ? t.toastNoTextPoster
                : t.toastNoTextGeneral,
              true,
            );
            return;
          }

          overlayManager.upsert(target, sourceImg, result.regions);
          const routeLabel =
            result.pipelineMode === 'vlm' ? 'VLM' : 'OCR+LLM';
          const langTag =
            result.pipelineMode !== 'vlm' && result.detectedOcrLang
              ? ` · ${result.detectedOcrLang}`
              : '';
          const cacheHint = result.cached ? ' · Cached' : '';
          showToast(t.toastImgDone(result.regions.length, `${routeLabel}${langTag}${cacheHint}`));
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        showToast(message, true);
      } finally {
        busyTargets.delete(target);
        if (hoveredTarget === target) {
          renderToolbarFor(target);
        }
      }
    }

    toolbar.addEventListener('mouseenter', () => {
      pointerInsideToolbar = true;
      if (hideTimer !== null) window.clearTimeout(hideTimer);
    });

    toolbar.addEventListener('mouseleave', () => {
      pointerInsideToolbar = false;
      scheduleHideToolbar();
    });

    document.addEventListener(
      'mouseover',
      (e) => {
        if (!settings.enableHoverBadge || fineTuneEditor.targetImage) return;
        const el = e.target instanceof Element ? e.target : null;
        if (!el || el === host) return;

        const target = isEligibleTarget(el);
        if (!target) return;

        if (hideTimer !== null) window.clearTimeout(hideTimer);
        if (hoveredTarget !== target || toolbar.style.display === 'none') {
          hoveredTarget = target;
          renderToolbarFor(target);
        }
      },
      { passive: true },
    );

    document.addEventListener(
      'mouseout',
      (e) => {
        if (!hoveredTarget) return;
        const related = e.relatedTarget as Node | null;
        if (related === host || (related && hoveredTarget.contains(related))) return;
        scheduleHideToolbar();
      },
      { passive: true },
    );

    // Keep toolbar aligned when scrolling
    window.addEventListener(
      'scroll',
      () => {
        if (hoveredTarget && toolbar.style.display !== 'none') {
          positionToolbar(hoveredTarget);
        }
      },
      { capture: true, passive: true },
    );

    // Hold Alt key anywhere to instantly peek at original images & SVGs
    window.addEventListener('keydown', (e) => {
      if (e.key !== 'Alt' || e.repeat) return;
      overlayManager.setAltPeeking(true);
      for (const svg of translatedSvgs) {
        setSvgDisplayMode(svg, false);
      }
    });

    const releaseAltPeek = () => {
      overlayManager.setAltPeeking(false);
      for (const svg of translatedSvgs) {
        setSvgDisplayMode(svg, true);
      }
    };

    window.addEventListener('keyup', (e) => {
      if (e.key === 'Alt') releaseAltPeek();
    });
    window.addEventListener('blur', releaseAltPeek);

    // Handle right-click context menu ("ImgLingo: 原位翻译此图片")
    chrome.runtime.onMessage.addListener((msg: ContentCommand) => {
      if (msg?.type !== 'CONTEXT_MENU_TRANSLATE_IMAGE' || !msg.srcUrl) return;
      const imgs = Array.from(document.querySelectorAll('img'));
      const matched =
        imgs.find((img) => img.currentSrc === msg.srcUrl || img.src === msg.srcUrl) ??
        (hoveredTarget instanceof HTMLImageElement ? hoveredTarget : null);

      if (matched) {
        hoveredTarget = matched;
        void handleTranslate(matched);
      } else {
        showToast('未能定位到右键点击的图片，请将鼠标悬停在图片上点击翻译按钮', true);
      }
    });
  },
});
