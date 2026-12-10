// Coordinates of the inner blackboard in assets/background.jpg (1280×800).
// Match ImageBackground's centered "cover" crop, not the content safe area.
export function homeArtworkLayout(width: number, height: number) {
  const scale = Math.max(width / 1280, height / 800);
  const offsetX = (width - 1280 * scale) / 2;
  const offsetY = (height - 800 * scale) / 2;
  const left = Math.max(16, offsetX + 306 * scale);
  const right = Math.min(width - 16, offsetX + 1064 * scale);
  const top = Math.max(8, offsetY + 228 * scale);
  const bottom = Math.min(height - 8, offsetY + 378 * scale);
  const board = { left, top, width: Math.max(0, right - left), height: Math.max(0, bottom - top) };
  const fontSize = Math.max(1, Math.min(84, board.height * 0.8, board.width / 3.5));
  return { ...board, fontSize, lineHeight: fontSize * 1.1 };
}
