import { COLORS } from './cards.js';
import { bonus, payment, current, availableColors, takeError, autoReturn, MAX_RESERVED, points } from './engine.js';

export const BOT_LEVELS = {
  easy: { label: 'Dễ', elo: 900, note: 'Elo máy 900 · hay đi ngẫu nhiên' },
  medium: { label: 'Vừa', elo: 1150, note: 'Elo máy 1 150 · biết nhắm Quý tộc' },
  hard: { label: 'Khó', elo: 1400, note: 'Elo máy 1 400 · tính trước, giữ thẻ chặn' },
};

function missing(p, card) {
  const b = bonus(p);
  const need = {};
  COLORS.forEach((c) => { need[c] = Math.max(0, card.cost[c] - b[c] - p.tokens[c]); });
  return need;
}

const sum = (o) => Object.values(o).reduce((a, n) => a + n, 0);

// Thẻ này giúp tiến gần quý tộc đến mức nào.
function nobleHelp(s, p, card) {
  const b = bonus(p);
  let help = 0;
  s.nobles.forEach((n) => {
    const need = n.req[card.color] || 0;
    if (need && b[card.color] < need) {
      const gap = Object.entries(n.req).reduce((a, [c, r]) => a + Math.max(0, r - b[c]), 0);
      help += 1 / Math.max(1, gap);
    }
  });
  return help;
}

function cardValue(s, p, card, level) {
  const nobleW = level === 'easy' ? 0 : level === 'medium' ? 4 : 6;
  const lateGame = points(p) >= 10 ? 2 : 1;
  return card.pts * 3 * lateGame + nobleHelp(s, p, card) * nobleW + (card.tier === 1 && points(p) < 6 ? 1.2 : 0);
}

function visibleCards(s, p) {
  const out = [];
  s.board.forEach((row, ti) => row.forEach((card, idx) => card && out.push({ card, ref: { from: 'board', tier: ti + 1, idx } })));
  p.reserved.forEach((card, idx) => out.push({ card, ref: { from: 'reserved', idx } }));
  return out;
}

function takeToward(s, p, target) {
  const avail = availableColors(s);
  if (!avail.length) return null;
  const need = target ? missing(p, target) : {};
  const wanted = COLORS.filter((c) => need[c] > 0 && s.bank[c] > 0).sort((a, b) => need[b] - need[a]);
  if (wanted.length === 1 && need[wanted[0]] >= 2 && s.bank[wanted[0]] >= 4) {
    return { type: 'take', colors: [wanted[0], wanted[0]] };
  }
  const pick = [...wanted];
  const rest = avail.filter((c) => !pick.includes(c)).sort((a, b) => s.bank[b] - s.bank[a]);
  while (pick.length < 3 && rest.length) pick.push(rest.shift());
  const colors = pick.slice(0, 3);
  if (!takeError(s, colors)) return { type: 'take', colors };
  const two = COLORS.find((c) => s.bank[c] >= 4);
  if (two) return { type: 'take', colors: [two, two] };
  return null;
}

export function botAction(s, rand = Math.random) {
  const p = current(s);
  const level = p.level || 'medium';
  if (s.phase === 'return') return autoReturn(p);

  const cards = visibleCards(s, p);
  const affordable = cards.filter((x) => payment(p, x.card));

  if (affordable.length) {
    if (level === 'easy' && rand() < 0.35) {
      const x = affordable[Math.floor(rand() * affordable.length)];
      return { type: 'buy', ...x.ref };
    }
    const best = affordable.map((x) => ({ ...x, v: cardValue(s, p, x.card, level) })).sort((a, b) => b.v - a.v)[0];
    // Máy khó không vội mua thẻ 0 điểm vô dụng khi đang gom cho mục tiêu lớn.
    if (!(level === 'hard' && best.v < 0.5 && sum(p.tokens) < 8)) return { type: 'buy', ...best.ref };
  }

  // Chọn mục tiêu: giá trị cao, thiếu ít ngọc.
  const ranked = cards
    .map((x) => ({ ...x, gap: sum(missing(p, x.card)) - p.tokens.o, v: cardValue(s, p, x.card, level) }))
    .map((x) => ({ ...x, score: x.v / (1 + Math.max(0, x.gap)) ** (level === 'hard' ? 1.6 : 1) }))
    .sort((a, b) => b.score - a.score);
  const target = level === 'easy' ? ranked[Math.floor(rand() * Math.min(4, ranked.length))] : ranked[0];

  if (level === 'hard' && target && target.ref.from === 'board' && p.reserved.length < MAX_RESERVED
    && target.card.pts >= 4 && target.gap >= 4 && s.bank.o > 0 && rand() < 0.15) {
    return { type: 'reserve', tier: target.ref.tier, idx: target.ref.idx };
  }

  const take = takeToward(s, p, target && target.card);
  if (take) return take;

  if (p.reserved.length < MAX_RESERVED) {
    const row = s.board.findIndex((r) => r.some(Boolean));
    if (target && target.ref.from === 'board') return { type: 'reserve', tier: target.ref.tier, idx: target.ref.idx };
    if (row >= 0) return { type: 'reserve', tier: row + 1, idx: s.board[row].findIndex(Boolean) };
  }
  return { type: 'pass' };
}
