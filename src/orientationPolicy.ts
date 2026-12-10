export type OrientationPolicy = 'landscape' | 'adaptive';
export type FoldPosture = 'closed' | 'open' | null;

export function foldPosture(hinge: { status: string; angle: number } | null): FoldPosture {
  if (!hinge) return null;
  if (hinge.status === 'closed' || (hinge.status === 'unknown' && hinge.angle <= 5)) return 'closed';
  if (hinge.status === 'fullyOpen' || hinge.status === 'partiallyOpen') return 'open';
  return null;
}

// Use the physical screen's aspect ratio, not the keyboard/split-window size.
// 16:10 tablets and opened Duo displays remain adaptive; phones (16:9+) lock.
export function orientationPolicy(width: number, height: number, posture: FoldPosture = null): OrientationPolicy {
  // On Duo, the physical screen dimensions can still describe the inner
  // display while the outer display is active. Prefer explicit hinge state.
  if (posture === 'closed') return 'landscape';
  if (posture === 'open') return 'adaptive';
  if (![width, height].every(n => Number.isFinite(n) && n > 0)) return 'adaptive';
  return Math.max(width, height) / Math.min(width, height) >= 1.7 ? 'landscape' : 'adaptive';
}
