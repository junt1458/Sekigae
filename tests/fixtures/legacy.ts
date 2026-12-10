import { LEGACY_SEAT_COUNT as LIMIT } from '../../src/model';

export function iosFixture() {
  const enabled = Array<boolean>(LIMIT).fill(false);
  const gender = Array<boolean>(LIMIT).fill(false);
  const previous = Array<number>(LIMIT).fill(-1);
  [0, 7, 8, 47].forEach((seat, person) => {
    enabled[seat] = true;
    gender[seat] = person < 2;
    previous[seat] = person;
  });
  return {
    platform: 'ios' as const,
    values: {
      Max: 4, Man: 2, Woman: 2, Status: enabled, M_W: gender, RL: true, B_D: previous,
      P_D: [
        ['true', '-1', '太郎', '1', '0'],
        ['true', '-1', '次郎', '2', '1'],
        ['false', '-1', '花子', '1', '2'],
        ['false', '-1', '名前§dad§を含む', '2', '3'],
      ],
    },
  };
}
export function androidFixture() {
  const enabled = Array<boolean>(LIMIT).fill(false);
  const gender = Array<boolean>(LIMIT).fill(false);
  const previous = Array<number>(LIMIT).fill(-1);
  [0, 1, 16, 47].forEach((seat, person) => {
    enabled[seat] = true;
    gender[seat] = person < 2;
    previous[seat] = person;
  });
  const encode = (values: (boolean | number)[]) => values.map((v, i) => `${i}_${v}`).reverse();
  return {
    platform: 'android' as const,
    values: {
      maxcount: 4, man: 2, woman: 2,
      sekistatus: encode(enabled), m_wstatus: encode(gender), Before_Data: encode(previous),
      rotateLabel: false, colorLabel: false,
      People_Data: [
        '3§dad§3§dad§false§dad§名前§dad§を含む§dad§2',
        '1§dad§1§dad§true§dad§次郎§dad§2',
        '0§dad§0§dad§true§dad§太郎§dad§1',
        '2§dad§2§dad§false§dad§花子§dad§1',
      ],
    },
  };
}
