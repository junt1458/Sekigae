import { performance } from 'node:perf_hooks';
import { createSettings, draw } from '../src/model';
import { fitSeatLabel, seatGridMetrics } from '../src/seatTypography';

// The board remaining on a 568×320 window after the header and side controls.
console.log('Small landscape board: 364×252 logical pixels');
for (const count of [8, 10, 12, 14, 16]) {
  const metrics = seatGridMetrics(364, 252, count, count, Math.floor((count - 1) / 2));
  const label = `${count * count}番`;
  const text = fitSeatLabel(label, metrics.textWidth, metrics.textHeight);
  const fullWidth = (String(count * count).length * 0.72 + 1.08) * text.fontSize;
  console.log(JSON.stringify({
    columns: count, rows: count, capacity: count * count,
    cellWidth: metrics.cellWidth, cellHeight: metrics.cellHeight,
    numberFontSize: text.fontSize, fullNumberFits: fullWidth <= metrics.textWidth,
  }));
}
for (const count of [48, 96, 144]) {
  const settings = createSettings(Math.floor(count / 2), count - Math.floor(count / 2));
  settings.seats.forEach(seat => { seat.gender = 'any'; });
  settings.previous = draw(settings);
  const timings = [];
  for (let index = 0; index < 30; index++) {
    const start = performance.now();
    draw(settings);
    timings.push(performance.now() - start);
  }
  timings.sort((a, b) => a - b);
  console.log(JSON.stringify({ people: count, drawMedianMs: timings[15], drawP95Ms: timings[28] }));
}
