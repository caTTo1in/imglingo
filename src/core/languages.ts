export interface TargetLanguageOption {
  code: string;
  label: string;
  promptName: string;
  rtl?: boolean;
}

export interface OcrLanguageOption {
  code: string;
  label: string;
}

export const CUSTOM_LANG_CODE = '__custom__';
export const AUTO_OCR_LANG_CODE = 'auto';

/**
 * Curated list of 36 widely used world languages across CJK, Latin, Cyrillic,
 * Arabic/Hebrew (RTL), Indic, and Southeast Asian scripts.
 * Users can also select CUSTOM_LANG_CODE and type any language/dialect.
 */
export const TARGET_LANGUAGES: TargetLanguageOption[] = [
  { code: 'zh-CN', label: '简体中文 (Simplified Chinese)', promptName: 'Simplified Chinese (简体中文)' },
  { code: 'zh-TW', label: '繁體中文 (Traditional Chinese)', promptName: 'Traditional Chinese (繁體中文)' },
  { code: 'en', label: 'English (英语)', promptName: 'English' },
  { code: 'ja', label: '日本語 (日语)', promptName: 'Japanese (日本語)' },
  { code: 'ko', label: '한국어 (韩语)', promptName: 'Korean (한국어)' },
  { code: 'es', label: 'Español (西班牙语)', promptName: 'Spanish (Español)' },
  { code: 'fr', label: 'Français (法语)', promptName: 'French (Français)' },
  { code: 'de', label: 'Deutsch (德语)', promptName: 'German (Deutsch)' },
  { code: 'pt', label: 'Português (葡萄牙语)', promptName: 'Portuguese (Português)' },
  { code: 'ru', label: 'Русский (俄语)', promptName: 'Russian (Русский)' },
  { code: 'ar', label: 'العربية (阿拉伯语 · RTL)', promptName: 'Arabic (العربية)', rtl: true },
  { code: 'hi', label: 'हिन्दी (印地语)', promptName: 'Hindi (हिन्दी)' },
  { code: 'it', label: 'Italiano (意大利语)', promptName: 'Italian (Italiano)' },
  { code: 'nl', label: 'Nederlands (荷兰语)', promptName: 'Dutch (Nederlands)' },
  { code: 'pl', label: 'Polski (波兰语)', promptName: 'Polish (Polski)' },
  { code: 'tr', label: 'Türkçe (土耳其语)', promptName: 'Turkish (Türkçe)' },
  { code: 'vi', label: 'Tiếng Việt (越南语)', promptName: 'Vietnamese (Tiếng Việt)' },
  { code: 'th', label: 'ภาษาไทย (泰语)', promptName: 'Thai (ภาษาไทย)' },
  { code: 'id', label: 'Bahasa Indonesia (印尼语)', promptName: 'Indonesian (Bahasa Indonesia)' },
  { code: 'ms', label: 'Bahasa Melayu (马来语)', promptName: 'Malay (Bahasa Melayu)' },
  { code: 'uk', label: 'Українська (乌克兰语)', promptName: 'Ukrainian (Українська)' },
  { code: 'he', label: 'עברית (希伯来语 · RTL)', promptName: 'Hebrew (עברית)', rtl: true },
  { code: 'fa', label: 'فارسی (波斯语 · RTL)', promptName: 'Persian (فارسی)', rtl: true },
  { code: 'ur', label: 'اردو (乌尔都语 · RTL)', promptName: 'Urdu (اردو)', rtl: true },
  { code: 'bn', label: 'বাংলা (孟加拉语)', promptName: 'Bengali (বাংলা)' },
  { code: 'ta', label: 'தமிழ் (泰米尔语)', promptName: 'Tamil (தமிழ்)' },
  { code: 'sv', label: 'Svenska (瑞典语)', promptName: 'Swedish (Svenska)' },
  { code: 'no', label: 'Norsk (挪威语)', promptName: 'Norwegian (Norsk)' },
  { code: 'da', label: 'Dansk (丹麦语)', promptName: 'Danish (Dansk)' },
  { code: 'fi', label: 'Suomi (芬兰语)', promptName: 'Finnish (Suomi)' },
  { code: 'cs', label: 'Čeština (捷克语)', promptName: 'Czech (Čeština)' },
  { code: 'el', label: 'Ελληνικά (希腊语)', promptName: 'Greek (Ελληνικά)' },
  { code: 'ro', label: 'Română (罗马尼亚语)', promptName: 'Romanian (Română)' },
  { code: 'hu', label: 'Magyar (匈牙利语)', promptName: 'Hungarian (Magyar)' },
  { code: 'tl', label: 'Filipino / Tagalog (菲律宾语)', promptName: 'Filipino (Tagalog)' },
  { code: 'sw', label: 'Kiswahili (斯瓦希里语)', promptName: 'Swahili (Kiswahili)' },
];

/**
 * Tesseract.js traineddata language packs (combinable with `+`, e.g. `eng+rus`).
 */
export const OCR_LANGUAGES: OcrLanguageOption[] = [
  { code: 'eng', label: '英语 (eng · 推荐英文架构图/文档)' },
  { code: 'eng+chi_sim', label: '中英混合 · 简体 (eng+chi_sim)' },
  { code: 'eng+chi_tra', label: '中英混合 · 繁体 (eng+chi_tra)' },
  { code: 'chi_sim', label: '简体中文 (chi_sim)' },
  { code: 'chi_tra', label: '繁體中文 (chi_tra)' },
  { code: 'jpn+eng', label: '日英混合 (jpn+eng)' },
  { code: 'jpn', label: '日语 (jpn)' },
  { code: 'kor+eng', label: '韩英混合 (kor+eng)' },
  { code: 'kor', label: '韩语 (kor)' },
  { code: 'rus+eng', label: '俄英混合 (rus+eng)' },
  { code: 'fra+eng', label: '法英混合 (fra+eng)' },
  { code: 'deu+eng', label: '德英混合 (deu+eng)' },
  { code: 'spa+eng', label: '西英混合 (spa+eng)' },
  { code: 'por+eng', label: '葡英混合 (por+eng)' },
  { code: 'ita+eng', label: '意英混合 (ita+eng)' },
  { code: 'ara+eng', label: '阿拉伯语 + 英语 (ara+eng)' },
  { code: 'heb+eng', label: '希伯来语 + 英语 (heb+eng)' },
  { code: 'fas+eng', label: '波斯语 + 英语 (fas+eng)' },
  { code: 'hin+eng', label: '印地语 + 英语 (hin+eng)' },
  { code: 'tha+eng', label: '泰语 + 英语 (tha+eng)' },
  { code: 'vie+eng', label: '越南语 + 英语 (vie+eng)' },
  { code: 'tur+eng', label: '土耳其语 + 英语 (tur+eng)' },
  { code: 'pol+eng', label: '波兰语 + 英语 (pol+eng)' },
  { code: 'ukr+eng', label: '乌克兰语 + 英语 (ukr+eng)' },
  { code: 'nld+eng', label: '荷兰语 + 英语 (nld+eng)' },
  { code: 'ind+eng', label: '印尼语 + 英语 (ind+eng)' },
];

const RTL_CHAR_REGEX = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const RTL_CODE_PREFIXES = ['ar', 'he', 'iw', 'fa', 'ur', 'ps', 'sd', 'yi'];

/**
 * Resolves a stored targetLang code or arbitrary custom language string into
 * a clear natural-language description for LLM prompts.
 */
export function resolveTargetLanguageName(targetLang: string): string {
  const trimmed = targetLang.trim();
  if (!trimmed) return 'Simplified Chinese (简体中文)';
  const found = TARGET_LANGUAGES.find(
    (item) => item.code.toLowerCase() === trimmed.toLowerCase(),
  );
  return found ? found.promptName : trimmed;
}

/**
 * Detects whether the target language or rendered text requires right-to-left (RTL)
 * directional layout (Arabic, Hebrew, Persian, Urdu, etc.).
 */
export function isRtlLanguage(targetLang?: string, sampleText?: string): boolean {
  if (sampleText && RTL_CHAR_REGEX.test(sampleText)) {
    return true;
  }
  if (!targetLang) return false;
  const lower = targetLang.trim().toLowerCase();
  const preset = TARGET_LANGUAGES.find((item) => item.code.toLowerCase() === lower);
  if (preset) return Boolean(preset.rtl);

  const primary = lower.split(/[-_\s]/)[0];
  if (RTL_CODE_PREFIXES.includes(primary)) return true;
  if (/arabic|hebrew|persian|farsi|urdu|阿拉伯|希伯来|波斯|乌尔都/i.test(lower)) {
    return true;
  }
  return false;
}

const PAGE_LANG_TO_OCR: Record<string, string> = {
  zh: 'eng+chi_sim',
  'zh-tw': 'eng+chi_tra',
  'zh-hk': 'eng+chi_tra',
  'zh-mo': 'eng+chi_tra',
  ja: 'jpn+eng',
  ko: 'kor+eng',
  ru: 'rus+eng',
  uk: 'ukr+eng',
  fr: 'fra+eng',
  de: 'deu+eng',
  es: 'spa+eng',
  pt: 'por+eng',
  it: 'ita+eng',
  ar: 'ara+eng',
  he: 'heb+eng',
  fa: 'fas+eng',
  hi: 'hin+eng',
  th: 'tha+eng',
  vi: 'vie+eng',
  tr: 'tur+eng',
  pl: 'pol+eng',
  nl: 'nld+eng',
  id: 'ind+eng',
  en: 'eng',
};

/**
 * Automatically infers the best Tesseract OCR language pack from the image's
 * alt text, surrounding page copy, document title, and HTML `lang` attribute.
 */
export function detectSourceOcrLang(context?: {
  alt?: string;
  surroundingText?: string;
  title?: string;
  pageLang?: string;
}): string {
  const pageLang = (context?.pageLang ?? '').trim().toLowerCase().replace('_', '-');
  // Prioritize image alt first, then surrounding text and title
  const sample = `${context?.alt ?? ''} ${context?.surroundingText ?? ''} ${context?.title ?? ''}`;

  // 1. Check distinctive non-Latin scripts in nearby text / alt
  if (/[\u3040-\u30FF]/.test(sample)) return 'jpn+eng';
  if (/[\uAC00-\uD7AF]/.test(sample)) return 'kor+eng';
  if (/[\u0600-\u06FF]/.test(sample)) {
    return pageLang.startsWith('fa') ? 'fas+eng' : 'ara+eng';
  }
  if (/[\u0590-\u05FF]/.test(sample)) return 'heb+eng';
  if (/[\u0E00-\u0E7F]/.test(sample)) return 'tha+eng';
  if (/[\u0900-\u097F]/.test(sample)) return 'hin+eng';
  if (/[\u0400-\u04FF]/.test(sample)) {
    return /[іїєґІЇЄҐ]/.test(sample) || pageLang.startsWith('uk') ? 'ukr+eng' : 'rus+eng';
  }

  // Check Vietnamese-specific diacritics in Latin text
  if (/[ăâđêôơưĂÂĐÊÔƠƯạảấầẩẫậắằẳẵặẹẻẽếềểễệỉịọỏốồổỗộớờởỡợụủứừửữựỳỵỷỹ]/.test(sample)) {
    return 'vie+eng';
  }

  // If image alt is purely English/ASCII, prefer 'eng' even on a Chinese page (e.g. English diagram in a Chinese blog!)
  const alt = (context?.alt ?? '').trim();
  const hasLatinAlt = /[a-zA-Z]{4,}/.test(alt);
  const hasCjkAlt = /[\u4E00-\u9FFF]/.test(alt);
  if (hasLatinAlt && !hasCjkAlt) {
    return 'eng';
  }

  if (/[\u4E00-\u9FFF]/.test(sample)) {
    if (pageLang === 'zh-tw' || pageLang === 'zh-hk' || pageLang === 'zh-mo') {
      return 'eng+chi_tra';
    }
    return 'eng+chi_sim';
  }

  // 2. Fallback to webpage HTML lang / og:locale
  if (pageLang) {
    if (PAGE_LANG_TO_OCR[pageLang]) return PAGE_LANG_TO_OCR[pageLang];
    const primary = pageLang.split('-')[0];
    if (PAGE_LANG_TO_OCR[primary]) return PAGE_LANG_TO_OCR[primary];
  }

  return 'eng';
}

export function getOcrLangShortLabel(code: string): string {
  if (code === AUTO_OCR_LANG_CODE) return '自动识别';
  const match = OCR_LANGUAGES.find((l) => l.code === code);
  if (!match) return code;
  return match.label.split(' (')[0];
}
