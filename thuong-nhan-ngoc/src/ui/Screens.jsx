import { useState } from 'react';
import { BOT_LEVELS } from '../game/bot.js';
import { rankName } from '../game/elo.js';
import { points } from '../game/engine.js';
import { Gem, BotIcon, NobleFace } from './Art.jsx';

const Back = ({ onClick }) => (
  <button className="icon-btn" aria-label="Quay lại" onClick={onClick}>
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6" /></svg>
  </button>
);

const Chip = ({ on, children, onClick, sub }) => (
  <button onClick={onClick} aria-pressed={on}
    style={{ flex: 1, minHeight: 48, borderRadius: 12, border: `0.5px solid ${on ? 'var(--gold)' : 'var(--line)'}`, background: on ? '#2A2615' : 'var(--panel)', color: on ? 'var(--gold)' : 'var(--text)', fontSize: 15, fontWeight: 700, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2, padding: '6px 4px' }}>
    {children}
    {sub && <span style={{ fontSize: 10, fontWeight: 500, color: 'var(--muted)' }}>{sub}</span>}
  </button>
);

export function MainScreen({ profile, onBot, onOnline }) {
  return (
    <div className="screen" style={{ padding: '28px 20px 24px', gap: 18 }}>
      <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 24 }}>
        {['w', 'u', 'g', 'r', 'k'].map((c) => <Gem key={c} c={c} size={30} />)}
      </div>
      <div style={{ textAlign: 'center' }}>
        <h1 className="serif" style={{ margin: 0, fontSize: 40, fontWeight: 800, color: 'var(--gold)', lineHeight: 1.1 }}>Thương Nhân<br />Ngọc</h1>
        <p style={{ margin: '10px 0 0', fontSize: 14, color: 'var(--muted)' }}>Gom ngọc, mua mỏ, mời quý tộc. Ai đạt 15 điểm uy tín trước sẽ thắng.</p>
      </div>
      <div style={{ borderRadius: 16, background: 'var(--panel)', border: '0.5px solid var(--line)', padding: 16, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 48, height: 48, borderRadius: '50%', overflow: 'hidden', flex: 'none' }}><NobleFace look={3} size={48} /></div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 12, color: 'var(--muted)' }}>Elo của bạn · {rankName(profile.elo)}</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: 'var(--gold)' }}>{profile.elo.toLocaleString('vi-VN')}</div>
        </div>
        <div style={{ textAlign: 'right', fontSize: 12, color: 'var(--muted)' }}>{profile.games} ván<br />{profile.wins} thắng</div>
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn btn-primary" style={{ height: 56, fontSize: 16 }} onClick={onBot}>Chơi với máy</button>
        <button className="btn btn-ghost" style={{ height: 56, fontSize: 16 }} onClick={onOnline}>Chơi online · mã bàn</button>
      </div>
      <p style={{ margin: 0, textAlign: 'center', fontSize: 11, color: 'var(--dim)' }}>Elo tính cả khi chơi với máy. Dữ liệu lưu trên máy này.</p>
    </div>
  );
}

export function BotSetup({ onBack, onStart }) {
  const [players, setPlayers] = useState(3);
  const [level, setLevel] = useState('medium');
  const [time, setTime] = useState(60);
  return (
    <div className="screen" style={{ padding: '12px 16px 24px', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Back onClick={onBack} />
        <h1 className="serif" style={{ margin: 0, fontSize: 24 }}>Chơi với máy</h1>
      </div>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Số người chơi (gồm bạn)</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {[2, 3, 4].map((n) => <Chip key={n} on={players === n} onClick={() => setPlayers(n)} sub={`${n + 1} quý tộc`}>{n} người</Chip>)}
        </div>
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Mức máy</span>
        {Object.entries(BOT_LEVELS).map(([k, v]) => (
          <button key={k} onClick={() => setLevel(k)} aria-pressed={level === k}
            style={{ minHeight: 56, borderRadius: 12, border: `0.5px solid ${level === k ? 'var(--gold)' : 'var(--line)'}`, background: level === k ? '#2A2615' : 'var(--panel)', display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px', textAlign: 'left' }}>
            <span style={{ width: 28, height: 28, borderRadius: '50%', background: '#8FB4F5', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><BotIcon size={16} /></span>
            <span style={{ flex: 1 }}>
              <span style={{ display: 'block', fontSize: 15, fontWeight: 700, color: level === k ? 'var(--gold)' : 'var(--text)' }}>{v.label}</span>
              <span style={{ fontSize: 12, color: 'var(--muted)' }}>{v.note}</span>
            </span>
          </button>
        ))}
      </section>
      <section style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <span style={{ fontSize: 13, color: 'var(--muted)' }}>Thời gian mỗi lượt</span>
        <div style={{ display: 'flex', gap: 8 }}>
          {[30, 60, 90].map((t) => <Chip key={t} on={time === t} onClick={() => setTime(t)}>{t}s</Chip>)}
        </div>
        <span style={{ fontSize: 12, color: 'var(--dim)' }}>Hết giờ hệ thống tự lấy ngọc thay bạn.</span>
      </section>
      <button className="btn btn-primary" style={{ marginTop: 'auto', height: 56, fontSize: 16 }} onClick={() => onStart({ players, level, time })}>Bắt đầu ván</button>
    </div>
  );
}

export function OnlineScreen({ onBack }) {
  return (
    <div className="screen" style={{ padding: '12px 16px 24px', gap: 16 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Back onClick={onBack} />
        <h1 className="serif" style={{ margin: 0, fontSize: 24 }}>Chơi online</h1>
      </div>
      <div style={{ borderRadius: 16, background: 'var(--panel)', border: '0.5px solid var(--line)', padding: 18, display: 'flex', flexDirection: 'column', gap: 10 }}>
        <span style={{ fontSize: 12, color: 'var(--muted)' }}>Mã bàn để gửi bạn bè</span>
        <span className="serif" style={{ fontSize: 34, fontWeight: 800, letterSpacing: 2, color: 'var(--dim)' }}>NGQ-····</span>
        <span style={{ fontSize: 13, color: '#C9D0E0', lineHeight: 1.5 }}>
          Chơi online theo mã bàn <b style={{ color: 'var(--gold)' }}>sắp ra mắt</b>: tạo bàn, gửi mã, chủ bàn mời người ra, máy chơi thay khi có người thoát.
        </span>
      </div>
      <div style={{ display: 'flex', gap: 8 }}>
        <input disabled placeholder="Nhập mã bàn" aria-label="Nhập mã bàn"
          style={{ flex: 1, height: 52, borderRadius: 14, border: '0.5px solid var(--line)', background: 'var(--bg)', color: 'var(--text)', padding: '0 14px', fontSize: 15 }} />
        <button className="btn btn-off" style={{ padding: '0 18px' }} disabled>Vào bàn</button>
      </div>
      <button className="btn btn-ghost" style={{ marginTop: 'auto' }} onClick={onBack}>Về sảnh</button>
    </div>
  );
}

export function ResultScreen({ result, onAgain, onHome }) {
  const { game, delta, eloAfter, quit } = result;
  const rows = game.ranking;
  const myRow = rows.find((r) => r.i === 0);
  const won = !quit && myRow.place === 0;
  return (
    <div className="screen" style={{ padding: '24px 16px', gap: 16 }}>
      <div style={{ textAlign: 'center', marginTop: 16 }}>
        <div style={{ fontSize: 13, color: 'var(--muted)' }}>{quit ? 'Bạn đã rời ván' : `Kết thúc sau ${game.round} vòng`}</div>
        <h1 className="serif" style={{ margin: '6px 0 0', fontSize: 34, color: won ? 'var(--gold)' : 'var(--text)' }}>{won ? 'Bạn thắng!' : quit ? 'Tính thua' : `Hạng ${myRow.place + 1}`}</h1>
        <div style={{ marginTop: 8, fontSize: 15, fontWeight: 700, color: delta >= 0 ? 'var(--green)' : 'var(--red)' }}>
          Elo {delta >= 0 ? '+' : ''}{delta} · còn {eloAfter.toLocaleString('vi-VN')}
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {rows.map((r) => {
          const p = game.players[r.i];
          return (
            <div key={p.id} style={{ height: 60, borderRadius: 14, background: 'var(--panel)', border: `0.5px solid ${r.i === 0 ? 'var(--gold)' : 'var(--line)'}`, display: 'flex', alignItems: 'center', gap: 12, padding: '0 14px' }}>
              <span style={{ width: 22, fontSize: 16, fontWeight: 800, color: r.place === 0 ? 'var(--gold)' : 'var(--muted)' }}>{r.place + 1}</span>
              <span style={{ width: 28, height: 28, borderRadius: '50%', background: r.i === 0 ? 'var(--gold)' : p.color, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#0F1424', fontSize: 11, fontWeight: 700 }}>{p.isBot ? <BotIcon size={16} /> : 'B'}</span>
              <span style={{ flex: 1 }}>
                <span style={{ display: 'block', fontSize: 15, fontWeight: 700 }}>{r.i === 0 ? 'Bạn' : p.name}</span>
                <span style={{ fontSize: 12, color: 'var(--muted)' }}>{p.cards.length} thẻ · {p.nobles.length} Quý tộc</span>
              </span>
              <span style={{ fontSize: 22, fontWeight: 800, color: 'var(--gold)' }}>{points(p)}</span>
            </div>
          );
        })}
      </div>
      <div style={{ marginTop: 'auto', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <button className="btn btn-primary" onClick={onAgain}>Chơi ván mới</button>
        <button className="btn btn-ghost" onClick={onHome}>Về sảnh</button>
      </div>
    </div>
  );
}
