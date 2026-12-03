import { computeCacheKey, getCachedTranslation, setCachedTranslation } from '../core/cache';
import {
  decideOptimalPipeline,
  isVisionCapableSettings,
} from '../core/imageClassifier';
import { AUTO_OCR_LANG_CODE, detectSourceOcrLang } from '../core/languages';
import {
  checkLocalOnnxServerHealth,
  detectWithLocalOnnxServer,
} from '../core/ocr/localServer';
import { filterAndMergeOcrLines } from '../core/ocr/merge';
import {
  translateImageWithProvider,
  translateTextsWithProvider,
} from '../core/providers';
import type { ImageTranslationResult, OcrLine, TextRegion } from '../core/types';
import type { BackgroundRequest, BackgroundResponse, ContentCommand } from '../utils/messaging';
import { loadSettings } from '../utils/storage';

const CONTEXT_MENU_ID = 'imglingo-translate-image';
const OFFSCREEN_DOCUMENT_PATH = 'offscreen.html';

let creatingOffscreen: Promise<void> | null = null;

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return btoa(binary);
}

async function fetchImageAsDataUrl(url: string): Promise<string> {
  if (url.startsWith('data:')) {
    return url;
  }

  const res = await fetch(url, { credentials: 'include' });
  if (!res.ok) {
    throw new Error(`拉取图片失败 (${res.status})`);
  }

  const contentType = res.headers.get('content-type')?.split(';')[0]?.trim() || 'image/png';
  const buffer = await res.arrayBuffer();
  const base64 = arrayBufferToBase64(buffer);
  return `data:${contentType};base64,${base64}`;
}

async function ensureOffscreenDocument(): Promise<void> {
  if (!chrome.offscreen) {
    throw new Error(
      '当前浏览器不支持 MV3 Offscreen API，请切换为「本地 ONNX OCR 服务」或「一段式 VLM」。',
    );
  }

  const offscreenUrl = chrome.runtime.getURL(OFFSCREEN_DOCUMENT_PATH);
  const existingContexts = await chrome.runtime.getContexts({
    contextTypes: [chrome.runtime.ContextType.OFFSCREEN_DOCUMENT],
    documentUrls: [offscreenUrl],
  });

  if (existingContexts.length > 0) return;

  if (creatingOffscreen) {
    await creatingOffscreen;
    return;
  }

  creatingOffscreen = chrome.offscreen
    .createDocument({
      url: OFFSCREEN_DOCUMENT_PATH,
      reasons: [chrome.offscreen.Reason.WORKERS],
      justification: 'Run local browser WASM OCR to detect image text bounding boxes',
    })
    .finally(() => {
      creatingOffscreen = null;
    });

  await creatingOffscreen;
}

async function runBrowserWasmOcr(dataUrl: string, lang: string): Promise<OcrLine[]> {
  await ensureOffscreenDocument();
  const response = (await chrome.runtime.sendMessage({
    target: 'offscreen',
    type: 'OFFSCREEN_RUN_OCR',
    dataUrl,
    lang,
  })) as { ok: boolean; lines?: OcrLine[]; error?: string } | undefined;

  if (!response?.ok) {
    throw new Error(response?.error || '浏览器离线 OCR 识别失败');
  }
  return response.lines ?? [];
}

export default defineBackground(() => {
  chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: CONTEXT_MENU_ID,
        title: 'ImgLingo: Translate Image In-Place',
        contexts: ['image'],
      });
    });
  });

  chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== CONTEXT_MENU_ID || !info.srcUrl || !tab?.id) return;
    const cmd: ContentCommand = {
      type: 'CONTEXT_MENU_TRANSLATE_IMAGE',
      srcUrl: info.srcUrl,
    };
    chrome.tabs.sendMessage(tab.id, cmd).catch(() => {
      // Ignore tabs where content script is not injected (e.g. chrome://)
    });
  });

  chrome.runtime.onMessage.addListener(
    (
      message: BackgroundRequest & { target?: string },
      _sender,
      sendResponse: (res: BackgroundResponse) => void,
    ) => {
      // Ignore messages addressed to the offscreen document
      if (!message || message.target === 'offscreen') return;

      const handle = async (): Promise<BackgroundResponse> => {
        try {
          switch (message.type) {
            case 'FETCH_IMAGE_DATA_URL': {
              const dataUrl = await fetchImageAsDataUrl(message.url);
              return { ok: true, data: dataUrl };
            }

            case 'CHECK_LOCAL_OCR_HEALTH': {
              const health = await checkLocalOnnxServerHealth(message.serverUrl);
              return { ok: true, data: health };
            }

            case 'TRANSLATE_IMAGE': {
              const settings = await loadSettings();
              const decision = decideOptimalPipeline(
                settings,
                message.sceneKind,
                message.pipelineOverride,
              );
              const useTwoStage = decision.pipeline === 'ocr-llm';

              const effectiveOcrLang =
                message.ocrLangOverride?.trim() ||
                (settings.ocrLang === AUTO_OCR_LANG_CODE || !settings.ocrLang.trim()
                  ? detectSourceOcrLang(message.context)
                  : settings.ocrLang.trim());

              const cacheKey = await computeCacheKey([
                'engine-v2',
                message.dataUrl,
                decision.pipeline,
                useTwoStage ? settings.ocrEngine : 'vlm',
                useTwoStage ? effectiveOcrLang : 'vlm',
                settings.provider,
                settings.model,
                settings.targetLang,
                settings.customPrompt,
              ]);

              if (!message.forceRefresh) {
                const cached = await getCachedTranslation(cacheKey);
                if (cached) {
                  return { ok: true, data: cached };
                }
              }

              let result: ImageTranslationResult;

              if (useTwoStage) {
                // Stage 1: Accurate pixel-level OCR bounding box detection
                const rawLines =
                  settings.ocrEngine === 'local-onnx'
                    ? await detectWithLocalOnnxServer(message.dataUrl, settings.ocrServerUrl)
                    : await runBrowserWasmOcr(message.dataUrl, effectiveOcrLang);

                const mergedBlocks = filterAndMergeOcrLines(rawLines);

                // Safety-net auto-fallback: if browser OCR found 0 clean text blocks on an
                // artistic/stylized image and user has a vision-capable model, seamlessly upgrade to VLM
                if (
                  mergedBlocks.length === 0 &&
                  settings.pipelineMode === 'auto' &&
                  !message.pipelineOverride &&
                  isVisionCapableSettings(settings)
                ) {
                  const vlmFallback = await translateImageWithProvider(
                    message.dataUrl,
                    settings,
                    message.context,
                  );
                  result = {
                    ...vlmFallback,
                    pipelineMode: 'vlm',
                    routeReason: 'OCR 未检出 · 自动兜底 VLM',
                  };
                  await setCachedTranslation(cacheKey, result);
                  return { ok: true, data: result };
                }

                if (mergedBlocks.length === 0) {
                  return {
                    ok: true,
                    data: {
                      regions: [],
                      provider: settings.provider,
                      model: settings.model,
                      pipelineMode: 'ocr-llm',
                      ocrEngine: settings.ocrEngine,
                      detectedOcrLang: effectiveOcrLang,
                      routeReason: decision.routeReason,
                    },
                  };
                }

                // Stage 2: Translate extracted text array with ANY text LLM (or Mock)
                const translatedTexts = await translateTextsWithProvider(
                  mergedBlocks.map((b) => b.text),
                  settings,
                  message.context,
                );

                const regions: TextRegion[] = mergedBlocks.map((block, i) => ({
                  bbox: block.bbox,
                  original: block.text,
                  translated: translatedTexts[i] || block.text,
                  align: block.align,
                  fontWeight: block.lineCount === 1 && block.text.length <= 24 ? 'bold' : 'normal',
                }));

                result = {
                  regions,
                  provider: settings.provider,
                  model: settings.model,
                  pipelineMode: 'ocr-llm',
                  ocrEngine: settings.ocrEngine,
                  detectedOcrLang: effectiveOcrLang,
                  routeReason: decision.routeReason,
                };
              } else {
                const vlmRes = await translateImageWithProvider(
                  message.dataUrl,
                  settings,
                  message.context,
                );
                result = {
                  ...vlmRes,
                  pipelineMode: 'vlm',
                  routeReason: decision.routeReason,
                };
              }

              await setCachedTranslation(cacheKey, result);
              return { ok: true, data: result };
            }

            case 'TRANSLATE_SVG_TEXTS': {
              const settings = await loadSettings();
              const translated = await translateTextsWithProvider(
                message.texts,
                settings,
                message.context,
              );
              return { ok: true, data: translated };
            }

            default:
              return { ok: false, error: '未知消息类型' };
          }
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          return { ok: false, error: msg };
        }
      };

      void handle().then(sendResponse);
      return true;
    },
  );
});
