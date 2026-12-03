import {
  exportTranslatedImageDataUrl,
  renderTranslatedRegionsOnCanvas,
} from '../../core/canvas/renderer';
import type { TextRegion } from '../../core/types';

export interface ImageOverlayRecord {
  img: HTMLImageElement;
  sourceImg: HTMLImageElement;
  regions: TextRegion[];
  canvas: HTMLCanvasElement;
  showingTranslated: boolean;
  lastWidth: number;
  lastHeight: number;
}

export function loadCleanImage(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('图片解码失败'));
    img.src = dataUrl;
  });
}

/**
 * Manages non-destructive Canvas overlays positioned cleanly over translated
 * `<img>` elements without modifying the host page's DOM structure.
 */
export class OverlayManager {
  private readonly layer: HTMLDivElement;
  private readonly records = new Map<HTMLImageElement, ImageOverlayRecord>();
  private readonly resizeObserver: ResizeObserver;
  private altPeeking = false;
  private syncScheduled = false;

  constructor(layer: HTMLDivElement) {
    this.layer = layer;
    this.resizeObserver = new ResizeObserver(() => this.scheduleSync());
    window.addEventListener('scroll', this.handleViewportChange, {
      capture: true,
      passive: true,
    });
    window.addEventListener('resize', this.handleViewportChange, { passive: true });
  }

  private readonly handleViewportChange = () => {
    this.scheduleSync();
  };

  private scheduleSync(): void {
    if (this.syncScheduled || this.records.size === 0) return;
    this.syncScheduled = true;
    requestAnimationFrame(() => {
      this.syncScheduled = false;
      this.syncAll();
    });
  }

  has(img: HTMLImageElement): boolean {
    return this.records.has(img);
  }

  get(img: HTMLImageElement): ImageOverlayRecord | undefined {
    return this.records.get(img);
  }

  upsert(img: HTMLImageElement, sourceImg: HTMLImageElement, regions: TextRegion[]): void {
    const existing = this.records.get(img);
    if (existing) {
      existing.sourceImg = sourceImg;
      existing.regions = regions;
      existing.showingTranslated = true;
      existing.lastWidth = 0;
      existing.lastHeight = 0;
      this.syncRecord(existing);
      return;
    }

    const canvas = document.createElement('canvas');
    canvas.style.position = 'fixed';
    canvas.style.top = '0';
    canvas.style.left = '0';
    canvas.style.pointerEvents = 'none';
    canvas.style.transition = 'opacity 140ms ease';
    canvas.style.willChange = 'transform';

    this.layer.appendChild(canvas);
    this.resizeObserver.observe(img);

    const record: ImageOverlayRecord = {
      img,
      sourceImg,
      regions,
      canvas,
      showingTranslated: true,
      lastWidth: 0,
      lastHeight: 0,
    };

    this.records.set(img, record);
    this.syncRecord(record);
  }

  toggle(img: HTMLImageElement): boolean {
    const record = this.records.get(img);
    if (!record) return false;
    record.showingTranslated = !record.showingTranslated;
    this.updateOpacity(record);
    return record.showingTranslated;
  }

  /**
   * Immediately updates a translated image's regions (e.g. from Fine-Tune mode)
   * and forces a live canvas redraw at current dimensions.
   */
  updateRegions(img: HTMLImageElement, regions: TextRegion[]): void {
    const record = this.records.get(img);
    if (!record) return;
    record.regions = regions;
    record.showingTranslated = true;
    record.lastWidth = 0;
    record.lastHeight = 0;
    this.syncRecord(record);
  }

  setAltPeeking(peeking: boolean): void {
    if (this.altPeeking === peeking) return;
    this.altPeeking = peeking;
    for (const record of this.records.values()) {
      this.updateOpacity(record);
    }
  }

  exportPngDataUrl(img: HTMLImageElement): string | null {
    const record = this.records.get(img);
    if (!record) return null;
    return exportTranslatedImageDataUrl(record.sourceImg, record.regions);
  }

  remove(img: HTMLImageElement): void {
    const record = this.records.get(img);
    if (!record) return;
    this.resizeObserver.unobserve(img);
    record.canvas.remove();
    this.records.delete(img);
  }

  private updateOpacity(record: ImageOverlayRecord): void {
    const visible = record.showingTranslated && !this.altPeeking;
    record.canvas.style.opacity = visible ? '1' : '0';
  }

  private syncRecord(record: ImageOverlayRecord): void {
    if (!record.img.isConnected) {
      this.remove(record.img);
      return;
    }

    const rect = record.img.getBoundingClientRect();
    const isOffscreen =
      rect.width < 4 ||
      rect.height < 4 ||
      rect.bottom < -40 ||
      rect.top > window.innerHeight + 40 ||
      rect.right < -40 ||
      rect.left > window.innerWidth + 40;

    if (isOffscreen) {
      record.canvas.style.display = 'none';
      return;
    }

    record.canvas.style.display = 'block';
    record.canvas.style.transform = `translate3d(${rect.left}px, ${rect.top}px, 0)`;
    record.canvas.style.width = `${rect.width}px`;
    record.canvas.style.height = `${rect.height}px`;

    // Re-render only when the element's rendered dimensions meaningfully change
    if (
      Math.abs(rect.width - record.lastWidth) > 1.5 ||
      Math.abs(rect.height - record.lastHeight) > 1.5
    ) {
      record.lastWidth = rect.width;
      record.lastHeight = rect.height;
      renderTranslatedRegionsOnCanvas(
        record.sourceImg,
        record.regions,
        record.canvas,
        rect.width,
        rect.height,
        { drawBaseImage: false },
      );
    }

    this.updateOpacity(record);
  }

  syncAll(): void {
    for (const record of this.records.values()) {
      this.syncRecord(record);
    }
  }
}
