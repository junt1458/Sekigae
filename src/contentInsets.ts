export type Insets = { top: number; right: number; bottom: number; left: number };
export type Region = {
  kind: 'division' | 'occlusion';
  frame: { x: number; y: number; width: number; height: number };
};

// Reserved region coordinates are relative to the full-screen provider.
// Avoid camera / system UI occlusions in addition to ordinary safe areas.
export function contentInsets(width: number, height: number, safe: Insets,
  regions: readonly Region[], preciseRegions = false): Insets {
  // In fullscreen the home indicator / status-bar safe area need not become
  // content padding. When native occlusion geometry is available, use that
  // geometry alone; don't combine stale symmetric safe areas with camera bounds.
  const result = preciseRegions ? { top: 0, right: 0, bottom: 0, left: 0 } : { ...safe, bottom: 0 };
  for (const { kind, frame } of regions) {
    if (kind !== 'occlusion' || frame.width <= 0 || frame.height <= 0) continue;
    const left = Math.max(0, frame.x), right = Math.min(width, frame.x + frame.width);
    const top = Math.max(0, frame.y), bottom = Math.min(height, frame.y + frame.height);
    if (right <= left || bottom <= top || right <= result.left || left >= width - result.right ||
        bottom <= result.top || top >= height - result.bottom) continue;
    const options = [
      { edge: 'left' as const, value: right },
      { edge: 'right' as const, value: width - left },
      { edge: 'top' as const, value: bottom },
      { edge: 'bottom' as const, value: height - top },
    ].sort((a, b) => (a.value - result[a.edge]) - (b.value - result[b.edge]));
    const best = options[0];
    result[best.edge] = Math.max(result[best.edge], best.value);
  }
  return result;
}
