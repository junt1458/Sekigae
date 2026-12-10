export const COLUMNS = 6;
export const ROWS = 8;
export const MAX_GRID_DIMENSION = 12;
export const LEGACY_SEAT_COUNT = COLUMNS * ROWS;
export const LIMIT = MAX_GRID_DIMENSION * MAX_GRID_DIMENSION;
export type Gender = 'man' | 'woman';
export type SeatGender = Gender | 'any';
export type Person = { id: string; gender: Gender; name: string; number: number };
export type Seat = { enabled: boolean; gender: SeatGender; fixed: string | null };
export type Settings = {
  columns: number;
  rows: number;
  people: Person[];
  seats: Seat[];
  colored: boolean;
  rotated: boolean;
  previous: (string | null)[];
};
export type SavedData = { version: 1 | 2 | 3 | 4; settings: Settings; result: (string | null)[] | null };

export function validGridDimensions(columns: number, rows: number): boolean {
  return [columns, rows].every(value => Number.isInteger(value) && value >= 1 && value <= MAX_GRID_DIMENSION);
}

export function fitGridToPeople(columns: number, rows: number, count: number) {
  if (!Number.isInteger(count) || count < 1 || count > LIMIT) throw new Error(`人数は合計1〜${LIMIT}人で入力してください。`);
  if (!validGridDimensions(columns, rows)) throw new Error('行・列の設定が正しくありません。');
  const nextRows = Math.max(rows, Math.min(MAX_GRID_DIMENSION, Math.ceil(count / columns)));
  return { columns: Math.max(columns, Math.ceil(count / nextRows)), rows: nextRows };
}

export function resizeArrangement(settings: Settings, result: (string | null)[] | null, columns: number, rows: number) {
  if (!validGridDimensions(columns, rows)) throw new Error('行・列はそれぞれ1〜12で設定してください。');
  if (columns * rows < Math.max(settings.people.length, settings.seats.filter(seat => seat.enabled).length)) {
    throw new Error('行×列の席数を人数・使用席数以上にしてください。');
  }
  if (columns === settings.columns && rows === settings.rows) return { settings, result, movedSeats: 0 };
  const seats: Seat[] = Array.from({ length: columns * rows }, () => ({ enabled: false, gender: 'any', fixed: null }));
  const previous: (string | null)[] = Array(columns * rows).fill(null);
  const mappedResult: (string | null)[] = Array(columns * rows).fill(null);
  const displaced: Seat[] = [];
  settings.seats.forEach((seat, index) => {
    const column = Math.floor(index / settings.rows), row = index % settings.rows;
    if (column >= columns || row >= rows) {
      if (seat.fixed) throw new Error('固定席が新しい範囲からはみ出します。先に固定を解除してください。');
      if (seat.enabled) displaced.push({ ...seat });
      return;
    }
    const nextIndex = column * rows + row;
    seats[nextIndex] = { ...seat };
    previous[nextIndex] = result ? result[index] : settings.previous[index];
    mappedResult[nextIndex] = result?.[index] ?? null;
  });
  const vacancies = seats.flatMap((seat, index) => !seat.enabled ? [index] : []);
  displaced.forEach((seat, index) => { seats[vacancies[index]] = seat; });
  const next: Settings = { ...settings, columns, rows, seats, previous };
  return {
    settings: next,
    result: result && isValidResult(next, mappedResult) ? mappedResult : null,
    movedSeats: displaced.length,
  };
}

export function seatAccepts(seatGender: SeatGender, gender: Gender): boolean {
  return seatGender === 'any' || seatGender === gender;
}
export function nextSeatGender(gender: SeatGender): SeatGender {
  return gender === 'man' ? 'woman' : gender === 'woman' ? 'any' : 'man';
}

export function isValidResult(settings: Settings, result: readonly (string | null)[]): boolean {
  if (result.length !== settings.seats.length) return false;
  const people = new Map(settings.people.map(person => [person.id, person]));
  const assigned = result.filter((id): id is string => id !== null);
  return assigned.length === people.size && new Set(assigned).size === people.size &&
    settings.seats.every((seat, index) => {
      const id = result[index];
      const person = id ? people.get(id) : undefined;
      return seat.enabled ? !!person && seatAccepts(seat.gender, person.gender) && (!seat.fixed || seat.fixed === id) : id === null;
    });
}

export function buildSavedData(settings: Settings, result: (string | null)[] | null): SavedData {
  const error = validate(settings);
  if (error) throw new Error(error);
  const ids = new Set(settings.people.map(person => person.id));
  // A real result remains history even if a later seat edit makes it unsuitable
  // for display. Never invent a draw just to save a not-yet-drawn configuration.
  const previous = result ?? settings.previous;
  return {
    version: 4,
    settings: {
      ...settings,
      people: settings.people.map(person => ({ ...person, name: person.name.trim() || `${person.number}番` })),
      previous: previous.map(id => id !== null && ids.has(id) ? id : null),
    },
    result: result && isValidResult(settings, result) ? [...result] : null,
  };
}

export function createSettings(men: number, women: number, columns?: number, rows?: number): Settings {
  if (![men, women].every(n => Number.isInteger(n) && n >= 0) || men + women < 1 || men + women > LIMIT) {
    throw new Error(`人数は合計1〜${LIMIT}人で入力してください。`);
  }
  const dimensions = columns === undefined && rows === undefined ? fitGridToPeople(COLUMNS, ROWS, men + women) :
    { columns: columns ?? COLUMNS, rows: rows ?? ROWS };
  columns = dimensions.columns; rows = dimensions.rows;
  if (!validGridDimensions(columns, rows)) throw new Error('行・列はそれぞれ1〜12で設定してください。');
  if (columns * rows < men + women) throw new Error('席の数を人数以上にしてください。');
  const people: Person[] = [];
  for (const [gender, count] of [['man', men], ['woman', women]] as const) {
    for (let i = 1; i <= count; i++) people.push({ id: `${gender}-${i}`, gender, name: `${i}番`, number: i });
  }
  return {
    columns, rows,
    people,
    seats: Array.from({ length: columns * rows }, (_, i) => ({
      enabled: i < people.length, gender: i < men ? 'man' : 'woman', fixed: null,
    })),
    colored: true, rotated: false, previous: Array(columns * rows).fill(null),
  };
}

export function validate(settings: Settings): string | null {
  const { seats, people } = settings;
  if (people.length < 1 || people.length > LIMIT) return `人数は合計1〜${LIMIT}人で入力してください。`;
  if (!validGridDimensions(settings.columns, settings.rows) ||
      seats.length !== settings.columns * settings.rows || settings.previous.length !== seats.length) return '席の行・列の設定が正しくありません。';
  if (seats.filter(s => s.enabled).length !== people.length) return '使用する席の数と人数があっていません。';
  const fixed = new Set<string>();
  for (const seat of seats) {
    if (!seat.fixed) continue;
    const person = people.find(p => p.id === seat.fixed);
    if (!seat.enabled || !person || !seatAccepts(seat.gender, person.gender) || fixed.has(seat.fixed)) {
      return '席固定の設定を確認してください。';
    }
    fixed.add(seat.fixed);
  }
  for (const gender of ['man', 'woman'] as const) {
    if (seats.filter(s => s.enabled && !s.fixed && s.gender === gender).length >
        people.filter(p => p.gender === gender && !fixed.has(p.id)).length) {
      return '男女の席数と人数があっていません。指定席または固定席を確認してください。';
    }
  }
  return null;
}

function shuffle<T>(values: T[], random: () => number): T[] {
  const result = [...values];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

// Randomized bipartite matching avoids previous seats whenever a complete
// assignment exists. If impossible, retain gender/fixed constraints.
export function draw(settings: Settings, random = Math.random): (string | null)[] {
  const error = validate(settings);
  if (error) throw new Error(error);
  const { seats, people, previous } = settings;
  const result = seats.map(s => s.enabled ? s.fixed : null);
  const fixed = new Set(result.filter(Boolean));
  const indices = shuffle(seats.flatMap((s, i) => s.enabled && !s.fixed ? [i] : []), random);
  const candidates = people.filter(p => !fixed.has(p.id));
  const compatible = new Map(indices.map(i => [i, shuffle(candidates
    .filter(p => seatAccepts(seats[i].gender, p.gender)).map(p => p.id), random)]));
  const edges = new Map(indices.map(i => [i, compatible.get(i)!.filter(id => id !== previous[i])]));
  const owners = new Map<string, number>();
  function match(index: number, visited: Set<string>): boolean {
    for (const id of edges.get(index) ?? []) {
      if (visited.has(id)) continue;
      visited.add(id);
      const owner = owners.get(id);
      if (owner === undefined || match(owner, visited)) {
        owners.set(id, index);
        return true;
      }
    }
    return false;
  }
  const unmatched = indices.filter(index => !match(index, new Set()));
  // Relax previous-seat avoidance only after trying a complete matching.
  // Never assign arbitrary leftovers: they could violate a designated seat.
  for (const index of indices) {
    if (compatible.get(index)!.includes(previous[index]!)) edges.get(index)!.push(previous[index]!);
  }
  for (const index of unmatched) {
    if (!match(index, new Set())) throw new Error('条件を満たす席を割り当てられませんでした。');
  }
  for (const [id, index] of owners) result[index] = id;
  return result;
}

export function parseSaved(raw: string): SavedData {
  let data = JSON.parse(raw) as SavedData;
  if (![1, 2, 3, 4].includes(data?.version) || !data.settings || !Array.isArray(data.settings.people) ||
      !Array.isArray(data.settings.seats) || !Array.isArray(data.settings.previous) ||
      typeof data.settings.colored !== 'boolean' || typeof data.settings.rotated !== 'boolean') {
    throw new Error('保存データの形式が正しくありません。');
  }
  // v1/v2 used an implicit 6×8 grid. Normalize in memory without writing to
  // storage; the next explicit save emits v4 under the same existing key.
  if (data.version < 3) data = { ...data, settings: { ...data.settings, columns: COLUMNS, rows: ROWS } };
  const count = data.settings.columns * data.settings.rows;
  if (!validGridDimensions(data.settings.columns, data.settings.rows) ||
      data.settings.seats.length !== count || data.settings.previous.length !== count) {
    throw new Error('保存データの行・列が正しくありません。');
  }
  const { people, seats, previous } = data.settings;
  const ids = new Set(people.map(p => p?.id));
  const validId = (id: unknown) => id === null || (typeof id === 'string' && ids.has(id));
  if (people.length < 1 || people.length > (data.version < 4 ? LEGACY_SEAT_COUNT : LIMIT) || ids.size !== people.length ||
      people.some(p => !p || typeof p.id !== 'string' || typeof p.name !== 'string' ||
        !['man', 'woman'].includes(p.gender) || !Number.isInteger(p.number) || p.number < 1) ||
      seats.some(s => !s || typeof s.enabled !== 'boolean' ||
        !(data.version === 1 ? ['man', 'woman'] : ['man', 'woman', 'any']).includes(s.gender) || !validId(s.fixed)) ||
      previous.some(id => !validId(id)) || validate(data.settings) ||
      (data.result !== null && (!Array.isArray(data.result) || data.result.length !== count ||
        data.result.some(id => !validId(id)) ||
        !isValidResult(data.settings, data.result)))) {
    throw new Error('保存データが破損しています。');
  }
  return data;
}
