import type { Insets, Region } from './contentInsets';

export function homeVersionPosition(width: number, height: number, labelWidth: number, labelHeight: number,
  safe: Insets, regions: readonly Region[] | null, statusWidth: number) {
  const corner = 32;
  let right = Math.max(corner, statusWidth);
  // A half-turn swaps the top/bottom camera insets. Use the same band in both
  // orientations instead of lifting the label only when the camera is below.
  let top = Math.max(8, safe.top, safe.bottom);
  const obstacles = regions?.filter(region => region.kind === 'occlusion').map(region => region.frame) ?? [
    { x: width - safe.right, y: 0, width: safe.right, height },
    { x: 0, y: 0, width: safe.left, height },
  ];
  // Move left of top-edge camera/status geometry before moving down. This keeps
  // the label high without pushing the whole home screen away from the edge.
  for (let pass = 0; pass <= obstacles.length; pass++) {
    let changed = false;
    for (const frame of obstacles) {
      if (frame.width <= 0 || frame.height <= 0 || frame.x >= width || frame.y >= height ||
          frame.x + frame.width <= 0 || frame.y + frame.height <= 0) continue;
      const left = width - right - labelWidth;
      if (left >= frame.x + frame.width + 8 || left + labelWidth + 8 <= frame.x ||
          top >= frame.y + frame.height + 8 || top + labelHeight + 8 <= frame.y) continue;
      const shiftedRight = width - frame.x + 8;
      if (width - shiftedRight - labelWidth >= corner) right = Math.max(right, shiftedRight);
      else top = Math.max(top, frame.y + frame.height + 8);
      changed = true;
    }
    if (!changed) break;
  }
  return { top, right };
}
