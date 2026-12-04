// BMCA lap timer: pure timing and ranking logic (no DOM, no storage), shared by the app and the Node test.
//
// A moto is { name, laps, riders: [no], events: [...] }. Events are appended in tap order, so undo = pop.
//   { t: 'start', at }           gate drop (ms since epoch)
//   { t: 'cross', no, at }       rider crossed the line
//   { t: 'flag', at }            chequered flag shown by hand (time-limited motos, red flag)
//   { t: 'pen', no, sec }        time penalty, added to total time
//   { t: 'lapPen', no, laps }    lap penalty, laps taken off
//   { t: 'dnf', no } / { t: 'dsq', no }
//
// Rules: crossings before the start or within minLapMs of a rider's previous crossing (double taps) are ignored.
// The flag falls when the first rider completes `laps`; after that each rider's next crossing is their finish,
// so lapped riders finish a lap down. Classification: running/finished, then DNF, then DNS, then DSQ;
// inside a group more laps first, then lower total time. Equal laps and time share a position.

export const MIN_LAP_MS = 10000;
const GROUP = { ok: 0, dnf: 1, dns: 2, dsq: 3 };

export function classify(moto, { minLapMs = MIN_LAP_MS } = {}) {
  const rows = new Map();
  const row = (no) => {
    no = String(no);
    if (!rows.has(no)) rows.set(no, { no, cross: [], penSec: 0, penLaps: 0, status: 'ok', finished: false });
    return rows.get(no);
  };
  (moto.riders || []).forEach(row);

  let start = null, flagAt = null, ignored = 0;
  for (const e of moto.events || []) {
    if (e.t === 'start') start ??= e.at;
    else if (e.t === 'flag') flagAt ??= e.at;
    else if (e.t === 'pen') row(e.no).penSec += Number(e.sec) || 0;
    else if (e.t === 'lapPen') row(e.no).penLaps += Number(e.laps) || 0;
    else if (e.t === 'dnf' || e.t === 'dsq') row(e.no).status = e.t;
    else if (e.t === 'cross') {
      const r = row(e.no);
      const prev = r.cross.at(-1) ?? start;
      if (start === null || r.finished || e.at - prev < minLapMs) { ignored++; continue; }
      r.cross.push(e.at);
      if (flagAt !== null && e.at >= flagAt) r.finished = true;
      else if (moto.laps > 0 && r.cross.length >= moto.laps) { flagAt = e.at; r.finished = true; }
    }
  }

  const out = [...rows.values()].map((r) => {
    const lapTimes = r.cross.map((t, i) => t - (i ? r.cross[i - 1] : start));
    const status = r.status === 'ok' && !r.cross.length ? 'dns' : r.status;
    return {
      no: r.no, status, finished: r.finished,
      laps: Math.max(0, r.cross.length - r.penLaps),
      time: r.cross.length ? r.cross.at(-1) - start + r.penSec * 1000 : null,
      penSec: r.penSec, penLaps: r.penLaps,
      lastLap: lapTimes.at(-1) ?? null,
      bestLap: lapTimes.length ? Math.min(...lapTimes) : null,
      lapTimes,
    };
  });

  const cmp = (a, b) => GROUP[a.status] - GROUP[b.status] || b.laps - a.laps || (a.time ?? Infinity) - (b.time ?? Infinity);
  out.sort((a, b) => cmp(a, b) || a.no.localeCompare(b.no, undefined, { numeric: true }));

  const lead = out[0];
  out.forEach((r, i) => {
    r.pos = i && !cmp(r, out[i - 1]) ? out[i - 1].pos : i + 1;
    r.tied = (i > 0 && !cmp(r, out[i - 1])) || (i + 1 < out.length && !cmp(r, out[i + 1]));
    r.gapLaps = r.status === 'ok' && i ? lead.laps - r.laps : 0;
    r.gapMs = r.status === 'ok' && i && !r.gapLaps ? r.time - lead.time : null;
  });

  return { rows: out, start, flagAt, ignored, finished: out.length > 0 && out.every((r) => r.finished || r.status !== 'ok') };
}

export function fmt(ms) {
  if (ms == null) return '';
  const neg = ms < 0; ms = Math.abs(Math.round(ms));
  const m = Math.floor(ms / 60000), s = ((ms % 60000) / 1000).toFixed(3).padStart(6, '0');
  return (neg ? '-' : '') + (m ? `${m}:${s}` : String(Number(s).toFixed(3)));
}

export function gapText(r) {
  if (r.status !== 'ok') return r.status.toUpperCase();
  if (r.gapLaps) return `+${r.gapLaps} lap${r.gapLaps > 1 ? 's' : ''}`;
  return r.gapMs ? `+${fmt(r.gapMs)}` : '';
}

const csvCell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
// typed-in text starting with = + - @ would run as a formula in Excel/Sheets
const noFormula = (v) => (/^[=+\-@]/.test(v ?? '') ? `'${v}` : v);

export function toCSV(result, names = {}, cls = {}) {
  const head = ['Pos', 'No', 'Rider', 'Class', 'Laps', 'Total', 'Gap', 'Best lap', 'Last lap', 'Penalty', 'Status', 'Lap times'];
  const lines = result.rows.map((r) => [
    r.status === 'ok' ? r.pos : '', r.no, noFormula(names[r.no]), noFormula(cls[r.no]), r.laps, fmt(r.time), gapText(r),
    fmt(r.bestLap), fmt(r.lastLap),
    [r.penSec ? `${r.penSec}s` : '', r.penLaps ? `${r.penLaps} lap` : ''].filter(Boolean).join(' '),
    r.status.toUpperCase(), r.lapTimes.map(fmt).join(' '),
  ]);
  return [head, ...lines].map((l) => l.map(csvCell).join(',')).join('\n') + '\n';
}

// "7, Sharif ON Track, Pro 250" per line -> [{ no, name, cls }]; blank and malformed lines skipped.
export function parseRiders(text) {
  const seen = new Set();
  return String(text).split('\n').map((l) => l.split(',').map((s) => s.trim()))
    .filter(([no]) => /^[A-Za-z0-9]{1,5}$/.test(no || '') && !seen.has(no) && seen.add(no))
    .map(([no, name = '', cls = '']) => ({ no, name, cls }));
}

// Imported files are untrusted: keep only known fields, coerced to the right types.
const EVENT_TYPES = new Set(['start', 'cross', 'flag', 'pen', 'lapPen', 'dnf', 'dsq']);
export function cleanSession(s) {
  if (!s || typeof s !== 'object' || !Array.isArray(s.riders) || !Array.isArray(s.motos)) throw new Error('Not a BMCA timing session file');
  const str = (v, n = 80) => String(v ?? '').slice(0, n);
  const num = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
  const arr = (v) => (Array.isArray(v) ? v : []);
  return {
    id: str(s.id) || crypto.randomUUID(), name: str(s.name) || 'Race day', updated: num(s.updated),
    riders: s.riders.map((r) => ({ no: str(r?.no, 5), name: str(r?.name), cls: str(r?.cls, 40) })).filter((r) => r.no),
    motos: s.motos.map((m) => ({
      id: str(m?.id) || crypto.randomUUID(), name: str(m?.name) || 'Moto', laps: num(m?.laps),
      riders: arr(m?.riders).map((n) => str(n, 5)).filter(Boolean),
      events: arr(m?.events).filter((e) => e && EVENT_TYPES.has(e.t)).map((e) => {
        const o = { t: e.t };
        if (e.no != null) o.no = str(e.no, 5);
        for (const k of ['at', 'sec', 'laps']) if (k in e) o[k] = num(e[k]);
        return o;
      }),
    })),
  };
}

// Multi-device without a server: each device times its own motos, then files are merged.
// Riders join by number (local wins); motos join by id, and the copy with more events wins.
export function mergeSession(local, incoming) {
  const riders = [...local.riders];
  for (const r of incoming.riders) if (!riders.some((x) => x.no === r.no)) riders.push(r);
  const motos = local.motos.map((m) => {
    const o = incoming.motos.find((x) => x.id === m.id);
    return o && o.events.length > m.events.length ? o : m;
  });
  for (const m of incoming.motos) if (!motos.some((x) => x.id === m.id)) motos.push(m);
  return { ...local, riders, motos, updated: Date.now() };
}
