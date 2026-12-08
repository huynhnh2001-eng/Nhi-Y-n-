import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BOT_LEVELS } from '../game/bot.js';
import { getBackend, clientId, idStore } from '../net/backend.js';
import { newRoom, joinRoom, leaveRoom, kick, addBot, startGame, applyMove, addChat, normCode, showCode } from '../net/room.js';
import { BotIcon } from './Art.jsx';
import { Back, Chip } from './Screens.jsx';
import Game from './Game.jsx';

const SAVED = 'tnn-room';
const saveCode = (c) => { try { c ? idStore().setItem(SAVED, c) : idStore().removeItem(SAVED); } catch {} };
const savedCode = () => { try { return idStore().getItem(SAVED); } catch { return null; } };

export default function Online({ profile, invite, onName, onHome, onFinish, onPlayers }) {
  const [backend, setBackend] = useState(undefined);
  const [code, setCode] = useState(null);
  const [row, setRow] = useState(null);
  const [people, setPeople] = useState([]);
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const [inGame, setInGame] = useState(false);
  const [name, setName] = useState(profile.name === 'Bạn' ? '' : profile.name);
  const [joinInput, setJoinInput] = useState(invite || '');
  const [max, setMax] = useState(4);
  const [time, setTime] = useState(60);
  const myId = useMemo(clientId, []);
  const me = { id: myId, name: (name.trim() || profile.name).slice(0, 16), elo: profile.elo };

  const take = useCallback((r) => setRow((cur) => (!cur || cur.code !== r.code || r.version > cur.version ? r : cur)), []);

  useEffect(() => { getBackend().then(setBackend).catch(() => setBackend(null)); }, []);

  const run = async (job) => {
    setBusy(true);
    setErr(null);
    try { return await job(); } catch (e) { setErr(e.message); return null; } finally { setBusy(false); }
  };

  const enter = (c, who = me) => run(async () => {
    const r = await backend.update(c, (d) => joinRoom(d, who));
    saveCode(c);
    setRow(r);
    setCode(c);
  });

  // Vào lại bàn cũ, hoặc bàn được mời qua link.
  const tried = useRef(false);
  useEffect(() => {
    if (!backend || tried.current) return;
    tried.current = true;
    const c = normCode(invite) || savedCode();
    if (c && (profile.name !== 'Bạn' || !invite)) enter(c, { id: myId, name: profile.name, elo: profile.elo }).then(() => {});
  }, [backend]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!backend || !code) return undefined;
    return backend.open(code, myId, { onRow: take, onPeople: setPeople });
  }, [backend, code, myId, take]);

  const d = row?.data;
  const act = (fn) => run(async () => take(await backend.update(code, fn)));
  const quitRoom = () => {
    if (code) backend.update(code, (x) => leaveRoom(x, myId)).catch(() => {});
    saveCode(null);
    setCode(null);
    setRow(null);
  };

  // Bị mời ra / bàn không còn mình.
  useEffect(() => {
    if (!d || inGame) return;
    const inSeats = d.seats.some((s) => s.id === myId);
    const inPlay = d.status === 'playing' && d.game.players.some((p) => p.id === myId && !p.isBot);
    if (!inSeats && !inPlay) {
      setErr(d.kicked.includes(myId) ? 'Chủ bàn đã mời bạn ra khỏi bàn' : 'Bạn không còn ở trong bàn này');
      saveCode(null);
      setCode(null);
      setRow(null);
    }
  }, [d, inGame, myId]);

  const saveName = () => { if (name.trim() && name.trim() !== profile.name) onName(name.trim().slice(0, 16)); };

  // ---------- Trong ván ----------
  const meIdx = d?.game ? d.game.players.findIndex((p) => p.id === myId) : -1;
  const playing = d && meIdx >= 0 && !d.game.players[meIdx].isBot && (d.status === 'playing' || inGame);
  useEffect(() => { if (playing && d.status === 'playing') setInGame(true); }, [playing, d?.status]);
  useEffect(() => { onPlayers?.(playing ? d.game.players.length : 0); }, [playing, d?.game?.players.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (playing) {
    const g = d.game;
    const ctrl = g.players.find((p) => !p.isBot && people.includes(p.id))?.id ?? d.host;
    const online = {
      code,
      meIdx,
      isController: ctrl === myId,
      chat: d.chat,
      myId,
      async send(action, seq) {
        const r = await backend.update(code, (x) => applyMove(x, action, seq));
        take(r);
        return r.data.game;
      },
      sendChat: (text) => backend.update(code, (x) => addChat(x, me, text)).then(take).catch(() => {}),
    };
    return (
      <Game key={`${code}-${d.gameNo}`} initial={g} remote={g} online={online} turnTime={d.time}
        onExit={(gs) => { quitRoom(); setInGame(false); onFinish(gs, { quit: true, meIdx }); }}
        onFinish={(gs) => { setInGame(false); onFinish(gs, { meIdx }); }} />
    );
  }

  // ---------- Phòng chờ ----------
  if (d) {
    const isHost = d.host === myId;
    const share = async () => {
      const url = `${location.origin}/?ban=${code}`;
      try {
        if (navigator.share) await navigator.share({ title: 'Vào bàn chơi ngọc', text: `Vào bàn ${showCode(code)} chơi với mình nhé`, url });
        else { await navigator.clipboard.writeText(url); setErr('Đã chép link mời'); }
      } catch {}
    };
    return (
      <div className="screen" style={{ padding: '12px 16px 24px', gap: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Back onClick={() => { quitRoom(); onHome(); }} />
          <h1 className="serif" style={{ margin: 0, fontSize: 24 }}>Bàn {showCode(code)}</h1>
        </div>
        <div style={{ borderRadius: 16, background: 'var(--panel)', border: '0.5px solid var(--line)', padding: 18, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 12, color: 'var(--muted)' }}>Mã bàn · {d.time}s mỗi lượt</div>
            <div className="serif" style={{ fontSize: 34, fontWeight: 800, letterSpacing: 2, color: 'var(--gold)' }}>{showCode(code)}</div>
          </div>
          <button className="btn btn-ghost" style={{ padding: '0 16px', height: 44 }} onClick={share}>Mời bạn</button>
        </div>
        <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span style={{ fontSize: 13, color: 'var(--muted)' }}>Người chơi {d.seats.length}/{d.max}</span>
          {d.seats.map((s) => {
            const mine = s.id === myId;
            const away = !s.isBot && !mine && people.length > 0 && !people.includes(s.id);
            return (
              <div key={s.id} style={{ minHeight: 56, borderRadius: 12, border: `0.5px solid ${mine ? 'var(--gold)' : 'var(--line)'}`, background: 'var(--panel)', display: 'flex', alignItems: 'center', gap: 12, padding: '0 8px 0 14px' }}>
                <span style={{ width: 28, height: 28, flex: 'none', borderRadius: '50%', background: s.isBot ? s.color : mine ? 'var(--gold)' : '#F2A65A', color: '#0F1424', fontSize: 12, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {s.isBot ? <BotIcon size={16} /> : s.name[0]?.toUpperCase()}
                </span>
                <span style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                  <span style={{ fontSize: 15, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.name}{mine ? ' (bạn)' : ''}</span>
                  <span style={{ flex: 'none', fontSize: 12, color: s.id === d.host ? 'var(--gold)' : 'var(--muted)' }}>
                    {s.isBot ? `Máy ${BOT_LEVELS[s.level].label}` : s.id === d.host ? 'Chủ bàn' : away ? 'Mất kết nối' : `Elo ${s.elo}`}
                  </span>
                </span>
                {isHost && !mine && <button className="btn btn-ghost" style={{ height: 36, padding: '0 12px', fontSize: 13 }} disabled={busy} onClick={() => act((x) => kick(x, myId, s.id))}>Mời ra</button>}
              </div>
            );
          })}
          {isHost && d.seats.length < d.max && (
            <button className="btn btn-ghost" style={{ height: 48, borderStyle: 'dashed' }} disabled={busy} onClick={() => act((x) => addBot(x, myId))}>+ Thêm máy</button>
          )}
          {!isHost && d.seats.length < d.max && <span style={{ fontSize: 13, color: 'var(--dim)', textAlign: 'center' }}>Đang chờ thêm người…</span>}
        </section>
        {err && <span role="status" style={{ fontSize: 13, color: 'var(--gold)', textAlign: 'center' }}>{err}</span>}
        <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {isHost
            ? <button className={`btn ${d.seats.length >= 2 ? 'btn-primary' : 'btn-off'}`} style={{ height: 56, fontSize: 16 }} disabled={busy || d.seats.length < 2}
                onClick={() => act((x) => startGame(x, myId))}>{d.status === 'over' ? 'Bắt đầu ván mới' : 'Bắt đầu ván'}</button>
            : <button className="btn btn-off" style={{ height: 56, fontSize: 16 }} disabled>Chờ chủ bàn bắt đầu…</button>}
          <button className="btn btn-ghost" onClick={() => { quitRoom(); onHome(); }}>Rời bàn</button>
        </div>
      </div>
    );
  }

  // ---------- Tạo / vào bàn ----------
  const off = backend === null;
  const ready = backend && !busy && name.trim().length > 0;
  const joinCode = normCode(joinInput);
  const field = { height: 52, borderRadius: 14, border: '0.5px solid var(--line)', background: 'var(--bg)', color: 'var(--text)', padding: '0 14px', fontSize: 15, fontFamily: 'inherit', userSelect: 'text', minWidth: 0 };
  return (
    <div className="screen" style={{ padding: '12px 16px 24px', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Back onClick={onHome} />
        <h1 className="serif" style={{ margin: 0, fontSize: 24 }}>Chơi online</h1>
      </div>
      {off && (
        <div style={{ borderRadius: 12, background: '#2A2615', border: '0.5px solid var(--gold)', padding: 12, fontSize: 13, lineHeight: 1.5, color: '#E9D9AE' }}>
          Máy chủ online chưa được bật. Chơi với máy trong lúc chờ nhé.
        </div>
      )}
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Tên hiển thị</span>
        <input value={name} onChange={(e) => setName(e.target.value)} onBlur={saveName} maxLength={16} placeholder="Ví dụ: Yến" aria-label="Tên hiển thị" style={field} />
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Vào bàn của bạn bè</span>
        <div style={{ display: 'flex', gap: 8 }}>
          <input value={joinInput} onChange={(e) => setJoinInput(e.target.value)} placeholder="NGQ-····" aria-label="Nhập mã bàn" autoCapitalize="characters"
            style={{ ...field, flex: 1, letterSpacing: 1 }} />
          <button className={`btn ${ready && joinCode ? 'btn-primary' : 'btn-off'}`} style={{ padding: '0 18px' }} disabled={!ready || !joinCode}
            onClick={() => { saveName(); enter(joinCode); }}>Vào bàn</button>
        </div>
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Hoặc tạo bàn mới · tối đa</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {[2, 3, 4].map((n) => <Chip key={n} on={max === n} onClick={() => setMax(n)}>{n} người</Chip>)}
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {[30, 60, 90].map((t) => <Chip key={t} on={time === t} onClick={() => setTime(t)}>{t}s</Chip>)}
        </div>
      </section>
      {err && <span role="status" style={{ fontSize: 13, color: 'var(--gold)', textAlign: 'center' }}>{err}</span>}
      <button className={`btn ${ready ? 'btn-primary' : 'btn-off'}`} style={{ marginTop: 'auto', height: 56, fontSize: 16 }} disabled={!ready}
        onClick={() => { saveName(); run(async () => { const r = await backend.create(newRoom(me, { max, time })); saveCode(r.code); setRow(r); setCode(r.code); }); }}>
        {backend === undefined ? 'Đang kết nối…' : 'Tạo bàn'}
      </button>
    </div>
  );
}
