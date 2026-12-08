import { useEffect, useMemo, useRef, useState } from 'react';
import { COLORS, ALL, GEM_INFO } from '../game/cards.js';
import {
  apply, bonus, canBuy, shortBy, points, tokenCount, takeError, timeoutAction, availableColors, MAX_TOKENS, MAX_RESERVED,
} from '../game/engine.js';
import { botAction } from '../game/bot.js';
import { Gem, NobleFace, CardArt, BotIcon, DiamondOutline } from './Art.jsx';

const BOT_DELAY = 950;
const GRACE = 5; // giây chờ thêm trước khi tự đi thay người chơi online mất kết nối

// online: null khi chơi với máy; khi chơi online gồm { code, meIdx, isController, chat, myId, send, sendChat }
export default function Game({ initial, remote, online, turnTime, onExit, onFinish }) {
  const ME = online ? online.meIdx : 0;
  const [s, setS] = useState(() => ({ seq: 0, ...initial }));
  const [sel, setSel] = useState([]); // ngọc đang chọn
  const [pick, setPick] = useState(null); // thẻ đang chọn: {from, tier, idx}
  const [sheet, setSheet] = useState(null); // 'exit' | 'reserved' | 'log' | 'return'
  const [ret, setRet] = useState({});
  const [toast, setToast] = useState(null);
  const [log, setLog] = useState([]);
  const [sec, setSec] = useState(turnTime);
  const [chatText, setChatText] = useState('');
  const toastTimer = useRef(null);
  const finished = useRef(false);
  const seen = useRef({ seq: s.seq, round: s.round, chat: online ? online.chat.length : 0 });

  const me = s.players[ME];
  const myTurn = s.turn === ME && !s.over;
  const turnKey = `${s.round}-${s.turn}-${s.phase}`;

  const say = (text) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  };

  const commit = (action) => {
    let next;
    try {
      next = { ...apply(s, action), seq: s.seq + 1 };
    } catch (e) {
      say(e.message);
      return null;
    }
    const before = s;
    setS(next);
    setSel([]);
    setPick(null);
    if (online) {
      online.send(action, before.seq)
        .then((g) => setS((cur) => (g && g.seq >= cur.seq ? g : cur)))
        .catch((e) => { setS((cur) => (cur === next ? before : cur)); say(e.message); });
    }
    return next;
  };

  // Trạng thái mới từ máy chủ
  useEffect(() => {
    if (remote) setS((cur) => (remote.seq >= cur.seq ? remote : cur));
  }, [remote]);

  // Nhật ký + thông báo khi có nước đi mới (của mình, của máy hay của người khác)
  useEffect(() => {
    if (s.seq <= seen.current.seq) return;
    const round = seen.current.round;
    seen.current = { ...seen.current, seq: s.seq, round: s.round };
    const a = s.lastAction;
    if (!a) return;
    const parts = [a.text, a.noble].filter(Boolean);
    setLog((l) => [...parts.map((t) => `V${round} · ${t}`), ...l].slice(0, 40));
    if (a.noble) say(a.noble);
    else if (a.who !== ME) say(a.text);
  }, [s]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tin nhắn mới
  useEffect(() => {
    if (!online) return;
    const fresh = online.chat.slice(seen.current.chat);
    seen.current.chat = online.chat.length;
    const other = fresh.filter((m) => m.id !== online.myId).pop();
    if (other && sheet !== 'chat') say(`${other.name}: ${other.text}`);
  }, [online?.chat.length]); // eslint-disable-line react-hooks/exhaustive-deps

  // Lượt của máy (khi online, chỉ một người trong bàn chạy máy)
  const botTurn = !s.over && s.players[s.turn].isBot;
  const runsBots = !online || online.isController;
  useEffect(() => {
    if (!botTurn || !runsBots) return undefined;
    const t = setTimeout(() => commit(botAction(s)), s.phase === 'return' ? 300 : BOT_DELAY);
    return () => clearTimeout(t);
  }, [s, botTurn, runsBots]); // eslint-disable-line react-hooks/exhaustive-deps

  // Bắt buộc trả ngọc khi quá 10 viên
  useEffect(() => {
    if (myTurn && s.phase === 'return') { setRet({}); setSheet('return'); }
  }, [myTurn, s.phase]);

  // Đồng hồ lượt của bạn
  useEffect(() => { setSec(turnTime); }, [turnKey, turnTime]);
  useEffect(() => {
    if (s.over || botTurn) return undefined;
    const t = setInterval(() => setSec((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, [turnKey, s.over, botTurn]);
  useEffect(() => {
    if (s.over || botTurn) return;
    if (myTurn && sec <= 0) {
      setSheet(null);
      const next = commit(timeoutAction(s));
      if (next) say('Hết giờ · hệ thống tự đi thay bạn');
    } else if (!myTurn && online?.isController && sec <= -GRACE) {
      commit(timeoutAction(s));
    }
  }, [sec]); // eslint-disable-line react-hooks/exhaustive-deps

  // Hết ván
  useEffect(() => {
    if (s.over && !finished.current) {
      finished.current = true;
      setTimeout(() => onFinish(s), 900);
    }
  }, [s, onFinish]);

  const myBonus = bonus(me);
  const turnName = s.turn === ME ? 'bạn' : s.players[s.turn].short;

  // ---------- Thao tác ----------
  const tapBank = (c) => {
    if (!myTurn || s.phase !== 'play') return;
    if (c === 'o') return say('Vàng chỉ nhận được khi giữ chỗ một thẻ');
    setPick(null);
    if (s.bank[c] - sel.filter((x) => x === c).length <= 0) return say('Kho đã hết màu này');
    if (sel.includes(c)) {
      if (sel.length === 1 && s.bank[c] >= 4) return setSel([c, c]);
      return setSel(sel.filter((x) => x !== c));
    }
    const same = sel.length === 2 && sel[0] === sel[1];
    if (same || sel.length >= 3) return say('Đã đủ số ngọc · bấm Lấy ngọc hoặc Bỏ chọn');
    setSel([...sel, c]);
  };
  const tapCard = (ref) => {
    if (!myTurn || s.phase !== 'play') return;
    setSel([]);
    const same = pick && pick.from === ref.from && pick.tier === ref.tier && pick.idx === ref.idx;
    setPick(same ? null : ref);
  };

  const pickedCard = pick
    ? pick.from === 'reserved' ? me.reserved[pick.idx]
      : pick.from === 'deck' ? null : s.board[pick.tier - 1][pick.idx]
    : null;

  const takeErr = sel.length ? takeError(s, sel) : 'none';
  const sameTwo = sel.length === 2 && sel[0] === sel[1];

  // ---------- Hiển thị ----------
  const seats = useMemo(() => {
    const opps = s.players.map((p, i) => ({ p, i })).filter((x) => x.i !== ME);
    return [...opps, { p: me, i: ME }];
  }, [s, me]);

  const reservedReady = me.reserved.map((c) => canBuy(me, c));

  return (
    <div className="screen" style={{ gap: 12, padding: '12px 16px' }}>
      {/* Thanh trên */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <button className="icon-btn" aria-label="Thoát ván" onClick={() => setSheet('exit')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><polyline points="16 17 21 12 16 7" /><line x1="21" y1="12" x2="9" y2="12" /></svg>
        </button>
        <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span style={{ fontSize: 14, fontWeight: 700, color: myTurn ? 'var(--green)' : '#C9D0E0', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {s.finalRound ? 'Vòng cuối' : `Vòng ${s.round}`} · Lượt của {turnName}
          </span>
          <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--dim)' }}>{online ? `Online · NGQ-${online.code}` : 'Chơi với máy'} · {s.players.length} người</span>
        </div>
        <button className="icon-btn" aria-label="Nhật ký ván" onClick={() => setSheet('log')}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true"><line x1="8" y1="6" x2="20" y2="6" /><line x1="8" y1="12" x2="20" y2="12" /><line x1="8" y1="18" x2="20" y2="18" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
        </button>
        <button className="icon-btn" aria-label="Chat trong bàn" onClick={() => (online ? setSheet('chat') : say('Chat có trong chế độ chơi online'))}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" /><line x1="9" y1="12" x2="9.01" y2="12" /><line x1="12.5" y1="12" x2="12.51" y2="12" /><line x1="16" y1="12" x2="16.01" y2="12" /></svg>
        </button>
      </div>

      {/* Quý tộc */}
      <div style={{ display: 'flex', justifyContent: 'center', gap: { 3: 40, 4: 20, 5: 8 }[s.nobles.length] ?? 16, minHeight: 44 }}>
        {s.nobles.map((n) => (
          <div key={n.id} title={n.name} aria-label={`${n.name}: ${Object.entries(n.req).map(([c, v]) => `${v} ${GEM_INFO[c].name}`).join(', ')}`}
            style={{ position: 'relative', width: 62, height: 44, borderRadius: 8, background: '#E9DFC6', border: '0.5px solid #B89B5E', overflow: 'hidden' }}>
            <div style={{ position: 'absolute', right: 0, top: 0 }}><NobleFace look={n.look} size={44} /></div>
            <span className="serif" style={{ position: 'absolute', right: 3, top: -2, fontSize: 15, fontWeight: 800, color: '#fff', WebkitTextStroke: '0.8px #1B1F2B', textShadow: '0 1px 2px rgba(0,0,0,0.6)' }}>3</span>
            <div style={{ position: 'absolute', left: 2, top: 2, bottom: 2, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', gap: 2 }}>
              {Object.entries(n.req).map(([c, v]) => (
                <span key={c} style={{ width: 12, height: 12, borderRadius: 2, background: GEM_INFO[c].card, color: GEM_INFO[c].cardInk, fontSize: 9, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 0 0.5px rgba(0,0,0,0.25)', opacity: myBonus[c] >= v ? 0.45 : 1 }}>{v}</span>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* Thẻ */}
      <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
        {[3, 2, 1].map((tier) => (
          <div key={tier} style={{ flex: 1, minHeight: 96, maxHeight: 150, display: 'flex', gap: 5 }}>
            <button className="card-btn" aria-label={`Chồng bài cấp ${tier}, còn ${s.decks[tier - 1].length} thẻ, chạm để giữ thẻ úp`}
              onClick={() => s.decks[tier - 1].length && tapCard({ from: 'deck', tier, idx: -1 })}
              style={{ width: 19, height: '100%', padding: 0, borderRadius: 10, background: '#221B3D', border: pick?.from === 'deck' && pick.tier === tier ? '2px solid #fff' : '0.5px dashed #5B4A92', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <span style={{ fontSize: 10, color: 'var(--gold)', letterSpacing: -1 }}>{'★'.repeat(tier)}</span>
              <span style={{ fontSize: 14, fontWeight: 700 }}>{s.decks[tier - 1].length}</span>
            </button>
            {s.board[tier - 1].map((card, idx) => (
              <Card key={card ? card.id : `e${idx}`} card={card} player={me}
                picked={pick?.from === 'board' && pick.tier === tier && pick.idx === idx}
                onTap={() => card && tapCard({ from: 'board', tier, idx })} />
            ))}
          </div>
        ))}
      </div>

      {/* Người chơi */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 6 }}>
        {seats.map(({ p, i }) => (
          <Seat key={p.id} p={p} isMe={i === ME} active={s.turn === i && !s.over}
            span={i === ME && s.players.length === 3}
            reservedReady={i === ME ? reservedReady : null}
            onReserved={() => setSheet('reserved')} />
        ))}
      </div>

      {/* Kho ngọc + đồng hồ */}
      <div style={{ position: 'relative', zIndex: 6, height: 56, borderRadius: 14, background: 'var(--panel2)', border: `0.5px solid ${sel.length ? 'var(--gold)' : 'var(--line)'}`, padding: '0 6px', display: 'flex', alignItems: 'center', gap: 2 }}>
        <TimerRing sec={botTurn ? turnTime : Math.max(0, sec)} max={turnTime} label={myTurn ? 'Lượt bạn' : s.players[s.turn].short} active={myTurn} waiting={botTurn} />
        <div style={{ flex: 1, display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 2 }}>
          {ALL.map((c) => {
            const picked = sel.filter((x) => x === c).length;
            return (
              <button key={c} onClick={() => tapBank(c)} aria-label={`${GEM_INFO[c].name}, kho còn ${s.bank[c]}`}
                style={{ height: 48, width: 46, margin: '0 auto', padding: 0, borderRadius: 10, background: picked ? 'rgba(232,181,74,0.18)' : 'transparent', border: 0, position: 'relative', opacity: s.bank[c] - picked > 0 ? 1 : 0.35 }}>
                <Gem c={c} size={c === 'o' ? 32 : 36} style={{ position: 'absolute', left: '50%', top: '50%', transform: 'translate(-50%, -50%)' }} />
                <span style={{ position: 'absolute', right: 0, bottom: 0, minWidth: 18, height: 18, borderRadius: 9, background: 'var(--bg)', color: '#fff', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', border: '0.5px solid #141413' }}>{s.bank[c] - picked}</span>
                {picked > 0 && <span style={{ position: 'absolute', left: 0, top: 0, minWidth: 20, height: 20, borderRadius: 10, background: 'var(--gold)', color: '#1A1406', fontSize: 11, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>×{picked}</span>}
              </button>
            );
          })}
        </div>
      </div>

      {/* Thanh hành động */}
      <div style={{ position: 'relative', zIndex: 6, height: 84, borderRadius: 14, background: 'var(--panel2)', border: '0.5px solid var(--line)', padding: 10, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: 10 }}>
        {sel.length > 0 && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 24, fontSize: 13, color: '#C9D0E0' }}>
              <span>Lấy</span>
              {sel.map((c, k) => <Gem key={k} c={c} size={22} />)}
              <span style={{ color: takeErr ? 'var(--gold)' : 'var(--green)' }}>
                {sameTwo ? '(2 cùng màu)' : takeErr ? `(${sel.length}/${Math.min(3, availableColors(s).length)} màu)` : `(${sel.length} màu khác nhau)`}
              </span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: 8 }}>
              <button className={`btn ${takeErr ? 'btn-off' : 'btn-primary'}`} style={{ height: 44 }} onClick={() => (takeErr ? say(takeErr) : commit({ type: 'take', colors: sel }))}>Lấy ngọc</button>
              <button className="btn btn-ghost" style={{ height: 44, fontSize: 14 }} onClick={() => setSel([])}>Bỏ chọn</button>
            </div>
          </>
        )}
        {pick && sel.length === 0 && (
          <PickPanel s={s} me={me} pick={pick} card={pickedCard}
            onBuy={() => commit({ type: 'buy', ...pick })}
            onReserve={() => commit({ type: 'reserve', tier: pick.tier, idx: pick.idx })}
            onClear={() => setPick(null)} say={say} />
        )}
        {!pick && sel.length === 0 && (
          <span style={{ textAlign: 'center', fontSize: 13, lineHeight: 1.5, color: 'var(--muted)' }}>
            <b style={{ color: myTurn ? 'var(--green)' : '#C9D0E0' }}>{s.over ? 'Ván đã kết thúc' : myTurn ? 'Lượt của bạn' : `Đang chờ ${s.players[s.turn].short}`}</b>
            {' · '}
            {myTurn ? 'chạm ngọc để lấy, chạm thẻ để mua hoặc giữ chỗ' : s.lastAction ? s.lastAction.text : 'đang suy nghĩ'}
          </span>
        )}
      </div>

      {sel.length > 0 && <div onClick={() => setSel([])} style={{ position: 'absolute', inset: 0, zIndex: 5, background: 'rgba(0,0,0,0.5)' }} />}

      {toast && (
        <div role="status" className="toast" style={{ position: 'absolute', left: 24, right: 24, top: 64, zIndex: 30, borderRadius: 14, background: 'var(--text)', color: 'var(--bg)', padding: '12px 14px', fontSize: 14, fontWeight: 600, textAlign: 'center', boxShadow: '0 8px 24px rgba(0,0,0,0.4)' }}>{toast}</div>
      )}

      {sheet === 'exit' && (
        <Modal onClose={() => setSheet(null)} center>
          <h2 style={{ margin: 0, fontSize: 20 }}>Rời ván đang chơi?</h2>
          <p style={{ margin: 0, fontSize: 14, lineHeight: 1.5, color: '#C9D0E0' }}>{online ? 'Máy sẽ chơi thay bạn tới hết ván. Bạn bị tính về cuối bảng, Elo bị trừ như thua.' : 'Ván với máy sẽ dừng lại và tính bạn về cuối bảng, Elo bị trừ như thua.'}</p>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-ghost" onClick={() => setSheet(null)}>Ở lại</button>
            <button className="btn btn-danger" onClick={() => onExit(s)}>Rời ván</button>
          </div>
        </Modal>
      )}

      {sheet === 'log' && (
        <Modal onClose={() => setSheet(null)}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Nhật ký ván</h2>
          <div style={{ maxHeight: 360, overflow: 'auto', display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13, color: '#C9D0E0' }}>
            {log.length ? log.map((l, k) => <span key={k}>{l}</span>) : <span>Chưa có nước đi nào.</span>}
          </div>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>Đóng</button>
        </Modal>
      )}

      {sheet === 'chat' && online && (
        <Modal onClose={() => setSheet(null)}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Trò chuyện</h2>
          <div style={{ maxHeight: 280, minHeight: 80, overflow: 'auto', display: 'flex', flexDirection: 'column-reverse', gap: 6, fontSize: 14 }}>
            {online.chat.length ? [...online.chat].reverse().map((m, k) => (
              <span key={k} style={{ alignSelf: m.id === online.myId ? 'flex-end' : 'flex-start', maxWidth: '85%', borderRadius: 12, padding: '6px 10px', background: m.id === online.myId ? '#2A2615' : 'var(--bg)', border: '0.5px solid var(--line)', userSelect: 'text' }}>
                {m.id !== online.myId && <b style={{ color: 'var(--gold)' }}>{m.name}: </b>}{m.text}
              </span>
            )) : <span style={{ color: 'var(--muted)', fontSize: 13 }}>Chưa có tin nhắn. Chào cả bàn một câu nhé.</span>}
          </div>
          <form style={{ display: 'flex', gap: 8 }} onSubmit={(e) => { e.preventDefault(); if (chatText.trim()) { online.sendChat(chatText); setChatText(''); } }}>
            <input value={chatText} onChange={(e) => setChatText(e.target.value)} maxLength={140} placeholder="Nhắn cho cả bàn" aria-label="Tin nhắn"
              style={{ flex: 1, minWidth: 0, height: 48, borderRadius: 12, border: '0.5px solid var(--line)', background: 'var(--bg)', color: 'var(--text)', padding: '0 12px', fontSize: 15, fontFamily: 'inherit', userSelect: 'text' }} />
            <button type="submit" className="btn btn-primary" style={{ height: 48, padding: '0 16px' }}>Gửi</button>
          </form>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {['Chào cả bàn 👋', 'Nhanh lên nào ⏳', 'Nước hay!', 'GG'].map((q) => (
              <button key={q} className="btn btn-ghost" style={{ height: 34, padding: '0 10px', fontSize: 13 }} onClick={() => online.sendChat(q)}>{q}</button>
            ))}
          </div>
        </Modal>
      )}

      {sheet === 'reserved' && (
        <Modal onClose={() => setSheet(null)}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Thẻ đang giữ chỗ ({me.reserved.length}/{MAX_RESERVED})</h2>
          {me.reserved.length === 0 && <span style={{ fontSize: 13, color: 'var(--muted)' }}>Bạn chưa giữ thẻ nào. Chạm một thẻ trên bàn rồi chọn Giữ (+1 vàng).</span>}
          <div style={{ display: 'flex', gap: 10 }}>
            {me.reserved.map((card, idx) => (
              <div key={card.id} style={{ flex: '0 0 96px', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <div style={{ height: 130, display: 'flex' }}><Card card={card} player={me} onTap={() => {}} /></div>
                <button className={`btn ${canBuy(me, card) && myTurn && s.phase === 'play' ? 'btn-primary' : 'btn-off'}`} style={{ height: 40, fontSize: 14 }}
                  onClick={() => {
                    if (!myTurn) return say('Chưa tới lượt bạn');
                    if (!canBuy(me, card)) return say(`Còn thiếu ${shortBy(me, card)} ngọc`);
                    setSheet(null);
                    commit({ type: 'buy', from: 'reserved', idx });
                  }}>Mua</button>
              </div>
            ))}
          </div>
          <button className="btn btn-ghost" onClick={() => setSheet(null)}>Đóng</button>
        </Modal>
      )}

      {sheet === 'return' && myTurn && s.phase === 'return' && (
        <ReturnSheet me={me} ret={ret} setRet={setRet} onDone={() => { setSheet(null); commit({ type: 'return', gems: ret }); }} />
      )}
    </div>
  );
}

function Card({ card, player, picked, onTap }) {
  if (!card) return <div style={{ flex: 1, minWidth: 0, borderRadius: 10, border: '0.5px dashed var(--line)' }} />;
  const info = GEM_INFO[card.color];
  const ok = canBuy(player, card);
  const near = !ok && shortBy(player, card) <= 2;
  const costs = COLORS.filter((c) => card.cost[c] > 0);
  return (
    <button className="card-btn" onClick={onTap} aria-label={`Thẻ ${info.name}, ${card.pts} điểm, giá ${costs.map((c) => `${card.cost[c]} ${GEM_INFO[c].name}`).join(', ')}${ok ? ', đủ ngọc' : ''}`}
      style={{ flex: 1, minWidth: 0, height: '100%', minHeight: 96, borderRadius: 10, background: info.card, border: 0, padding: 0, position: 'relative', overflow: 'hidden', textAlign: 'left', color: info.cardInk }}>
      <CardArt c={card.color} tier={card.tier} />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 26, background: 'rgba(255,255,255,0.6)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '0 6px' }}>
        <span className="serif" style={{ fontSize: 22, fontWeight: 800, lineHeight: 1, color: '#fff', WebkitTextStroke: '1px #1B1F2B', textShadow: '0 1px 3px rgba(0,0,0,0.6)' }}>{card.pts || ''}</span>
        <Gem c={card.color} size={20} />
      </div>
      <div style={{ position: 'absolute', left: 4, bottom: 4, display: 'flex', flexDirection: 'column-reverse', gap: 2 }}>
        {costs.map((c) => (
          <span key={c} className="serif" style={{ width: 15, height: 15, borderRadius: '50%', background: GEM_INFO[c].color, color: GEM_INFO[c].ink, border: '0.5px solid #fff', fontStyle: 'italic', fontSize: 10, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 1px 2px rgba(0,0,0,0.35)' }}>{card.cost[c]}</span>
        ))}
      </div>
      {near && <span style={{ position: 'absolute', inset: 0, zIndex: 2, borderRadius: 10, boxShadow: 'inset 0 0 0 1.5px rgba(232,181,74,0.55)', pointerEvents: 'none' }} />}
      {ok && <span style={{ position: 'absolute', inset: 0, zIndex: 2, borderRadius: 10, boxShadow: 'inset 0 0 0 2px #3DDC84', pointerEvents: 'none' }} />}
      {picked && <span style={{ position: 'absolute', inset: 0, zIndex: 3, borderRadius: 10, boxShadow: 'inset 0 0 0 3px #FFFFFF', pointerEvents: 'none' }} />}
    </button>
  );
}

function Seat({ p, isMe, active, span, reservedReady, onReserved }) {
  const b = bonus(p);
  const ring = active ? 'var(--green)' : 'var(--line)';
  return (
    <div role="group" aria-label={`${isMe ? 'Bạn' : p.name}, ${points(p)} điểm`}
      style={{ gridColumn: span ? 'span 2' : 'auto', height: 76, borderRadius: 14, background: 'var(--panel)', border: `${active ? 1.5 : 0.5}px solid ${ring}`, padding: '6px 8px', display: 'flex', flexDirection: 'column', gap: 5 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 5, height: 22 }}>
        <div style={{ width: 20, height: 20, flex: 'none', borderRadius: '50%', background: isMe ? 'var(--gold)' : p.color, color: '#0F1424', fontSize: 9, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          {p.isBot ? <BotIcon size={12} /> : p.short[0]?.toUpperCase()}
        </div>
        <span style={{ minWidth: 0, flex: isMe ? 'none' : '0 1 auto', fontSize: 13, fontWeight: 700, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{isMe ? 'Bạn' : p.short}</span>
        {isMe && <span style={{ flex: 'none', fontSize: 10, color: tokenCount(p) >= MAX_TOKENS ? 'var(--gold)' : 'var(--muted)', display: 'flex', alignItems: 'center', gap: 2 }}>{tokenCount(p)}/10<DiamondOutline /></span>}
        <div style={{ marginLeft: 'auto', flex: 'none', display: 'flex', alignItems: 'center', gap: isMe ? 3 : 2 }}>
          {[0, 1, 2].map((j) => {
            const card = p.reserved[j];
            if (isMe) {
              return card ? (
                <button key={j} onClick={onReserved} className={reservedReady[j] ? 'res-ready' : ''} aria-label={`Thẻ giữ chỗ ${GEM_INFO[card.color].name} ${card.pts} điểm${reservedReady[j] ? ', đủ ngọc để mua' : ''}`}
                  style={{ width: 14, height: 19, padding: 0, borderRadius: 3, border: 0, background: GEM_INFO[card.color].card, position: 'relative', overflow: 'hidden' }}>
                  <span style={{ position: 'absolute', left: 0, right: 0, top: 0, height: 6, background: 'rgba(255,255,255,0.6)' }} />
                </button>
              ) : <button key={j} onClick={onReserved} aria-label="Ô giữ chỗ trống" style={{ width: 14, height: 19, padding: 0, borderRadius: 3, border: '0.5px dashed var(--line2)', background: 'transparent' }} />;
            }
            return (
              <span key={j} aria-label={card ? `Thẻ giữ cấp ${card.tier}` : 'Ô giữ trống'}
                style={{ width: 14, height: 19, borderRadius: 3, background: card ? '#221B3D' : 'transparent', border: `0.5px ${card ? 'solid #5B4A92' : 'dashed var(--line2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', writingMode: 'vertical-rl', fontSize: 6, lineHeight: 1, color: 'var(--gold)' }}>
                {card ? '★'.repeat(card.tier) : ''}
              </span>
            );
          })}
        </div>
        <span style={{ minWidth: 18, textAlign: 'right', fontSize: 20, fontWeight: 800, color: 'var(--gold)' }}>{points(p)}</span>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 2 }}>
        {ALL.map((c) => (
          <div key={c} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 2 }}>
            <span style={{ width: 17, height: 17, borderRadius: '50%', background: GEM_INFO[c].color, color: GEM_INFO[c].ink, fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: 'inset 0 0 0 0.5px rgba(0,0,0,0.5)', opacity: p.tokens[c] ? 1 : 0.35 }}>{p.tokens[c]}</span>
            {c === 'o'
              ? <span style={{ height: 14, fontSize: 9, fontWeight: 800, color: 'var(--muted)', display: 'flex', alignItems: 'center' }}>{p.nobles.length ? `QT ${p.nobles.length}` : 'vàng'}</span>
              : <span style={{ height: 14, padding: '0 3px', borderRadius: 2, background: GEM_INFO[c].card, color: GEM_INFO[c].cardInk, fontSize: 9, fontWeight: 800, display: 'flex', alignItems: 'center', opacity: b[c] ? 1 : 0.4 }}>+{b[c]}</span>}
          </div>
        ))}
      </div>
    </div>
  );
}

function TimerRing({ sec, max, label, active, waiting }) {
  const color = active && sec <= 10 ? 'var(--red)' : 'var(--green)';
  const dash = ((Math.max(0, sec) / max) * 87.96).toFixed(1);
  return (
    <div role="timer" aria-label={`Thời gian lượt còn ${sec} giây`} style={{ width: 48, flex: 'none', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1 }}>
      <div style={{ position: 'relative', width: 34, height: 34 }}>
        <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="17" cy="17" r="14" fill="#0F1424" stroke="#2B3452" strokeWidth="3" />
          <circle cx="17" cy="17" r="14" fill="none" stroke={color} strokeWidth="3" strokeLinecap="round" strokeDasharray={`${dash} 100`} />
        </svg>
        <span style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 800, color: active ? color : 'var(--dim)' }}>{waiting ? '…' : sec}</span>
      </div>
      <span style={{ fontSize: 9, fontWeight: 700, color: active ? 'var(--green)' : '#C9D0E0', whiteSpace: 'nowrap', maxWidth: 48, overflow: 'hidden', textOverflow: 'ellipsis' }}>{label}</span>
    </div>
  );
}

function PickPanel({ s, me, pick, card, onBuy, onReserve, onClear, say }) {
  const fromDeck = pick.from === 'deck';
  const fromRes = pick.from === 'reserved';
  const ok = card && canBuy(me, card);
  const canHold = !fromRes && me.reserved.length < MAX_RESERVED;
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, height: 24, fontSize: 13, color: '#C9D0E0' }}>
        {fromDeck ? <span>Thẻ úp cấp {pick.tier} · còn {s.decks[pick.tier - 1].length} thẻ</span> : (
          <>
            <span>Thẻ cấp {card.tier} · {card.pts} điểm · thưởng</span>
            <Gem c={card.color} size={22} />
            <span style={{ color: ok ? 'var(--green)' : 'var(--muted)' }}>{ok ? '· đủ ngọc' : `· thiếu ${shortBy(me, card)}`}</span>
          </>
        )}
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8 }}>
        <button className={`btn ${ok ? 'btn-primary' : 'btn-off'}`} style={{ height: 44 }} onClick={() => (fromDeck ? say('Thẻ úp chỉ giữ chỗ được') : ok ? onBuy() : say(`Còn thiếu ${shortBy(me, card)} ngọc`))}>Mua</button>
        <button className="btn btn-ghost" style={{ height: 44, fontSize: 13, opacity: canHold ? 1 : 0.5 }} onClick={() => (canHold ? onReserve() : say(fromRes ? 'Thẻ này đã được giữ' : 'Đã giữ đủ 3 thẻ'))}>Giữ ({s.bank.o > 0 ? '+1 vàng' : 'hết vàng'})</button>
        <button className="btn btn-ghost" style={{ height: 44, fontSize: 13 }} onClick={onClear}>Bỏ chọn</button>
      </div>
    </>
  );
}

function Modal({ children, onClose, center }) {
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
      <div onClick={onClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
      <div role="dialog" aria-modal="true" className="sheet"
        style={center
          ? { position: 'absolute', left: 24, right: 24, top: '50%', transform: 'translateY(-50%)', borderRadius: 20, background: 'var(--panel)', border: '0.5px solid var(--line)', padding: '22px 20px 20px', display: 'flex', flexDirection: 'column', gap: 14 }
          : { position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: '24px 24px 0 0', background: 'var(--panel)', borderTop: '0.5px solid var(--line)', padding: '18px 20px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        {children}
      </div>
    </div>
  );
}

function ReturnSheet({ me, ret, setRet, onDone }) {
  const need = tokenCount(me) - MAX_TOKENS;
  const chosen = ALL.reduce((a, c) => a + (ret[c] || 0), 0);
  const toggle = (c, d) => {
    const cur = ret[c] || 0;
    const nextV = cur + d;
    if (nextV < 0 || nextV > me.tokens[c]) return;
    if (d > 0 && chosen >= need) return;
    setRet({ ...ret, [c]: nextV });
  };
  return (
    <div style={{ position: 'absolute', inset: 0, zIndex: 20 }}>
      <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)' }} />
      <div role="dialog" aria-modal="true" aria-label="Trả bớt ngọc" className="sheet" style={{ position: 'absolute', left: 0, right: 0, bottom: 0, borderRadius: '24px 24px 0 0', background: 'var(--panel)', borderTop: '0.5px solid var(--line)', padding: '18px 20px 28px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h2 style={{ margin: 0, fontSize: 18 }}>Trả bớt {need} ngọc</h2>
          <span style={{ fontSize: 13, fontWeight: 600, color: chosen === need ? '#8FE0B8' : 'var(--gold)' }}>Đã chọn {chosen}/{need}</span>
        </div>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Mỗi người giữ tối đa 10 ngọc. Chạm ngọc để trả, chạm số đỏ để lấy lại.</span>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, minmax(0, 1fr))', gap: 6 }}>
          {ALL.map((c) => (
            <div key={c} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
              <button onClick={() => toggle(c, 1)} disabled={!me.tokens[c]} aria-label={`Trả ${GEM_INFO[c].name}`}
                style={{ width: 46, height: 46, borderRadius: '50%', background: 'transparent', border: `1px solid ${ret[c] ? 'var(--gold)' : 'var(--line)'}`, position: 'relative', opacity: me.tokens[c] ? 1 : 0.3 }}>
                <Gem c={c} size={30} style={{ position: 'absolute', left: 7, top: 7 }} />
                <span style={{ position: 'absolute', right: -4, bottom: -4, minWidth: 18, height: 18, borderRadius: 9, background: 'var(--bg)', fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{me.tokens[c] - (ret[c] || 0)}</span>
              </button>
              <button onClick={() => toggle(c, -1)} aria-label={`Lấy lại ${GEM_INFO[c].name}`} style={{ height: 22, minWidth: 30, border: 0, background: 'transparent', color: '#F08A96', fontSize: 13, fontWeight: 700 }}>{ret[c] ? `−${ret[c]}` : ' '}</button>
            </div>
          ))}
        </div>
        <button className={`btn ${chosen === need ? 'btn-primary' : 'btn-off'}`} onClick={() => chosen === need && onDone()}>Xác nhận trả ngọc</button>
      </div>
    </div>
  );
}
