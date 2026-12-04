// BMCA lap timer UI. All timing rules live in timing.js; this file is DOM, IndexedDB and files only.
import { classify, fmt, gapText, toCSV, parseRiders, cleanSession, mergeSession } from './timing.js';

const $ = (s) => document.querySelector(s);
const h = (tag, { dataset, ...props } = {}, ...kids) => {
  const el = Object.assign(document.createElement(tag), props);
  Object.assign(el.dataset, dataset);
  el.append(...kids.filter((k) => k != null));
  return el;
};
const uid = () => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`;

// ---------- storage: one IndexedDB store of whole sessions (a race day is a few hundred events) ----------
const dbp = new Promise((res, rej) => {
  const r = indexedDB.open('bmca-timing', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('sessions', { keyPath: 'id' });
  r.onsuccess = () => res(r.result);
  r.onerror = () => rej(r.error);
});
const tx = async (mode, fn) => {
  const db = await dbp;
  return new Promise((res, rej) => {
    const t = db.transaction('sessions', mode), req = fn(t.objectStore('sessions'));
    t.oncomplete = () => res(req?.result);
    t.onerror = () => rej(t.error);
  });
};
const allSessions = () => tx('readonly', (s) => s.getAll());
const put = (sess) => tx('readwrite', (s) => s.put(sess));
const del = (id) => tx('readwrite', (s) => s.delete(id));

let S;            // current session
let motoIdx = 0;  // current moto
let tab = 'race';

const blank = () => ({ id: uid(), name: `Race day ${new Date().toLocaleDateString('en-GB')}`, updated: Date.now(), riders: [], motos: [] });
const moto = () => S.motos[motoIdx];

async function save() {
  S.updated = Date.now();
  localStorage.setItem('bmca-timing-current', S.id);
  try { await put(S); } catch (e) { toast(`Not saved: ${e.message}. Export a file now.`); }
}

// ---------- events ----------
function push(e, msg) {
  const m = moto();
  if (!m) return toast('Add a moto in Setup first');
  m.events.push(e);
  render(); save();
  if (msg) toast(msg);
}

function tapRider(no, at) {
  const m = moto();
  if (!m?.events.some((e) => e.t === 'start')) return toast('Drop the gate first');
  const before = classify(m).ignored;
  push({ t: 'cross', no, at });
  if (classify(m).ignored > before) toast(`#${no} ignored (double tap or already finished)`);
  navigator.vibrate?.(25);
}

let penMode = false, penNo = null;
function openPenalty(no) { penNo = no; $('#penTitle').textContent = `Penalty: #${no} ${name(no)}`; $('#penDlg').showModal(); }
$('#penDlg').addEventListener('close', () => {
  const [t, n] = $('#penDlg').returnValue.split(':');
  $('#penDlg').returnValue = '';
  if (!t || penNo == null) return;
  const e = { t, no: penNo };
  if (t === 'pen') e.sec = Number(n);
  if (t === 'lapPen') e.laps = Number(n);
  push(e, `#${penNo}: ${t === 'pen' ? `+${n} s` : t === 'lapPen' ? `−${n} lap` : t.toUpperCase()}`);
});
// shortcut: light dismiss for Safari, which lacks <dialog closedby>; drop when Safari ships it
if (!('closedBy' in HTMLDialogElement.prototype)) {
  $('#penDlg').addEventListener('click', (ev) => { if (ev.target === ev.currentTarget) { const r = ev.currentTarget.getBoundingClientRect(); if (ev.clientY < r.top || ev.clientY > r.bottom || ev.clientX < r.left || ev.clientX > r.right) ev.currentTarget.close(); } });
}

const describe = (e) => e.t === 'cross' ? `lap for #${e.no}` : e.t === 'start' ? 'gate drop' : e.t === 'flag' ? 'chequered flag' : `${e.t} for #${e.no}`;

$('#startBtn').onclick = () => {
  if (moto()?.events.some((e) => e.t === 'start')) return toast('Gate already dropped. Undo it first to restart.');
  push({ t: 'start', at: Date.now() }, 'Gate dropped, clock running');
};
$('#flagBtn').onclick = () => {
  const m = moto();
  if (!m?.events.some((e) => e.t === 'start')) return toast('Drop the gate first');
  if (classify(m).flagAt != null) return toast('Flag is already out');
  push({ t: 'flag', at: Date.now() }, 'Chequered flag out: next crossing finishes each rider');
};
$('#undoBtn').onclick = () => {
  const e = moto()?.events.pop();
  if (!e) return toast('Nothing to undo');
  render(); save(); toast(`Undone: ${describe(e)}`);
};
$('#penMode').onclick = () => {
  penMode = !penMode;
  $('#penMode').setAttribute('aria-pressed', penMode);
  document.body.classList.toggle('pen-on', penMode);
  render();
};

// Record the time on pointerdown (no wait for the finger to lift); keyboard presses come as click with detail 0.
$('#riders').addEventListener('pointerdown', (ev) => {
  const b = ev.target.closest('button[data-no]');
  if (b && ev.button === 0 && !penMode) tapRider(b.dataset.no, Date.now());
});
$('#riders').addEventListener('click', (ev) => {
  const b = ev.target.closest('button[data-no]');
  // penalties open on click: opening a modal on pointerdown lets the pointerup light-dismiss it
  if (b && penMode) openPenalty(b.dataset.no);
  else if (b && ev.detail === 0) tapRider(b.dataset.no, Date.now());
});

// ---------- render ----------
const name = (no) => S.riders.find((r) => r.no === no)?.name ?? '';
const cls = (no) => S.riders.find((r) => r.no === no)?.cls ?? '';

function board(table, res, full) {
  const cols = full ? ['Pos', 'No', 'Rider', 'Class', 'Laps', 'Total', 'Gap', 'Best', 'Last', 'Pen'] : ['Pos', 'No', 'Rider', 'Laps', 'Last', 'Best', 'Gap'];
  const best = Math.min(...res.rows.map((r) => r.bestLap ?? Infinity));
  const rows = res.rows.map((r) => {
    const v = {
      Pos: r.status === 'ok' ? `${r.pos}${r.tied ? '=' : ''}` : '', No: r.no, Rider: name(r.no), Class: cls(r.no),
      Laps: `${r.laps}${r.finished ? ' ⚑' : ''}`, Total: fmt(r.time), Gap: gapText(r),
      Best: fmt(r.bestLap), Last: fmt(r.lastLap),
      Pen: [r.penSec ? `+${r.penSec}s` : '', r.penLaps ? `−${r.penLaps}L` : ''].filter(Boolean).join(' '),
    };
    return h('tr', { className: r.status === 'ok' ? '' : 'out' }, ...cols.map((c) => h('td', { className: `c-${c.toLowerCase()}${c === 'Best' && r.bestLap === best ? ' fast' : ''}` }, v[c])));
  });
  table.replaceChildren(h('thead', {}, h('tr', {}, ...cols.map((c) => h('th', { scope: 'col' }, c)))), h('tbody', {}, ...rows));
}

function render() {
  $('#sessName').textContent = S.name;
  $('#motoSel').replaceChildren(...(S.motos.length ? S.motos.map((m, i) => h('option', { value: i, selected: i === motoIdx }, m.name)) : [h('option', {}, 'No motos yet')]));
  document.querySelectorAll('.tabs button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach((s) => { s.hidden = s.id !== tab; });

  const m = moto();
  const res = m ? classify(m) : { rows: [], start: null, flagAt: null };
  const byNo = Object.fromEntries(res.rows.map((r) => [r.no, r]));
  $('#riders').replaceChildren(...res.rows.slice().sort((a, b) => a.no.localeCompare(b.no, undefined, { numeric: true })).map((r) =>
    h('button', { type: 'button', className: `rider ${r.finished ? 'done' : ''} ${r.status !== 'ok' && r.status !== 'dns' ? 'out' : ''}`, dataset: { no: r.no } },
      h('b', {}, r.no), h('small', {}, name(r.no) || ' '), h('i', {}, `L${byNo[r.no].laps}${r.status === 'dnf' || r.status === 'dsq' ? ` ${r.status.toUpperCase()}` : r.finished ? ' ⚑' : ''}`))));
  board($('#liveBoard'), res, false);
  board($('#fullBoard'), res, true);

  $('#hint').textContent = !m ? 'Add riders and a moto in Setup.'
    : penMode ? 'Penalty mode: tap a rider to add a penalty, DNF or DSQ.'
    : res.start == null ? `${m.laps ? `${m.laps} laps` : 'Hand flag'}. Press Gate drop when the gate falls.`
    : res.flagAt != null ? 'Flag is out: each rider finishes on their next crossing.'
    : `Tap riders as they cross the line. ${m.laps ? `${m.laps} laps.` : 'Show the flag by hand.'}`;
  $('#startBtn').disabled = !m || res.start != null;

  $('#sheetTitle').textContent = m ? `${m.name}` : 'No moto';
  $('#sheetMeta').textContent = `${S.name}${res.start ? ` · gate ${new Date(res.start).toLocaleString('en-GB')}` : ''}${m?.laps ? ` · ${m.laps} laps` : ''}`;

  $('#motoList').replaceChildren(...S.motos.map((x, i) => h('li', {}, h('span', {}, `${x.name} · ${x.laps || 'flag'} · ${x.riders.length} riders`),
    h('button', { type: 'button', className: 'link danger', onclick: () => removeMoto(i) }, 'Remove'))));
  const f = $('#sessForm');
  if (document.activeElement?.form !== f) {
    f.name.value = S.name;
    f.riders.value = S.riders.map((r) => [r.no, r.name, r.cls].filter((v, i) => v || i === 0).join(', ')).join('\n');
  }
}

setInterval(() => {
  const res = moto() ? classify(moto()) : null;
  // once every runner has finished the clock stops at the last crossing
  const end = res?.finished && res.flagAt != null ? res.start + Math.max(...res.rows.map((r) => r.lapTimes.reduce((a, b) => a + b, 0))) : Date.now();
  $('#clock').textContent = res?.start != null ? fmt(end - res.start).replace(/\.\d+$/, '') : '--:--';
}, 250);

// ---------- setup ----------
$('.tabs').onclick = (ev) => { const b = ev.target.closest('button'); if (b) { tab = b.dataset.tab; render(); } };
$('#motoSel').onchange = (ev) => { motoIdx = Number(ev.target.value); render(); };

$('#sessForm').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target;
  S.name = f.name.value.trim() || S.name;
  S.riders = parseRiders(f.riders.value);
  f.querySelector('button').focus();
  render(); save(); toast(`Saved: ${S.riders.length} riders`);
};

$('#motoForm').onsubmit = (ev) => {
  ev.preventDefault();
  const f = ev.target, raw = f.riders.value.trim();
  const byClass = S.riders.filter((r) => r.cls && r.cls.toLowerCase() === raw.toLowerCase()).map((r) => r.no);
  const riders = !raw ? S.riders.map((r) => r.no) : byClass.length ? byClass : [...new Set(raw.split(/[\s,]+/).filter((n) => /^[A-Za-z0-9]{1,5}$/.test(n)))];
  S.motos.push({ id: uid(), name: f.name.value.trim(), laps: Number(f.laps.value) || 0, riders, events: [] });
  motoIdx = S.motos.length - 1;
  f.name.value = ''; f.riders.value = '';
  render(); save(); toast(`Moto added with ${riders.length} riders`);
};

function removeMoto(i) {
  const m = S.motos[i];
  if (m.events.length && !confirm(`Remove "${m.name}" and its ${m.events.length} timing events?`)) return;
  S.motos.splice(i, 1);
  motoIdx = Math.min(motoIdx, Math.max(0, S.motos.length - 1));
  render(); save();
}

async function fillSessions() {
  const list = (await allSessions()).sort((a, b) => b.updated - a.updated);
  $('#sessSel').replaceChildren(...list.map((s) => h('option', { value: s.id, selected: s.id === S.id }, `${s.name} (${s.motos.length} motos)`)));
  return list;
}
$('#sessSel').onchange = async (ev) => { S = (await allSessions()).find((s) => s.id === ev.target.value); motoIdx = 0; render(); save(); };
$('#newBtn').onclick = async () => { S = blank(); motoIdx = 0; await save(); await fillSessions(); render(); toast('New race day started'); };
$('#delBtn').onclick = async () => {
  if (!confirm(`Delete "${S.name}" from this device? Export it first if you need it.`)) return;
  await del(S.id);
  const rest = await allSessions();
  S = rest.sort((a, b) => b.updated - a.updated)[0] ?? blank(); motoIdx = 0;
  await save(); await fillSessions(); render();
};

function download(name, text, type) {
  const a = h('a', { href: URL.createObjectURL(new Blob([text], { type })), download: name });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'bmca';

$('#exportBtn').onclick = async () => {
  const fileName = `bmca-timing-${slug(S.name)}.json`, text = JSON.stringify(S);
  const file = new File([text], fileName, { type: 'application/json' });
  // Phones can hand the file over Bluetooth / Nearby Share / WhatsApp with no internet.
  if (navigator.canShare?.({ files: [file] })) {
    try { return await navigator.share({ files: [file], title: S.name }); } catch (e) { if (e.name === 'AbortError') return; }
  }
  download(fileName, text, 'application/json');
};

$('#importIn').onchange = async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  try {
    if (file.size > 5e6) throw new Error('File is too big for a session');
    const inc = cleanSession(JSON.parse(await file.text()));
    const existing = (await allSessions()).find((s) => s.id === inc.id);
    S = existing ? mergeSession(existing, inc) : inc;
    motoIdx = 0;
    await save(); await fillSessions(); render();
    toast(existing ? `Merged into "${S.name}"` : `Imported "${S.name}"`);
  } catch (e) { toast(`Import failed: ${e.message}`); }
};

$('#csvBtn').onclick = () => {
  const m = moto();
  if (!m) return toast('No moto');
  const names = Object.fromEntries(S.riders.map((r) => [r.no, r.name])), classes = Object.fromEntries(S.riders.map((r) => [r.no, r.cls]));
  download(`${slug(S.name)}-${slug(m.name)}.csv`, toCSV(classify(m), names, classes), 'text/csv');
};
$('#printBtn').onclick = () => print();

// ---------- chrome ----------
let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2600); }

const net = () => { $('#net').textContent = navigator.onLine ? 'Online' : 'Offline (ok)'; $('#net').classList.toggle('off', !navigator.onLine); };
addEventListener('online', net); addEventListener('offline', net);

// Keep the screen on while timing; the lock drops when the tab hides, so take it again on return.
let lock;
const wake = async () => { try { if (document.visibilityState === 'visible' && !lock) { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } } catch { /* not allowed: fine */ } };
document.addEventListener('visibilitychange', wake);

// ---------- boot ----------
(async () => {
  navigator.storage?.persist?.();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  const list = await allSessions();
  const cur = localStorage.getItem('bmca-timing-current');
  S = list.find((s) => s.id === cur) ?? list.sort((a, b) => b.updated - a.updated)[0];
  if (!S) { S = blank(); tab = 'setup'; await save(); }
  await fillSessions();
  net(); render(); wake();
})();
