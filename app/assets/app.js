'use strict';
const TERMS = { short: ['Short', 90], mid: ['Mid', 180], long: ['Long', 365] };   // name, days until it ends if no date is set
const PLACEHOLDERS = {
  short: [['Academic', 'Pass one exam'], ['Career', 'Update my CV'], ['Relationship', 'Call a friend']],
  mid: [['Academic', 'Finish a course'], ['Career', 'Learn a skill'], ['Health', 'Run 5 km']],
  long: [['Academic', 'Get my degree'], ['Career', 'Find a job I love'], ['Relationship', 'Family time']],
};
const TITLES = ['Academic', 'Career', 'Relationship', 'Health', 'Finance'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const PLAN = [
  { name: 'Monday', days: [1], note: 'An example', rows: [['Deep work', '90 min', 'Your hardest task first'], ['Exercise', '30 min', 'Walk, run or gym'], ['Reading', '20 min', 'One chapter']] },
  { name: 'Notes', days: [], note: 'Good to know', rows: [['Look back', 'Monthly', 'Compare with last month']] },
];
const I = {
  goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', plan: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', book: '<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M4 12l5 6L20 6"/>', flag: '<path d="M6 21V4h12l-3 4 3 4H6" fill="currentColor"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// The phone side. In a browser, localStorage takes its place.
const phone = window.Phone ?? { get: () => localStorage.getItem('goals') ?? '', set: s => localStorage.setItem('goals', s), unlock: () => App.unlocked(), pin() {}, saveBegin() {}, saveChunk() {}, saveEnd() {}, openFile() {} };

// Days are whole numbers: the count of days since 1 January 1970
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const toDay = s => (s ? Date.parse(s + 'T00:00:00Z') / 864e5 : null), toText = d => (d == null ? '' : new Date(d * 864e5).toISOString().slice(0, 10));
const date = d => { const x = new Date(d * 864e5), same = x.getUTCFullYear() === new Date().getFullYear(); return x.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC', ...(same ? {} : { year: 'numeric' }) }); };
// The time between two days in years, months and days of the calendar: "1 year 2 months 3 days". The same rule as Store.span()
const addMonths = (d, n) => { const x = new Date(d * 864e5), y = x.getUTCFullYear(), m = x.getUTCMonth() + n; return Date.UTC(y, m, Math.min(x.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) / 864e5; };
const span = (a, b) => { let m = 0; while (addMonths(a, m + 1) <= b) m++; const n = (v, w) => (v ? [v + ' ' + w + (v === 1 ? '' : 's')] : []), t = [...n(Math.floor(m / 12), 'year'), ...n(m % 12, 'month'), ...n(b - addMonths(a, m), 'day')]; return t.join(' ') || '0 days'; };

let S, view = 'goals', tab = null, page = null, undo = null, timer;
const fresh = () => ({ v: 1, items: [], ends: { short: null, mid: null, long: null }, start: null, began: today(), term: 'short', hidden: false, next: 1, plan: PLAN });
const load = () => { let s = null; try { s = JSON.parse(phone.get()); } catch { /* first start */ } S = { ...fresh(), ...s }; S.began ??= today(); settle(); };
// What the widget took off a list is final once the app opens
const settle = () => { S.items = S.items.filter(g => !g.gone).map(({ filed, gone, ...g }) => (filed ? { ...g, old: true } : g)); };
const end = k => S.ends[k] ?? (S.start ?? S.began) + TERMS[k][1];
// The deadline. It stays once it is missed or the goal is done, so a new end date does not wipe the flag.
const due = g => (g.by != null ? g.by : g.due != null && (g.doneOn != null || g.due < today()) ? g.due : g.doneOn != null || (g.created != null && end(g.term) < g.created) ? null : end(g.term));
const late = g => { const d = due(g); return d == null ? 0 : Math.max(0, (g.doneOn ?? today()) - d); };
const save = () => { for (const g of S.items) g.due = due(g); phone.set(JSON.stringify(S)); draw(); };

const SOON = 7;   // from this many days left, the slider reminds in another color
const left = g => { const d = due(g); return d == null ? null : d - today(); };
// One goal with its own slider: from the day it was added to its deadline
const goalRow = g => { const l = late(g), done = g.doneOn != null, n = left(g), d = due(g), soon = !done && !l && n != null && n <= SOON;
  const say = done ? (l ? span(d, g.doneOn) + ' late' : 'Done ' + date(g.doneOn)) : l ? span(d, today()) + ' overdue' : n == null ? '' : n ? span(today(), d) + ' left' : 'Last day', cls = l ? 'red' : soon ? 'soonly' : 'soft';
  const from = g.created ?? Math.min(S.start ?? S.began, d ?? 0), used = l ? 1 : d > from ? Math.min(1, Math.max(0, (today() - from) / (d - from))) : 1;
  const slider = done || d == null ? '' : `<div class="sl ${l ? 'r' : soon ? 's' : ''}" role="img" aria-label="${say}"><i style="width:${used * 100}%"></i><b style="left:calc(${used} * (100% - 18px))"></b></div><div class="ln soft"><span>${g.created != null ? 'Added ' + date(g.created) : date(from)}</span><span>By ${date(d)}</span></div>`;
  return `<div class="row g"><button class="ck ${done ? 'd' : l ? 'o' : ''}" data-tick="${g.id}" aria-label="${done ? 'Done' : l ? 'Overdue' : 'Not done'}: ${esc(g.words)}" aria-pressed="${done}"><b>${done ? icon('check') : l ? icon('flag') : ''}</b></button><button class="tx" data-edit="${g.id}"><div class="ln"><span class="soft">${g.title ? esc(g.title) : TERMS[g.term][0] + ' term'}</span><span class="${cls}" style="white-space:nowrap">${say}</span></div><div class="${done ? 'done' : ''}">${esc(g.words)}</div>${slider}</button><button class="ic x" data-del="${g.id}" aria-label="${done ? 'Clear from the list' : 'Delete'}: ${esc(g.words)}">${icon('x')}</button></div>`; };
const pastRow = g => { const l = late(g); return `<div class="row"><div class="tx" style="padding-left:14px"><span class="${l ? 'red' : 'soft'}">${l ? span(due(g), g.doneOn) + ' late · ' : ''}${g.title ? esc(g.title) + ' · ' : ''}${TERMS[g.term][0]} term</span>${esc(g.words)}<span class="soft">${g.created != null ? 'Written ' + date(g.created) + ' · d' : 'D'}one ${date(g.doneOn)}</span></div><button class="ic x" data-gone="${g.id}" aria-label="Delete for good: ${esc(g.words)}">${icon('x')}</button></div>`; };
const head = t => `<div class="top"><h1>${t}</h1><button class="ic" data-do="hide" aria-label="Hide everything">${icon('eye')}</button><button class="ic" data-do="settings" aria-label="Settings">${icon('gear')}</button></div>`;
const drawGoals = () => {
  const k = tab ?? S.term, hist = k === 'history', seg = `<div class="seg">${[...Object.entries(TERMS).map(([a, b]) => [a, b[0]]), ['history', 'History']].map(([a, b]) => `<button data-tab="${a}" class="${a === k ? 'on' : ''}">${b}</button>`).join('')}</div>`;
  if (hist) { const all = S.items.filter(g => g.doneOn != null).sort((a, b) => b.doneOn - a.doneOn || b.id - a.id), n = all.filter(g => late(g)).length, ok = all.length - n;
    return head('Goals') + seg + `<div class="card"><div class="big">${all.length} done</div><div class="bar">${ok ? `<i style="flex:${ok}"></i>` : ''}${n ? `<i class="r" style="flex:${n}"></i>` : ''}</div><div class="sp"><span class="soft">${ok} on time</span><span class="${n ? 'red' : 'soft'}">${n} late</span></div></div>` + (all.length ? `<div class="list">${all.map(pastRow).join('')}</div>` : '<div class="none">Completed goals are kept here with their dates.</div>'); }
  const mine = S.items.filter(g => g.term === k && !g.old).sort((a, b) => (a.doneOn != null) - (b.doneOn != null) || (due(a) ?? 1e9) - (due(b) ?? 1e9) || a.id - b.id), open = mine.filter(g => g.doneOn == null), over = open.filter(g => late(g)).length, next = open.find(g => left(g) >= 0 && left(g) != null);
  return head('Goals') + seg + `<div class="card"><div class="sp" style="align-items:end"><div class="big">${open.length ? open.length + ' to do' : mine.length ? 'All done' : 'No goals yet'}</div><span class="red">${over ? over + ' overdue' : ''}</span></div><div class="soft" style="margin-top:6px">${next ? 'Next: ' + esc(next.words) + ', ' + (left(next) ? 'in ' + span(today(), due(next)) : 'today') : mine.length ? mine.length - open.length + ' of ' + mine.length + ' done' : 'Tap an example or + Goal to add one.'}</div></div>`
    + `<div class="list">${mine.length ? mine.map(goalRow).join('') : PLACEHOLDERS[k].map(([t, w]) => `<button class="row ph" style="width:100%" data-ph="${t}"><span class="ck">${icon('plus')}</span><span class="tx"><span class="soft">${t}</span>${w}</span></button>`).join('')}</div>`;
};
const todayPage = () => { const wd = new Date().getDay(), wait = p => Math.min(...(p.days ?? []).map(d => (d - wd + 7) % 7)); return S.plan.reduce((b, p, i) => (wait(p) < wait(S.plan[b]) ? i : b), 0); };
const drawPlan = () => {
  const i = Math.min(page ?? todayPage(), S.plan.length - 1), p = S.plan[i], now = p?.days?.includes(new Date().getDay());
  return head('Plan') + `<div class="seg">${S.plan.map((q, n) => `<button data-page="${n}" class="${n === i ? 'on' : ''}">${esc(q.days?.length === 1 ? WEEK[q.days[0]] : q.name)}</button>`).join('')}</div>`
    + (p ? `<div class="sp" style="align-items:center;margin:0 4px 12px"><div><div class="big" style="font-size:28px">${esc(p.name)}</div><span class="soft">${[now && 'Today', p.note].filter(Boolean).map(esc).join(' · ')}</span></div><button class="btn" data-do="page" data-i="${i}">Edit</button></div><div class="list">${p.rows.map(([a, b, c]) => `<div class="p"><div class="sp"><b>${esc(a)}</b><em>${esc(b)}</em></div>${c ? `<div class="soft">${esc(c)}</div>` : ''}</div>`).join('') || '<div class="none">This page is empty.</div>'}</div>` : '<div class="none">Add a page for a day, a routine or your notes.</div>');
};
const draw = () => {
  $('lock').hidden = !S.hidden;
  if (S.hidden) { $('main').innerHTML = ''; $('journal').hidden = true; $('fab').hidden = true; $('nav').innerHTML = ''; close(); return drawLock(); }
  const j = view === 'journal';
  $('main').hidden = j; $('journal').hidden = !j; if (j && !$('journal').src) $('journal').src = 'journal/index.html';
  if (!j) $('main').innerHTML = `<section>${view === 'plan' ? drawPlan() : drawGoals()}</section>`;
  $('fab').hidden = j || (view === 'goals' && tab === 'history'); $('fab').innerHTML = icon('plus') + (view === 'plan' ? 'Page' : 'Goal');
  $('nav').innerHTML = [['goals', 'goal', 'Goals'], ['plan', 'plan', 'Plan'], ['journal', 'book', 'Journal']].map(([a, b, c]) => `<button data-view="${a}" class="${a === view ? 'on' : ''}">${icon(b)}${c}</button>`).join('');
};
const drawLock = () => { const d = new Date(), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), blank = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7;
  $('lock').innerHTML = `<div class="in"><div class="soft" style="font-size:18px">${d.toLocaleDateString(undefined, { weekday: 'long' })}</div><div style="font-size:72px;font-weight:700;line-height:1.1">${d.getDate()}</div><div style="font-size:22px;font-weight:600">${d.toLocaleDateString(undefined, { month: 'long' })}</div><div id="dots">${'<i class="no"></i>'.repeat(blank)}${Array.from({ length: n }, (_, i) => `<i class="${i + 1 === d.getDate() ? 'to' : i + 1 < d.getDate() ? 'pa' : ''}"></i>`).join('')}</div><button class="btn wide" data-do="unlock">Unlock</button></div>`; };

// Sheets
const sheet = html => { $('sheet').innerHTML = html; $('shade').hidden = false; $('sheet').scrollTop = 0; };
const close = () => { $('shade').hidden = true; $('sheet').innerHTML = ''; };
const goalSheet = (g, title) => { const k = g?.term ?? (tab && tab !== 'history' ? tab : S.term);
  sheet(`<form data-form="goal" data-id="${g?.id ?? ''}"><h2>${g ? 'Edit goal' : 'New goal'}</h2><label>Goal<input name="words" required maxlength="300" value="${esc(g?.words)}" autocomplete="off"></label><label>Title (optional)<input name="title" maxlength="24" value="${esc(g?.title ?? title)}" autocomplete="off"></label><div class="chips">${TITLES.map(t => `<button type="button" data-title="${t}">${t}</button>`).join('')}</div><div class="two"><label>Term<select name="term">${Object.entries(TERMS).map(([a, b]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${b[0]} term</option>`).join('')}</select></label><label>End date<input type="date" name="by" required value="${toText(g ? g.by ?? due(g) ?? end(k) : end(k))}"></label></div><div class="acts"><button type="button" class="btn" data-do="close">Cancel</button><button class="btn go">Save</button></div></form>`);
  if (!g) $('sheet').querySelector('input').focus(); };
const pageSheet = i => { const p = S.plan[i];
  sheet(`<form data-form="page" data-i="${i ?? ''}"><h2>${p ? 'Edit page' : 'New page'}</h2><label>Name<input name="name" required maxlength="30" value="${esc(p?.name)}"></label><label>Note (optional)<input name="note" maxlength="60" value="${esc(p?.note)}"></label><label style="margin-bottom:6px">Days (optional)</label><div class="chips" style="margin-top:0">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-day="${d}" class="${p?.days?.includes(d) ? 'go' : ''}" aria-pressed="${!!p?.days?.includes(d)}">${WEEK[d]}</button>`).join('')}</div><label>One row per line: name | amount | detail<textarea name="rows" placeholder="Reading | 20 min | One chapter">${esc(p?.rows.map(r => r.map(x => x ?? '').join(' | ').replace(/[ |]+$/, '')).join('\n'))}</textarea></label><div class="acts">${p ? `<button type="button" class="btn red" data-do="rmpage" data-i="${i}">Delete</button>` : ''}<button type="button" class="btn" data-do="close">Cancel</button><button class="btn go">Save</button></div></form>`); };
const settings = () => sheet(`<form data-form="dates"><h2>Settings</h2><div class="two">${Object.entries(TERMS).map(([k, t]) => `<label>${t[0]} term, usual end<input type="date" name="${k}" value="${toText(end(k))}"></label>`).join('')}<label>Terms start<input type="date" name="start" value="${toText(S.start ?? S.began)}"></label></div><div class="acts" style="margin-bottom:22px"><button type="button" class="btn" data-do="close">Close</button><button class="btn go">Save dates</button></div><button type="button" class="btn wide" data-do="pin">Add the widget to the Home screen</button><button type="button" class="btn wide" data-do="backup">Save a backup file</button><button type="button" class="btn wide" data-do="restore">Restore from a backup file</button><p class="soft">Everything stays on this phone. A backup holds your goals, plan, journal and photos, so keep it somewhere private.</p></form>`);
const snack = (text, back) => { clearTimeout(timer); undo = back; $('snack').innerHTML = `<span>${esc(text)}</span>${back ? '<button data-do="undo">Undo</button>' : ''}`; $('snack').hidden = false; timer = setTimeout(() => { $('snack').hidden = true; undo = null; }, 5000); };
const drop = (text, change) => { const before = JSON.stringify(S); change(); save(); snack(text, () => { S = JSON.parse(before); save(); }); };

// Backup: the goals and plan, and the journal's own database with its pictures
const db = () => new Promise((ok, no) => { const r = indexedDB.open('goal-journal', 1); r.onupgradeneeded = () => { r.result.createObjectStore('docs'); r.result.createObjectStore('files'); }; r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const ask = q => new Promise((ok, no) => { q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); });
const b64 = b => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result.slice(r.result.indexOf(',') + 1)); r.onerror = no; r.readAsDataURL(b); });
const unb64 = (s, type) => { const x = atob(s), a = new Uint8Array(x.length); for (let i = 0; i < x.length; i++) a[i] = x.charCodeAt(i); return new Blob([a], { type }); };
const backup = async out => { const d = await db(), all = async s => { const o = d.transaction(s).objectStore(s), k = ask(o.getAllKeys()), v = ask(o.getAll()); return [await k, await v]; };
  const [dk, dv] = await all('docs'); out('{"app":"my-goals","state":' + JSON.stringify({ ...S, hidden: false }) + ',"docs":' + JSON.stringify(dk.map((k, i) => [k, dv[i]])) + ',"files":[');
  const keys = await ask(d.transaction('files').objectStore('files').getAllKeys()); let n = 0;
  for (const k of keys) { const b = await ask(d.transaction('files').objectStore('files').get(k)); if (b) out((n++ ? ',' : '') + JSON.stringify([k, b.type, await b64(b)])); }
  out(']}'); d.close(); };
const restore = async text => { let x; try { x = JSON.parse(text); } catch { x = null; }
  if (x?.app !== 'my-goals' || !Array.isArray(x.state?.items) || !Array.isArray(x.state.plan ?? [])) return snack('This is not a My Goals backup file.');
  if (!confirm('Replace everything in the app with this backup?')) return;
  if (x.docs) { const files = (x.files ?? []).map(([k, t, s]) => [k, unb64(s, t)]), d = await db(), tx = d.transaction(['docs', 'files'], 'readwrite'); for (const s of ['docs', 'files']) tx.objectStore(s).clear(); for (const [k, v] of x.docs) tx.objectStore('docs').put(v, k); for (const [k, v] of files) tx.objectStore('files').put(v, k); await new Promise((ok, no) => { tx.oncomplete = ok; tx.onerror = () => no(tx.error); }); d.close(); $('journal').removeAttribute('src'); }
  S = { ...fresh(), ...x.state }; tab = page = null; close(); save(); snack('Backup restored.'); };

const go = {
  hide() { S.hidden = true; save(); }, unlock() { phone.unlock(); }, settings, close, pin() { phone.pin(); },
  page: b => pageSheet(+b.dataset.i), undo() { const f = undo; $('snack').hidden = true; undo = null; f?.(); },
  rmpage(b) { const i = +b.dataset.i; close(); page = null; drop('Page deleted', () => S.plan.splice(i, 1)); },
  backup() { phone.saveBegin('my-goals-backup-' + toText(today()) + '.json'); },
  restore() { const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/json'; f.onchange = async () => { try { if (f.files[0]) await restore(await f.files[0].text()); } catch (e) { snack('Not restored: ' + e.message); } }; f.click(); },
};
document.addEventListener('click', e => {
  if (e.target === $('shade')) return close();
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, of = id => S.items.find(g => g.id === +id);
  if (b.id === 'fab') return view === 'plan' ? pageSheet() : goalSheet();
  if (d.do) return go[d.do](b);
  if (d.view) { view = d.view; page = null; $('main').scrollTop = 0; return draw(); }
  if (d.tab) { tab = d.tab; if (d.tab !== 'history') S.term = d.tab; return save(); }
  if (d.page) { page = +d.page; return draw(); }
  if (d.ph) return goalSheet(null, d.ph);
  if (d.title) { $('sheet').querySelector('[name=title]').value = d.title; return; }
  if (d.day) { b.classList.toggle('go'); b.setAttribute('aria-pressed', b.classList.contains('go')); return; }
  if (d.edit) return goalSheet(of(d.edit));
  if (d.tick) { const g = of(d.tick); if (g.doneOn != null) g.doneOn = null; else { g.due = due(g); g.doneOn = today(); } return save(); }
  if (d.del) { const g = of(d.del); return g.doneOn != null ? drop('Kept in History', () => { g.old = true; }) : drop('Goal deleted', () => { S.items = S.items.filter(x => x !== g); }); }
  if (d.gone) return drop('Deleted from History', () => { S.items = S.items.filter(x => x.id !== +d.gone); });
});
// A new term brings its own end date, until the date is changed by hand
document.addEventListener('input', e => { if (e.target.name === 'by') e.target.dataset.own = 1; });
document.addEventListener('change', e => { const by = e.target.form?.elements.by; if (e.target.name === 'term' && by && !by.dataset.own && !S.items.find(g => g.id === +e.target.form.dataset.id)?.by) by.value = toText(end(e.target.value)); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  if (kind === 'goal') { const words = v.words.trim(); if (!words) return; const old = S.items.find(g => g.id === +f.dataset.id), x = { words, title: v.title.trim() || null, term: v.term, by: toDay(v.by) };
    if (x.by === end(x.term) && !old?.by) x.by = null;   // it follows the term's date

    if (old) { if (old.due === toDay(v.by) && old.by == null && old.term === x.term) x.by = null; if (old.by !== x.by || old.term !== x.term) old.due = null; Object.assign(old, x); } else { S.items.push({ id: S.next++, created: today(), doneOn: null, due: null, old: false, ...x }); } S.term = tab = v.term; }
  if (kind === 'page') { const p = { name: v.name.trim() || 'Page', note: v.note.trim(), days: [...f.querySelectorAll('[data-day].go')].map(b => +b.dataset.day), rows: v.rows.split('\n').filter(x => x.trim()).map(x => { const [a, b, ...c] = x.split('|').map(y => y.trim()); return [a, b || null, c.join(' | ') || null]; }) }; const i = f.dataset.i; if (i === '') page = S.plan.push(p) - 1; else S.plan[+i] = p; }
  if (kind === 'dates') { for (const k in TERMS) { const d = toDay(v[k]); if (d !== end(k)) S.ends[k] = d; } const s = toDay(v.start); if (s !== (S.start ?? S.began)) { for (const k in TERMS) S.ends[k] ??= end(k); S.start = s; } }
  close(); save(); });
// Files in the journal open in another app on the phone
$('journal').addEventListener('load', () => $('journal').contentDocument?.addEventListener('click', async e => { const a = e.target.closest('a[target=_blank]'); if (!a || !window.Phone) return; e.preventDefault(); try { const b = await (await fetch(a.href)).blob(); phone.openFile(a.textContent.replace(/^Open /, ''), b.type, await b64(b)); } catch { snack('This file can’t be opened.'); } }));

// Called by the phone
const App = window.App = {
  resume() { load(); draw(); }, unlocked() { S.hidden = false; save(); },
  open(what) { if (S.hidden) return phone.unlock(); close(); if (what === 'plan' || what === 'journal') view = what; else { view = 'goals'; tab = what === 'history' ? what : null; } draw(); if (what.startsWith('add')) goalSheet(null, what.slice(4)); },
  back() { if (!$('shade').hidden) { close(); return true; } if (S.hidden) return false; if (view !== 'goals' || tab === 'history') { view = 'goals'; tab = null; draw(); return true; } return false; },
  async saveReady(ok) { if (!ok) return; try { await backup(s => { for (let i = 0, j; i < s.length; i = j) { j = Math.min(s.length, i + 5e5); if (/[\uD800-\uDBFF]/.test(s[j - 1])) j++; phone.saveChunk(s.slice(i, j)); } }); snack(phone.saveEnd() === false ? 'The backup was not saved. Check the free space.' : 'Backup saved.'); } catch (e) { phone.saveEnd(); snack('The backup failed: ' + e.message); } },
  say: t => snack(t), backup, restore,
};
load(); phone.set(JSON.stringify(S)); draw();
