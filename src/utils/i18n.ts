import type { UiLocaleSetting } from '../core/types';

export type ResolvedLocale = 'en' | 'zh';

export function resolveUiLocale(setting?: UiLocaleSetting): ResolvedLocale {
  if (setting === 'en' || setting === 'zh') return setting;
  const browserLang =
    typeof navigator !== 'undefined' ? (navigator.language || '').toLowerCase() : 'en';
  return browserLang.startsWith('zh') ? 'zh' : 'en';
}

export interface UiStrings {
  // Popup
  appSubtitle: string;
  smartRouteChip: string;
  smartRouteTooltip: string;
  langCardTitle: string;
  langCardSub: string;
  autoDetectLabel: string;
  autoTag: string;
  manualTag: string;
  sourceSearchPlaceholder: string;
  sourceCustomLabel: string;
  sourceCustomPlaceholder: string;
  targetSearchPlaceholder: string;
  targetCustomLabel: string;
  targetCustomPlaceholder: string;
  modelCardTitle: string;
  modelCardSub: string;
  presetSearchPlaceholder: string;
  apiKeyLabel: string;
  show: string;
  hide: string;
  modelNameLabel: string;
  baseUrlLabel: string;
  advancedTitle: string;
  bitmapStrategyLabel: string;
  strategyAuto: string;
  strategyVlm: string;
  ocrEngineLabel: string;
  ocrBrowser: string;
  ocrLocalOnnx: string;
  ocrServerUrlLabel: string;
  checkServer: string;
  checkingServer: string;
  startCmdPrefix: string;
  toggleHoverLabel: string;
  toggleSvgLabel: string;
  minImgSizeLabel: string;
  customPromptLabel: string;
  customPromptPlaceholder: string;
  saveBtn: string;
  savedBtn: string;
  shortcutTipPrefix: string;
  shortcutTipMiddle: string;
  shortcutTipSuffix: string;
  emptySearchHint: string;
  confirmBtn: string;
  recommendedBadge: string;
  apiBadge: string;
  freeLocalBadge: string;
  autoOptionTitle: string;
  autoOptionSub: string;

  // Content toolbar & toasts
  translating: string;
  translateSvgBtn: string;
  losslessBadge: string;
  translateImgBtn: string;
  showOriginalBtn: string;
  showTranslatedBtn: string;
  srcPrefix: string;
  vlmRetryBtn: string;
  ocrRetryBtn: string;
  fineTuneBtn: string;
  addBoxBtn: string;
  doneFineTuneBtn: string;
  toastSvgDone: (count: number) => string;
  toastSvgEmpty: string;
  toastImgDone: (count: number, meta: string) => string;
  toastNoTextPoster: string;
  toastNoTextGeneral: string;
  toastExportSvg: string;
  toastExportPng: string;
  toastFineTuneEnter: string;
  toastContextMenuNotFound: string;

  // Fine-tune editor
  editorOrigPrefix: string;
  editorPlaceholder: string;
  alignLeft: string;
  alignCenter: string;
  alignRight: string;
  deleteBox: string;
  newBoxDefaultText: string;
  boxTooltip: string;
}

const ZH_STRINGS: UiStrings = {
  appSubtitle: '网页图片 & SVG 智能原位翻译',
  smartRouteChip: '智能路由',
  smartRouteTooltip: 'SVG 无损直译 · 架构图/文档自动走精准 OCR 双段 · 复杂海报/艺术字自动切视觉模型',
  langCardTitle: '翻译语言',
  langCardSub: '全语种 · 可搜索 / 自定义',
  autoDetectLabel: '自动识别',
  autoTag: 'Auto',
  manualTag: '手动',
  sourceSearchPlaceholder: '搜索原图语种（如 英语 / 日语 / rus）...',
  sourceCustomLabel: '自定义 OCR 语种代码（支持 + 叠加）',
  sourceCustomPlaceholder: '例如：eng+deu+fra 或 jpn+eng',
  targetSearchPlaceholder: '搜索 36 种语言（如 中文 / English / 日语 / العربية）...',
  targetCustomLabel: '自定义任意语言 / 方言 / 风格',
  targetCustomPlaceholder: '例如：粤语、文言文、Català',
  modelCardTitle: '翻译模型',
  modelCardSub: 'BYOK / 本地模型',
  presetSearchPlaceholder: '搜索模型服务商（DeepSeek / Gemini / Qwen / Ollama）...',
  apiKeyLabel: 'API Key（仅保存在本机浏览器）',
  show: '显示',
  hide: '隐藏',
  modelNameLabel: '模型名称',
  baseUrlLabel: 'API Base URL',
  advancedTitle: '高级设置（OCR 引擎 · 策略 · 偏好）',
  bitmapStrategyLabel: '位图（PNG/JPG）翻译策略',
  strategyAuto: '智能路由（推荐）',
  strategyVlm: '强制一段 VLM',
  ocrEngineLabel: 'OCR 画框引擎',
  ocrBrowser: '浏览器离线 OCR',
  ocrLocalOnnx: '本地 ONNX 服务',
  ocrServerUrlLabel: '本地 ONNX OCR 服务地址',
  checkServer: '检测',
  checkingServer: '检测中...',
  startCmdPrefix: '启动命令：',
  toggleHoverLabel: '悬停图片时显示「原位翻译」按钮',
  toggleSvgLabel: '启用内联 SVG 无损原位翻译',
  minImgSizeLabel: '触发翻译最小图片尺寸',
  customPromptLabel: '自定义术语/风格提示词（可选）',
  customPromptPlaceholder: '例如：保留常见架构缩写（API、RPC、CDN），译文尽量简短',
  saveBtn: '保存配置',
  savedBtn: '配置已保存 ✓',
  shortcutTipPrefix: '翻译后按住 ',
  shortcutTipMiddle: ' 瞬切原图 · 点「微调」可拖拽框体边界',
  shortcutTipSuffix: '',
  emptySearchHint: '未找到匹配项，可点击下方自定义输入',
  confirmBtn: '确定',
  recommendedBadge: '推荐',
  apiBadge: 'API',
  freeLocalBadge: '免费/本地',
  autoOptionTitle: '✨ 自动智能识别',
  autoOptionSub: '结合网页语种与周边文本自动判断',

  translating: '翻译中...',
  translateSvgBtn: '翻译 SVG',
  losslessBadge: '无损',
  translateImgBtn: '原位翻译',
  showOriginalBtn: '看原图 (Alt)',
  showTranslatedBtn: '看译图',
  srcPrefix: '原文:',
  vlmRetryBtn: 'VLM重翻',
  ocrRetryBtn: 'OCR重翻',
  fineTuneBtn: '微调',
  addBoxBtn: '+ 新增框',
  doneFineTuneBtn: '完成微调 (Esc)',
  toastSvgDone: (n) => `已完成 SVG 无损原位翻译（${n} 处文本）· 按住 Alt 可对比原图`,
  toastSvgEmpty: '该 SVG 中未检测到可翻译的文本节点',
  toastImgDone: (n, meta) => `已翻译 ${n} 处（${meta}）· 按住 Alt 对比`,
  toastNoTextPoster:
    '检测到艺术字海报/照片，建议在弹窗配置视觉模型（如 Gemini / Qwen-VL）或开启本地 ONNX OCR',
  toastNoTextGeneral: '未检测到清晰常规文字，可点右上角「VLM重翻」或「微调」手动补框',
  toastExportSvg: '已导出翻译后的无损 SVG',
  toastExportPng: '已下载高清翻译图片 PNG',
  toastFineTuneEnter: '已进入微调模式：拖拽圆点可拉宽盖住漏字，双击改译文，Esc 完成',
  toastContextMenuNotFound: '未能定位到右键点击的图片，请将鼠标悬停在图片上点击翻译按钮',

  editorOrigPrefix: '原文：',
  editorPlaceholder: '输入或修改译文（支持换行）',
  alignLeft: '左',
  alignCenter: '中',
  alignRight: '右',
  deleteBox: '删框',
  newBoxDefaultText: '请输入译文',
  boxTooltip: '拖动移动位置，拖拽圆点拉伸边界，双击编辑译文',
};

const EN_STRINGS: UiStrings = {
  appSubtitle: 'Smart In-Place Image & SVG Translator',
  smartRouteChip: 'Smart Route',
  smartRouteTooltip:
    'Lossless DOM translation for SVGs · Accurate OCR+LLM for diagrams · Auto VLM for artistic posters',
  langCardTitle: 'Languages',
  langCardSub: 'All languages · Search / Custom',
  autoDetectLabel: 'Auto Detect',
  autoTag: 'Auto',
  manualTag: 'Manual',
  sourceSearchPlaceholder: 'Search source language (e.g. English, Japanese, rus)...',
  sourceCustomLabel: 'Custom Tesseract OCR code (supports +)',
  sourceCustomPlaceholder: 'e.g. eng+deu+fra or jpn+eng',
  targetSearchPlaceholder: 'Search 36+ languages (e.g. English, 中文, 日本語, العربية)...',
  targetCustomLabel: 'Custom language / dialect / style',
  targetCustomPlaceholder: 'e.g. Cantonese, Català, Simple English',
  modelCardTitle: 'Translation Model',
  modelCardSub: 'BYOK / Local',
  presetSearchPlaceholder: 'Search providers (DeepSeek, Gemini, Qwen, OpenAI, Ollama)...',
  apiKeyLabel: 'API Key (stored locally in your browser)',
  show: 'Show',
  hide: 'Hide',
  modelNameLabel: 'Model Name',
  baseUrlLabel: 'API Base URL',
  advancedTitle: 'Advanced (OCR Engine · Strategy · Preferences)',
  bitmapStrategyLabel: 'Bitmap (PNG/JPG) Pipeline Strategy',
  strategyAuto: 'Smart Auto-Route',
  strategyVlm: 'Force Direct VLM',
  ocrEngineLabel: 'OCR Bounding-Box Engine',
  ocrBrowser: 'Browser WASM OCR',
  ocrLocalOnnx: 'Local ONNX Server',
  ocrServerUrlLabel: 'Local ONNX OCR Endpoint',
  checkServer: 'Test',
  checkingServer: 'Testing...',
  startCmdPrefix: 'Start server: ',
  toggleHoverLabel: 'Show "Translate" button on image hover',
  toggleSvgLabel: 'Enable lossless inline SVG translation',
  minImgSizeLabel: 'Minimum image size to trigger badge',
  customPromptLabel: 'Custom Glossary / Style Instructions (optional)',
  customPromptPlaceholder: 'e.g. Keep technical acronyms (API, RPC, CDN) intact and concise',
  saveBtn: 'Save Settings',
  savedBtn: 'Saved ✓',
  shortcutTipPrefix: 'Hold ',
  shortcutTipMiddle: ' to peek original · Click "Fine-tune" to adjust boxes',
  shortcutTipSuffix: '',
  emptySearchHint: 'No matches found — use custom input below',
  confirmBtn: 'Apply',
  recommendedBadge: 'Best',
  apiBadge: 'API',
  freeLocalBadge: 'Free/Local',
  autoOptionTitle: '✨ Auto Detect',
  autoOptionSub: 'Infers script from page lang & surrounding text',

  translating: 'Translating...',
  translateSvgBtn: 'Translate SVG',
  losslessBadge: 'Lossless',
  translateImgBtn: 'Translate',
  showOriginalBtn: 'Original (Alt)',
  showTranslatedBtn: 'Translated',
  srcPrefix: 'Src:',
  vlmRetryBtn: 'VLM Retry',
  ocrRetryBtn: 'OCR Retry',
  fineTuneBtn: 'Fine-tune',
  addBoxBtn: '+ Add Box',
  doneFineTuneBtn: 'Done (Esc)',
  toastSvgDone: (n) => `Translated ${n} SVG labels losslessly · Hold Alt to compare`,
  toastSvgEmpty: 'No translatable text nodes found in this SVG',
  toastImgDone: (n, meta) => `Translated ${n} regions (${meta}) · Hold Alt to compare`,
  toastNoTextPoster:
    'Poster/artwork detected — configure a Vision model (Gemini / Qwen-VL) or Local ONNX OCR for stylized fonts',
  toastNoTextGeneral: 'No clean text detected — try "VLM Retry" or "Fine-tune" to add boxes',
  toastExportSvg: 'Exported translated lossless SVG',
  toastExportPng: 'Downloaded translated high-res PNG',
  toastFineTuneEnter: 'Fine-tune mode: drag handles to resize, double-click to edit, Esc to finish',
  toastContextMenuNotFound: 'Could not locate clicked image — hover over the image and click Translate',

  editorOrigPrefix: 'Original: ',
  editorPlaceholder: 'Edit translated text (multi-line supported)',
  alignLeft: 'L',
  alignCenter: 'C',
  alignRight: 'R',
  deleteBox: 'Del',
  newBoxDefaultText: 'Enter translation',
  boxTooltip: 'Drag to move, pull handles to resize, double-click to edit text',
};

export function getUiStrings(setting?: UiLocaleSetting): UiStrings {
  return resolveUiLocale(setting) === 'zh' ? ZH_STRINGS : EN_STRINGS;
}

export const PRESET_EN_LABELS: Record<string, { label: string; note: string }> = {
  mock: {
    label: 'Demo Mode (Mock / No Key)',
    note: 'Built-in offline demo mode to test hover translation, erasure, SVG & Fine-tune immediately',
  },
  gemini: {
    label: 'Google Gemini (Recommended · Accurate Grounding)',
    note: 'Native 0–1000 visual grounding + fast multilingual translation for posters & diagrams',
  },
  qwen: {
    label: 'Alibaba Qwen-VL (DashScope)',
    note: 'Strong vision grounding and natural CJK/English translation',
  },
  openai: {
    label: 'OpenAI / Compatible API',
    note: 'Works with OpenAI, OpenRouter, SiliconFlow, or any OpenAI-compatible endpoint',
  },
  deepseek: {
    label: 'DeepSeek (Text-Only · Ultra-Low Cost with OCR)',
    note: 'Pairs with OCR+LLM two-stage pipeline — sends only text, ultra fast & cheap',
  },
  ollama: {
    label: 'Ollama Local Model (VL or Text)',
    note: '100% private offline inference on your machine (qwen2.5vl:7b, qwen2.5:7b, etc.)',
  },
};
