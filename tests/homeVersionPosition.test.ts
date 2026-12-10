import assert from 'node:assert/strict';
import test from 'node:test';
import { homeVersionPosition } from '../src/homeVersionPosition';
import type { Region } from '../src/contentInsets';

const zero = { top: 0, right: 0, bottom: 0, left: 0 };
test('右上ステータスの左へ寄せ、上端は8pt、角丸から離す', () => {
  const position = homeVersionPosition(1000, 700, 112, 28, zero, [], 132);
  assert.deepEqual(position, { top: 8, right: 132 });
  assert.ok(1000 - position.right - 112 >= 32);
});
test('上側カメラは下げるより左へ避け、下側カメラでは上の余白を増やさない', () => {
  const camera: Region = { kind: 'occlusion', frame: { x: 700, y: 0, width: 200, height: 60 } };
  assert.deepEqual(homeVersionPosition(1000, 700, 112, 28, zero, [camera], 132), { top: 8, right: 308 });
  assert.deepEqual(homeVersionPosition(1000, 700, 112, 28, zero,
    [{ ...camera, frame: { ...camera.frame, y: 640 } }], 132), { top: 8, right: 132 });
});
test('左へ避ける余地がなければカメラの下へ、API非対応時はSafe Areaを保持', () => {
  const camera: Region = { kind: 'occlusion', frame: { x: 10, y: 0, width: 990, height: 40 } };
  assert.deepEqual(homeVersionPosition(1000, 700, 112, 28, zero, [camera], 132), { top: 48, right: 132 });
  assert.deepEqual(homeVersionPosition(700, 1000, 112, 28, { ...zero, top: 59 }, null, 132),
    { top: 59, right: 132 });
});
test('画面外の古い領域とdivisionではラベルを移動しない', () => {
  const regions: Region[] = [
    { kind: 'occlusion', frame: { x: 1200, y: 0, width: 40, height: 50 } },
    { kind: 'division', frame: { x: 0, y: 0, width: 1000, height: 50 } },
  ];
  assert.deepEqual(homeVersionPosition(1000, 700, 112, 28, zero, regions, 132), { top: 8, right: 132 });
});
test('カメラ上下のSafe Areaが逆転してもVersionの高さを変えない', () => {
  for (const regions of [null, []] as const) {
    const upper = homeVersionPosition(1000, 700, 112, 28,
      { ...zero, top: 59, bottom: 21 }, regions, 132);
    const lower = homeVersionPosition(1000, 700, 112, 28,
      { ...zero, top: 21, bottom: 59 }, regions, 132);
    assert.equal(upper.top, lower.top);
    assert.equal(lower.top, 59);
  }
});
