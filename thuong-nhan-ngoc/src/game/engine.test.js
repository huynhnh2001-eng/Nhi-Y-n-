import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, apply, takeError, points, tokenCount, timeoutAction, MAX_TOKENS } from './engine.js';
import { botAction } from './bot.js';
import { ALL } from './cards.js';
import { eloDelta } from './elo.js';

function seeded(seed) {
  let x = seed;
  return () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; };
}

const seats = (n, level = 'medium') => Array.from({ length: n }, (_, i) => ({ name: `M${i}`, isBot: true, level }));

test('setup follows player count', () => {
  for (const [n, start] of [[2, 4], [3, 5], [4, 7]]) {
    const s = newGame(seats(n));
    assert.equal(s.nobles.length, n + 1);
    assert.equal(s.bank.w, start);
    assert.equal(s.bank.o, 5);
    s.board.forEach((row) => assert.equal(row.length, 4));
  }
});

test('take rules', () => {
  const s = newGame(seats(2));
  assert.equal(takeError(s, ['w', 'u', 'g']), null);
  assert.equal(takeError(s, ['w', 'w']), null);
  assert.ok(takeError(s, ['w', 'u']));
  assert.ok(takeError(s, ['o']));
  s.bank.w = 3;
  assert.ok(takeError(s, ['w', 'w']));
});

test('bots finish games with consistent tokens', () => {
  for (let g = 0; g < 120; g += 1) {
    const n = 2 + (g % 3);
    const level = ['easy', 'medium', 'hard'][g % 3];
    const rand = seeded(g + 1);
    let s = newGame(seats(n, level), rand);
    const totalStart = ALL.reduce((a, c) => a + s.bank[c], 0);
    let steps = 0;
    while (!s.over && steps < 2000) {
      s = apply(s, botAction(s, rand));
      steps += 1;
      const held = s.players.reduce((a, p) => a + tokenCount(p), 0);
      assert.equal(held + ALL.reduce((a, c) => a + s.bank[c], 0), totalStart);
      if (s.phase === 'play') s.players.forEach((p) => assert.ok(tokenCount(p) <= MAX_TOKENS));
    }
    assert.ok(s.over, `game ${g} did not end`);
    assert.ok(points(s.players[s.ranking[0].i]) >= 15);
  }
});

test('timeout action is always legal', () => {
  const rand = seeded(7);
  let s = newGame(seats(3), rand);
  for (let i = 0; i < 300 && !s.over; i += 1) s = apply(s, timeoutAction(s));
  assert.ok(true);
});

test('elo moves the right way', () => {
  assert.ok(eloDelta(1000, 0, [{ elo: 1150, place: 1 }]) > 0);
  assert.ok(eloDelta(1000, 1, [{ elo: 900, place: 0 }]) < 0);
});
