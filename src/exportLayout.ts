import { Settings } from './model';

export type ExportMode = 'screen' | 'center' | 'stretch';
export const EXPORT_MODES: { mode: ExportMode; title: string }[] = [
  { mode: 'screen', title: '結果画面と同じ配置' },
  { mode: 'center', title: '席を中央に寄せる' },
  { mode: 'stretch', title: '余白を減らして広げる' },
];

export function exportLayout(settings: Pick<Settings, 'seats' | 'rows' | 'columns'>, mode: ExportMode, width: number, height: number) {
  const { seats, rows: rowCount, columns: columnCount } = settings;
  const enabled = seats.flatMap((seat, index) => seat.enabled ? [index] : []);
  const rows = enabled.map(index => index % rowCount), columns = enabled.map(index => Math.floor(index / rowCount));
  const minRow = mode === 'screen' || !rows.length ? 0 : Math.min(...rows);
  const maxRow = mode === 'screen' || !rows.length ? rowCount - 1 : Math.max(...rows);
  const minColumn = mode === 'screen' || !columns.length ? 0 : Math.min(...columns);
  const maxColumn = mode === 'screen' || !columns.length ? columnCount - 1 : Math.max(...columns);
  // Center retains the seat proportions from the full result grid; stretch
  // fills the same output canvas. Interior gaps/disabled seats are preserved.
  const naturalWidth = width * (maxColumn - minColumn + 1) / columnCount;
  const naturalHeight = height * (maxRow - minRow + 1) / rowCount;
  const scale = Math.min(width / naturalWidth, height / naturalHeight);
  return {
    rows: Array.from({ length: maxRow - minRow + 1 }, (_, i) => minRow + i),
    columns: Array.from({ length: maxColumn - minColumn + 1 }, (_, i) => minColumn + i),
    width: mode === 'center' ? naturalWidth * scale : width,
    height: mode === 'center' ? naturalHeight * scale : height,
  };
}
