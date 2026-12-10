import { COLUMNS, LEGACY_SEAT_COUNT as LIMIT, parseSaved, Person, ROWS, SavedData, Settings } from '../model';

type Values = Record<string, unknown>;
type LegacyPerson = { allNumber: number; person: Person };
const invalid = () => new Error('旧版の保存データに不整合があります。旧データは変更していません。');

function integer(value: unknown): number {
  if (typeof value === 'string' && /^-?\d+$/.test(value)) value = Number(value);
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) throw invalid();
  return value;
}
function bool(value: unknown): boolean {
  if (value === true || value === 1 || ['True', 'true', 'yes', '1'].includes(value as string)) return true;
  if (value === false || value === 0 || ['False', 'false', 'no', '0'].includes(value as string)) return false;
  throw invalid();
}
function list(value: unknown): unknown[] {
  if (!Array.isArray(value)) throw invalid();
  return value;
}

// Android stores arrays as unordered StringSets with an explicit index prefix.
function indexed<T>(value: unknown, decode: (v: unknown) => T): T[] {
  const entries = list(value);
  const result = new Map<number, T>();
  for (const entry of entries) {
    if (typeof entry !== 'string') throw invalid();
    const separator = entry.indexOf('_');
    if (separator < 1) throw invalid();
    const index = integer(entry.slice(0, separator));
    if (index < 0 || index >= entries.length || result.has(index)) throw invalid();
    result.set(index, decode(entry.slice(separator + 1)));
  }
  return Array.from({ length: entries.length }, (_, i) => {
    if (!result.has(i)) throw invalid();
    return result.get(i)!;
  });
}

// Both old applications have different seat numbering from the shared UI.
export function legacySeatIndex(platform: 'ios' | 'android', index: number): number {
  if (!Number.isInteger(index) || index < 0 || index >= LIMIT) throw invalid();
  if (platform === 'ios') return (COLUMNS - 1 - Math.floor(index / ROWS)) * ROWS + index % ROWS;
  const column = Math.floor(index / (ROWS * 2)) * 2 + index % 2;
  return column * ROWS + Math.floor(index % (ROWS * 2) / 2);
}
function reorder<T>(platform: 'ios' | 'android', values: T[]): T[] {
  if (values.length !== LIMIT) throw invalid();
  const result = new Array<T>(LIMIT);
  values.forEach((value, index) => { result[legacySeatIndex(platform, index)] = value; });
  return result;
}

function person(isMan: unknown, name: unknown, number: unknown, allNumber: unknown): LegacyPerson {
  const gender = bool(isMan) ? 'man' : 'woman';
  const n = integer(number), all = integer(allNumber);
  if (typeof name !== 'string' || n < 1 || n > LIMIT || all < 0 || all >= LIMIT) throw invalid();
  return { allNumber: all, person: { id: `${gender}-${n}`, gender, number: n, name } };
}
function iosPeople(value: unknown): LegacyPerson[] {
  return list(value).map(row => {
    const fields = list(row);
    if (fields.length !== 5) throw invalid();
    // SeatNumber (field 1) was always written as -1, even for fixed seats.
    return person(fields[0], fields[2], fields[3], fields[4]);
  });
}
function androidPeople(value: unknown): LegacyPerson[] {
  const entries = list(value);
  const result = new Map<number, LegacyPerson>();
  for (const entry of entries) {
    if (typeof entry !== 'string') throw invalid();
    const fields = entry.split('§dad§');
    if (fields.length < 5) throw invalid();
    const index = integer(fields[0]);
    if (index < 0 || index >= entries.length || result.has(index)) throw invalid();
    // Preserve a name even if it contains the old serialization delimiter.
    result.set(index, person(fields[2], fields.slice(3, -1).join('§dad§'), fields.at(-1), fields[1]));
  }
  return Array.from({ length: entries.length }, (_, i) => {
    if (!result.has(i)) throw invalid();
    return result.get(i)!;
  });
}

export function convertLegacy(raw: string): SavedData | null {
  const payload = JSON.parse(raw) as { platform?: unknown; values?: unknown };
  if (!payload || !['ios', 'android'].includes(payload.platform as string) ||
      !payload.values || typeof payload.values !== 'object' || Array.isArray(payload.values)) throw invalid();
  const platform = payload.platform as 'ios' | 'android', v = payload.values as Values;
  const ios = platform === 'ios';
  const totalValue = v[ios ? 'Max' : 'maxcount'];
  // Both old apps create preferences even before the first saved draw, and
  // reset their saved count to zero when the user deletes their data.
  if (totalValue === undefined) {
    if ([ios ? 'Status' : 'sekistatus', ios ? 'P_D' : 'People_Data'].some(key => key in v)) throw invalid();
    return null;
  }
  const total = integer(totalValue);
  if (total === 0) return null;
  const men = integer(v[ios ? 'Man' : 'man']), women = integer(v[ios ? 'Woman' : 'woman']);
  if (men < 0 || women < 0 || total < 1 || total > LIMIT || men + women !== total) throw invalid();
  const records = ios ? iosPeople(v.P_D) : androidPeople(v.People_Data);
  if (records.length !== total || new Set(records.map(p => p.allNumber)).size !== total ||
      new Set(records.map(p => p.person.id)).size !== total ||
      records.filter(p => p.person.gender === 'man').length !== men) throw invalid();
  const enabled = ios ? list(v.Status).map(bool) : indexed(v.sekistatus, bool);
  let genders = ios ? list(v.M_W).map(bool) : indexed(v.m_wstatus, bool);
  // The Swift fixed-seat screen appends 48 redundant values when opened.
  if (ios && genders.length >= LIMIT && genders.length % LIMIT === 0) genders = genders.slice(0, LIMIT);
  if (enabled.length !== LIMIT || genders.length !== LIMIT) throw invalid();
  const beforeValue = v[ios ? 'B_D' : 'Before_Data'];
  const before = beforeValue === undefined ? Array<number>(LIMIT).fill(-1)
    : ios ? list(beforeValue).map(integer) : indexed(beforeValue, integer);
  const ids = new Map(records.map(p => [p.allNumber, p.person.id]));
  const previous = before.map(id => {
    if (id < -1 || id >= LIMIT) throw invalid();
    // Previous draws can refer to someone removed by a later count change.
    return id === -1 ? null : ids.get(id) ?? null;
  });
  const settings: Settings = {
    columns: COLUMNS, rows: ROWS,
    people: records.map(p => p.person),
    seats: reorder(platform, enabled.map((active, i) => ({
      enabled: active, gender: genders[i] ? 'man' : 'woman', fixed: null,
    }))),
    colored: ios ? true : v.colorLabel === undefined ? true : bool(v.colorLabel),
    rotated: v[ios ? 'RL' : 'rotateLabel'] === undefined ? !ios : bool(v[ios ? 'RL' : 'rotateLabel']),
    previous: reorder(platform, previous),
  };
  // A complete previous draw can also serve as the last result. Do not invent
  // a draw when the old app did not persist one (notably the Swift version).
  const result = settings.previous;
  const data = parseSaved(JSON.stringify({ version: 1, settings, result: null }));
  try {
    return parseSaved(JSON.stringify({ ...data, result }));
  } catch {
    return data;
  }
}
