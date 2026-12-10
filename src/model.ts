export const LIMIT = 48;
export const COLUMNS = 6;
export const ROWS = 8;
export type Gender = 'man' | 'woman';
export type SeatGender = Gender | 'any';
export type Person = { id: string; gender: Gender; name: string; number: number };
export type Seat = { enabled: boolean; gender: SeatGender; fixed: string | null };
export type Settings = {
  people: Person[];
  seats: Seat[];
  colored: boolean;
  rotated: boolean;
  previous: (string | null)[];
};
export type SavedData = { version: 1 | 2; settings: Settings; result: (string | null)[] | null };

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
    version: 2,
    settings: {
      ...settings,
      people: settings.people.map(person => ({ ...person, name: person.name.trim() || `${person.number}番` })),
      previous: previous.map(id => id !== null && ids.has(id) ? id : null),
    },
    result: result && isValidResult(settings, result) ? [...result] : null,
  };
}

export function createSettings(men: number, women: number): Settings {
  if (![men, women].every(n => Number.isInteger(n) && n >= 0) || men + women < 1 || men + women > LIMIT) {
    throw new Error('人数は合計1〜48人で入力してください。');
  }
  const people: Person[] = [];
  for (const [gender, count] of [['man', men], ['woman', women]] as const) {
    for (let i = 1; i <= count; i++) people.push({ id: `${gender}-${i}`, gender, name: `${i}番`, number: i });
  }
  return {
    people,
    seats: Array.from({ length: LIMIT }, (_, i) => ({
      enabled: i < people.length, gender: i < men ? 'man' : 'woman', fixed: null,
    })),
    colored: true, rotated: false, previous: Array(LIMIT).fill(null),
  };
}

export function validate(settings: Settings): string | null {
  const { seats, people } = settings;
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
  const data = JSON.parse(raw) as SavedData;
  if (![1, 2].includes(data?.version) || !data.settings || !Array.isArray(data.settings.people) ||
      !Array.isArray(data.settings.seats) || data.settings.seats.length !== LIMIT ||
      !Array.isArray(data.settings.previous) || data.settings.previous.length !== LIMIT ||
      typeof data.settings.colored !== 'boolean' || typeof data.settings.rotated !== 'boolean') {
    throw new Error('保存データの形式が正しくありません。');
  }
  const { people, seats, previous } = data.settings;
  const ids = new Set(people.map(p => p?.id));
  const validId = (id: unknown) => id === null || (typeof id === 'string' && ids.has(id));
  if (people.length < 1 || people.length > LIMIT || ids.size !== people.length ||
      people.some(p => !p || typeof p.id !== 'string' || typeof p.name !== 'string' ||
        !['man', 'woman'].includes(p.gender) || !Number.isInteger(p.number) || p.number < 1) ||
      seats.some(s => !s || typeof s.enabled !== 'boolean' ||
        !(data.version === 1 ? ['man', 'woman'] : ['man', 'woman', 'any']).includes(s.gender) || !validId(s.fixed)) ||
      previous.some(id => !validId(id)) || validate(data.settings) ||
      (data.result !== null && (!Array.isArray(data.result) || data.result.length !== LIMIT ||
        data.result.some(id => !validId(id)) ||
        !isValidResult(data.settings, data.result)))) {
    throw new Error('保存データが破損しています。');
  }
  return data;
}
