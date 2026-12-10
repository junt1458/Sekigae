import { deflateSync, inflateSync } from 'node:zlib';

export const shotNames = [
  '01-home', '02-count', '03-layout', '04-gender',
  '05-names', '06-fixed', '07-result', '08-save-options',
];

function chunk(type, data) {
  const name = Buffer.from(type);
  let crc = 0xffffffff;
  for (const byte of Buffer.concat([name, data])) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0);
  }
  const result = Buffer.alloc(data.length + 12);
  result.writeUInt32BE(data.length); name.copy(result, 4); data.copy(result, 8);
  result.writeUInt32BE((crc ^ 0xffffffff) >>> 0, result.length - 4);
  return result;
}

// Remove an entirely opaque alpha channel losslessly; preserve RGB/color metadata.
export function opaquePng(buffer) {
  if (!buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) throw new Error('Not a PNG');
  const chunks = [];
  for (let offset = 8; offset + 12 <= buffer.length;) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (data.length !== length) throw new Error('Truncated PNG');
    chunks.push({ type, data });
    offset += length + 12;
  }
  const header = chunks.find(c => c.type === 'IHDR')?.data;
  if (!header || header.length !== 13 || header[8] !== 8 || header[12] !== 0 ||
      ![2, 6].includes(header[9])) throw new Error('Unsupported native PNG format');
  if (chunks.some(c => c.type === 'tRNS')) throw new Error('PNG contains transparency');
  if (header[9] === 2) return buffer;
  const width = header.readUInt32BE(0), height = header.readUInt32BE(4);
  const stride = width * 4;
  const raw = inflateSync(Buffer.concat(chunks.filter(c => c.type === 'IDAT').map(c => c.data)));
  if (raw.length !== (stride + 1) * height) throw new Error('Invalid PNG pixel data');
  const output = Buffer.alloc((width * 3 + 1) * height);
  let previous = Buffer.alloc(stride);
  for (let y = 0; y < height; y++) {
    const row = Buffer.alloc(stride);
    const filter = raw[y * (stride + 1)];
    if (filter > 4) throw new Error('Invalid PNG filter');
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? row[x - 4] : 0, b = previous[x], c = x >= 4 ? previous[x - 4] : 0;
      const p = a + b - c;
      const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      const predictor = [0, a, b, Math.floor((a + b) / 2), pa <= pb && pa <= pc ? a : pb <= pc ? b : c][filter];
      row[x] = (raw[y * (stride + 1) + 1 + x] + predictor) & 255;
    }
    for (let x = 0; x < width; x++) {
      if (row[x * 4 + 3] !== 255) throw new Error('Native screenshot contains transparent pixels');
      row.copy(output, y * (width * 3 + 1) + 1 + x * 3, x * 4, x * 4 + 3);
    }
    previous = row;
  }
  const rgbHeader = Buffer.from(header); rgbHeader[9] = 2;
  return Buffer.concat([
    buffer.subarray(0, 8), chunk('IHDR', rgbHeader),
    ...chunks.filter(c => ['iCCP', 'sRGB', 'gAMA', 'cHRM', 'pHYs'].includes(c.type)).map(c => chunk(c.type, c.data)),
    chunk('IDAT', deflateSync(output)), chunk('IEND', Buffer.alloc(0)),
  ]);
}

export function validateProfiles(config) {
  const ids = new Set();
  for (const p of config.profiles) {
    if (!/^[a-z0-9-]+$/.test(p.id) || ids.has(p.id)) throw new Error(`Invalid profile id: ${p.id}`);
    ids.add(p.id);
    if (!['ios', 'android'].includes(p.os) ||
        !Number.isInteger(p.width) || !Number.isInteger(p.height) ||
        p.width <= p.height || p.height < 320) throw new Error(`Invalid dimensions: ${p.id}`);
    if (p.os === 'ios' && !p.deviceType) throw new Error(`Missing deviceType: ${p.id}`);
    if (p.manualPosture !== undefined && (p.os !== 'ios' || !['closed', 'open'].includes(p.manualPosture))) {
      throw new Error(`Invalid manual posture: ${p.id}`);
    }
    if (p.os === 'android' && (
      !Number.isInteger(p.density) || p.density < 100 ||
      p.width > 3840 || p.width > p.height * 2 ||
      p.width * 9 !== p.height * 16 || p.height < 1080
    )) throw new Error(`Invalid Play profile: ${p.id}`);
  }
  if (!ids.size) throw new Error('No screenshot profiles');
  return config.profiles;
}

export async function confirmManualPosture(profile, ask, verify) {
  if (!profile.manualPosture) return;
  const posture = profile.manualPosture === 'closed' ? '閉じた状態（外画面）' : '開いた状態（内画面）';
  let failure = '';
  for (;;) {
    const answer = (await ask(`${failure}\n${profile.id}: Simulatorを${posture}の横向きへ切り替えてください。\n` +
      `${profile.width}×${profile.height}pxを確認します。準備できたらEnter、取りやめる場合はq: `)).trim();
    if (answer.toLowerCase() === 'q') throw new Error(`撮影を中止しました: ${profile.id}`);
    if (answer !== '') { failure = 'Enterで続行するか、qで中止してください。'; continue; }
    try { await verify(); return; }
    catch (error) { failure = `画面を確認できませんでした: ${error instanceof Error ? error.message : String(error)}`; }
  }
}

// Validate the actual native capture, never resize/crop it to disguise a mismatch.
export function inspectPng(buffer, profile) {
  if (!buffer.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) throw new Error('Not a PNG');
  let offset = 8, width, height, color, depth, interlace;
  const imageData = [];
  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.toString('ascii', offset + 4, offset + 8);
    const data = buffer.subarray(offset + 8, offset + 8 + length);
    if (data.length !== length) throw new Error('Truncated PNG');
    if (type === 'IHDR') {
      width = data.readUInt32BE(0); height = data.readUInt32BE(4);
      depth = data[8]; color = data[9]; interlace = data[12];
    }
    if (type === 'tRNS') throw new Error('PNG contains transparency');
    if (type === 'IDAT') imageData.push(data);
    offset += length + 12;
    if (type === 'IEND') break;
  }
  if (width !== profile.width || height !== profile.height) {
    throw new Error(`Expected ${profile.width}×${profile.height}, received ${width}×${height}`);
  }
  // macOS sips converts native RGBA captures to RGB before submission.
  if (depth !== 8 || color !== 2 || interlace !== 0) throw new Error('Expected non-interlaced 8-bit RGB PNG (no alpha channel)');
  const pixels = inflateSync(Buffer.concat(imageData));
  if (pixels.length !== (width * 3 + 1) * height) throw new Error('Invalid PNG pixel data');
  return { width, height, alpha: false };
}
