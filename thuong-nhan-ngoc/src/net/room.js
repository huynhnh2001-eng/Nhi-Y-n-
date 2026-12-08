// Luật của một bàn online: thuần dữ liệu, không phụ thuộc mạng, để test được.
import { newGame, apply } from '../game/engine.js';
import { BOT_LEVELS } from '../game/bot.js';

export const BOT_FACES = [
  { name: 'Bé Na', color: '#8FB4F5' },
  { name: 'Bé Hí', color: '#6FD6A3' },
  { name: 'Bé Khế', color: '#B48CF0' },
];
const HUMAN_COLORS = ['#F2A65A', '#E87AA4', '#7FD1E0', '#C6E07F'];
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function makeCode(rand = Math.random) {
  let s = '';
  for (let i = 0; i < 4; i += 1) s += CODE_CHARS[Math.floor(rand() * CODE_CHARS.length)];
  return s;
}

// "ngq-ab2c", "NGQAB2C", "ab2c" → "AB2C"
export function normCode(input) {
  let s = String(input || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length === 7 && s.startsWith('NGQ')) s = s.slice(3);
  return s.length === 4 ? s : null;
}

export const showCode = (code) => `NGQ-${code}`;

export function newRoom(me, { max = 4, time = 60 } = {}) {
  return { host: me.id, status: 'lobby', max, time, seats: [{ id: me.id, name: me.name, elo: me.elo }], game: null, chat: [], kicked: [] };
}

const fail = (msg) => { throw new Error(msg); };

export function joinRoom(d, me) {
  if (d.kicked.includes(me.id)) fail('Chủ bàn đã mời bạn ra khỏi bàn này');
  const seat = d.seats.find((s) => s.id === me.id);
  if (d.status === 'playing') {
    const p = d.game.players.find((x) => x.id === me.id);
    if (p && !p.isBot) return d; // vào lại ván đang chơi
    fail('Bàn đang chơi, chờ ván sau nhé');
  }
  if (seat) {
    if (seat.name === me.name && seat.elo === me.elo) return d;
    return { ...d, seats: d.seats.map((s) => (s.id === me.id ? { ...s, name: me.name, elo: me.elo } : s)) };
  }
  if (d.seats.length >= d.max) fail('Bàn đã đủ người');
  return { ...d, seats: [...d.seats, { id: me.id, name: me.name, elo: me.elo }] };
}

const nextHost = (seats, leaving) => seats.find((s) => !s.isBot && s.id !== leaving)?.id ?? null;

export function leaveRoom(d, id) {
  const seats = d.seats.filter((s) => s.id !== id);
  const host = d.host === id ? nextHost(d.seats, id) : d.host;
  let game = d.game;
  if (d.status === 'playing' && game) {
    // Người rời giữa ván: máy chơi thay để ván không bị kẹt.
    game = { ...game, players: game.players.map((p) => (p.id === id ? { ...p, isBot: true, level: 'medium', left: true } : p)) };
  }
  return { ...d, host, seats, game };
}

export function kick(d, by, id) {
  if (d.host !== by) fail('Chỉ chủ bàn mới mời người ra được');
  if (id === by) fail('Không thể tự mời mình ra');
  const left = leaveRoom(d, id);
  const target = d.seats.find((s) => s.id === id);
  return { ...left, kicked: target && !target.isBot ? [...d.kicked, id] : d.kicked };
}

export function addBot(d, by, level = 'medium') {
  if (d.host !== by) fail('Chỉ chủ bàn mới thêm máy được');
  if (d.status === 'playing') fail('Bàn đang chơi');
  if (d.seats.length >= d.max) fail('Bàn đã đủ người');
  const used = new Set(d.seats.filter((s) => s.isBot).map((s) => s.name));
  const face = BOT_FACES.find((f) => !used.has(f.name)) || BOT_FACES[0];
  const id = `bot-${Math.random().toString(36).slice(2, 8)}`;
  return { ...d, seats: [...d.seats, { id, name: face.name, isBot: true, level, color: face.color }] };
}

export function startGame(d, by, rand = Math.random) {
  if (d.host !== by) fail('Chỉ chủ bàn mới bắt đầu được');
  if (d.status === 'playing') fail('Ván đã bắt đầu');
  if (d.seats.length < 2) fail('Cần ít nhất 2 người');
  let hc = 0;
  const seats = d.seats.map((s) => (s.isBot
    ? { id: s.id, name: `${s.name} · ${BOT_LEVELS[s.level].label}`, short: s.name, isBot: true, level: s.level, color: s.color }
    : { id: s.id, name: s.name, short: s.name, isBot: false, color: HUMAN_COLORS[hc++ % HUMAN_COLORS.length] }));
  const g = newGame(seats, rand);
  g.players.forEach((p, i) => { p.elo = d.seats[i].elo ?? null; });
  return { ...d, status: 'playing', game: { ...g, seq: 0 }, gameNo: (d.gameNo || 0) + 1 };
}

// Áp nước đi lên trạng thái mới nhất của bàn. Trả null nếu nước đi đã cũ.
export function applyMove(d, action, seq) {
  if (d.status !== 'playing' || !d.game || d.game.seq !== seq) return null;
  const g = apply(d.game, action);
  return { ...d, status: g.over ? 'over' : 'playing', game: { ...g, seq: seq + 1 } };
}

export function addChat(d, me, text) {
  const t = String(text || '').trim().slice(0, 140);
  if (!t) return null;
  return { ...d, chat: [...d.chat, { id: me.id, name: me.name, text: t, at: Date.now() }].slice(-40) };
}
