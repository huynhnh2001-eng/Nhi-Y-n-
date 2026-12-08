// Kết nối bàn online. Mỗi bàn là một dòng trong bảng `rooms` (code, version, data).
// Ghi theo kiểu so-sánh-rồi-đổi trên `version` để hai người không ghi đè nhau.
import { makeCode } from './room.js';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const isLocal = () => new URLSearchParams(location.search).get('net') === 'local';
// Chế độ thử nhiều tab: mỗi tab là một người chơi riêng.
export const idStore = () => (isLocal() ? sessionStorage : localStorage);

export function clientId() {
  const KEY = 'tnn-client-id';
  const store = idStore();
  let id = store.getItem(KEY);
  if (!id) {
    id = (crypto.randomUUID?.() || `${Date.now()}-${Math.random()}`).replace(/[^a-z0-9-]/gi, '');
    store.setItem(KEY, id);
  }
  return id;
}

let cached;
export function getBackend() {
  if (cached) return cached;
  const local = isLocal();
  const url = import.meta.env.VITE_SUPABASE_URL;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
  if (local) cached = Promise.resolve(withCas(localStore()));
  else if (url && key) cached = supabaseStore(url, key).then(withCas);
  else cached = Promise.resolve(null);
  return cached;
}

function withCas(store) {
  return {
    ...store,
    async create(data) {
      for (let i = 0; i < 6; i += 1) {
        const row = await store.insert(makeCode(), data);
        if (row) return row;
      }
      throw new Error('Không tạo được bàn, thử lại nhé');
    },
    // fn(data) trả về data mới, hoặc null nếu không cần đổi. Lỗi trong fn được ném ra ngoài.
    async update(code, fn) {
      for (let i = 0; i < 8; i += 1) {
        const row = await store.get(code);
        if (!row) throw new Error('Bàn không còn tồn tại');
        const next = fn(row.data);
        if (next == null) return row;
        const saved = await store.swap(code, row.version, next);
        if (saved) return saved;
        await sleep(60 + Math.random() * 120 * (i + 1));
      }
      throw new Error('Bàn đang bận, thử lại nhé');
    },
  };
}

async function supabaseStore(url, key) {
  const { createClient } = await import('@supabase/supabase-js');
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const COLS = 'code,version,data';
  const check = (error) => { if (error) throw new Error('Mất kết nối máy chủ, thử lại nhé'); };
  const get = async (code) => {
    const { data, error } = await sb.from('rooms').select(COLS).eq('code', code).maybeSingle();
    check(error);
    return data;
  };
  return {
    get,
    async insert(code, data) {
      const { data: row, error } = await sb.from('rooms').insert({ code, version: 1, data }).select(COLS).single();
      if (error?.code === '23505') return null; // trùng mã
      check(error);
      return row;
    },
    async swap(code, version, data) {
      const { data: rows, error } = await sb.from('rooms')
        .update({ version: version + 1, data, updated_at: new Date().toISOString() })
        .eq('code', code).eq('version', version).select(COLS);
      check(error);
      return rows[0] || null;
    },
    // onRow(row) khi bàn đổi; onPeople([id]) khi danh sách người đang mở bàn đổi.
    open(code, me, { onRow, onPeople }) {
      const refresh = () => get(code).then((r) => r && onRow(r)).catch(() => {});
      const ch = sb.channel(`room-${code}`, { config: { presence: { key: me } } });
      ch.on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'rooms', filter: `code=eq.${code}` },
        (p) => (p.new?.data ? onRow(p.new) : refresh()))
        .on('presence', { event: 'sync' }, () => onPeople(Object.keys(ch.presenceState())))
        .subscribe((status) => {
          if (status === 'SUBSCRIBED') { ch.track({ at: Date.now() }); refresh(); }
        });
      const poll = setInterval(refresh, 5000); // dự phòng khi realtime rớt
      refresh();
      return () => { clearInterval(poll); sb.removeChannel(ch); };
    },
  };
}

// Bản giả lập trong trình duyệt (?net=local): nhiều tab cùng máy chơi với nhau, để thử khi chưa có máy chủ.
function localStore() {
  const bc = new BroadcastChannel('tnn-local-net');
  const K = (c) => `tnn-local-room-${c}`;
  const get = async (code) => JSON.parse(localStorage.getItem(K(code)) || 'null');
  const put = (row) => { localStorage.setItem(K(row.code), JSON.stringify(row)); bc.postMessage({ t: 'row', code: row.code }); return row; };
  return {
    get,
    async insert(code, data) { if (localStorage.getItem(K(code))) return null; return put({ code, version: 1, data }); },
    async swap(code, version, data) {
      const cur = await get(code);
      if (!cur || cur.version !== version) return null;
      return put({ code, version: version + 1, data });
    },
    open(code, me, { onRow, onPeople }) {
      const seen = new Map([[me, Date.now()]]);
      let last = '';
      const people = () => {
        const now = Date.now();
        [...seen].forEach(([id, t]) => { if (id !== me && now - t > 3500) seen.delete(id); });
        const ids = [...seen.keys()].sort();
        if (ids.join() !== last) { last = ids.join(); onPeople(ids); }
      };
      const ch = new BroadcastChannel('tnn-local-net');
      ch.onmessage = ({ data: m }) => {
        if (m.code !== code) return;
        if (m.t === 'row') get(code).then((r) => r && onRow(r));
        if (m.t === 'hb') { seen.set(m.id, Date.now()); people(); }
      };
      const beat = () => { seen.set(me, Date.now()); ch.postMessage({ t: 'hb', code, id: me }); people(); };
      const hb = setInterval(beat, 1000);
      beat();
      get(code).then((r) => r && onRow(r));
      return () => { clearInterval(hb); ch.close(); };
    },
  };
}
