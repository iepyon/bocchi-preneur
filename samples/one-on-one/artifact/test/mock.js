// アーティファクトの db / user / sample を、手元で真似る。人ごとの画面が、1つの保存場所を共有する。
// 書ける人・読める人のきまりは「記録の置き場所」の表と同じ。きまりに合わない書き込みは失敗し、読めない文書は「ない」と見える。
// level は、開いている人の権限。view（見るだけ、社外の人）か interact（書き込める会社の人）。
// store.fail(操作, 場所) がコードを返すと、その読み書きは失敗する（つながらないときの確認用）。
const clone = (x) => (x === undefined ? undefined : JSON.parse(JSON.stringify(x)));
const plain = (x) => x && typeof x === 'object' && !Array.isArray(x);
const merge = (a, b) => { const o = plain(a) ? { ...a } : {}; for (const k in b) o[k] = plain(b[k]) ? merge(o[k], b[k]) : b[k]; return o; };
const no = (code) => Object.assign(new Error(code), { code });

function makeStore() {
  const docs = {}, ls = new Set();
  return { docs, ls, fail: null, fire: () => ls.forEach((l) => setTimeout(l, 0)) };
}
const meta = { fromCache: false, hasPendingWrites: false };

function makeClaude(store, me, people, sample, level = 'interact', room = null) {
  const trip = (op, p) => { const c = store.fail?.(op, p, me); if (c) throw no(c); };
  const mayRead = (p) => { const s = p.split('/'); return s[0] === 'data' ? s[1] === 'users' && s[2] === me : level !== 'view' && ['shared', 'keys', 'to'].includes(s[0]); };
  const mayWrite = (p) => { const s = p.split('/'); return level !== 'view' && (s[0] === 'data' ? s[1] === 'users' && s[2] === me && (s.length === 4 || s.length === 6) : ['shared', 'keys', 'to'].includes(s[0]) && s[1] === me && s.length === 2); };
  const snap = (p) => ({ id: p.split('/').pop(), exists: mayRead(p) && p in store.docs, data: () => mayRead(p) ? clone(store.docs[p]) : undefined, metadata: meta });
  const watch = (f, next) => { let on = true; const l = () => on && next(f()); store.ls.add(l); setTimeout(l, 0); return () => { on = false; store.ls.delete(l); }; };
  const write = (p, f) => { trip('write', p); if (!mayWrite(p)) throw no('invalid_argument'); f(); store.fire(); };
  const db = {
    doc: (p) => ({
      async get() { trip('read', p); return snap(p); },
      async set(d) { write(p, () => { store.docs[p] = clone(d); }); },
      async update(d) { write(p, () => { if (!(p in store.docs)) throw no('invalid_argument'); store.docs[p] = merge(store.docs[p], clone(d)); }); },
      async delete() { write(p, () => { delete store.docs[p]; }); },
    }),
    collection: (c) => ({
      onSnapshot(next, err) {
        try { trip('listen', c); } catch (e) { setTimeout(() => err?.(e), 0); return () => {}; }
        return watch(() => ({ docs: Object.keys(store.docs).filter((p) => mayRead(p) && p.startsWith(c + '/') && p.split('/').length === c.split('/').length + 1).map(snap), metadata: meta }), next);
      },
    }),
  };
  const prof = (id) => ({ id, name: people[id] || '', guest: false });
  const user = {
    async id() { return me; },
    async profiles(a) { return Object.fromEntries(a.map((i) => [i, prof(i)])); },
    async search(q) { return Object.keys(people).filter((i) => q && people[i].includes(q)).map(prof); },
  };
  return { use: async (n) => ({ db, user, room, sample: sample || null })[n] ?? null };
}
module.exports = { makeStore, makeClaude };
