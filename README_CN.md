<div align="center">

<img src="./public/icon/128.png" width="84" height="84" alt="ImgLingo Logo" />

# ImgLingo

**开源的网页图片、技术架构图、信息图、海报与 SVG 智能原位翻译浏览器插件 — 不爆版、不糊丑框、支持全语种与手动微调。**

[English](./README.md) | 简体中文

<br />

<img src="./docs/assets/demo-diagram.gif" alt="ImgLingo 原位翻译演示" width="820" />

</div>

---

## 核心特性

1. **自适应视觉路由（`< 5ms` 零成本先看图、再选最佳引擎）**
   * **内联 `<svg>`**：直接走无损 DOM 文本直译 + `getBBox()` 自动防溢出缩字，零失真、近零成本。
   * **架构图 / 文档 / 论文图 / UI 截图**：自动走 **双段式 OCR + 任意纯文本 LLM**（内置「原图 + 边框直线消除」双通道 WASM OCR，精准覆盖带框节点，且比视觉模型省 5~10 倍 Token）。
   * **游戏海报 / 艺术字封面 / 照片 / 复杂插画**：配置视觉模型（Gemini / Qwen-VL / GPT-4o / Ollama VL）时自动切换 **VLM 视觉模式**；配置纯文本模型（如 DeepSeek）时安全保留 OCR + 局部毛玻璃擦除，绝不报错。
   * **OCR 兜底升级**：当常规 OCR 检出为空且模型支持视觉时，自动无缝切换 VLM 补救。
2. **不爆版、不糊丑框的渲染引擎**
   * **背景复杂度自适应擦除**：纯色架构图/文档自动边框采样主色无缝擦除；复杂插画/照片自动切换 **局部高斯模糊 + 柔和毛玻璃底 + 文字微阴影**。
   * **全语种排版引擎**：支持 36+ 主流语种及任意自定义语言/方言；引入浏览器原生 `Intl.Segmenter` 智能分词断行，原生支持阿拉伯语/希伯来语/波斯语 **RTL（从右到左）** 渲染。
3. **交互式微调模式 + 快捷对比导出**
   * 翻译后按住 **`Alt`** 键瞬切对比原图；点击 **`微调`** 支持拖动框体、8 方向圆点拉伸覆盖残字、双击改译文、调字号/对齐/加粗、新增补漏框或删框，完成后一键导出高清 PNG 或无损 SVG。
   * 插件自身支持 **中/英双语 UI**（弹窗右上角 `EN / 中文` 一键切换）。

<p align="center">
  <img src="./docs/assets/demo-finetune.gif" alt="ImgLingo 交互式微调模式演示" width="780" />
</p>

---

## 快速开始

### 1. 安装依赖并构建

```bash
npm install
npm run build
```

打开 Chrome / Edge 的 `chrome://extensions/` → 开启「开发者模式」→ 点击「加载已解压的扩展程序」→ 选择 `.output/chrome-mv3` 目录。

### 2. 无 Key 离线试玩
在扩展详情页开启「允许访问文件网址」，直接用浏览器打开 [`demo/test.html`](./demo/test.html) 即可在体验模式下测试 SVG 无损翻译、PNG 双通道 OCR 翻译、按住 `Alt` 对比与「微调」拖拽。

### 3. 可选：启动本地 RapidOCR (PP-OCRv4 ONNX) 高精度伴侣服务

```bash
pip install -r ocr-server/requirements.txt
python ocr-server/server.py
```

打开弹窗 → 展开「高级设置」→ 将 OCR 引擎切换为「本地 ONNX 服务」并点「检测」即可。

---

## 开源协议

本项目基于 [MIT License](./LICENSE) 开源，欢迎提 Issue 和 PR（参见 [CONTRIBUTING.md](./CONTRIBUTING.md)）。
