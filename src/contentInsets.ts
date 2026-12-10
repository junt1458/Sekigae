export type Insets = { top: number; right: number; bottom: number; left: number };
export type Region = {
  kind: 'division' | 'occlusion';
  frame: { x: number; y: number; width: number; height: number };
};

// Reserved region coordinates are relative to the full-screen provider.
// Avoid camera / system UI occlusions in addition to ordinary safe areas.
export function contentInsets(width: number, height: number, safe: Insets,
  regions: readonly Region[], rail: 'leading' | 'trailing' | null = null): Insets {
  const result = { ...safe };
  // Duo's vertical rail can be reported before SafeAreaContext catches up
  // with a fold/rotation. Never lay controls under it during that interval.
  if (rail === 'leading') result.left = Math.max(result.left, 84);
  if (rail === 'trailing') result.right = Math.max(result.right, 84);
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
