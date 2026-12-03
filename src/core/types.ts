export {
  AUTO_OCR_LANG_CODE,
  CUSTOM_LANG_CODE,
  OCR_LANGUAGES,
  TARGET_LANGUAGES,
  detectSourceOcrLang,
  getOcrLangShortLabel,
  isRtlLanguage,
  resolveTargetLanguageName,
  type OcrLanguageOption,
  type TargetLanguageOption,
} from './languages';

export type ProviderType = 'openai' | 'gemini' | 'ollama' | 'mock';
export type TranslationPipelineMode = 'auto' | 'ocr-llm' | 'vlm';
export type OcrEngineType = 'browser-wasm' | 'local-onnx';
export type UiLocaleSetting = 'auto' | 'en' | 'zh';

export interface TranslationSettings {
  uiLocale: UiLocaleSetting;
  pipelineMode: TranslationPipelineMode;
  ocrEngine: OcrEngineType;
  ocrLang: string;
  ocrServerUrl: string;
  provider: ProviderType;
  apiKey: string;
  baseUrl: string;
  model: string;
  targetLang: string;
  enableHoverBadge: boolean;
  enableSvgTranslation: boolean;
  minImageSize: number;
  customPrompt: string;
}

export const DEFAULT_SETTINGS: TranslationSettings = {
  uiLocale: 'auto',
  pipelineMode: 'auto',
  ocrEngine: 'browser-wasm',
  ocrLang: 'auto',
  ocrServerUrl: 'http://127.0.0.1:18765',
  provider: 'mock',
  apiKey: '',
  baseUrl: 'https://api.openai.com/v1',
  model: 'gpt-4o-mini',
  targetLang: 'zh-CN',
  enableHoverBadge: true,
  enableSvgTranslation: true,
  minImageSize: 120,
  customPrompt: '',
};

export interface ProviderPreset {
  id: string;
  label: string;
  provider: ProviderType;
  baseUrl: string;
  model: string;
  requiresKey: boolean;
  note: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'mock',
    label: '体验模式 (Mock / 无需 Key)',
    provider: 'mock',
    baseUrl: '',
    model: 'demo-local',
    requiresKey: false,
    note: '内置离线演示模式，可直接测试悬停翻译、擦除重绘、SVG 无损翻译与 Alt 对比',
  },
  {
    id: 'gemini',
    label: 'Google Gemini (推荐 · 坐标精准)',
    provider: 'gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    model: 'gemini-2.5-flash',
    requiresKey: true,
    note: '原生支持 0-1000 视觉坐标定位，架构图与信息图框选非常精准',
  },
  {
    id: 'qwen',
    label: '通义千问 Qwen-VL (阿里云百炼)',
    provider: 'openai',
    baseUrl: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen2.5-vl-72b-instruct',
    requiresKey: true,
    note: '中文翻译自然，视觉 Grounding 能力强，国内直连稳定',
  },
  {
    id: 'openai',
    label: 'OpenAI / 兼容接口',
    provider: 'openai',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    requiresKey: true,
    note: '支持 OpenAI、OpenRouter、硅基流动等任意 OpenAI 协议多模态接口',
  },
  {
    id: 'deepseek',
    label: 'DeepSeek (纯文本 · 搭配双段模式超省钱)',
    provider: 'openai',
    baseUrl: 'https://api.deepseek.com/v1',
    model: 'deepseek-chat',
    requiresKey: true,
    note: '搭配「OCR 画框 + 任意 LLM」双段模式使用，只传文字不传图，速度快成本极低',
  },
  {
    id: 'ollama',
    label: 'Ollama 本地模型 (VL / 纯文本皆可)',
    provider: 'ollama',
    baseUrl: 'http://localhost:11434/v1',
    model: 'qwen2.5vl:7b',
    requiresKey: false,
    note: '完全本地离线运行，保护企业/个人图片隐私（双段模式也可填 qwen2.5:7b 等纯文本模型）',
  },
];

/**
 * Normalized bounding box in 0..1000 coordinate space:
 * [ymin, xmin, ymax, xmax]
 */
export type NormalizedBBox = [number, number, number, number];

export interface TextRegion {
  bbox: NormalizedBBox;
  original: string;
  translated: string;
  align?: 'left' | 'center' | 'right';
  textColor?: string;
  fontWeight?: 'normal' | 'bold';
  /** Optional manual font size multiplier set in fine-tune mode (default 1.0) */
  fontScale?: number;
}

export interface PageContext {
  title?: string;
  alt?: string;
  surroundingText?: string;
  pageLang?: string;
  url?: string;
}

export interface OcrLine {
  bbox: NormalizedBBox;
  text: string;
  confidence: number;
}

export interface ImageTranslationResult {
  regions: TextRegion[];
  provider: ProviderType;
  model: string;
  pipelineMode?: TranslationPipelineMode;
  ocrEngine?: OcrEngineType;
  detectedOcrLang?: string;
  routeReason?: string;
  cached?: boolean;
}
