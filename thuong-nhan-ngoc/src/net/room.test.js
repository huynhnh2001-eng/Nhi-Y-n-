import test from 'node:test';
import assert from 'node:assert/strict';
import { newRoom, joinRoom, leaveRoom, kick, addBot, startGame, applyMove, addChat, normCode } from './room.js';
import { botAction } from '../game/bot.js';

const A = { id: 'a', name: 'An', elo: 0 };
const B = { id: 'b', name: 'Bình', elo: 1200 };
const C = { id: 'c', name: 'Chi', elo: 900 };

test('codes', () => {
  assert.equal(normCode('ngq-ab2c'), 'AB2C');
  assert.equal(normCode('AB2C'), 'AB2C');
  assert.equal(normCode('abc'), null);
});

test('join, kick, capacity', () => {
  let d = newRoom(A, { max: 2 });
  d = joinRoom(d, B);
  assert.equal(d.seats.length, 2);
  assert.throws(() => joinRoom(d, C), /đủ người/);
  assert.throws(() => kick(d, 'b', 'a'), /chủ bàn/);
  d = kick(d, 'a', 'b');
  assert.equal(d.seats.length, 1);
  assert.throws(() => joinRoom(d, B), /mời bạn ra/);
});

test('host leaves → next human becomes host', () => {
  let d = joinRoom(addBot(newRoom(A), 'a'), B);
  d = leaveRoom(d, 'a');
  assert.equal(d.host, 'b');
});

test('full online game with stale moves rejected', () => {
  let d = joinRoom(addBot(joinRoom(newRoom(A), B), 'a', 'easy'), C);
  d = startGame(d, 'a');
  assert.equal(d.game.players.length, 4);
  assert.equal(d.game.players[1].elo, 1200);
  assert.throws(() => joinRoom(d, { id: 'z', name: 'Z', elo: 0 }), /đang chơi/);
  assert.equal(joinRoom(d, B), d);
  d = leaveRoom(d, 'c'); // Chi rời → máy chơi thay
  assert.ok(d.game.players[3].isBot);
  let guard = 0;
  while (d.status === 'playing' && guard++ < 2000) {
    const seq = d.game.seq;
    const next = applyMove(d, botAction(d.game), seq);
    assert.equal(applyMove(next, { type: 'pass' }, seq), null); // nước cũ
    d = next;
  }
  assert.equal(d.status, 'over');
  assert.ok(addChat(d, A, 'gg').chat.length === 1);
});
