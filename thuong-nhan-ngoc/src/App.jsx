import { useCallback, useEffect, useState } from 'react';
import { newGame, ranking } from './game/engine.js';
import { BOT_LEVELS } from './game/bot.js';
import { loadProfile, saveProfile, eloDelta } from './game/elo.js';
import Game from './ui/Game.jsx';
import { MainScreen, BotSetup, OnlineScreen, ResultScreen } from './ui/Screens.jsx';

const BOTS = [
  { name: 'Máy Lam', color: '#8FB4F5' },
  { name: 'Máy Lục', color: '#6FD6A3' },
  { name: 'Máy Tím', color: '#B48CF0' },
];

// Khung 390×844 luôn vừa màn hình, không cuộn.
function useScale() {
  const calc = () => Math.min(window.innerWidth / 390, window.innerHeight / 844);
  const [scale, setScale] = useState(calc);
  useEffect(() => {
    const on = () => setScale(calc());
    window.addEventListener('resize', on);
    return () => window.removeEventListener('resize', on);
  }, []);
  return scale;
}

export default function App() {
  const scale = useScale();
  const [screen, setScreen] = useState('main');
  const [profile, setProfile] = useState(loadProfile);
  const [setup, setSetup] = useState(null);
  const [game, setGame] = useState(null);
  const [result, setResult] = useState(null);
  const [gameId, setGameId] = useState(0);

  const start = (cfg) => {
    const lv = BOT_LEVELS[cfg.level];
    const seats = [
      { id: 'me', name: 'Bạn', short: 'Bạn', isBot: false },
      ...BOTS.slice(0, cfg.players - 1).map((b, i) => ({ id: `bot${i}`, name: `${b.name} · ${lv.label}`, short: b.name, isBot: true, level: cfg.level, color: b.color })),
    ];
    setSetup(cfg);
    setGame(newGame(seats));
    setGameId((x) => x + 1);
    setScreen('game');
  };

  const finish = useCallback((g, quit = false) => {
    const rows = quit
      ? [...g.players.map((_, i) => i).filter((i) => i !== 0).map((i, k) => ({ i, place: k })), { i: 0, place: g.players.length - 1 }]
      : g.ranking;
    const game = quit ? { ...g, ranking: rows.sort((a, b) => a.place - b.place).map((r) => ({ ...r })) } : g;
    const me = rows.find((r) => r.i === 0);
    const opps = rows.filter((r) => r.i !== 0).map((r) => ({ elo: BOT_LEVELS[g.players[r.i].level].elo, place: r.place }));
    const p = loadProfile();
    const delta = eloDelta(p.elo, me.place, opps);
    const next = { ...p, elo: Math.max(100, p.elo + delta), games: p.games + 1, wins: p.wins + (!quit && me.place === 0 ? 1 : 0) };
    saveProfile(next);
    setProfile(next);
    setResult({ game, delta, eloAfter: next.elo, quit });
    setScreen('result');
  }, []);

  return (
    <div className="viewport">
      <main className="stage" style={{ transform: `scale(${scale})` }}>
        {screen === 'main' && <MainScreen profile={profile} onBot={() => setScreen('setup')} onOnline={() => setScreen('online')} />}
        {screen === 'setup' && <BotSetup onBack={() => setScreen('main')} onStart={start} />}
        {screen === 'online' && <OnlineScreen onBack={() => setScreen('main')} />}
        {screen === 'game' && game && (
          <Game key={gameId} initial={game} turnTime={setup.time}
            onExit={(g) => finish({ ...g, ranking: ranking(g) }, true)}
            onFinish={(g) => finish(g)} />
        )}
        {screen === 'result' && result && <ResultScreen result={result} onAgain={() => start(setup)} onHome={() => setScreen('main')} />}
      </main>
    </div>
  );
}
