"""
Generates crisp animated showcase GIFs for ImgLingo's GitHub README:
  - docs/assets/demo-diagram.gif  (Hover -> Smart OCR+LLM In-Place Translation -> Hold Alt Compare)
  - docs/assets/demo-finetune.gif (Fine-tune Mode -> Drag Resize Handle -> Live Redraw -> Done)
"""

from __future__ import annotations

import os
from PIL import Image, ImageDraw, ImageFont

OUT_DIR = os.path.abspath("docs/assets")
os.makedirs(OUT_DIR, exist_ok=True)

W, H = 880, 480


def load_font(size: int, bold: bool = False) -> ImageFont.FreeTypeFont:
    candidates = (
        [
            "C:/Windows/Fonts/msyhbd.ttc",
            "C:/Windows/Fonts/segoeuib.ttf",
            "C:/Windows/Fonts/arialbd.ttf",
        ]
        if bold
        else [
            "C:/Windows/Fonts/msyh.ttc",
            "C:/Windows/Fonts/segoeui.ttf",
            "C:/Windows/Fonts/arial.ttf",
        ]
    )
    for path in candidates:
        if os.path.exists(path):
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


F_TITLE = load_font(24, bold=True)
F_BOX = load_font(19, bold=True)
F_SUB = load_font(14, bold=False)
F_PILL = load_font(13, bold=True)
F_PILL_SM = load_font(12, bold=False)
F_BADGE = load_font(12, bold=True)

NODES_EN = [
    (68, 154, 198, 72, "#dbeafe", "#2563eb", "#1e3a8a", "Client Browser"),
    (342, 154, 198, 72, "#1e293b", "#0f172a", "#f8fafc", "API Gateway"),
    (616, 154, 198, 72, "#ede9fe", "#7c3aed", "#4c1d95", "Auth Service"),
    (150, 294, 248, 72, "#ccfbf1", "#0d9488", "#134e4a", "Redis Cache"),
    (482, 294, 248, 72, "#fef3c7", "#d97706", "#78350f", "Primary Database"),
]

NODES_ZH = [
    (68, 154, 198, 72, "#dbeafe", "#2563eb", "#1e3a8a", "客户端浏览器"),
    (342, 154, 198, 72, "#1e293b", "#0f172a", "#f8fafc", "API 网关"),
    (616, 154, 198, 72, "#ede9fe", "#7c3aed", "#4c1d95", "身份认证服务"),
    (150, 294, 248, 72, "#ccfbf1", "#0d9488", "#134e4a", "Redis 高速缓存"),
    (482, 294, 248, 72, "#fef3c7", "#d97706", "#78350f", "主关系数据库"),
]


def draw_chrome_frame(img: Image.Image, subtitle: str) -> ImageDraw.ImageDraw:
    d = ImageDraw.Draw(img)
    # Outer soft canvas
    d.rectangle([0, 0, W, H], fill="#eef2f9")
    # Card container
    d.rounded_rectangle([24, 18, W - 24, H - 18], radius=18, fill="#ffffff", outline="#dce3f0", width=2)
    # Browser top bar
    d.rounded_rectangle([24, 18, W - 24, 58], radius=18, fill="#f8fafc")
    d.rectangle([25, 42, W - 25, 58], fill="#f8fafc")
    d.line([(24, 58), (W - 24, 58)], fill="#e2e8f0", width=1)
    # Traffic lights
    for i, c in enumerate(["#f87171", "#fbbf24", "#34d399"]):
        cx = 48 + i * 18
        d.ellipse([cx - 5, 33, cx + 5, 43], fill=c)
    # Address pill
    d.rounded_rectangle([120, 27, 560, 49], radius=10, fill="#ffffff", outline="#e2e8f0", width=1)
    d.text((134, 38), subtitle, fill="#64748b", font=F_PILL_SM, anchor="lm")
    # Brand pill on right
    d.rounded_rectangle([720, 27, 838, 49], radius=10, fill="#eef2ff", outline="#c7d2fe", width=1)
    d.text((779, 38), "ImgLingo OSS", fill="#4f46e5", font=F_BADGE, anchor="mm")
    return d


def draw_diagram(d: ImageDraw.ImageDraw, translated: bool) -> None:
    # Inner diagram backdrop
    d.rounded_rectangle([42, 74, W - 42, H - 36], radius=12, fill="#f8fafc", outline="#e2e8f0", width=1)

    title = "微服务系统架构" if translated else "Microservices Architecture"
    d.text((W // 2, 108), title, fill="#0f172a", font=F_TITLE, anchor="mm")

    # Connector lines
    d.line([(266, 190), (342, 190)], fill="#64748b", width=3)
    d.line([(540, 190), (616, 190)], fill="#64748b", width=3)
    d.line([(410, 226), (295, 294)], fill="#64748b", width=3)
    d.line([(470, 226), (585, 294)], fill="#64748b", width=3)

    nodes = NODES_ZH if translated else NODES_EN
    for x, y, w, h, bg, bd, fg, lbl in nodes:
        d.rounded_rectangle([x, y, x + w, y + h], radius=12, fill=bg, outline=bd, width=3)
        d.text((x + w // 2, y + h // 2), lbl, fill=fg, font=F_BOX, anchor="mm")

    footer = (
        "自动边缘取色擦除 + 二分防溢出排版 · 保留原图配色与边框"
        if translated
        else "Layout-preserving in-place translation for diagrams, charts & SVGs"
    )
    d.text((W // 2, 408), footer, fill="#475569", font=F_SUB, anchor="mm")


def draw_toolbar(d: ImageDraw.ImageDraw, mode: str) -> None:
    if mode == "idle":
        d.rounded_rectangle([708, 82, 828, 114], radius=16, fill="#0f172a")
        d.rounded_rectangle([713, 86, 823, 110], radius=12, fill="#2563eb")
        d.text((768, 98), "Translate", fill="#ffffff", font=F_PILL, anchor="mm")
    elif mode == "loading":
        d.rounded_rectangle([690, 82, 828, 114], radius=16, fill="#0f172a")
        d.rounded_rectangle([695, 86, 823, 110], radius=12, fill="#4f46e5")
        d.text((759, 98), "OCR + LLM...", fill="#ffffff", font=F_PILL, anchor="mm")
    elif mode == "done":
        d.rounded_rectangle([518, 82, 828, 114], radius=16, fill="#0f172a")
        d.rounded_rectangle([524, 86, 634, 110], radius=12, fill="#2563eb")
        d.text((579, 98), "Original (Alt)", fill="#ffffff", font=F_PILL_SM, anchor="mm")
        d.rounded_rectangle([640, 87, 706, 109], radius=11, fill="#1e293b", outline="#475569", width=1)
        d.text((673, 98), "Src: EN", fill="#cbd5e1", font=F_PILL_SM, anchor="mm")
        d.text((744, 98), "Fine-tune", fill="#f8fafc", font=F_PILL_SM, anchor="mm")
        d.text((792, 98), "↓", fill="#e2e8f0", font=F_PILL, anchor="mm")
        d.text((814, 98), "×", fill="#94a3b8", font=F_PILL, anchor="mm")
    elif mode == "alt":
        d.rounded_rectangle([552, 82, 828, 114], radius=16, fill="#0f172a")
        d.rounded_rectangle([558, 86, 650, 110], radius=12, fill="#059669")
        d.text((604, 98), "Translated", fill="#ffffff", font=F_PILL_SM, anchor="mm")
        d.text((738, 98), "Holding [Alt] — Original", fill="#94a3b8", font=F_PILL_SM, anchor="mm")
    elif mode == "finetune":
        d.rounded_rectangle([580, 82, 828, 114], radius=16, fill="#0f172a")
        d.text((634, 98), "+ Add Box", fill="#f8fafc", font=F_PILL_SM, anchor="mm")
        d.rounded_rectangle([684, 86, 788, 110], radius=12, fill="#059669")
        d.text((736, 98), "Done (Esc)", fill="#ffffff", font=F_PILL_SM, anchor="mm")
        d.text((809, 98), "↓", fill="#e2e8f0", font=F_PILL, anchor="mm")


def draw_cursor(d: ImageDraw.ImageDraw, x: int, y: int) -> None:
    pts = [(x, y), (x, y + 18), (x + 5, y + 14), (x + 9, y + 21), (x + 12, y + 19), (x + 8, y + 12), (x + 14, y + 12)]
    d.polygon(pts, fill="#ffffff", outline="#0f172a")


def draw_toast(d: ImageDraw.ImageDraw, msg: str) -> None:
    d.rounded_rectangle([470, H - 64, W - 36, H - 28], radius=10, fill="#0f172a")
    d.text((486, H - 46), msg, fill="#f8fafc", font=F_PILL_SM, anchor="lm")


def generate_diagram_demo() -> None:
    frames: list[Image.Image] = []
    durations: list[int] = []

    # 1. Original image + cursor moving to Translate pill
    for i in range(8):
        img = Image.new("RGB", (W, H), "#ffffff")
        d = draw_chrome_frame(img, "https://docs.example.dev/architecture/microservices")
        draw_diagram(d, translated=False)
        draw_toolbar(d, "idle")
        cx = int(600 + (768 - 600) * (i / 7))
        cy = int(210 + (100 - 210) * (i / 7))
        draw_cursor(d, cx, cy)
        frames.append(img)
        durations.append(110 if i < 7 else 450)

    # 2. Scanning sweep animation
    for i in range(7):
        img = Image.new("RGB", (W, H), "#ffffff")
        d = draw_chrome_frame(img, "https://docs.example.dev/architecture/microservices")
        draw_diagram(d, translated=False)
        scan_y = int(85 + i * 52)
        d.line([(46, scan_y), (W - 46, scan_y)], fill="#4f46e5", width=3)
        draw_toolbar(d, "loading")
        frames.append(img)
        durations.append(110)

    # 3. Translated image (hold for readability)
    img_done = Image.new("RGB", (W, H), "#ffffff")
    d = draw_chrome_frame(img_done, "https://docs.example.dev/architecture/microservices")
    draw_diagram(d, translated=True)
    draw_toolbar(d, "done")
    draw_toast(d, "Translated 7 regions (OCR+LLM · eng) · Hold Alt")
    frames.append(img_done)
    durations.append(2200)

    # 4. Hold Alt to peek original
    img_alt = Image.new("RGB", (W, H), "#ffffff")
    d = draw_chrome_frame(img_alt, "https://docs.example.dev/architecture/microservices")
    draw_diagram(d, translated=False)
    draw_toolbar(d, "alt")
    d.rounded_rectangle([386, H - 64, 494, H - 28], radius=9, fill="#4f46e5")
    d.text((440, H - 46), "Alt Pressed", fill="#ffffff", font=F_PILL, anchor="mm")
    frames.append(img_alt)
    durations.append(1500)

    # 5. Release Alt -> Translated again
    img_done2 = Image.new("RGB", (W, H), "#ffffff")
    d = draw_chrome_frame(img_done2, "https://docs.example.dev/architecture/microservices")
    draw_diagram(d, translated=True)
    draw_toolbar(d, "done")
    frames.append(img_done2)
    durations.append(2000)

    out_path = os.path.join(OUT_DIR, "demo-diagram.gif")
    frames[0].save(
        out_path,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
    )
    print(f"Generated {out_path} ({os.path.getsize(out_path) // 1024} KB)")


def generate_finetune_demo() -> None:
    frames: list[Image.Image] = []
    durations: list[int] = []

    # Animate dragging the right handle of the bottom caption box to cover stray edge letters
    steps = 10
    for i in range(steps + 4):
        t = min(1.0, i / (steps - 1))
        img = Image.new("RGB", (W, H), "#ffffff")
        d = draw_chrome_frame(img, "ImgLingo — Interactive Fine-Tune Mode (Drag · Resize · Edit)")
        draw_diagram(d, translated=True)

        # Redraw bottom region demonstrating a slightly narrow initial box covering stray 'L' and 's'
        d.rectangle([100, 388, 780, 428], fill="#f8fafc")
        d.text((W // 2, 408), "Layout-preserving in-place translation for diagrams, charts & SVGs", fill="#64748b", font=F_SUB, anchor="mm")

        left_x = int(260 - 70 * t)
        right_x = int(620 + 70 * t)
        top_y, bot_y = 388, 428

        # Erasure patch grows with box width
        d.rounded_rectangle([left_x, top_y, right_x, bot_y], radius=6, fill="#f8fafc")
        label = "已拉宽边界 · 完美覆盖边角残字" if t >= 0.95 else "自动边缘取色擦除 + 自适应防溢出排版"
        d.text(((left_x + right_x) // 2, 408), label, fill="#0f172a", font=F_SUB, anchor="mm")

        if i < steps + 2:
            # Fine-tune selection handles
            draw_toolbar(d, "finetune")
            d.rounded_rectangle([left_x, top_y, right_x, bot_y], radius=6, outline="#2563eb", width=2)
            # 8 handles
            for hx in [left_x, (left_x + right_x) // 2, right_x]:
                for hy in [top_y, (top_y + bot_y) // 2, bot_y]:
                    if hx == (left_x + right_x) // 2 and hy == (top_y + bot_y) // 2:
                        continue
                    d.ellipse([hx - 5, hy - 5, hx + 5, hy + 5], fill="#ffffff", outline="#2563eb", width=2)
            # Mini floating inspector above box
            d.rounded_rectangle([290, 314, 590, 378], radius=10, fill="#0f172a", outline="#334155", width=1)
            d.text((304, 330), "Original: Layout-preserving in-place translation...", fill="#94a3b8", font=F_PILL_SM, anchor="lm")
            d.rounded_rectangle([302, 344, 578, 368], radius=6, fill="#1e293b", outline="#38bdf8", width=1)
            d.text((310, 356), label, fill="#f8fafc", font=F_PILL_SM, anchor="lm")
            draw_cursor(d, right_x + 2, (top_y + bot_y) // 2)
        else:
            # Clean finished state
            draw_toolbar(d, "done")
            draw_toast(d, "Fine-tune applied · Ready to export high-res PNG")

        frames.append(img)
        if i == 0:
            durations.append(900)
        elif i < steps:
            durations.append(120)
        elif i < steps + 2:
            durations.append(650)
        else:
            durations.append(1400)

    out_path = os.path.join(OUT_DIR, "demo-finetune.gif")
    frames[0].save(
        out_path,
        save_all=True,
        append_images=frames[1:],
        duration=durations,
        loop=0,
        optimize=True,
    )
    print(f"Generated {out_path} ({os.path.getsize(out_path) // 1024} KB)")


if __name__ == "__main__":
    generate_diagram_demo()
    generate_finetune_demo()
