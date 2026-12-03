"""
ImgLingo Local ONNX OCR Companion Server (PP-OCRv4 via RapidOCR ONNX Runtime)

Usage:
    pip install -r ocr-server/requirements.txt
    python ocr-server/server.py

Listens on http://127.0.0.1:18765 by default.
Provides pixel-accurate text bounding boxes (0..1000 normalized) for ImgLingo's
two-stage "ONNX OCR + Any LLM" translation pipeline.
"""

from __future__ import annotations

import base64
import io
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any

import numpy as np
from PIL import Image
from rapidocr_onnxruntime import RapidOCR

HOST = os.environ.get("IMGLINGO_OCR_HOST", "127.0.0.1")
PORT = int(os.environ.get("IMGLINGO_OCR_PORT", "18765"))

print("[ImgLingo OCR] Initializing RapidOCR (PP-OCRv4 ONNX Runtime)...")
OCR_ENGINE = RapidOCR()
print("[ImgLingo OCR] Model loaded.")


def decode_data_url(data_url: str) -> Image.Image:
    raw = data_url.split(",", 1)[1] if "," in data_url else data_url
    img_bytes = base64.b64decode(raw)
    return Image.open(io.BytesIO(img_bytes)).convert("RGB")


def run_ocr(image: Image.Image) -> list[dict[str, Any]]:
    width, height = image.size
    if width <= 0 or height <= 0:
        return []

    arr = np.array(image)
    result, _ = OCR_ENGINE(arr)
    if not result:
        return []

    lines: list[dict[str, Any]] = []
    for box, text, score in result:
        if not text or not str(text).strip():
            continue
        xs = [float(pt[0]) for pt in box]
        ys = [float(pt[1]) for pt in box]
        ymin = max(0, min(1000, round(min(ys) / height * 1000)))
        xmin = max(0, min(1000, round(min(xs) / width * 1000)))
        ymax = max(0, min(1000, round(max(ys) / height * 1000)))
        xmax = max(0, min(1000, round(max(xs) / width * 1000)))
        lines.append(
            {
                "bbox": [ymin, xmin, ymax, xmax],
                "text": str(text).strip(),
                "confidence": round(float(score) * 100, 1),
            }
        )
    return lines


class OcrHandler(BaseHTTPRequestHandler):
    def _send_json(self, status: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self._send_json(200, {"ok": True})

    def do_GET(self) -> None:
        if self.path.rstrip("/") == "/health":
            self._send_json(
                200,
                {"status": "ok", "engine": "RapidOCR (PP-OCRv4 ONNX)"},
            )
            return
        self._send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        if self.path.rstrip("/") != "/ocr":
            self._send_json(404, {"error": "Not found"})
            return
        try:
            length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(length)
            req = json.loads(raw_body.decode("utf-8"))
            image_data = req.get("image")
            if not image_data or not isinstance(image_data, str):
                self._send_json(400, {"error": "Missing 'image' base64 data URL"})
                return

            img = decode_data_url(image_data)
            lines = run_ocr(img)
            self._send_json(200, {"lines": lines})
        except Exception as exc:  # noqa: BLE001
            self._send_json(500, {"error": str(exc)})

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        print(f"[ImgLingo OCR] {self.address_string()} - {format % args}")


def main() -> None:
    server = ThreadingHTTPServer((HOST, PORT), OcrHandler)
    print(f"[ImgLingo OCR] Listening on http://{HOST}:{PORT} (POST /ocr, GET /health)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n[ImgLingo OCR] Shutting down.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
