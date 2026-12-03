<div align="center">

<img src="./public/icon/128.png" width="84" height="84" alt="ImgLingo Logo" />

# ImgLingo

**Open-source browser extension for in-place translation of web images, technical architecture diagrams, infographics, posters, and SVGs — with layout-preserving rendering.**

English | [简体中文](./README_CN.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-4f46e5.svg)](./LICENSE)
[![Manifest V3](https://img.shields.io/badge/Chrome%20%2F%20Edge%20%2F%20Firefox-MV3-2563eb.svg)](#installation)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178c6.svg)](https://www.typescriptlang.org/)
[![BYOK & Local AI](https://img.shields.io/badge/BYOK%20%7C%20Ollama%20%7C%20ONNX%20OCR-10b981.svg)](#supported-models--ocr-engines)

<br />

<img src="./docs/assets/demo-diagram.gif" alt="ImgLingo In-Place Diagram Translation Demo" width="820" />

</div>

---

## Why ImgLingo?

Modern browser translation extensions (like Immersive Translate) handle webpage text remarkably well — yet **system architecture diagrams, academic charts, flowcharts, documentation screenshots, infographics, and inline SVGs** remain untranslated blind spots.

Existing image translators are typically closed-source, subscription-gated, paste ugly opaque white boxes over artwork, ignore surrounding technical context, and break when translated text overflows.

**ImgLingo** solves this from first principles:

| Capability | ImgLingo (Open Source) | Typical Image Translators |
| :--- | :--- | :--- |
| **Adaptive Visual Router** | `< 5ms` local pixel analysis automatically picks **SVG Lossless**, **OCR + LLM Dual-Stage**, or **VLM Direct** | Single rigid pipeline |
| **Inline `<svg>` Fast Lane** | Direct lossless DOM replacement + `getBBox()` auto-shrink (zero blur, near-zero cost) | Ignored or rasterized |
| **Layout-Preserving Erasure** | Solid border-ring sampling for diagrams; **local Gaussian blur + frosted glass** for posters & photos | Harsh flat white rectangles |
| **Zero-Overflow Typography** | Binary-search auto-fit font sizing + `Intl.Segmenter` word wrapping + **RTL (Arabic/Hebrew)** support | Clipped or overflowing text |
| **Interactive Fine-Tune Mode** | Drag boxes, 8-handle resize, edit copy, adjust font scale/align/weight, add/delete boxes & export PNG | Read-only static result |
| **Privacy & Cost Control** | 100% BYOK + Local Ollama + Browser WASM OCR + Optional Local PP-OCRv4 ONNX Server | Mandatory cloud subscription |

---

## Live Demos

### 1. One-Click In-Place Translation & Instant `Alt` Peek
Hover over any diagram, chart, or SVG → click **Translate** → hold **`Alt`** anytime to toggle between original and translated images, or click **`↓`** to export a high-resolution PNG / lossless SVG.

<p align="center">
  <img src="./docs/assets/demo-diagram.gif" alt="In-Place Translation and Alt Toggle Demo" width="780" />
</p>

### 2. Interactive Fine-Tune Mode
Need to adjust a tight box boundary, polish a technical term, remove a stray detection, or add a missed label? Click **Fine-tune** right on the image toolbar to drag, resize with 8 handles, edit text live with real-time background re-sampling, and export the perfected PNG.

<p align="center">
  <img src="./docs/assets/demo-finetune.gif" alt="Interactive Fine-Tune Editor Demo" width="780" />
</p>

---

## Key Features

### 1. Adaptive Visual Router (`< 5ms` Zero-Cost Pre-Flight Analysis)
Every time you click translate, ImgLingo automatically inspects the target and chooses the optimal pipeline without spending extra tokens:

```mermaid
flowchart LR
    A[Web Image / SVG] --> B{Element & Scene Analysis}
    B -->|Inline SVG| C[Lossless SVG DOM Pipeline]
    C --> C1[Text LLM Batch Translate + getBBox Auto-Shrink]

    B -->|Diagram / Docs / UI Screenshot| D[Dual-Stage OCR + Any LLM]
    D --> D1[Dual-Pass Border-Suppressed OCR]
    D1 --> D2[Line Clustering & Anti-Leak Padding]
    D2 --> D3[Any Text LLM with Page Context]

    B -->|Stylized Poster / Photo / Artwork| E{Vision Model Available?}
    E -->|Yes: Gemini / Qwen-VL / GPT-4o| F[Direct VLM Grounding]
    E -->|Local ONNX Enabled| D
    E -->|Text-Only Model e.g. DeepSeek| D

    D3 --> G[Adaptive Canvas Renderer]
    F --> G
    G --> G1[Uniform BG: Seamless Solid Fill<br/>Complex BG: Frosted Blur Scrim]
    G1 --> G2[Binary-Search Auto-Fit + RTL + Alt Compare + Fine-Tune]
```

* **Dual-Pass Border-Line Suppression for Browser OCR**: Standard Tesseract OCR frequently skips text inside colored rounded boxes connected by diagram arrows. ImgLingo runs a blazing-fast `< 3ms` morphological line-suppression pass alongside the raw image pass, recovering **~100% of boxed diagram nodes** while preserving dark-background white text.
* **Safety-Net Auto-Fallback**: If browser OCR finds zero clean text blocks on an artistic/stylized image and you have a vision-capable model configured, ImgLingo seamlessly upgrades to VLM in the same request.

### 2. Context-Aware Translation
ImgLingo automatically extracts the **webpage title, `alt` attribute, `<figcaption>`, nearest headings, and adjacent paragraphs** and passes them as domain context to the model — preventing mistranslations of technical terms like `Broker`, `Pipeline`, `Stage`, `Replica`, or `Gateway`.

### 3. Global Language Coverage (36+ Presets + Arbitrary Custom Languages)
* **Target Languages**: 36 built-in world languages (English, Simplified/Traditional Chinese, Japanese, Korean, Spanish, French, German, Portuguese, Russian, Arabic, Hindi, Italian, Dutch, Polish, Turkish, Vietnamese, Thai, Indonesian, Ukrainian, Hebrew, Persian, Urdu, and more) **plus arbitrary custom input** (e.g., `Cantonese`, `Català`, `Simple English`).
* **Smart Source Language Auto-Detection**: Automatically infers the source OCR script from the image's `alt`, surrounding text Unicode ranges, and HTML `lang` attribute — with a 1-click **per-image source language override** right on the floating toolbar when an image differs from the webpage language.
* **True International Typography**: Uses native `Intl.Segmenter` for word-boundary wrapping across Thai/Lao/Khmer/CJK/Cyrillic/Latin scripts and automatic **RTL (`ctx.direction = 'rtl'`)** rendering for Arabic, Hebrew, Persian, and Urdu.
* **Bilingual Extension UI (`EN / 中文`)**: Auto-detects browser locale with a 1-click **`EN / 中文`** toggle in the Popup header.

### 4. Non-Destructive Overlay, Privacy & Caching
* **Zero Page Pollution**: Overlays, floating controls, and the Fine-Tune editor live inside an isolated **Shadow DOM** host and never mutate host-page layout or `<img>` `src` attributes.
* **CORS & CSP Bypass**: Image fetching and model API requests run inside the MV3 Background Service Worker, working cleanly on strict websites (GitHub, X/Twitter, Medium, Notion, etc.).
* **Local IndexedDB Cache**: Caches translations by content hash + target language + model so refreshing a page never charges duplicate tokens.

---

## Supported Models & OCR Engines

| Provider Preset | Direct VLM (Posters) | Dual-Stage OCR + LLM (Diagrams) | Notes |
| :--- | :---: | :---: | :--- |
| **Demo Mode (Mock)** | ✅ | ✅ | Built-in offline playground — no API key required |
| **Google Gemini** (`gemini-2.5-flash`) | ✅ | ✅ | Recommended: native `0–1000` grounding accuracy |
| **Alibaba Qwen-VL** (`qwen2.5-vl-72b-instruct`) | ✅ | ✅ | Strong grounding & CJK/English fluency |
| **OpenAI / Compatible** (`gpt-4o-mini`, OpenRouter, SiliconFlow) | ✅ | ✅ | Works with any OpenAI-compatible vision or text endpoint |
| **DeepSeek** (`deepseek-chat`) | — | ✅ | Ultra-low cost & fast when paired with OCR dual-stage |
| **Ollama (Local)** (`qwen2.5vl:7b`, `qwen2.5:7b`, etc.) | ✅ | ✅ | 100% private offline inference |

### OCR Engine Choices (for Dual-Stage Mode)
1. **Browser Built-In WASM OCR (Default, Zero Install)**: Runs locally inside a Chrome MV3 Offscreen Document with bundled `tesseract.js` WASM assets (no remote script loading, fully MV3 CSP compliant). Supports 100+ languages.
2. **Local ONNX OCR Companion Server (Optional, Maximum Accuracy)**: Lightweight Python server (`ocr-server/server.py`) powered by **RapidOCR (PP-OCRv4 ONNX Runtime)** — millisecond CPU inference with pixel-accurate boxes across CJK, English, Japanese, Korean, and complex layouts.

---

## Installation

### Option 1: Build from Source (Chrome / Edge / Firefox)

**Prerequisites**: Node.js `>= 20`

```bash
git clone https://github.com/caTTo1in/imglingo.git
cd imglingo
npm install
npm run build
```

* Chrome / Edge output: `.output/chrome-mv3/`
* Firefox build: `npm run build:firefox` → `.output/firefox-mv2/`

**Load into Chrome / Edge:**
1. Open `chrome://extensions/` (or `edge://extensions/`).
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select `.output/chrome-mv3`.

### Option 2: Try Immediately Without an API Key
1. In `chrome://extensions/` → ImgLingo **Details**, enable **Allow access to file URLs**.
2. Open [`demo/test.html`](./demo/test.html) in your browser.
3. Hover over both the inline **SVG diagram** and the **PNG diagram**, click **Translate**, hold **`Alt`** to compare, and click **Fine-tune** to try live box resizing & text editing.

### Optional: Start the Local PP-OCRv4 ONNX Companion Server
For maximum OCR accuracy on dense multilingual diagrams, comics, or stylized banners:

```bash
pip install -r ocr-server/requirements.txt
python ocr-server/server.py
```

Then open the ImgLingo popup → **Advanced** → **OCR Engine** → select **Local ONNX Server** and click **Test** (default `http://127.0.0.1:18765`).

---

## Architecture

ImgLingo keeps the core visual translation engine (`src/core/`) completely decoupled from the browser extension shell (`src/entrypoints/`), making it straightforward to reuse in a standalone Web Demo or CLI.

```text
src/
├── core/                         # Framework-agnostic core engine
│   ├── imageClassifier.ts        # <5ms pixel pre-analysis (diagram vs poster) & smart router
│   ├── languages.ts              # 36+ target langs, 26+ OCR packs, auto-detect & RTL helpers
│   ├── context.ts                # Extracts title, alt, figcaption, surrounding text & pageLang
│   ├── cache.ts                  # IndexedDB translation cache (SHA-256 keyed)
│   ├── canvas/
│   │   ├── background.ts         # Border-ring color clustering, uniformity check, solid/blur erasure
│   │   ├── typography.ts         # Intl.Segmenter word wrap + binary-search auto-fit typography
│   │   └── renderer.ts           # High-DPR Canvas overlay rendering + full-res PNG export
│   ├── ocr/
│   │   ├── merge.ts              # Noise/giant-box filter, overlap dedup, line clustering & padding
│   │   └── localServer.ts        # Client for local RapidOCR PP-OCRv4 ONNX server
│   ├── svg/
│   │   └── translator.ts         # Lossless inline <svg> text extraction, getBBox shrink & toggle
│   └── providers/                # Gemini, OpenAI-compatible, Ollama & Mock adapters
├── utils/                        # Storage, typed messaging & EN/ZH UI i18n
└── entrypoints/
    ├── background.ts             # CORS/CSP bypass fetcher, smart router, cache & context menu
    ├── offscreen/                # MV3 Offscreen Document running dual-pass border-suppressed WASM OCR
    ├── content/                  # Shadow DOM toolbar, OverlayManager, FineTuneEditor & Alt-peek
    └── popup/                    # Clean Collect-UI-inspired React settings popup
ocr-server/                       # Optional Python RapidOCR PP-OCRv4 ONNX companion server
demo/test.html                    # Local playground with inline SVG + PNG architecture diagrams
```

---

## Development & Testing

```bash
npm run dev           # Hot-reload extension development
npm run typecheck     # Strict TypeScript check
npm run test          # Run Vitest core algorithm unit tests (16 tests)
npm run build         # Copy local WASM assets & build production Chrome MV3 bundle
npm run zip           # Create release-ready zip archive
```

---

## Roadmap

- [x] Lossless inline `<svg>` translation with `getBBox()` anti-overflow scaling
- [x] Adaptive visual router (`< 5ms` diagram vs poster classification + vision auto-fallback)
- [x] Dual-pass border-suppressed browser WASM OCR + optional local RapidOCR PP-OCRv4 ONNX server
- [x] Interactive Fine-Tune mode (drag, 8-handle resize, inline text/style edit, add/delete boxes)
- [x] Full-language support (36+ presets + custom languages + `Intl.Segmenter` + RTL rendering)
- [x] Bilingual Extension UI (`EN / 中文`)
- [ ] One-click batch translate all diagrams / SVGs on the current page
- [ ] Standalone Web Playground (drag & drop local images powered directly by `src/core/`)
- [ ] Optional local LaMa inpainting backend for photorealistic background removal

---

## Contributing

Contributions, bug reports, and feature ideas are warmly welcome! Please see [CONTRIBUTING.md](./CONTRIBUTING.md) to get started.

## License

Released under the [MIT License](./LICENSE).
