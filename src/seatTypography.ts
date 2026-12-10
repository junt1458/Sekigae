export const NAME_LINE_HEIGHT_RATIO = 1.6;
export type SeatGridMetrics = ReturnType<typeof seatGridMetrics>;

export function seatGridMetrics(width: number, height: number, rows: number, columns: number, aisles: number) {
  const w = Number.isFinite(width) ? Math.max(0, width) : 0;
  const h = Number.isFinite(height) ? Math.max(0, height) : 0;
  const nominalWidth = w / Math.max(1, columns), nominalHeight = h / (Math.max(1, rows) + 1);
  const padding = Math.min(5, nominalWidth * 0.12, nominalHeight * 0.12);
  const rowGap = Math.min(3, nominalHeight * 0.1);
  const columnGap = Math.min(4, nominalWidth * 0.08, nominalHeight * 0.15);
  const aisleGap = Math.min(12, nominalWidth * 0.2, nominalHeight * 0.5);
  const frontHeight = Math.min(28, h * 0.14);
  const frontFontSize = Math.max(0.1, Math.min(17, (w - padding * 2) / 3.3, frontHeight / NAME_LINE_HEIGHT_RATIO));
  const cellWidth = Math.max(0, (w - padding * 2 - columnGap * (columns - 1) - aisleGap * aisles) / Math.max(1, columns));
  const cellHeight = Math.max(0, (h - padding * 2 - frontHeight - rowGap * rows) / Math.max(1, rows));
  const cellPadding = Math.min(3, cellWidth * 0.08, cellHeight * 0.08);
  // Leave space for native pixel rounding and glyph ink beyond its advance.
  const guard = Math.min(0.75, cellWidth * 0.04, cellHeight * 0.04);
  const markerFontSize = Math.max(0.1, Math.min(8, cellWidth * 0.18, cellHeight * 0.2));
  return {
    padding, rowGap, columnGap, aisleGap, cellWidth, cellHeight,
    textInset: cellPadding + guard,
    textWidth: Math.max(0, cellWidth - (cellPadding + guard) * 2),
    textHeight: Math.max(0, cellHeight - (cellPadding + guard) * 2),
    markerFontSize, markerHeight: markerFontSize * NAME_LINE_HEIGHT_RATIO,
    frontHeight, frontFontSize,
  };
}

function characterWidth(character: string): number {
  if (/[\u0300-\u036f\u200d\ufe00-\ufe0f]/u.test(character)) return 0;
  if (/\s/u.test(character)) return 0.4;
  return /^[\u0021-\u007e]$/u.test(character) ? 0.72 : 1.08;
}

export function fitSeatLabel(label: string, width: number, height: number, minimumFontSize = 6) {
  const units = Array.from(label, characterWidth);
  const total = units.reduce((sum, value) => sum + value, 0);
  let left = 0, twoLineWidth = total;
  for (let index = 0; index < units.length - 1; index++) {
    left += units[index];
    twoLineWidth = Math.min(twoLineWidth, Math.max(left, total - left));
  }
  const oneLineSize = Math.min(16, width / Math.max(total, 1), height / NAME_LINE_HEIGHT_RATIO);
  const twoLineSize = Math.min(16, width / Math.max(twoLineWidth, 1), height / (NAME_LINE_HEIGHT_RATIO * 2));
  // Prefer one readable line for numbers / short names; use two only when it
  // actually buys a larger type size. Very long names may ellipsize on-screen,
  // while the accessible label always retains the full name.
  const lines = units.length > 1 && twoLineSize > oneLineSize * 1.15 &&
    height >= minimumFontSize * NAME_LINE_HEIGHT_RATIO * 2 ? 2 : 1;
  const heightLimit = Math.max(0, height) / (NAME_LINE_HEIGHT_RATIO * lines);
  const desired = lines === 2 ? twoLineSize : oneLineSize;
  const fontSize = Math.max(0.1, Math.min(16, heightLimit, Math.max(desired, Math.min(minimumFontSize, heightLimit))));
  return {
    fontSize, lineHeight: fontSize * NAME_LINE_HEIGHT_RATIO, lines,
    width: Math.max(0, width),
    height: Math.max(0, Math.min(height, fontSize * NAME_LINE_HEIGHT_RATIO * lines)),
  };
}
