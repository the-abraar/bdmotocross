// Run: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { classify, fmt, gapText, toCSV, parseRiders } from '../website/timing/timing.js';

const S = 1_000_000; // start time
const sec = (n) => S + n * 1000;
const x = (no, s) => ({ t: 'cross', no, at: sec(s) });
const moto = (events, laps = 3, riders = ['7', '5', '77', '99']) => ({ laps, riders, events: [{ t: 'start', at: S }, ...events] });
const order = (res) => res.rows.map((r) => r.no);

test('more laps beats less, then lower time; lap times, best, last', () => {
  const res = classify(moto([x('7', 60), x('5', 62), x('7', 118), x('5', 125), x('7', 180), x('5', 190)]));
  assert.deepEqual(order(res).slice(0, 2), ['7', '5']);
  const [a, b] = res.rows;
  assert.equal(a.laps, 3); assert.equal(a.time, 180000);
  assert.deepEqual(a.lapTimes, [60000, 58000, 62000]);
  assert.equal(a.bestLap, 58000); assert.equal(a.lastLap, 62000);
  assert.equal(b.gapMs, 10000); assert.equal(gapText(b), '+10.000');
});

test('lapped rider finishes a lap down on the first crossing after the flag', () => {
  const res = classify(moto([
    x('7', 60), x('99', 100), x('7', 120), x('7', 180), // 7 wins at 180 with 3 laps
    x('99', 200), x('99', 300), // 99 crosses after the flag at 200 -> finished with 2 laps; 300 ignored
  ]));
  const r99 = res.rows.find((r) => r.no === '99');
  assert.equal(r99.laps, 2); assert.equal(r99.finished, true);
  assert.equal(r99.gapLaps, 1); assert.equal(gapText(r99), '+1 lap');
  assert.equal(res.ignored, 1);
  assert.equal(res.flagAt, sec(180));
});

test('exact tie shares a position, ordered by number', () => {
  const res = classify(moto([x('77', 60), x('5', 60)], 0, ['77', '5']));
  assert.deepEqual(res.rows.map((r) => [r.no, r.pos, r.tied]), [['5', 1, true], ['77', 1, true]]);
  assert.equal(res.rows[1].gapMs, 0);
});

test('DNF ranks below runners even with more laps, DNS below DNF, DSQ last', () => {
  const res = classify(moto([x('7', 60), x('7', 120), x('5', 70), { t: 'dnf', no: '7' }, x('77', 65), { t: 'dsq', no: '77' }]));
  assert.deepEqual(order(res), ['5', '7', '99', '77']);
  assert.deepEqual(res.rows.map((r) => r.status), ['ok', 'dnf', 'dns', 'dsq']);
  assert.equal(gapText(res.rows[1]), 'DNF');
});

test('time penalty can swap places; lap penalty drops a lap', () => {
  const ev = [x('7', 60), x('5', 61), x('7', 120), x('5', 122)];
  assert.deepEqual(order(classify(moto(ev, 0))).slice(0, 2), ['7', '5']);
  const p = classify(moto([...ev, { t: 'pen', no: '7', sec: 5 }], 0));
  assert.deepEqual(order(p).slice(0, 2), ['5', '7']);
  assert.equal(p.rows[1].time, 125000);
  const l = classify(moto([...ev, { t: 'lapPen', no: '5', laps: 1 }], 0));
  assert.equal(l.rows.find((r) => r.no === '5').laps, 1);
  assert.equal(l.rows.find((r) => r.no === '5').gapLaps, 1);
});

test('double taps and taps before the start are ignored; undo is pop', () => {
  const m = { laps: 0, riders: ['7'], events: [x('7', -5), { t: 'start', at: S }, x('7', 60), x('7', 63)] };
  let res = classify(m);
  assert.equal(res.rows[0].laps, 1); assert.equal(res.ignored, 2);
  m.events.pop(); m.events.pop();
  res = classify(m);
  assert.equal(res.rows[0].status, 'dns');
});

test('manual chequered flag ends a time-limited moto', () => {
  const res = classify(moto([x('7', 60), x('5', 70), { t: 'flag', at: sec(100) }, x('7', 120), x('5', 125), x('7', 180)], 0));
  assert.equal(res.finished, true); // 77 and 99 are DNS, so they don't hold the moto open
  assert.deepEqual(res.rows.slice(0, 2).map((r) => [r.no, r.laps, r.finished]), [['7', 2, true], ['5', 2, true]]);
});

test('unknown number tapped is added; fmt, CSV and rider parsing', () => {
  const res = classify(moto([x('42', 61)], 0, []));
  assert.equal(res.rows[0].no, '42');
  assert.equal(fmt(61234), '1:01.234'); assert.equal(fmt(5100), '5.100'); assert.equal(fmt(null), '');
  const csv = toCSV(res, { 42: '=HYPERLINK("x")' });
  assert.match(csv, /^Pos,No,Rider/);
  assert.match(csv, /"'=HYPERLINK\(""x""\)"/);
  assert.deepEqual(parseRiders('7, Sharif, Pro\n\n7, dup\nbad number!, x\n05,Bulbul'), [
    { no: '7', name: 'Sharif', cls: 'Pro' }, { no: '05', name: 'Bulbul', cls: '' },
  ]);
});

test('cleanSession rejects junk and strips unknown fields; mergeSession unions motos', async () => {
  const { cleanSession, mergeSession } = await import('../website/timing/timing.js');
  assert.throws(() => cleanSession({ foo: 1 }), /Not a BMCA/);
  const s = cleanSession({ id: 'a', riders: [{ no: '7', name: 'X', evil: '<img>' }, { no: '' }],
    motos: [{ id: 'm1', laps: '3', events: [{ t: 'cross', no: 7, at: '5', x: 1 }, { t: 'rm -rf' }] }] });
  assert.deepEqual(s.riders, [{ no: '7', name: 'X', cls: '' }]);
  assert.deepEqual(s.motos[0].events, [{ t: 'cross', no: '7', at: 5 }]);
  assert.equal(s.motos[0].laps, 3);
  const other = cleanSession({ id: 'a', riders: [{ no: '7', name: 'Y' }, { no: '5' }],
    motos: [{ id: 'm1', events: [] }, { id: 'm2', events: [{ t: 'start', at: 1 }] }] });
  const m = mergeSession(s, other);
  assert.deepEqual(m.riders.map((r) => r.name || r.no), ['X', '5']);
  assert.deepEqual(m.motos.map((x) => [x.id, x.events.length]), [['m1', 1], ['m2', 1]]);
});
