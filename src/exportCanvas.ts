// A4 landscape at approximately 300 dpi. PNG pixel dimensions, not a promise
// that every photo viewer embeds or honors physical print-size metadata.
export const A4_EXPORT_SIZE = { width: 3508, height: 2480 } as const;
// Render text, gaps and seats on one device-independent template. Scaling only
// the preview's ancestor keeps the captured view's layout identical on phones,
// tablets and after a rotation.
export const EXPORT_CANVAS_SIZE = {
  width: A4_EXPORT_SIZE.width / 3,
  height: A4_EXPORT_SIZE.height / 3,
} as const;

export function exportCaptureSize(platform: string, pixelRatio: number) {
  // view-shot 6.1.1's iOS renderer treats width/height as points and applies
  // the display scale; Android treats the same options as output pixels.
  if (!Number.isFinite(pixelRatio) || pixelRatio <= 0) throw new Error('画面の倍率を取得できませんでした。');
  const scale = platform === 'ios' ? pixelRatio : 1;
  return { width: A4_EXPORT_SIZE.width / scale, height: A4_EXPORT_SIZE.height / scale };
}

export function fitExportPreview(width: number, height: number) {
  if (![width, height].every(value => Number.isFinite(value) && value > 0)) return { width: 0, height: 0 };
  const scale = Math.min(width / EXPORT_CANVAS_SIZE.width, height / EXPORT_CANVAS_SIZE.height);
  return { width: EXPORT_CANVAS_SIZE.width * scale, height: EXPORT_CANVAS_SIZE.height * scale };
}
