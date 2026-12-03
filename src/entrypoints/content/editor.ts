import type { NormalizedBBox, TextRegion, UiLocaleSetting } from '../../core/types';
import { getUiStrings, type UiStrings } from '../../utils/i18n';

export const EDITOR_SHADOW_STYLES = `
  .il-editor-stage {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 2147483643;
    pointer-events: none;
    display: none;
    box-sizing: border-box;
    outline: 2px solid #38bdf8;
    outline-offset: 1px;
    border-radius: 4px;
  }
  .il-region-box {
    position: absolute;
    box-sizing: border-box;
    border: 1.5px dashed rgba(56, 189, 248, 0.9);
    background: rgba(56, 189, 248, 0.08);
    border-radius: 4px;
    cursor: move;
    pointer-events: auto;
    user-select: none;
    transition: border-color 90ms ease, background 90ms ease;
  }
  .il-region-box:hover {
    border-color: #0284c7;
    background: rgba(56, 189, 248, 0.14);
  }
  .il-region-box.selected {
    border: 2px solid #2563eb;
    background: rgba(37, 99, 235, 0.1);
    box-shadow: 0 0 0 1px rgba(255, 255, 255, 0.7);
    z-index: 2;
  }
  .il-handle {
    position: absolute;
    width: 10px;
    height: 10px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid #2563eb;
    box-shadow: 0 1px 4px rgba(0, 0, 0, 0.3);
    box-sizing: border-box;
    pointer-events: auto;
    transform: translate(-50%, -50%);
  }
  .il-handle[data-dir="nw"] { top: 0%; left: 0%; cursor: nwse-resize; }
  .il-handle[data-dir="n"]  { top: 0%; left: 50%; cursor: ns-resize; }
  .il-handle[data-dir="ne"] { top: 0%; left: 100%; cursor: nesw-resize; }
  .il-handle[data-dir="e"]  { top: 50%; left: 100%; cursor: ew-resize; }
  .il-handle[data-dir="se"] { top: 100%; left: 100%; cursor: nwse-resize; }
  .il-handle[data-dir="s"]  { top: 100%; left: 50%; cursor: ns-resize; }
  .il-handle[data-dir="sw"] { top: 100%; left: 0%; cursor: nesw-resize; }
  .il-handle[data-dir="w"]  { top: 50%; left: 0%; cursor: ew-resize; }

  .il-inspector {
    position: fixed;
    top: 0;
    left: 0;
    z-index: 2147483646;
    display: none;
    width: 300px;
    padding: 10px 12px;
    border-radius: 12px;
    background: rgba(15, 23, 42, 0.96);
    backdrop-filter: blur(10px);
    -webkit-backdrop-filter: blur(10px);
    border: 1px solid rgba(148, 163, 184, 0.25);
    box-shadow: 0 12px 32px rgba(0, 0, 0, 0.35);
    color: #f8fafc;
    font-family: "PingFang SC", "Microsoft YaHei", system-ui, -apple-system, sans-serif;
    font-size: 12px;
    pointer-events: auto;
    box-sizing: border-box;
  }
  .il-inspector-orig {
    font-size: 11px;
    color: #94a3b8;
    margin-bottom: 6px;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .il-inspector textarea {
    width: 100%;
    min-height: 54px;
    max-height: 120px;
    padding: 7px 9px;
    border-radius: 8px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    background: #1e293b;
    color: #f8fafc;
    font-family: inherit;
    font-size: 12.5px;
    line-height: 1.4;
    resize: vertical;
    outline: none;
    box-sizing: border-box;
  }
  .il-inspector textarea:focus {
    border-color: #38bdf8;
  }
  .il-inspector-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 6px;
    margin-top: 8px;
    flex-wrap: wrap;
  }
  .il-seg {
    display: inline-flex;
    align-items: center;
    gap: 2px;
    background: #1e293b;
    border: 1px solid rgba(148, 163, 184, 0.2);
    border-radius: 7px;
    padding: 2px;
  }
  .il-mini-btn {
    appearance: none;
    border: none;
    background: transparent;
    color: #cbd5e1;
    font-size: 11.5px;
    padding: 4px 7px;
    border-radius: 5px;
    cursor: pointer;
    line-height: 1;
  }
  .il-mini-btn:hover {
    background: rgba(255, 255, 255, 0.12);
    color: #ffffff;
  }
  .il-mini-btn.active {
    background: #2563eb;
    color: #ffffff;
    font-weight: 600;
  }
  .il-mini-btn.danger {
    color: #fca5a5;
    border: 1px solid rgba(248, 113, 113, 0.3);
    background: rgba(127, 29, 29, 0.35);
    padding: 5px 8px;
  }
  .il-mini-btn.danger:hover {
    background: rgba(185, 28, 28, 0.75);
    color: #ffffff;
  }
`;

type ResizeDir = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

const ALL_DIRS: ResizeDir[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];
const MIN_BOX_SPAN = 14; // in 0..1000 space

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export interface FineTuneCallbacks {
  onChange: (regions: TextRegion[]) => void;
  onClose: () => void;
}

/**
 * Interactive fine-tune editor mounted inside the extension Shadow DOM.
 * Supports dragging boxes, 8-handle resizing (e.g. to cover stray edge letters),
 * live text editing, alignment/bold/font-scale controls, and adding/deleting regions.
 */
export class FineTuneEditor {
  private readonly stage: HTMLDivElement;
  private readonly inspector: HTMLDivElement;

  private activeImg: HTMLImageElement | null = null;
  private regions: TextRegion[] = [];
  private selectedIdx: number | null = null;
  private callbacks: FineTuneCallbacks | null = null;
  private strings: UiStrings = getUiStrings('auto');
  private syncScheduled = false;

  private dragState: {
    mode: 'move' | ResizeDir;
    idx: number;
    startClientX: number;
    startClientY: number;
    startBBox: NormalizedBBox;
    stageWidth: number;
    stageHeight: number;
  } | null = null;

  constructor(shadowRoot: ShadowRoot) {
    this.stage = document.createElement('div');
    this.stage.className = 'il-editor-stage';
    shadowRoot.appendChild(this.stage);

    this.inspector = document.createElement('div');
    this.inspector.className = 'il-inspector';
    shadowRoot.appendChild(this.inspector);

    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('scroll', this.handleViewportSync, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', this.handleViewportSync, { passive: true });
    window.addEventListener('keydown', this.handleKeyDown);
  }

  get targetImage(): HTMLImageElement | null {
    return this.activeImg;
  }

  isOpenFor(img: HTMLImageElement): boolean {
    return this.activeImg === img;
  }

  open(
    img: HTMLImageElement,
    regions: TextRegion[],
    callbacks: FineTuneCallbacks,
    uiLocale?: UiLocaleSetting,
  ): void {
    this.activeImg = img;
    this.strings = getUiStrings(uiLocale);
    this.regions = regions.map((r) => ({ ...r, bbox: [...r.bbox] as NormalizedBBox }));
    this.callbacks = callbacks;
    this.selectedIdx = this.regions.length > 0 ? 0 : null;

    this.stage.style.display = 'block';
    this.syncStagePosition();
    this.renderBoxes();
    this.renderInspector();
  }

  addRegion(): void {
    if (!this.activeImg) return;
    const newRegion: TextRegion = {
      bbox: [430, 320, 540, 680],
      original: '',
      translated: this.strings.newBoxDefaultText,
      align: 'center',
      fontWeight: 'normal',
      fontScale: 1,
    };
    this.regions = [...this.regions, newRegion];
    this.selectedIdx = this.regions.length - 1;
    this.emitChange();
    this.renderBoxes();
    this.renderInspector(true);
  }

  close(): void {
    if (!this.activeImg) return;
    const cb = this.callbacks;
    this.activeImg = null;
    this.callbacks = null;
    this.selectedIdx = null;
    this.dragState = null;
    this.stage.style.display = 'none';
    this.stage.innerHTML = '';
    this.inspector.style.display = 'none';
    this.inspector.innerHTML = '';
    cb?.onClose();
  }

  private emitChange(): void {
    this.callbacks?.onChange(
      this.regions.map((r) => ({ ...r, bbox: [...r.bbox] as NormalizedBBox })),
    );
  }

  private readonly handleViewportSync = () => {
    if (!this.activeImg || this.syncScheduled) return;
    this.syncScheduled = true;
    requestAnimationFrame(() => {
      this.syncScheduled = false;
      this.syncStagePosition();
      this.positionInspector();
    });
  };

  private readonly handleKeyDown = (e: KeyboardEvent) => {
    if (!this.activeImg) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      this.close();
    }
  };

  private syncStagePosition(): void {
    if (!this.activeImg) return;
    if (!this.activeImg.isConnected) {
      this.close();
      return;
    }
    const rect = this.activeImg.getBoundingClientRect();
    this.stage.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    this.stage.style.width = `${rect.width}px`;
    this.stage.style.height = `${rect.height}px`;
  }

  private renderBoxes(): void {
    this.stage.innerHTML = '';

    this.regions.forEach((region, idx) => {
      const [ymin, xmin, ymax, xmax] = region.bbox;
      const box = document.createElement('div');
      box.className = `il-region-box${this.selectedIdx === idx ? ' selected' : ''}`;
      box.style.top = `${ymin / 10}%`;
      box.style.left = `${xmin / 10}%`;
      box.style.height = `${(ymax - ymin) / 10}%`;
      box.style.width = `${(xmax - xmin) / 10}%`;
      box.title = this.strings.boxTooltip;

      box.addEventListener('pointerdown', (e) => {
        if ((e.target as HTMLElement).classList.contains('il-handle')) return;
        e.preventDefault();
        e.stopPropagation();
        this.selectRegion(idx);
        this.startDrag('move', idx, e);
      });

      box.addEventListener('dblclick', (e) => {
        e.preventDefault();
        e.stopPropagation();
        this.selectRegion(idx, true);
      });

      if (this.selectedIdx === idx) {
        for (const dir of ALL_DIRS) {
          const handle = document.createElement('div');
          handle.className = 'il-handle';
          handle.dataset.dir = dir;
          handle.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            e.stopPropagation();
            this.startDrag(dir, idx, e);
          });
          box.appendChild(handle);
        }
      }

      this.stage.appendChild(box);
    });
  }

  private selectRegion(idx: number, focusText = false): void {
    this.selectedIdx = idx;
    this.renderBoxes();
    this.renderInspector(focusText);
  }

  private startDrag(mode: 'move' | ResizeDir, idx: number, e: PointerEvent): void {
    if (!this.activeImg) return;
    const rect = this.activeImg.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return;
    this.dragState = {
      mode,
      idx,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startBBox: [...this.regions[idx].bbox] as NormalizedBBox,
      stageWidth: rect.width,
      stageHeight: rect.height,
    };
  }

  private readonly handlePointerMove = (e: PointerEvent) => {
    if (!this.dragState) return;
    const { mode, idx, startClientX, startClientY, startBBox, stageWidth, stageHeight } =
      this.dragState;

    const dxNorm = ((e.clientX - startClientX) / stageWidth) * 1000;
    const dyNorm = ((e.clientY - startClientY) / stageHeight) * 1000;

    let [ymin, xmin, ymax, xmax] = startBBox;

    if (mode === 'move') {
      const h = ymax - ymin;
      const w = xmax - xmin;
      ymin = clamp(Math.round(ymin + dyNorm), 0, 1000 - h);
      xmin = clamp(Math.round(xmin + dxNorm), 0, 1000 - w);
      ymax = ymin + h;
      xmax = xmin + w;
    } else {
      if (mode.includes('n')) {
        ymin = clamp(Math.round(ymin + dyNorm), 0, ymax - MIN_BOX_SPAN);
      }
      if (mode.includes('s')) {
        ymax = clamp(Math.round(ymax + dyNorm), ymin + MIN_BOX_SPAN, 1000);
      }
      if (mode.includes('w')) {
        xmin = clamp(Math.round(xmin + dxNorm), 0, xmax - MIN_BOX_SPAN);
      }
      if (mode.includes('e')) {
        xmax = clamp(Math.round(xmax + dxNorm), xmin + MIN_BOX_SPAN, 1000);
      }
    }

    this.regions[idx] = {
      ...this.regions[idx],
      bbox: [ymin, xmin, ymax, xmax],
    };

    // Update active DOM box directly for smooth 60fps interaction
    const boxEl = this.stage.children[idx] as HTMLElement | undefined;
    if (boxEl) {
      boxEl.style.top = `${ymin / 10}%`;
      boxEl.style.left = `${xmin / 10}%`;
      boxEl.style.height = `${(ymax - ymin) / 10}%`;
      boxEl.style.width = `${(xmax - xmin) / 10}%`;
    }

    this.emitChange();
    this.positionInspector();
  };

  private readonly handlePointerUp = () => {
    if (!this.dragState) return;
    this.dragState = null;
  };

  private renderInspector(focusText = false): void {
    if (this.selectedIdx === null || !this.regions[this.selectedIdx]) {
      this.inspector.style.display = 'none';
      return;
    }

    const idx = this.selectedIdx;
    const region = this.regions[idx];
    const currentScale = region.fontScale ?? 1;

    this.inspector.innerHTML = '';
    this.inspector.style.display = 'block';

    if (region.original) {
      const orig = document.createElement('div');
      orig.className = 'il-inspector-orig';
      orig.title = region.original;
      orig.textContent = `${this.strings.editorOrigPrefix}${region.original}`;
      this.inspector.appendChild(orig);
    }

    const textarea = document.createElement('textarea');
    textarea.value = region.translated;
    textarea.placeholder = this.strings.editorPlaceholder;
    textarea.addEventListener('input', () => {
      this.regions[idx] = {
        ...this.regions[idx],
        translated: textarea.value,
      };
      this.emitChange();
    });
    textarea.addEventListener('keydown', (e) => {
      // Prevent host page shortcuts from firing while editing text
      e.stopPropagation();
    });
    this.inspector.appendChild(textarea);

    const bar = document.createElement('div');
    bar.className = 'il-inspector-bar';

    // Alignment controls
    const alignSeg = document.createElement('div');
    alignSeg.className = 'il-seg';
    const aligns: Array<{ value: 'left' | 'center' | 'right'; label: string }> = [
      { value: 'left', label: this.strings.alignLeft },
      { value: 'center', label: this.strings.alignCenter },
      { value: 'right', label: this.strings.alignRight },
    ];
    for (const item of aligns) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `il-mini-btn${(region.align ?? 'center') === item.value ? ' active' : ''}`;
      btn.textContent = item.label;
      btn.addEventListener('click', () => {
        this.regions[idx] = { ...this.regions[idx], align: item.value };
        this.emitChange();
        this.renderInspector();
      });
      alignSeg.appendChild(btn);
    }
    bar.appendChild(alignSeg);

    // Bold toggle
    const boldBtn = document.createElement('button');
    boldBtn.type = 'button';
    boldBtn.className = `il-mini-btn${region.fontWeight === 'bold' ? ' active' : ''}`;
    boldBtn.style.fontWeight = '700';
    boldBtn.style.border = '1px solid rgba(148,163,184,0.22)';
    boldBtn.textContent = 'B';
    boldBtn.title = '切换加粗';
    boldBtn.addEventListener('click', () => {
      this.regions[idx] = {
        ...this.regions[idx],
        fontWeight: region.fontWeight === 'bold' ? 'normal' : 'bold',
      };
      this.emitChange();
      this.renderInspector();
    });
    bar.appendChild(boldBtn);

    // Font scale controls
    const scaleSeg = document.createElement('div');
    scaleSeg.className = 'il-seg';

    const decBtn = document.createElement('button');
    decBtn.type = 'button';
    decBtn.className = 'il-mini-btn';
    decBtn.textContent = 'A-';
    decBtn.title = '缩小字号上限';
    decBtn.addEventListener('click', () => {
      const next = Math.max(0.5, Math.round((currentScale - 0.1) * 10) / 10);
      this.regions[idx] = { ...this.regions[idx], fontScale: next };
      this.emitChange();
      this.renderInspector();
    });

    const resetBtn = document.createElement('button');
    resetBtn.type = 'button';
    resetBtn.className = 'il-mini-btn';
    resetBtn.textContent = `${Math.round(currentScale * 100)}%`;
    resetBtn.title = '重置为自动字号';
    resetBtn.addEventListener('click', () => {
      this.regions[idx] = { ...this.regions[idx], fontScale: 1 };
      this.emitChange();
      this.renderInspector();
    });

    const incBtn = document.createElement('button');
    incBtn.type = 'button';
    incBtn.className = 'il-mini-btn';
    incBtn.textContent = 'A+';
    incBtn.title = '放大字号上限';
    incBtn.addEventListener('click', () => {
      const next = Math.min(2.0, Math.round((currentScale + 0.1) * 10) / 10);
      this.regions[idx] = { ...this.regions[idx], fontScale: next };
      this.emitChange();
      this.renderInspector();
    });

    scaleSeg.append(decBtn, resetBtn, incBtn);
    bar.appendChild(scaleSeg);

    // Delete region button
    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'il-mini-btn danger';
    delBtn.textContent = this.strings.deleteBox;
    delBtn.title = '删除此误检译文区域';
    delBtn.addEventListener('click', () => {
      this.regions = this.regions.filter((_, i) => i !== idx);
      this.selectedIdx = this.regions.length > 0 ? Math.min(idx, this.regions.length - 1) : null;
      this.emitChange();
      this.renderBoxes();
      this.renderInspector();
    });
    bar.appendChild(delBtn);

    this.inspector.appendChild(bar);
    this.positionInspector();

    if (focusText) {
      textarea.focus();
      textarea.select();
    }
  }

  private positionInspector(): void {
    if (!this.activeImg || this.selectedIdx === null || !this.regions[this.selectedIdx]) {
      return;
    }
    const imgRect = this.activeImg.getBoundingClientRect();
    const [ymin, xmin, ymax, xmax] = this.regions[this.selectedIdx].bbox;

    const boxLeft = imgRect.left + (xmin / 1000) * imgRect.width;
    const boxRight = imgRect.left + (xmax / 1000) * imgRect.width;
    const boxTop = imgRect.top + (ymin / 1000) * imgRect.height;
    const boxBottom = imgRect.top + (ymax / 1000) * imgRect.height;

    const inspRect = this.inspector.getBoundingClientRect();
    const inspW = inspRect.width || 300;
    const inspH = inspRect.height || 130;

    let left = (boxLeft + boxRight) / 2 - inspW / 2;
    left = clamp(left, 10, window.innerWidth - inspW - 10);

    // Prefer placing below the box; flip above if near the bottom of viewport
    let top = boxBottom + 10;
    if (top + inspH > window.innerHeight - 10) {
      top = Math.max(10, boxTop - inspH - 10);
    }

    this.inspector.style.transform = `translate3d(${left}px, ${top}px, 0)`;
  }
}
