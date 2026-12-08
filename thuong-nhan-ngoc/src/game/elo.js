const KEY = 'tnn-profile-v1';

export function loadProfile() {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (raw && typeof raw.elo === 'number') return raw;
  } catch {}
  return { elo: 1000, games: 0, wins: 0, name: 'Bạn' };
}

export function saveProfile(p) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
}

export function rankName(elo) {
  if (elo >= 1600) return 'Đại thương gia';
  if (elo >= 1350) return 'Thương nhân vàng';
  if (elo >= 1150) return 'Thương nhân bạc';
  if (elo >= 950) return 'Thương nhân đồng';
  return 'Tập sự';
}

// Elo nhiều người: so từng cặp giữa bạn và mỗi đối thủ, K chia đều cho số đối thủ.
// myPlace / oppPlaces: hạng (0 là nhất). Bằng hạng tính hoà.
export function eloDelta(myElo, myPlace, opps) {
  const k = 32 / Math.max(1, opps.length);
  let d = 0;
  opps.forEach(({ elo, place }) => {
    const expected = 1 / (1 + 10 ** ((elo - myElo) / 400));
    const score = myPlace < place ? 1 : myPlace === place ? 0.5 : 0;
    d += k * (score - expected);
  });
  return Math.round(d);
}
