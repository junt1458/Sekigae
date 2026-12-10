export const LIMIT = 48;
export const COLUMNS = 6;
export const ROWS = 8;
export type Gender = 'man' | 'woman';
export type Person = { id: string; gender: Gender; name: string; number: number };
export type Seat = { enabled: boolean; gender: Gender; fixed: string | null };
export type Settings = {
  people: Person[];
  seats: Seat[];
  colored: boolean;
  rotated: boolean;
  previous: (string | null)[];
};
export type SavedData = { version: 1; settings: Settings; result: (string | null)[] | null };

export function isValidResult(settings: Settings, result: readonly (string | null)[]): boolean {
  if (result.length !== settings.seats.length) return false;
  const people = new Map(settings.people.map(person => [person.id, person]));
  const assigned = result.filter((id): id is string => id !== null);
  return assigned.length === people.size && new Set(assigned).size === people.size &&
    settings.seats.every((seat, index) => {
      const id = result[index];
      return seat.enabled ? !!id && people.get(id)?.gender === seat.gender && (!seat.fixed || seat.fixed === id) : id === null;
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
    version: 1,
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
  for (const gender of ['man', 'woman'] as const) {
    if (seats.filter(s => s.enabled && s.gender === gender).length !== people.filter(p => p.gender === gender).length) {
      return '男女の席数と人数があっていません。';
    }
  }
  const fixed = new Set<string>();
  for (const seat of seats) {
    if (!seat.fixed) continue;
    const person = people.find(p => p.id === seat.fixed);
    if (!seat.enabled || !person || person.gender !== seat.gender || fixed.has(seat.fixed)) {
      return '席固定の設定を確認してください。';
    }
    fixed.add(seat.fixed);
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
  for (const gender of ['man', 'woman'] as const) {
    const indices = seats.flatMap((s, i) => s.enabled && !s.fixed && s.gender === gender ? [i] : []);
    const candidates = shuffle(people.filter(p => p.gender === gender && !fixed.has(p.id)), random);
    const edges = new Map(indices.map(i => [i, shuffle(candidates.filter(p => p.id !== previous[i]).map(p => p.id), random)]));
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
    for (const index of shuffle(indices, random)) match(index, new Set());
    for (const [id, index] of owners) result[index] = id;
    const remaining = shuffle(candidates.filter(p => !owners.has(p.id)), random);
    for (const index of indices.filter(i => !result[i])) result[index] = remaining.pop()!.id;
  }
  return result;
}

export function parseSaved(raw: string): SavedData {
  const data = JSON.parse(raw) as SavedData;
  if (data?.version !== 1 || !data.settings || !Array.isArray(data.settings.people) ||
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
      seats.some(s => !s || typeof s.enabled !== 'boolean' || !['man', 'woman'].includes(s.gender) || !validId(s.fixed)) ||
      previous.some(id => !validId(id)) || validate(data.settings) ||
      (data.result !== null && (!Array.isArray(data.result) || data.result.length !== LIMIT ||
        data.result.some(id => !validId(id)) ||
        new Set(data.result.filter(Boolean)).size !== people.length ||
        seats.some((s, i) => s.enabled
          ? !data.result![i] || people.find(p => p.id === data.result![i])?.gender !== s.gender || (s.fixed && s.fixed !== data.result![i])
          : data.result![i] !== null)))) {
    throw new Error('保存データが破損しています。');
  }
  return data;
}
