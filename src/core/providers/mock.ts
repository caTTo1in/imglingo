import type { TextRegion } from '../types';

const DEMO_DICTIONARY: Record<string, string> = {
  'Client Browser': '客户端浏览器',
  'API Gateway': 'API 网关',
  'Load Balancer': '负载均衡器',
  'Auth Service': '认证服务',
  'Message Queue': '消息队列',
  'Worker Pool': '工作节点池',
  'Primary Database': '主数据库',
  'Redis Cache': 'Redis 缓存',
  'Object Storage': '对象存储',
  'Event Stream': '事件流',
  'CDN Edge': 'CDN 边缘节点',
  'Read Replica': '只读副本',
  'Microservices Architecture': '微服务系统架构',
  'Request Flow': '请求流转链路',
  'Async Jobs': '异步任务处理',
  'Rate Limiting & Routing': '限流与路由分发',
  'Sub-millisecond Cache': '亚毫秒级缓存层',
  'Persistent Storage': '持久化数据存储',
  'Switch to Gemini / Qwen-VL / OpenAI in Popup for real web images':
    '提示：在插件弹窗配置模型后即可翻译任意网页真实图片',
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function translateImageMock(): Promise<TextRegion[]> {
  await sleep(450);
  // Matches the bundled demo architecture diagram and gracefully demonstrates overlay on any image
  return [
    {
      bbox: [48, 220, 128, 780],
      original: 'Microservices Architecture',
      translated: '微服务系统架构（演示模式）',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [240, 62, 370, 272],
      original: 'Client Browser',
      translated: '客户端浏览器',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [240, 392, 370, 608],
      original: 'API Gateway',
      translated: 'API 网关',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [240, 728, 370, 938],
      original: 'Auth Service',
      translated: '身份认证服务',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [560, 145, 695, 425],
      original: 'Redis Cache',
      translated: 'Redis 高速缓存',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [560, 575, 695, 855],
      original: 'Primary Database',
      translated: '主关系数据库',
      align: 'center',
      fontWeight: 'bold',
    },
    {
      bbox: [815, 185, 915, 815],
      original: 'Switch to Gemini / Qwen-VL / OpenAI in Popup for real images',
      translated: '提示：在插件弹窗配置 Gemini / Qwen-VL / Ollama 即可翻译任意网页真实图片',
      align: 'center',
      fontWeight: 'normal',
    },
  ];
}

export async function translateTextsMock(texts: string[]): Promise<string[]> {
  await sleep(250);
  return texts.map((text) => {
    const trimmed = text.trim();
    if (DEMO_DICTIONARY[trimmed]) {
      return DEMO_DICTIONARY[trimmed];
    }
    // Partial dictionary replacement for longer demo labels
    let result = trimmed;
    let matched = false;
    for (const [en, zh] of Object.entries(DEMO_DICTIONARY)) {
      if (result.includes(en)) {
        result = result.replaceAll(en, zh);
        matched = true;
      }
    }
    return matched ? result : `[译] ${trimmed}`;
  });
}
