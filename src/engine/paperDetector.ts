/**
 * Spots a new paper in the camera feed on the phone itself, so capture never depends on the model
 * noticing. A still is taken when the picture stops moving, has print in it, and differs from the
 * last still.
 */
export interface DetectorOptions { still: number; novel: number; detail: number; hold: number }
// Measured at 48x36: one paper in a shaky hand differs by about 1.3, two different pale papers by 9.9 or more.
export const DETECTOR_DEFAULTS: DetectorOptions = { still: 4, novel: 7, detail: 18, hold: 3 };

export function toGray(rgba: Uint8ClampedArray): Uint8Array {
  const g = new Uint8Array(rgba.length / 4);
  for (let i = 0, j = 0; i < rgba.length; i += 4, j += 1) g[j] = (rgba[i] * 77 + rgba[i + 1] * 150 + rgba[i + 2] * 29) >> 8;
  return g;
}
export function meanDiff(a: Uint8Array, b: Uint8Array): number {
  let s = 0;
  for (let i = 0; i < a.length; i += 1) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}
export function contrast(a: Uint8Array): number {
  let m = 0; for (const v of a) m += v; m /= a.length;
  let s = 0; for (const v of a) s += (v - m) ** 2;
  return Math.sqrt(s / a.length);
}

export class PaperDetector {
  private prev: Uint8Array | null = null;
  private last: Uint8Array | null = null;
  private calm = 0;
  constructor(private readonly o: DetectorOptions = DETECTOR_DEFAULTS) {}
  /** Returns 'snap' once per new paper, otherwise what the camera is seeing. */
  push(frame: Uint8Array): 'snap' | 'moving' | 'empty' | 'same' | 'settling' {
    const move = this.prev ? meanDiff(this.prev, frame) : 255;
    this.prev = frame;
    if (move > this.o.still) { this.calm = 0; return 'moving'; }
    this.calm += 1;
    if (contrast(frame) < this.o.detail) return 'empty';
    if (this.last && meanDiff(this.last, frame) < this.o.novel) return 'same';
    if (this.calm < this.o.hold) return 'settling';
    this.last = frame;
    return 'snap';
  }
  /** Let the same paper be read again, for a retake. */
  forget() { this.last = null; this.calm = 0; }
}
