import { COLORS, ALL, makeDecks, makeNobles, GEM_INFO } from './cards.js';

export const WIN_POINTS = 15;
export const MAX_TOKENS = 10;
export const MAX_RESERVED = 3;

const START_TOKENS = { 2: 4, 3: 5, 4: 7 };

export function shuffle(list, rand = Math.random) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

const emptyGems = () => ({ w: 0, u: 0, g: 0, r: 0, k: 0, o: 0 });

export function newGame(seats, rand = Math.random) {
  const n = seats.length;
  if (n < 2 || n > 4) throw new Error('Cần 2 đến 4 người chơi');
  const decks = makeDecks().map((d) => shuffle(d, rand));
  const board = decks.map((d) => d.splice(0, 4));
  const start = START_TOKENS[n];
  return {
    players: seats.map((s, i) => ({
      id: s.id ?? `p${i}`,
      name: s.name,
      short: s.short ?? s.name,
      isBot: !!s.isBot,
      level: s.level ?? null,
      color: s.color ?? '#8FB4F5',
      tokens: emptyGems(),
      cards: [],
      reserved: [],
      nobles: [],
    })),
    bank: { w: start, u: start, g: start, r: start, k: start, o: 5 },
    decks,
    board,
    nobles: shuffle(makeNobles(), rand).slice(0, n + 1),
    turn: 0,
    round: 1,
    finalRound: false,
    phase: 'play',
    over: false,
    lastAction: null,
  };
}

const clone = (s) => (typeof structuredClone === 'function' ? structuredClone(s) : JSON.parse(JSON.stringify(s)));

export const tokenCount = (p) => ALL.reduce((a, c) => a + p.tokens[c], 0);

export function bonus(p) {
  const b = { w: 0, u: 0, g: 0, r: 0, k: 0 };
  p.cards.forEach((c) => { b[c.color] += 1; });
  return b;
}

export const points = (p) => p.cards.reduce((a, c) => a + c.pts, 0) + p.nobles.reduce((a, n) => a + n.pts, 0);

// Cách trả cho một thẻ, hoặc null nếu không đủ. Dùng ngọc màu trước, thiếu thì bù vàng.
export function payment(p, card) {
  const b = bonus(p);
  const pay = emptyGems();
  let short = 0;
  COLORS.forEach((c) => {
    const need = Math.max(0, card.cost[c] - b[c]);
    const use = Math.min(need, p.tokens[c]);
    pay[c] = use;
    short += need - use;
  });
  if (short > p.tokens.o) return null;
  pay.o = short;
  return pay;
}

export const canBuy = (p, card) => !!card && payment(p, card) !== null;

// Còn thiếu bao nhiêu ngọc (sau khi trừ vàng) để mua được thẻ.
export function shortBy(p, card) {
  const b = bonus(p);
  let short = 0;
  COLORS.forEach((c) => { short += Math.max(0, card.cost[c] - b[c] - p.tokens[c]); });
  return short - p.tokens.o;
}

export const current = (s) => s.players[s.turn];

export function availableColors(s) {
  return COLORS.filter((c) => s.bank[c] > 0);
}

// Kiểm tra một lượt lấy ngọc. Trả về chuỗi lỗi hoặc null.
export function takeError(s, colors) {
  if (!colors.length) return 'Chưa chọn ngọc';
  if (colors.some((c) => !COLORS.includes(c))) return 'Vàng chỉ nhận được khi giữ chỗ thẻ';
  if (colors.length === 2 && colors[0] === colors[1]) {
    return s.bank[colors[0]] >= 4 ? null : 'Lấy 2 viên cùng màu khi kho còn từ 4 viên';
  }
  if (new Set(colors).size !== colors.length) return 'Chỉ lấy 2 viên khi cùng một màu';
  if (colors.length > 3) return 'Tối đa 3 viên';
  if (colors.some((c) => s.bank[c] < 1)) return 'Kho đã hết màu này';
  const avail = availableColors(s).length;
  if (colors.length < Math.min(3, avail)) return `Chọn ${Math.min(3, avail)} màu khác nhau`;
  return null;
}

function findCard(s, ref) {
  const p = current(s);
  if (ref.from === 'reserved') return p.reserved[ref.idx];
  if (ref.from === 'board') return s.board[ref.tier - 1][ref.idx];
  return null;
}

function refill(s, tier, idx) {
  const deck = s.decks[tier - 1];
  s.board[tier - 1][idx] = deck.length ? deck.shift() : null;
}

function describeCard(card) {
  return `thẻ ${GEM_INFO[card.color].name} ${card.pts} điểm`;
}

// Áp dụng một hành động cho người đang tới lượt. Trả về trạng thái mới; lỗi thì ném Error.
export function apply(state, action) {
  if (state.over) throw new Error('Ván đã kết thúc');
  const s = clone(state);
  const p = current(s);

  if (state.phase === 'return') {
    if (action.type !== 'return') throw new Error('Cần trả bớt ngọc trước');
    const give = action.gems || {};
    const total = ALL.reduce((a, c) => a + (give[c] || 0), 0);
    if (tokenCount(p) - total !== MAX_TOKENS) throw new Error(`Trả đúng ${tokenCount(p) - MAX_TOKENS} viên`);
    ALL.forEach((c) => {
      const n = give[c] || 0;
      if (n < 0 || n > p.tokens[c]) throw new Error('Không đủ ngọc để trả');
      p.tokens[c] -= n;
      s.bank[c] += n;
    });
    s.phase = 'play';
    return endTurn(s);
  }

  if (action.type === 'take') {
    const err = takeError(s, action.colors);
    if (err) throw new Error(err);
    action.colors.forEach((c) => { s.bank[c] -= 1; p.tokens[c] += 1; });
    s.lastAction = { who: s.turn, text: `${p.short} lấy ${action.colors.length} ngọc`, kind: 'take', colors: action.colors };
  } else if (action.type === 'reserve') {
    if (p.reserved.length >= MAX_RESERVED) throw new Error('Đã giữ đủ 3 thẻ');
    let card;
    if (action.idx === -1) {
      card = s.decks[action.tier - 1].shift();
      if (!card) throw new Error('Chồng bài đã hết');
    } else {
      card = s.board[action.tier - 1][action.idx];
      if (!card) throw new Error('Ô này không còn thẻ');
      refill(s, action.tier, action.idx);
    }
    p.reserved.push(card);
    const gotGold = s.bank.o > 0;
    if (gotGold) { s.bank.o -= 1; p.tokens.o += 1; }
    s.lastAction = { who: s.turn, text: `${p.short} giữ chỗ 1 thẻ cấp ${action.tier}${gotGold ? ' · +1 vàng' : ''}`, kind: 'reserve' };
  } else if (action.type === 'buy') {
    const card = findCard(s, action);
    if (!card) throw new Error('Không tìm thấy thẻ');
    const pay = payment(p, card);
    if (!pay) throw new Error('Chưa đủ ngọc để mua');
    ALL.forEach((c) => { p.tokens[c] -= pay[c]; s.bank[c] += pay[c]; });
    p.cards.push(card);
    if (action.from === 'reserved') p.reserved.splice(action.idx, 1);
    else refill(s, action.tier, action.idx);
    s.lastAction = { who: s.turn, text: `${p.short} mua ${describeCard(card)}`, kind: 'buy' };
  } else if (action.type === 'pass') {
    s.lastAction = { who: s.turn, text: `${p.short} bỏ lượt`, kind: 'pass' };
  } else {
    throw new Error('Hành động không hợp lệ');
  }

  if (tokenCount(p) > MAX_TOKENS) {
    s.phase = 'return';
    return s;
  }
  return endTurn(s);
}

function endTurn(s) {
  const p = current(s);
  const b = bonus(p);
  const visit = s.nobles.findIndex((n) => Object.entries(n.req).every(([c, need]) => b[c] >= need));
  if (visit >= 0) {
    const [noble] = s.nobles.splice(visit, 1);
    p.nobles.push(noble);
    s.lastAction = { ...(s.lastAction || {}), noble: `${noble.name} đến thăm ${p.short} · +3 điểm` };
  }
  if (points(p) >= WIN_POINTS) s.finalRound = true;
  const next = (s.turn + 1) % s.players.length;
  if (next === 0 && s.finalRound) {
    s.over = true;
    s.ranking = ranking(s);
    return s;
  }
  if (next === 0) s.round += 1;
  s.turn = next;
  return s;
}

// Xếp hạng: điểm cao hơn trước, bằng điểm thì ít thẻ đã mua hơn xếp trên.
export function ranking(s) {
  const rows = s.players
    .map((p, i) => ({ i, pts: points(p), cards: p.cards.length }))
    .sort((a, b) => b.pts - a.pts || a.cards - b.cards);
  rows.forEach((r, k) => {
    const prev = rows[k - 1];
    r.place = prev && prev.pts === r.pts && prev.cards === r.cards ? prev.place : k;
  });
  return rows;
}

// Trả bớt ngọc tự động: trả màu đang nhiều nhất, giữ vàng tới cuối.
export function autoReturn(p) {
  const give = {};
  const left = { ...p.tokens };
  let extra = tokenCount(p) - MAX_TOKENS;
  while (extra > 0) {
    const c = COLORS.slice().sort((a, b) => left[b] - left[a])[0];
    const pick = left[c] > 0 ? c : 'o';
    left[pick] -= 1;
    give[pick] = (give[pick] || 0) + 1;
    extra -= 1;
  }
  return { type: 'return', gems: give };
}

// Hết giờ: ưu tiên lấy 3 ngọc khác màu (màu kho còn nhiều nhất), không được thì 2 cùng màu, không thì bỏ lượt.
export function timeoutAction(s) {
  if (s.phase === 'return') return autoReturn(current(s));
  const avail = availableColors(s).sort((a, b) => s.bank[b] - s.bank[a]);
  if (avail.length >= 3) return { type: 'take', colors: avail.slice(0, 3) };
  const two = COLORS.find((c) => s.bank[c] >= 4);
  if (two) return { type: 'take', colors: [two, two] };
  if (avail.length) return { type: 'take', colors: avail };
  return { type: 'pass' };
}
