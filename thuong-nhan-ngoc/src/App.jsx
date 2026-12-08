import { useCallback, useEffect, useState } from 'react';
import { newGame, ranking } from './game/engine.js';
import { BOT_LEVELS } from './game/bot.js';
import { BOT_FACES } from './net/room.js';
import { loadProfile, saveProfile, eloDelta } from './game/elo.js';
import Game from './ui/Game.jsx';
import { MainScreen, BotSetup, ResultScreen } from './ui/Screens.jsx';
import Online from './ui/Online.jsx';

const BOTS = BOT_FACES;

// Link mời dạng ?ban=AB2C
const invite = (() => {
  const c = new URLSearchParams(location.search).get('ban');
  if (c) {
    const u = new URL(location.href);
    u.searchParams.delete('ban');
    history.replaceState(null, '', u);
  }
  return c;
})();

// Giao diện chạy theo bề ngang thật của màn hình (tối đa 480px), lề hai bên 16px.
// Chỉ khi màn hình thấp hơn mức bàn chơi cần thì mới thu nhỏ cả khung, vẫn giữ kín bề ngang.
const MAX_W = 480;
function useViewport(minH) {
  const calc = () => {
    const vw = Math.min(document.documentElement.clientWidth || window.innerWidth, MAX_W);
    const vh = window.innerHeight;
    const scale = Math.min(1, vh / minH);
    return { scale, w: vw / scale, h: vh / scale };
  };
  const [box, setBox] = useState(calc);
  useEffect(() => {
    const on = () => setBox(calc());
    on();
    window.addEventListener('resize', on);
    window.visualViewport?.addEventListener('resize', on);
    return () => {
      window.removeEventListener('resize', on);
      window.visualViewport?.removeEventListener('resize', on);
    };
  }, [minH]); // eslint-disable-line react-hooks/exhaustive-deps
  return box;
}

export default function App() {
  const [screen, setScreen] = useState(invite ? 'online' : 'main');
  const [mode, setMode] = useState('bot');
  const [profile, setProfile] = useState(loadProfile);
  const [setup, setSetup] = useState(null);
  const [game, setGame] = useState(null);
  const [result, setResult] = useState(null);
  const [gameId, setGameId] = useState(0);
  const [players, setPlayers] = useState(0); // số người trong ván online đang chơi
  const minH = (screen === 'game' && setup && setup.players > 2) || (screen === 'online' && players > 2) ? 800 : 700;
  const { scale, w, h } = useViewport(minH);

  const start = (cfg) => {
    const lv = BOT_LEVELS[cfg.level];
    const seats = [
      { id: 'me', name: 'Bạn', short: 'Bạn', isBot: false },
      ...BOTS.slice(0, cfg.players - 1).map((b, i) => ({ id: `bot${i}`, name: `${b.name} · ${lv.label}`, short: b.name, isBot: true, level: cfg.level, color: b.color })),
    ];
    setSetup(cfg);
    setMode('bot');
    setGame(newGame(seats));
    setGameId((x) => x + 1);
    setScreen('game');
  };

  const finish = useCallback((g, { quit = false, meIdx = 0 } = {}) => {
    const rows = quit
      ? [...g.players.map((_, i) => i).filter((i) => i !== meIdx).map((i, k) => ({ i, place: k })), { i: meIdx, place: g.players.length - 1 }]
      : g.ranking;
    const game = quit ? { ...g, ranking: rows.sort((a, b) => a.place - b.place).map((r) => ({ ...r })) } : g;
    const me = rows.find((r) => r.i === meIdx);
    const eloOf = (p) => (typeof p.elo === 'number' ? p.elo : BOT_LEVELS[p.level]?.elo ?? 1000);
    const opps = rows.filter((r) => r.i !== meIdx).map((r) => ({ elo: eloOf(g.players[r.i]), place: r.place }));
    const p = loadProfile();
    const delta = eloDelta(p.elo, me.place, opps);
    const next = { ...p, elo: Math.max(0, p.elo + delta), games: p.games + 1, wins: p.wins + (!quit && me.place === 0 ? 1 : 0) };
    saveProfile(next);
    setProfile(next);
    setResult({ game, delta, eloAfter: next.elo, quit, meIdx });
    setScreen('result');
  }, []);

  return (
    <div className="viewport">
      <main className="stage" style={{ width: w, height: h, transform: `scale(${scale})` }}>
        {screen === 'main' && <MainScreen profile={profile} onBot={() => setScreen('setup')} onOnline={() => setScreen('online')} />}
        {screen === 'setup' && <BotSetup onBack={() => setScreen('main')} onStart={start} />}
        {screen === 'online' && (
          <Online profile={profile} invite={invite} onPlayers={setPlayers}
            onName={(name) => { const next = { ...loadProfile(), name }; saveProfile(next); setProfile(next); }}
            onHome={() => setScreen('main')}
            onFinish={(g, opts) => { setMode('online'); finish({ ...g, ranking: g.ranking || ranking(g) }, opts); }} />
        )}
        {screen === 'game' && game && (
          <Game key={gameId} initial={game} turnTime={setup.time}
            onExit={(g) => finish({ ...g, ranking: ranking(g) }, { quit: true })}
            onFinish={(g) => finish(g)} />
        )}
        {screen === 'result' && result && <ResultScreen result={result} online={mode === 'online'} onAgain={() => (mode === 'online' ? setScreen('online') : start(setup))} onHome={() => setScreen('main')} />}
      </main>
    </div>
  );
}
