import type { NormalizedBBox, OcrLine } from '../types';

export interface LocalOnnxHealth {
  ok: boolean;
  engine?: string;
  message: string;
}

function normalizeBaseUrl(url: string): string {
  return (url || 'http://127.0.0.1:18765').trim().replace(/\/+$/, '');
}

export async function checkLocalOnnxServerHealth(
  serverUrl: string,
): Promise<LocalOnnxHealth> {
  const endpoint = `${normalizeBaseUrl(serverUrl)}/health`;
  try {
    const res = await fetch(endpoint, { method: 'GET' });
    if (!res.ok) {
      return { ok: false, message: `服务返回错误状态 (${res.status})` };
    }
    const data = (await res.json()) as { status?: string; engine?: string };
    return {
      ok: data.status === 'ok',
      engine: data.engine,
      message: `ONNX OCR 已就绪 (${data.engine || 'RapidOCR'})`,
    };
  } catch {
    return {
      ok: false,
      message: '未检测到本地 ONNX OCR 服务，请先运行 python ocr-server/server.py',
    };
  }
}

export async function detectWithLocalOnnxServer(
  dataUrl: string,
  serverUrl: string,
): Promise<OcrLine[]> {
  const endpoint = `${normalizeBaseUrl(serverUrl)}/ocr`;
  let res: Response;
  try {
    res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ image: dataUrl }),
    });
  } catch {
    throw new Error(
      `无法连接本地 ONNX OCR 服务 (${endpoint})。请先运行 python ocr-server/server.py，或在设置中切换为「浏览器内置离线 OCR」。`,
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`本地 ONNX OCR 请求失败 (${res.status}): ${errText.slice(0, 200)}`);
  }

  const payload = (await res.json()) as {
    lines?: Array<{ bbox?: number[]; text?: string; confidence?: number }>;
  };

  if (!Array.isArray(payload.lines)) {
    throw new Error('本地 ONNX OCR 返回数据格式无效。');
  }

  const out: OcrLine[] = [];
  for (const item of payload.lines) {
    if (!Array.isArray(item.bbox) || item.bbox.length !== 4 || typeof item.text !== 'string') {
      continue;
    }
    out.push({
      bbox: item.bbox.map((v) => Math.round(Number(v))) as NormalizedBBox,
      text: item.text,
      confidence: Number(item.confidence ?? 90),
    });
  }

  return out;
}
