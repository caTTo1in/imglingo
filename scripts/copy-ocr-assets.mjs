import fs from 'node:fs';
import path from 'node:path';

const targetDir = path.resolve('public/tesseract');
fs.mkdirSync(targetDir, { recursive: true });

const assets = [
  {
    src: path.resolve('node_modules/tesseract.js/dist/worker.min.js'),
    dest: path.join(targetDir, 'worker.min.js'),
  },
  {
    src: path.resolve('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js'),
    dest: path.join(targetDir, 'tesseract-core-simd-lstm.wasm.js'),
  },
];

for (const { src, dest } of assets) {
  if (!fs.existsSync(src)) {
    throw new Error(`Missing OCR asset: ${src}. Please run npm install first.`);
  }
  fs.copyFileSync(src, dest);
}

console.log(`Copied ${assets.length} local Tesseract WASM assets to ${targetDir}`);
