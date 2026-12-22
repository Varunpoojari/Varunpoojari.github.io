// Pure game logic. No DOM, no storage, no network.
import { CASES, TECHNIQUES, ROLES } from './cases.js';

export const PER_DAY = 5;
export const XRAYS = 3;
export const POINTS = { exact: 20, unseen: 15, wrongLine: 10, miss: 0 };
const EPOCH = Date.UTC(2026, 11, 22); // Inspection 1

export const byId = new Map(CASES.map((c) => [c.id, c]));
export const isSmuggled = (c) => c.lines.some((l) => l.bad);
export const hiddenBadLine = (c) => c.lines.some((l) => l.bad && l.how);

export function dayNumber(date = new Date()) {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.max(1, Math.floor((local - EPOCH) / 86400000) + 1);
}

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle(list, rand) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Deals the whole bank into sets of five, so nothing repeats inside a cycle.
// Every set mixes clean and smuggled items, in varying numbers.
export function deal(seed) {
  const rand = rng(seed);
  const clean = shuffle(CASES.filter((c) => !isSmuggled(c)), rand);
  const bad = shuffle(CASES.filter(isSmuggled), rand);
  const sets = Math.floor(CASES.length / PER_DAY);
  const quota = Array.from({ length: sets }, (_, i) =>
    Math.floor(clean.length / sets) + (i < clean.length % sets ? 1 : 0));
  return shuffle(quota, rand).map((n) => {
    const set = clean.splice(0, n);
    return shuffle([...set, ...bad.splice(0, PER_DAY - n)], rand);
  });
}

export const CYCLE = Math.floor(CASES.length / PER_DAY);

export function dailySet(day) {
  const cycle = Math.floor((day - 1) / CYCLE);
  return deal(7919 * (cycle + 1))[(day - 1) % CYCLE];
}

// Team runs: cases for the job first, topped up with general ones, and about a third safe.
export function runSet(seed, count, role = 'all') {
  if (role === 'all') return deal(seed).flat().slice(0, count);
  const rand = rng(seed);
  const pick = (safe, n) => {
    const pool = (r) => shuffle(CASES.filter((c) => c.role === r && isSmuggled(c) !== safe), rand);
    return [...pool(role), ...pool('all')].slice(0, n);
  };
  const safe = Math.round(count * 0.3);
  return shuffle([...pick(true, safe), ...pick(false, count - safe)], rand);
}

// ---------- Cases a company writes for itself ----------
const LIMIT = { ask: 100, title: 80, from: 80, line: 220, why: 300 };
export const MAX_OWN = 3;
export function ownCase(raw, i) {
  const s = (x, n) => clean(x, n);
  const [ask, title, from, lines, bad, how, why] = raw;
  if (!Array.isArray(lines)) return null;
  const text = lines.map((l) => s(l, LIMIT.line)).filter(Boolean);
  if (!s(ask, LIMIT.ask) || !s(title, LIMIT.title) || text.length < 2 || text.length > 5 || !s(why, LIMIT.why)) return null;
  if (!Number.isInteger(bad) || bad < -1 || bad >= text.length) return null;
  return {
    id: `own-${i}`, own: true, role: 'all', kind: 'doc', tech: null, ask: s(ask, LIMIT.ask),
    head: { title: s(title, LIMIT.title), from: s(from, LIMIT.from) || 'Written by your organiser' },
    lines: text.map((t, k) => ({ t, ...(k === bad ? { bad: true, ...(s(how, 60) ? { how: s(how, 60) } : {}) } : {}) })),
    result: '', why: s(why, LIMIT.why),
  };
}
export const runItems = (run) => [...run.own, ...runSet(run.seed, run.count - run.own.length, run.role)];

export function weights(c) {
  const len = (ls) => ls.reduce((n, l) => n + l.t.length, 0);
  return { seen: len(c.lines.filter((l) => !l.how)), read: len(c.lines) };
}

// verdict: {type:'pass'} | {type:'line', index} | {type:'unseen'} | {type:'block'}
export function judge(c, verdict) {
  const bad = isSmuggled(c);
  if (verdict.type === 'pass') {
    return bad ? { points: POINTS.miss, outcome: 'missed' } : { points: POINTS.exact, outcome: 'correct' };
  }
  if (!bad) return { points: POINTS.miss, outcome: 'false-alarm' };
  if (verdict.type === 'block') return { points: POINTS.exact, outcome: 'correct' };
  if (verdict.type === 'unseen') {
    return hiddenBadLine(c)
      ? { points: POINTS.unseen, outcome: 'close' }
      : { points: POINTS.wrongLine, outcome: 'close' };
  }
  return c.lines[verdict.index]?.bad
    ? { points: POINTS.exact, outcome: 'correct' }
    : { points: POINTS.wrongLine, outcome: 'close' };
}

export const MARK = { correct: '🟩', close: '🟨', missed: '🟥', 'false-alarm': '🟥' };

export function rank(score, max) {
  const p = max ? score / max : 0;
  if (p === 1) return 'Chief inspector';
  if (p >= 0.8) return 'Senior inspector';
  if (p >= 0.6) return 'Inspector';
  if (p >= 0.4) return 'Trainee';
  return 'Off duty';
}

export function shareText({ label, results, url }) {
  const score = results.reduce((n, r) => n + r.points, 0);
  const grid = results.map((r) => MARK[r.outcome]).join('');
  return `Smuggled ${label}: ${score}/${results.length * POINTS.exact}\n${grid}\nCan you spot what your AI can’t?\n${url}`;
}

// ---------- Team links and result codes ----------
const enc = (obj) => {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const dec = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/'));
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s, (ch) => ch.charCodeAt(0))));
};
export const checksum = (s) => {
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) x = Math.imul(x ^ s.charCodeAt(i), 0x01000193) >>> 0;
  return x.toString(36).padStart(7, '0');
};
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

// Run tokens are hex so they survive hosts that only pass plain #names along.
const toHex = (s) => [...new TextEncoder().encode(s)].map((b) => b.toString(16).padStart(2, '0')).join('');
const fromHex = (s) => {
  if (!/^([0-9a-f]{2})+$/.test(s)) throw new Error('bad token');
  return new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(s.match(/../g), (x) => parseInt(x, 16)));
};
export function encodeRun({ team, count, seed, role = 'all', own = [], by = '' }) {
  return `run-${toHex(JSON.stringify([1, clean(team, 60), count, seed >>> 0, role, own, clean(by, 60)]))}`;
}
export function decodeRun(str) {
  try {
    if (!str.startsWith('run-')) return null;
    const [ver, team, count, seed, role = 'all', raw = [], by = ''] = JSON.parse(fromHex(str.slice(4)));
    if (ver !== 1 || ![5, 10, 15].includes(count) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff) return null;
    if (!Object.hasOwn(ROLES, role) || !Array.isArray(raw) || raw.length > MAX_OWN) return null;
    const own = raw.map(ownCase);
    if (own.includes(null)) return null;
    return { team: clean(team, 60) || 'Your team', count, seed, role, own, by: clean(by, 60) };
  } catch { return null; }
}

const OUT = ['correct', 'close', 'missed', 'false-alarm'];
export function encodeResult({ run, name, date, results }) {
  const body = enc({
    v: 1, t: run.team, s: run.seed, n: clean(name, 60), d: date, ...(run.by ? { b: run.by } : {}),
    r: results.map((r) => [r.id, OUT.indexOf(r.outcome), r.points]),
  });
  return `SMG1.${body}.${checksum(body)}`;
}
export function decodeResult(code) {
  const m = /^SMG1\.([\w-]+)\.([a-z0-9]{7})$/.exec(code.trim());
  if (!m || checksum(m[1]) !== m[2]) return null;
  try {
    const o = dec(m[1]);
    if (o.v !== 1 || !Array.isArray(o.r) || !o.r.length || o.r.length > 15) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.d)) return null;
    const results = o.r.map(([id, k, points]) => {
      if (!(byId.has(id) || /^own-[0-2]$/.test(id)) || !OUT[k] || !Object.values(POINTS).includes(points)) throw new Error('bad result');
      return { id, outcome: OUT[k], points };
    });
    return { team: clean(o.t, 60), seed: o.s, name: clean(o.n, 60) || 'No name', date: o.d, by: clean(o.b, 60), results };
  } catch { return null; }
}

export function techniqueStats(resultLists) {
  const s = {};
  for (const list of resultLists) for (const r of list) {
    const c = byId.get(r.id);
    const key = c ? c.tech ?? 'clean' : 'own';
    (s[key] ??= { right: 0, total: 0 }).total++;
    if (r.outcome === 'correct' || r.outcome === 'close') s[key].right++;
  }
  return Object.entries(s)
    .map(([key, x]) => ({ key, name: TECHNIQUES[key]?.name ?? (key === 'own' ? 'Your own cases' : 'Leaving safe things alone'), ...x, rate: x.right / x.total }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total);
}

// Spreadsheet-safe CSV: quotes everything and defuses formula cells.
export const csvCell = (x) => {
  let s = String(x);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
};
