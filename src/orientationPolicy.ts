export type OrientationPolicy = 'landscape' | 'adaptive';

// Use the physical screen's aspect ratio, not the keyboard/split-window size.
// 16:10 tablets and opened Duo displays remain adaptive; phones (16:9+) lock.
export function orientationPolicy(width: number, height: number): OrientationPolicy {
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) return 'adaptive';
  return Math.max(width, height) / Math.min(width, height) >= 1.7 ? 'landscape' : 'adaptive';
}
