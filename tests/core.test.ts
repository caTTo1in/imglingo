import { describe, expect, it } from 'vitest';
import {
  analyzeBorderBackground,
  contrastRatio,
  pickReadableTextColor,
  sampleBorderBackgroundColor,
} from '../src/core/canvas/background';
import { fitTextInBox, wrapText } from '../src/core/canvas/typography';
import {
  classifyImagePixels,
  decideOptimalPipeline,
  isVisionCapableSettings,
} from '../src/core/imageClassifier';
import {
  detectSourceOcrLang,
  isRtlLanguage,
  resolveTargetLanguageName,
} from '../src/core/languages';
import { filterAndMergeOcrLines } from '../src/core/ocr/merge';
import {
  parseBatchTextsFromLLM,
  parseRegionsFromLLM,
} from '../src/core/providers/prompt';
import { DEFAULT_SETTINGS } from '../src/core/types';

describe('prompt JSON & bbox parser', () => {
  it('parses fenced JSON and normalizes 0..1 coordinates to 0..1000', () => {
    const raw = `\`\`\`json
{
  "regions": [
    {
      "bbox": [0.1, 0.2, 0.25, 0.8],
      "original": "API Gateway",
      "translated": "API 网关",
      "align": "center",
      "textColor": "#111827",
      "fontWeight": "bold"
    }
  ]
}
\`\`\``;
    const regions = parseRegionsFromLLM(raw);
    expect(regions).toHaveLength(1);
    expect(regions[0].bbox).toEqual([100, 200, 250, 800]);
    expect(regions[0].translated).toBe('API 网关');
    expect(regions[0].fontWeight).toBe('bold');
  });

  it('parses 0..1000 coordinates and filters degenerate boxes', () => {
    const raw = JSON.stringify({
      regions: [
        { bbox: [10, 20, 12, 22], original: 'tiny', translated: '忽略' },
        { bbox: [500, 300, 400, 100], original: 'swapped', translated: '正常化' },
      ],
    });
    const regions = parseRegionsFromLLM(raw);
    expect(regions).toHaveLength(1);
    expect(regions[0].bbox).toEqual([400, 100, 500, 300]);
  });

  it('parses SVG batch translation arrays', () => {
    const res = parseBatchTextsFromLLM('{"translations": ["客户端", "服务端"]}', 2);
    expect(res).toEqual(['客户端', '服务端']);
  });
});

describe('typography auto-fit & mixed CJK/Latin wrapping', () => {
  const mockMeasure = (str: string, size = 12) => {
    let width = 0;
    for (const ch of str) {
      width += /[\u2E80-\u9FFF]/.test(ch) ? size : size * 0.56;
    }
    return width;
  };

  it('wraps mixed CJK and English text without exceeding maxWidth', () => {
    const lines = wrapText('API 网关与高性能负载均衡器', 80, (s) => mockMeasure(s, 14));
    expect(lines.length).toBeGreaterThan(1);
    for (const line of lines) {
      expect(mockMeasure(line, 14)).toBeLessThanOrEqual(80);
    }
  });

  it('shrinks font size automatically so long translated text never overflows its box', () => {
    const layout = fitTextInBox(
      '这是一个非常长的架构组件中文说明文案需要自动缩小字号以防止爆版',
      140,
      48,
      mockMeasure,
    );
    expect(layout.totalHeight).toBeLessThanOrEqual(48);
    expect(layout.fontSize).toBeGreaterThanOrEqual(9);
    expect(layout.lines.length).toBeGreaterThanOrEqual(2);
  });
});

describe('border background color sampling & WCAG contrast', () => {
  it('detects the dominant background color around a bounding box', () => {
    const width = 40;
    const height = 40;
    const data = new Uint8ClampedArray(width * height * 4);
    // Fill entire canvas with soft slate #E2E8F0 (226, 232, 240)
    for (let i = 0; i < width * height; i += 1) {
      data[i * 4] = 226;
      data[i * 4 + 1] = 232;
      data[i * 4 + 2] = 240;
      data[i * 4 + 3] = 255;
    }
    const fakeImageData = { width, height, data } as unknown as ImageData;
    const sampled = sampleBorderBackgroundColor(fakeImageData, {
      x: 10,
      y: 10,
      width: 20,
      height: 15,
    });
    expect(sampled).toEqual({ r: 226, g: 232, b: 240 });
  });

  it('picks readable high-contrast foreground color when hinted color has low contrast', () => {
    const darkBg = { r: 15, g: 23, b: 42 };
    // Dark hint on dark bg -> should override to light text
    expect(pickReadableTextColor(darkBg, '#111827')).toBe('#F9FAFB');
    // Light hint on dark bg -> should preserve hint
    expect(pickReadableTextColor(darkBg, '#F8FAFC')).toBe('rgb(248, 250, 252)');
    expect(contrastRatio(darkBg, { r: 249, g: 250, b: 251 })).toBeGreaterThan(10);
  });
});

describe('OCR line filtering, vertical merging, and anti-leak padding', () => {
  it('merges vertically adjacent lines in the same box while keeping side-by-side nodes separate', () => {
    const blocks = filterAndMergeOcrLines([
      { bbox: [100, 100, 130, 300], text: 'Rate Limiting &', confidence: 92 },
      { bbox: [136, 115, 166, 285], text: 'Routing Layer', confidence: 90 },
      { bbox: [100, 620, 130, 820], text: 'Auth Service', confidence: 95 },
      { bbox: [200, 200, 220, 230], text: '...', confidence: 99 }, // pure noise
      { bbox: [300, 300, 330, 420], text: 'Blurry', confidence: 12 }, // low confidence
    ]);

    expect(blocks).toHaveLength(2);
    expect(blocks[0].text).toBe('Rate Limiting & Routing Layer');
    expect(blocks[0].lineCount).toBe(2);
    // Protective padding should expand left/right edges outward
    expect(blocks[0].bbox[1]).toBeLessThan(100);
    expect(blocks[0].bbox[3]).toBeGreaterThan(300);

    expect(blocks[1].text).toBe('Auth Service');
    expect(blocks[1].lineCount).toBe(1);
  });

  it('rejects giant false-positive boxes, gibberish fragments, and nested overlaps on complex posters', () => {
    const blocks = filterAndMergeOcrLines([
      // Giant hallucinated poster box
      { bbox: [150, 150, 750, 850], text: 'Googlebook | Hen CW Rs =k I THE G', confidence: 54 },
      // Tiny random fragments
      { bbox: [240, 80, 270, 120], text: 'po', confidence: 55 },
      { bbox: [500, 680, 535, 730], text: '1H', confidence: 52 },
      { bbox: [520, 480, 555, 520], text: 'Li', confidence: 50 },
      // Legitimate clean lines
      { bbox: [180, 260, 225, 740], text: 'Googlebook | Henry Cavill', confidence: 91 },
      { bbox: [480, 400, 520, 600], text: 'THE GAME', confidence: 89 },
      // Nested duplicate overlapping THE GAME
      { bbox: [482, 460, 518, 560], text: 'AME', confidence: 60 },
    ]);

    expect(blocks).toHaveLength(2);
    expect(blocks[0].text).toBe('Googlebook | Henry Cavill');
    expect(blocks[1].text).toBe('THE GAME');
  });

  it('detects complex multi-color poster backgrounds vs uniform diagram backgrounds', () => {
    const width = 40;
    const height = 40;
    const data = new Uint8ClampedArray(width * height * 4);
    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const idx = (y * width + x) * 4;
        // Checkerboard of 4 distinct vivid colors (sky, yellow house, blue house, green house)
        const palette = [
          [60, 150, 240],
          [235, 190, 60],
          [40, 80, 190],
          [120, 180, 110],
        ];
        const color = palette[((x >> 2) + (y >> 2)) % palette.length];
        data[idx] = color[0];
        data[idx + 1] = color[1];
        data[idx + 2] = color[2];
        data[idx + 3] = 255;
      }
    }
    const analysis = analyzeBorderBackground(
      { width, height, data } as unknown as ImageData,
      { x: 8, y: 8, width: 24, height: 24 },
    );
    expect(analysis.isComplex).toBe(true);
    expect(analysis.uniformity).toBeLessThan(0.65);
  });
});

describe('full-language support, RTL detection, and Intl.Segmenter wrapping', () => {
  it('resolves preset ISO codes and arbitrary custom languages cleanly', () => {
    expect(resolveTargetLanguageName('ar')).toContain('Arabic');
    expect(resolveTargetLanguageName('th')).toContain('Thai');
    expect(resolveTargetLanguageName('粤语')).toBe('粤语');
    expect(resolveTargetLanguageName('Classical Chinese (文言文)')).toBe('Classical Chinese (文言文)');
  });

  it('detects RTL scripts both by language code and rendered text', () => {
    expect(isRtlLanguage('ar')).toBe(true);
    expect(isRtlLanguage('he')).toBe(true);
    expect(isRtlLanguage('阿拉伯语')).toBe(true);
    expect(isRtlLanguage('en', 'بوابة API')).toBe(true);
    expect(isRtlLanguage('ja', 'マイクロサービス')).toBe(false);
  });

  it('wraps Thai and Cyrillic text cleanly without exceeding box width', () => {
    const fixedMeasure = (s: string) => s.length * 10;
    const thaiLines = wrapText('สถาปัตยกรรมไมโครเซอร์วิสและเกตเวย์', 120, fixedMeasure);
    expect(thaiLines.length).toBeGreaterThan(1);
    for (const line of thaiLines) {
      expect(fixedMeasure(line)).toBeLessThanOrEqual(120);
    }

    const russianLines = wrapText('Микросервисная архитектура и шлюз API', 160, fixedMeasure);
    expect(russianLines.length).toBeGreaterThan(1);
    for (const line of russianLines) {
      expect(fixedMeasure(line)).toBeLessThanOrEqual(160);
    }
  });

  it('auto-detects source OCR language from alt, surrounding text, and page lang', () => {
    expect(detectSourceOcrLang({ title: 'マイクロサービス構成図' })).toBe('jpn+eng');
    expect(detectSourceOcrLang({ surroundingText: 'Архитектура сервисов' })).toBe('rus+eng');
    expect(detectSourceOcrLang({ alt: 'بوابة API' })).toBe('ara+eng');
    expect(detectSourceOcrLang({ alt: 'Microservices Diagram', title: '中文架构指南', pageLang: 'zh-CN' })).toBe('eng');
    expect(detectSourceOcrLang({ pageLang: 'de-DE' })).toBe('deu+eng');
    expect(detectSourceOcrLang({})).toBe('eng');
  });
});

describe('image visual classifier and adaptive smart router', () => {
  it('classifies clean diagrams vs colorful illustrated posters accurately', () => {
    const w = 64;
    const h = 64;

    // 1. Clean architecture diagram: light background + 2 solid boxes
    const diagramData = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const idx = (y * w + x) * 4;
        const inBox = x >= 10 && x <= 30 && y >= 15 && y <= 35;
        diagramData[idx] = inBox ? 219 : 248;
        diagramData[idx + 1] = inBox ? 234 : 250;
        diagramData[idx + 2] = inBox ? 254 : 252;
        diagramData[idx + 3] = 255;
      }
    }
    const diagramProfile = classifyImagePixels(diagramData, w, h);
    expect(diagramProfile.kind).toBe('diagram');

    // 2. Colorful noisy poster/photo with varied vivid textures
    const posterData = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y += 1) {
      for (let x = 0; x < w; x += 1) {
        const idx = (y * w + x) * 4;
        posterData[idx] = (x * 17 + y * 9) % 256;
        posterData[idx + 1] = (x * 7 + y * 23) % 256;
        posterData[idx + 2] = ((x ^ y) * 19) % 256;
        posterData[idx + 3] = 255;
      }
    }
    const posterProfile = classifyImagePixels(posterData, w, h);
    expect(posterProfile.kind).toBe('poster_photo');
  });

  it('routes diagrams to OCR+LLM, posters to VLM when vision-capable, and protects text-only models', () => {
    const geminiSettings = { ...DEFAULT_SETTINGS, provider: 'gemini' as const, model: 'gemini-2.5-flash' };
    const deepseekSettings = { ...DEFAULT_SETTINGS, provider: 'openai' as const, model: 'deepseek-chat' };

    expect(isVisionCapableSettings(geminiSettings)).toBe(true);
    expect(isVisionCapableSettings(deepseekSettings)).toBe(false);

    // Diagram -> OCR+LLM even with Gemini (cheaper & pixel-accurate boxes)
    expect(decideOptimalPipeline(geminiSettings, 'diagram').pipeline).toBe('ocr-llm');
    // Poster + Gemini -> auto-switches to VLM
    expect(decideOptimalPipeline(geminiSettings, 'poster_photo').pipeline).toBe('vlm');
    // Poster + DeepSeek (text-only) -> safely stays on OCR+LLM instead of crashing
    expect(decideOptimalPipeline(deepseekSettings, 'poster_photo').pipeline).toBe('ocr-llm');
  });
});
