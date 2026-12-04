import { CubeColor } from '../utils/constants';

export interface DetectedCell {
  color: CubeColor;
  rgb: [number, number, number];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) {
      h = ((gn - bn) / d) % 6;
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : d / max;
  const v = max;
  return [h, s, v];
}

/**
 * Classifies an RGB pixel sample into one of the 6 standard Rubik's Cube sticker colors
 * using calibrated HSV thresholds with perceptual fallback.
 */
export function classifyStickerRgb(r: number, g: number, b: number): CubeColor {
  const [h, s, v] = rgbToHsv(r, g, b);

  // White sticker: low saturation, moderate-to-high brightness
  if (s < 0.24 && v > 0.36) {
    return 'W';
  }

  // Handle dim white vs chromatic under indoor warm light
  if (s < 0.30 && v > 0.62 && r > 140 && g > 140 && b > 125) {
    return 'W';
  }

  // Hue-based classification
  if (h >= 342 || h < 13) {
    // Distinguish deep red vs warm orange when near boundary
    if (h >= 8 && h < 13 && g > r * 0.42) return 'O';
    return 'R';
  }
  if (h >= 13 && h < 42) {
    return 'O';
  }
  if (h >= 42 && h < 76) {
    return 'Y';
  }
  if (h >= 76 && h < 168) {
    return 'G';
  }
  if (h >= 168 && h < 270) {
    return 'B';
  }
  if (h >= 270 && h < 342) {
    // Magenta/pink lighting shifts red toward 330deg
    return r > b ? 'R' : 'B';
  }

  return 'W';
}

/**
 * Samples a 3x3 centered square reticle from a video frame or image element.
 * Averages the central 36% of each grid cell to avoid black bezel lines.
 */
export function detectFaceFromMedia(
  source: HTMLVideoElement | HTMLImageElement,
  workCanvas: HTMLCanvasElement
): DetectedCell[] {
  const srcW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const srcH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;

  if (!srcW || !srcH) {
    return Array.from({ length: 9 }, () => ({ color: 'W' as CubeColor, rgb: [240, 240, 240] }));
  }

  const sampleSize = 240;
  workCanvas.width = sampleSize;
  workCanvas.height = sampleSize;
  const ctx = workCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    return Array.from({ length: 9 }, () => ({ color: 'W' as CubeColor, rgb: [240, 240, 240] }));
  }

  // Crop central square matching the 3x3 scanning overlay (62% of min dimension)
  const minDim = Math.min(srcW, srcH);
  const cropDim = Math.round(minDim * 0.62);
  const sx = Math.round((srcW - cropDim) / 2);
  const sy = Math.round((srcH - cropDim) / 2);

  ctx.drawImage(source, sx, sy, cropDim, cropDim, 0, 0, sampleSize, sampleSize);
  const imgData = ctx.getImageData(0, 0, sampleSize, sampleSize).data;

  const cellSize = sampleSize / 3;
  const patchMargin = Math.floor(cellSize * 0.3);
  const results: DetectedCell[] = [];

  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 3; col++) {
      const xStart = Math.floor(col * cellSize) + patchMargin;
      const xEnd = Math.floor((col + 1) * cellSize) - patchMargin;
      const yStart = Math.floor(row * cellSize) + patchMargin;
      const yEnd = Math.floor((row + 1) * cellSize) - patchMargin;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;

      for (let y = yStart; y < yEnd; y += 2) {
        for (let x = xStart; x < xEnd; x += 2) {
          const idx = (y * sampleSize + x) * 4;
          rSum += imgData[idx];
          gSum += imgData[idx + 1];
          bSum += imgData[idx + 2];
          count++;
        }
      }

      const r = count > 0 ? Math.round(rSum / count) : 200;
      const g = count > 0 ? Math.round(gSum / count) : 200;
      const b = count > 0 ? Math.round(bSum / count) : 200;

      results.push({
        color: classifyStickerRgb(r, g, b),
        rgb: [r, g, b],
      });
    }
  }

  return results;
}
