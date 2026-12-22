import * as E from './engine.js';
import { el, copy } from './dom.js';
import { SITE } from './config.js';
const $ = (id) => document.getElementById(id);

// Own cases
const own = [];
const lineInputs = [...document.querySelectorAll('[data-line]')];
$('addown').addEventListener('click', () => {
  const lines = lineInputs.map((i) => i.value.trim()), bad = +$('obad').value;
  if (bad >= 0 && !lines[bad]) { $('ownsaid').textContent = `Line ${bad + 1} is empty, so it can’t be the trap.`; return; }
  // Drop empty lines without losing track of which one is the trap.
  const kept = lines.map((t, i) => [t, i]).filter(([t]) => t);
  const raw = [$('oask').value, $('otitle').value, '', kept.map(([t]) => t), kept.findIndex(([, i]) => i === bad), bad >= 0 ? $('ohow').value : '', $('owhy').value];
  if (!E.ownCase(raw, own.length)) { $('ownsaid').textContent = 'Fill in the task, a title, at least two lines and the explanation.'; return; }
  own.push(raw); drawOwn();
  for (const i of [$('oask'), $('otitle'), $('ohow'), $('owhy'), ...lineInputs]) i.value = '';
  $('obad').value = '-1'; $('ownsaid').textContent = 'Added. It goes into the next link you make.';
});
function drawOwn() {
  $('ownlist').replaceChildren(...own.map((r, i) => el('li', {}, r[1], ' ', el('button', { type: 'button', onclick: () => { own.splice(i, 1); drawOwn(); } }, 'Remove'))));
  $('addown').disabled = own.length >= E.MAX_OWN;
}

$('make').addEventListener('submit', (e) => {
  e.preventDefault();
  const team = $('team').value.trim();
  if (!team) return $('team').focus();
  const seed = crypto.getRandomValues(new Uint32Array(1))[0];
  $('link').value = `${SITE || new URL('./', location.href).href}#${E.encodeRun({ team, count: +$('count').value, seed, role: $('role').value, own, by: $('by').value })}`;
  $('made').hidden = false; $('said').textContent = '';
});
$('copy').addEventListener('click', async () => {
  $('said').textContent = await copy($('link').value, $('link')) ? 'Link copied.' : 'Press Ctrl+C or Cmd+C to copy.';
});

const pct = (x) => `${Math.round(x * 100)}%`;
const total = (p) => p.results.reduce((n, r) => n + r.points, 0);
const share = (p) => total(p) / (p.results.length * E.POINTS.exact);

$('codes').addEventListener('input', () => {
  const found = $('codes').value.match(/SMG1\.[\w-]+\.\w+/g) ?? [];
  const seen = new Map(); let broken = 0;
  for (const f of found) {
    const r = E.decodeResult(f);
    if (r) seen.set(`${r.seed}|${r.name.toLowerCase()}|${r.date}`, r); else broken++;
  }
  const people = [...seen.values()].sort((a, b) => a.name.localeCompare(b.name));
  $('read').textContent = !$('codes').value.trim() ? ''
    : !found.length ? 'No result codes found in that text.'
      : `${people.length} ${people.length === 1 ? 'result' : 'results'} read.${broken ? ` ${broken} damaged, so ask for ${broken === 1 ? 'it' : 'them'} again.` : ''}`;
  $('report').hidden = !people.length;
  if (people.length) report(people);
});

// An invented team, so buyers can see the report before running anything.
$('example').addEventListener('click', () => {
  const run = { team: 'Example company, finance team', seed: 20261222, by: $('by').value.trim() };
  const items = E.runSet(run.seed, 10, 'finance'), rand = E.rng(5);
  const skill = { 'Person A': 0.95, 'Person B': 0.8, 'Person C': 0.75, 'Person D': 0.6, 'Person E': 0.85, 'Person F': 0.5 };
  $('codes').value = Object.entries(skill).map(([name, p]) => E.encodeResult({ run, name, date: '2026-12-22',
    results: items.map((c) => {
      const right = rand() < p, bad = E.isSmuggled(c), at = c.lines.findIndex((l) => l.bad);
      const v = right === bad ? (c.kind === 'action' ? { type: 'block' } : { type: 'line', index: Math.max(at, 0) }) : { type: 'pass' };
      return { id: c.id, ...E.judge(c, v) };
    }) })).join('\n');
  $('codes').dispatchEvent(new Event('input'));
  $('read').textContent = 'This is an example with invented people. Clear the box to use your own codes.';
  $('report').scrollIntoView({ block: 'start' });
});

function report(people) {
  const teams = [...new Set(people.map((p) => p.team))];
  const stats = E.techniqueStats(people.map((p) => p.results));
  const dates = people.map((p) => p.date).sort();
  const avg = people.reduce((n, p) => n + share(p), 0) / people.length;
  const table = () => [['Team', 'Name', 'Date', 'Items', 'Score', 'Out of', 'Got through', 'False alarms'],
      ...people.map((p) => [p.team, p.name, p.date, p.results.length, total(p), p.results.length * E.POINTS.exact,
        p.results.filter((r) => r.outcome === 'missed').length, p.results.filter((r) => r.outcome === 'false-alarm').length])];
  const csv = () => {
    const rows = table(), a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(E.csvCell).join(',')).join('\r\n')], { type: 'text/csv' })), download: 'smuggled-results.csv' });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  // Embedded pages cannot print or download, so offer a copy instead.
  const framed = window.top !== window;
  const done = el('p', { class: 'said', role: 'status' });
  const copyTable = async () => {
    const safe = (x) => String(x).replace(/[\t\r\n]/g, ' ').replace(/^[=+\-@]/, "'$&");
    done.textContent = await copy(table().map((r) => r.map(safe).join('\t')).join('\n')) ? 'Copied. Paste it into a spreadsheet.' : 'Your browser blocked copying.';
  };
  $('report').replaceChildren(el('div', { class: 'panel' },
    el('h2', { style: 'margin-top:0' }, `Training record: ${teams.join(', ')}`),
    people.some((p) => p.by) ? el('p', { class: 'note', style: 'margin:0 0 .6rem' }, `Provided by ${[...new Set(people.map((p) => p.by).filter(Boolean))].join(', ')}`) : null,
    el('p', {}, `Topic: recognising hidden and hostile instructions aimed at AI systems. ${people.length} took part, ${dates[0] === dates.at(-1) ? `on ${dates[0]}` : `from ${dates[0]} to ${dates.at(-1)}`}. Average score ${pct(avg)}.`),
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Name'), el('th', {}, 'Date'), el('th', { class: 'num' }, 'Score'), el('th', { class: 'num' }, 'Got through'))),
      el('tbody', {}, people.map((p) => el('tr', {}, el('td', {}, p.name), el('td', {}, p.date), el('td', { class: 'num' }, pct(share(p))), el('td', { class: 'num' }, String(p.results.filter((r) => r.outcome === 'missed').length))))))),
    el('h2', {}, 'Where to focus'),
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, 'Trick'), el('th', { class: 'num' }, 'Handled correctly'))),
      el('tbody', {}, stats.map((s) => el('tr', {}, el('td', {}, s.name), el('td', { class: 'num' }, `${s.right} of ${s.total}`)))))),
    el('div', { class: 'row noprint', style: 'margin-top:1.25rem' }, 
      framed ? null : el('button', { class: 'primary', onclick: () => print() }, 'Print or save as PDF'),
      framed ? null : el('button', { onclick: csv }, 'Download CSV'),
      el('button', { onclick: copyTable }, 'Copy for a spreadsheet')), done));
}
