'use strict';
const TERMS = { short: ['Short', 90], mid: ['Mid', 180], long: ['Long', 365] };   // name, days until it ends if no date is set
const PLACEHOLDERS = {
  short: [['Academic', 'Pass one exam'], ['Career', 'Update my CV'], ['Relationship', 'Call a friend']],
  mid: [['Academic', 'Finish a course'], ['Career', 'Learn a skill'], ['Health', 'Run 5 km']],
  long: [['Academic', 'Get my degree'], ['Career', 'Find a job I love'], ['Relationship', 'Family time']],
};
const TITLES = ['Academic', 'Career', 'Relationship', 'Health', 'Finance'];
const WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const PLAN = [
  { name: 'Monday', days: [1], note: 'An example', rows: [['Deep work', '90 min', 'Your hardest task first'], ['Exercise', '30 min', 'Walk, run or gym'], ['Reading', '20 min', 'One chapter']] },
  { name: 'Notes', days: [], note: 'Good to know', rows: [['Look back', 'Monthly', 'Compare with last month']] },
];
const I = {
  body: '<circle cx="12" cy="6" r="3.2"/><path d="M5.5 21v-3.5a6.5 6.5 0 0 1 13 0V21"/>', goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>', plan: '<rect x="4" y="5" width="16" height="16" rx="3"/><path d="M4 10h16M8 3v4M16 3v4"/>', book: '<path d="M12 6c-2-2-5-2-8-2v14c3 0 6 0 8 2 2-2 5-2 8-2V4c-3 0-6 0-8 2zM12 6v14"/>',
  eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>', gear: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  minus: '<path d="M5 12h14"/>', plus: '<path d="M12 5v14M5 12h14"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', check: '<path d="M4 12l5 6L20 6"/>', flag: '<path d="M6 21V4h12l-3 4 3 4H6" fill="currentColor"/>', edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
};
const icon = n => `<svg viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`, $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
// The phone side. In a browser, localStorage takes its place.
const phone = window.Phone ?? { get: () => localStorage.getItem('goals') ?? '', set: s => localStorage.setItem('goals', s), unlock: () => App.unlocked(), pin() {}, remind: () => App.reminded(true), mayRemind: () => true, scale: () => 1, saveBegin() {}, saveChunk() {}, saveEnd() {}, openFile() {} };

// The phone's text size. All type is in rem, so the layout knows it.
const size = d => { d.documentElement.style.fontSize = 16 * Math.min(2, Math.max(0.8, phone.scale())) + 'px'; };
// Days are whole numbers: the count of days since 1 January 1970
const today = () => { const d = new Date(); return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5; };
const toDay = s => (s ? Date.parse(s + 'T00:00:00Z') / 864e5 : null), toText = d => (d == null ? '' : new Date(d * 864e5).toISOString().slice(0, 10));
const date = d => { const x = new Date(d * 864e5), same = x.getUTCFullYear() === new Date().getFullYear(); return x.toLocaleDateString(undefined, { day: 'numeric', month: 'short', timeZone: 'UTC', ...(same ? {} : { year: 'numeric' }) }); };
// The time between two days in years, months and days of the calendar: "1 yr 2 mon 3 days". The same rule as Store.span()
const addMonths = (d, n) => { const x = new Date(d * 864e5), y = x.getUTCFullYear(), m = x.getUTCMonth() + n; return Date.UTC(y, m, Math.min(x.getUTCDate(), new Date(Date.UTC(y, m + 1, 0)).getUTCDate())) / 864e5; };
const span = (a, b) => { let m = 0; while (addMonths(a, m + 1) <= b) m++; const d = b - addMonths(a, m), n = (v, w) => (v ? [v + ' ' + w] : []), t = [...n(Math.floor(m / 12), 'yr'), ...n(m % 12, 'mon'), ...n(d, d === 1 ? 'day' : 'days')]; return t.join(' ') || '0 days'; };

let S, view = 'goals', tab = null, page = null, undo = null, timer, rv = null;
const fresh = () => ({ v: 1, items: [], ends: { short: null, mid: null, long: null }, start: null, began: today(), term: 'short', hidden: false, next: 1, remind: null, reviewed: null, reviewDay: 0, remindAt: 540, plan: PLAN });
const load = () => { let s = null; try { s = JSON.parse(phone.get()); } catch { /* first start */ } S = { ...fresh(), ...s }; S.began ??= today(); settle(); };
// What the widget took off a list is final once the app opens
const settle = () => { S.items = S.items.filter(g => !g.gone).map(({ filed, gone, back, ...g }) => (filed ? { ...g, old: true } : g)); };
const end = k => S.ends[k] ?? (S.start ?? S.began) + TERMS[k][1];
// The deadline. It stays once it is missed or the goal is done, so a new end date does not wipe the flag.
const due = g => (g.by != null ? g.by : g.due != null && (g.doneOn != null || g.due < today()) ? g.due : g.doneOn != null || (g.created != null && end(g.term) < g.created) ? null : end(g.term));
const late = g => { const d = due(g); return d == null ? 0 : Math.max(0, (g.doneOn ?? today()) - d); };
const save = () => { for (const g of S.items) g.due = due(g); phone.set(JSON.stringify(S)); draw(); };

const SOON = 7;   // from this many days left, the slider reminds in another color
const left = g => { const d = due(g); return d == null ? null : d - today(); };
// How much is done, 0 to 1, by steps or by a number. null: the goal tracks neither. The same rules as in Store.java
const progress = g => (g.steps?.length ? g.steps.filter(x => x.on != null).length / g.steps.length : g.target > 0 ? Math.min(1, Math.max(0, (g.at ?? 0) / g.target)) : null);
const from = g => g.created ?? Math.min(S.start ?? S.began, due(g) ?? 0);
const used = g => { const d = due(g), a = from(g); return d == null ? 0 : d > a ? Math.min(1, Math.max(0, (today() - a) / (d - a))) : 1; };
const behind = g => { const p = progress(g); return g.doneOn == null && due(g) != null && !late(g) && p != null && p < 1 && used(g) - p > 0.15; };
const count = g => (g.steps?.length ? g.steps.filter(x => x.on != null).length + ' of ' + g.steps.length : (g.at ?? 0) + ' of ' + g.target + (g.unit ? ' ' + esc(g.unit) : ''));
const work = g => { if (g.doneOn != null || progress(g) == null) return ''; const step = g.steps?.find(x => x.on == null), slow = behind(g) ? '<span class="soonly">Behind</span>' : '';
  return `<div class="pr">${g.steps?.length ? (step ? `<button class="nx" data-step="${g.id}" aria-label="Step done: ${esc(step.w)}"><b></b><span>${esc(step.w)}</span></button>` : '<span class="nx">All steps done</span>') + `<span class="ct">${slow}<span class="soft">${count(g)}</span></span>` : `<span class="nx">${count(g)}</span>${slow}<button class="pm" data-less="${g.id}" aria-label="One less: ${esc(g.words)}">${icon('minus')}</button><button class="pm" data-more="${g.id}" aria-label="One more: ${esc(g.words)}">${icon('plus')}</button>`}</div>`; };
// One goal with its own slider, from the day it was added to its deadline. The knob is today. The fill is what is done, or else the time that has passed.
const face = g => { const l = late(g), done = g.doneOn != null, n = left(g), d = due(g), soon = !done && !l && n != null && n <= SOON;
  const say = done ? (l ? span(d, g.doneOn) + ' late' : 'Done ' + date(g.doneOn)) : l ? span(d, today()) + ' overdue' : n == null ? '' : n ? span(today(), d) + ' left' : 'Last day', cls = l ? 'red' : soon ? 'soonly' : 'soft';
  const u = l ? 1 : used(g), p = progress(g);
  const slider = done || d == null ? '' : `<div class="sl ${l ? 'r' : soon ? 's' : ''}" role="img" aria-label="${say}${p == null ? '' : ', ' + count(g) + ' done'}"><i style="width:${(p ?? u) * 100}%"></i><b style="left:calc(${u} * (100% - 18px))"></b></div><div class="ln soft"><span>${g.created != null ? 'Added ' + date(g.created) : date(from(g))}</span><span>By ${date(d)}</span></div>`;
  return { l, done, say, cls, slider }; };
const goalRow = g => { const { l, done, say, cls, slider } = face(g);
  return `<div class="row g"><button class="ck ${done ? 'd' : l ? 'o' : ''}" data-tick="${g.id}" aria-label="${done ? 'Done' : l ? 'Overdue' : 'Not done'}: ${esc(g.words)}" aria-pressed="${done}"><b>${done ? icon('check') : l ? icon('flag') : ''}</b></button><div class="md"><button class="tx" data-edit="${g.id}"><div class="ln"><span class="soft ti">${g.title ? esc(g.title) : TERMS[g.term][0] + ' term'}</span><span class="${cls}">${say}</span></div><div class="${done ? 'done' : ''}">${esc(g.words)}</div>${slider}</button>${work(g)}</div><button class="ic x" data-del="${g.id}" aria-label="${done ? 'Clear from the list' : 'Delete'}: ${esc(g.words)}">${icon('x')}</button></div>`; };
// The weekly review waits from its day of the week on (Sunday, unless the settings say another), once there is an open goal from before that day. The same rule as Store.review()
const reviewStart = () => today() - ((today() + 4 - S.reviewDay) % 7 + 7) % 7;
const reviewDue = () => (S.reviewed ?? -1) < reviewStart() && S.items.some(g => g.doneOn == null && (g.created ?? 0) < reviewStart());
const pastRow = g => { const l = late(g); return `<div class="row"><div class="tx" style="padding-left:14px"><span class="${l ? 'red' : 'soft'}">${l ? span(due(g), g.doneOn) + ' late · ' : ''}${g.title ? esc(g.title) + ' · ' : ''}${TERMS[g.term][0]} term</span>${esc(g.words)}<span class="soft">${g.created != null ? 'Written ' + date(g.created) + ' · d' : 'D'}one ${date(g.doneOn)}</span></div><button class="ic x" data-gone="${g.id}" aria-label="Delete for good: ${esc(g.words)}">${icon('x')}</button></div>`; };
const head = t => `<div class="top"><h1>${t}</h1><button class="ic" data-do="hide" aria-label="Hide everything">${icon('eye')}</button><button class="ic" data-do="settings" aria-label="Settings">${icon('gear')}</button></div>`;
const drawGoals = () => {
  const k = tab ?? S.term, hist = k === 'history', seg = `<div class="seg">${[...Object.entries(TERMS).map(([a, b]) => [a, b[0]]), ['history', 'History']].map(([a, b]) => `<button data-tab="${a}" class="${a === k ? 'on' : ''}">${b}</button>`).join('')}</div>`;
  if (hist) { const all = S.items.filter(g => g.doneOn != null).sort((a, b) => b.doneOn - a.doneOn || b.id - a.id), n = all.filter(g => late(g)).length, ok = all.length - n;
    return head('Goals') + seg + `<div class="card"><div class="big">${all.length} done</div><div class="bar">${ok ? `<i style="flex:${ok}"></i>` : ''}${n ? `<i class="r" style="flex:${n}"></i>` : ''}</div><div class="sp"><span class="soft">${ok} on time</span><span class="${n ? 'red' : 'soft'}">${n} late</span></div></div><button class="btn wide" data-do="reviews">Your weekly reviews</button>` + (all.length ? `<div class="list">${all.map(pastRow).join('')}</div>` : '<div class="none">Completed goals are kept here with their dates.</div>'); }
  const mine = S.items.filter(g => g.term === k && !g.old).sort((a, b) => (a.doneOn != null) - (b.doneOn != null) || (due(a) ?? 1e9) - (due(b) ?? 1e9) || a.id - b.id), open = mine.filter(g => g.doneOn == null), over = open.filter(g => late(g)).length, next = open.find(g => left(g) >= 0 && left(g) != null);
  const slow = open.filter(behind).length, offer = reviewDue() ? `<div class="card"><b>Time for your weekly review</b><div class="soft" style="margin:4px 0 12px">Two minutes: keep, move or drop each open goal.</div><div class="acts"><button class="btn" data-do="noreview">Skip this week</button><button class="btn go" data-do="review">Start</button></div></div>` : S.remind == null && S.items.some(g => g.doneOn == null) ? `<div class="card"><b>Remind you about deadlines?</b><div class="soft" style="margin:4px 0 12px">One notification when 7 days are left, one on the last day, and one on ${DAYS[S.reviewDay]} for your weekly review.</div><div class="acts"><button class="btn" data-do="noremind">No thanks</button><button class="btn go" data-do="remind">Turn on</button></div></div>` : '';
  return head('Goals') + seg + offer + `<div class="card"><div class="sp" style="align-items:end"><div class="big">${open.length ? open.length + ' to do' : mine.length ? 'All done' : 'No goals yet'}</div><span class="${over ? 'red' : 'soonly'}">${over ? over + ' overdue' : slow ? slow + ' behind' : ''}</span></div><div class="soft" style="margin-top:6px">${next ? 'Next: ' + esc(next.words) + ', ' + (left(next) ? 'in ' + span(today(), due(next)) : 'today') : mine.length ? mine.length - open.length + ' of ' + mine.length + ' done' : 'Tap an example or + Goal to add one.'}</div></div>`
    + `<div class="list">${mine.length ? mine.map(goalRow).join('') : PLACEHOLDERS[k].map(([t, w]) => `<button class="row ph" style="width:100%" data-ph="${t}"><span class="ck">${icon('plus')}</span><span class="tx"><span class="soft">${t}</span>${w}</span></button>`).join('')}</div>`;
};
// A page can belong to weekdays, to months, or to weekdays in some months. The days until it fits, and how closely it fits. The same rule as in Store.java
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const has = l => l?.length > 0;
const wait = (p, at = today()) => { if (!has(p.days) && !has(p.months)) return 999; for (let n = 0; n < 366; n++) { const d = at + n; if ((!has(p.days) || p.days.includes((d + 4) % 7)) && (!has(p.months) || p.months.includes(new Date(d * 864e5).getUTCMonth()))) return n; } return 999; };
const fit = p => (has(p.days) ? 2 : 0) + (has(p.months) ? 1 : 0);
const todayPage = (at = today()) => S.plan.reduce((b, p, i) => { const a = wait(p, at), c = wait(S.plan[b], at); return a < c || (a === c && fit(p) > fit(S.plan[b])) ? i : b; }, 0);
// "Jan–Mar, Oct", also across the new year: "Nov–Feb"
const monthText = l => { if (!has(l)) return ''; const on = m => l.includes((m + 12) % 12), out = []; for (let m = 0; m < 12; m++) if (on(m) && !on(m - 1)) { let e = m; while (on(e + 1)) e++; out.push(e === m ? MONTHS[m] : MONTHS[m] + '–' + MONTHS[e % 12]); } return out.join(', '); };
const tabName = p => (p.days?.length === 1 ? WEEK[p.days[0]] + (has(p.months) ? ', ' + monthText(p.months) : '') : p.name);
const drawPlan = () => {
  const i = Math.min(page ?? todayPage(), S.plan.length - 1), p = S.plan[i], now = p && wait(p) === 0 ? (has(p.days) ? 'Today' : 'This month') : '', focus = S.plan.findIndex((q, n) => n !== i && !has(q.days) && has(q.months) && wait(q) === 0);
  return head('Plan') + `<div class="seg">${S.plan.map((q, n) => `<button data-page="${n}" class="${n === i ? 'on' : ''}">${esc(tabName(q))}</button>`).join('')}</div>` + (focus >= 0 && now === 'Today' ? `<button class="card foc" data-page="${focus}"><span><span class="soft">This month</span><br><b>${esc(S.plan[focus].name)}</b></span><span class="soft">Open</span></button>` : '')
    + (p ? `<div class="sp" style="align-items:center;margin:0 4px 12px"><div><div class="big" style="font-size:min(1.75rem,9vw)">${esc(p.name)}</div><span class="soft">${[now, monthText(p.months), p.note].filter(Boolean).map(esc).join(' · ')}</span></div><button class="btn" data-do="page" data-i="${i}">Edit</button></div><div class="list">${p.rows.map(([a, b, c]) => `<div class="p"><div class="sp"><b>${esc(a)}</b><em>${esc(b)}</em></div>${c ? `<div class="soft">${esc(c)}</div>` : ''}</div>`).join('') || '<div class="none">This page is empty.</div>'}</div>` : '<div class="none">Add a page for a day, a routine or your notes.</div>');
};
const draw = () => {
  $('lock').hidden = !S.hidden;
  if (S.hidden) { $('main').innerHTML = ''; $('journal').hidden = true; $('fab').hidden = true; $('nav').innerHTML = ''; close(); return drawLock(); }
  const j = view === 'journal';
  $('main').hidden = j; $('journal').hidden = !j; if (j && !$('journal').src) $('journal').src = 'journal/index.html';
  if (!j) $('main').innerHTML = `<section>${view === 'plan' ? drawPlan() : drawGoals()}</section>`;
  $('fab').hidden = j || (view === 'goals' && tab === 'history'); $('fab').innerHTML = icon('plus') + (view === 'plan' ? 'Page' : 'Goal');
  $('nav').innerHTML = [['goals', 'goal', 'Goals'], ['plan', 'plan', 'Plan'], ['journal', 'body', 'Body']].map(([a, b, c]) => `<button data-view="${a}" class="${a === view ? 'on' : ''}">${icon(b)}${c}</button>`).join('');
  const s = $('main').querySelector('.seg'), on = s?.querySelector('.on'); if (on) s.scrollLeft = on.offsetLeft - (s.clientWidth - on.offsetWidth) / 2;
};
const drawLock = () => { const d = new Date(), n = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate(), blank = (new Date(d.getFullYear(), d.getMonth(), 1).getDay() + 6) % 7;
  $('lock').innerHTML = `<div class="in"><div class="soft" style="font-size:1.125rem">${d.toLocaleDateString(undefined, { weekday: 'long' })}</div><div style="font-size:min(4.5rem,24vw);font-weight:700;line-height:1.1">${d.getDate()}</div><div style="font-size:1.375rem;font-weight:600">${d.toLocaleDateString(undefined, { month: 'long' })}</div><div id="dots">${'<i class="no"></i>'.repeat(blank)}${Array.from({ length: n }, (_, i) => `<i class="${i + 1 === d.getDate() ? 'to' : i + 1 < d.getDate() ? 'pa' : ''}"></i>`).join('')}</div><button class="btn wide" data-do="unlock">Unlock</button></div>`; };

// Sheets
const stepRow = (x = {}) => `<div class="st" data-on="${x.on ?? ''}"><button type="button" class="ck ${x.on != null ? 'd' : ''}" data-st="1" aria-label="Step done" aria-pressed="${x.on != null}"><b>${icon('check')}</b></button><input class="sw" maxlength="120" placeholder="A small next step" aria-label="Step" value="${esc(x.w)}" autocomplete="off"><button type="button" class="ic x" data-rmst="1" aria-label="Remove this step">${icon('x')}</button></div>`;
const addStep = after => { const t = document.createElement('div'); t.innerHTML = stepRow(); const row = t.firstChild; if (after) after.after(row); else $('steps').append(row); row.querySelector('input').focus(); };
const track = kind => { $('by-steps').hidden = kind !== 'steps'; $('by-number').hidden = kind !== 'number'; for (const b of $('sheet').querySelectorAll('[data-track]')) { b.classList.toggle('go', b.dataset.track === kind); b.setAttribute('aria-pressed', b.dataset.track === kind); } $('sheet').querySelector('form').dataset.track = kind; };
const sheet = html => { $('snack').hidden = true; $('sheet').innerHTML = html; $('shade').hidden = false; $('sheet').scrollTop = 0; };
const close = () => { rv = null; $('shade').hidden = true; $('sheet').innerHTML = ''; };
const goalSheet = (g, title) => { const k = g?.term ?? (tab && tab !== 'history' ? tab : S.term);
  sheet(`<form data-form="goal" data-id="${g?.id ?? ''}"><h2>${g ? 'Edit goal' : 'New goal'}</h2><label>Goal<input name="words" required maxlength="300" value="${esc(g?.words)}" autocomplete="off"></label><label>Title (optional)<input name="title" maxlength="24" value="${esc(g?.title ?? title)}" autocomplete="off"></label><div class="chips">${TITLES.map(t => `<button type="button" data-title="${t}">${t}</button>`).join('')}</div><div class="two"><label>Term<select name="term">${Object.entries(TERMS).map(([a, b]) => `<option value="${a}" ${a === k ? 'selected' : ''}>${b[0]} term</option>`).join('')}</select></label><label>End date<input type="date" name="by" required value="${toText(g ? g.by ?? due(g) ?? end(k) : end(k))}"></label></div><label style="margin-bottom:6px">Measure progress (optional)</label><div class="chips" style="margin-top:0">${[['none', 'No'], ['steps', 'Steps'], ['number', 'A number']].map(([a, b]) => `<button type="button" data-track="${a}">${b}</button>`).join('')}</div><div id="by-steps"><div id="steps">${(g?.steps ?? []).map(stepRow).join('')}</div><button type="button" class="btn" data-do="addstep" style="margin-bottom:14px">Add a step</button></div><div id="by-number" class="tri"><label>Done so far<input type="number" name="at" min="0" step="any" value="${g?.at ?? 0}"></label><label>Out of<input type="number" name="target" min="0" step="any" value="${g?.target ?? ''}"></label><label>Of what<input name="unit" maxlength="16" placeholder="books" value="${esc(g?.unit)}" autocomplete="off"></label></div><div class="acts"><button type="button" class="btn" data-do="close">Cancel</button><button class="btn go">Save</button></div></form>`);
  track(g?.steps?.length ? 'steps' : g?.target > 0 ? 'number' : 'none');
  if (!g) $('sheet').querySelector('input').focus(); };
const pageSheet = i => { const p = S.plan[i];
  sheet(`<form data-form="page" data-i="${i ?? ''}"><h2>${p ? 'Edit page' : 'New page'}</h2><label>Name<input name="name" required maxlength="30" value="${esc(p?.name)}"></label><label>Note (optional)<input name="note" maxlength="60" value="${esc(p?.note)}"></label><label style="margin-bottom:6px">Days of the week (optional)</label><div class="chips" style="margin-top:0">${[1, 2, 3, 4, 5, 6, 0].map(d => `<button type="button" data-day="${d}" class="${p?.days?.includes(d) ? 'go' : ''}" aria-pressed="${!!p?.days?.includes(d)}">${WEEK[d]}</button>`).join('')}</div><label style="margin-bottom:6px">Months of the year (optional)</label><div class="chips" style="margin-top:0">${MONTHS.map((m, n) => `<button type="button" data-month="${n}" class="${p?.months?.includes(n) ? 'go' : ''}" aria-pressed="${!!p?.months?.includes(n)}">${m}</button>`).join('')}</div><p class="soft" style="margin:-4px 0 16px">The page opens by itself on its days or in its months. Choose both for Mondays in winter, for example.</p><label>One row per line: name | amount | detail<textarea name="rows" placeholder="Reading | 20 min | One chapter">${esc(p?.rows.map(r => r.map(x => x ?? '').join(' | ').replace(/[ |]+$/, '')).join('\n'))}</textarea></label><div class="acts">${p ? `<button type="button" class="btn red" data-do="rmpage" data-i="${i}">Delete</button>` : ''}<button type="button" class="btn" data-do="close">Cancel</button><button class="btn go">Save</button></div></form>`); };
// The weekly review: one open goal at a time. Nothing changes before Save at the end.
const ANSWERS = { keep: 'Keep', move: 'Move the date', done: 'It’s done', drop: 'Drop' };
const startReview = () => { const ids = S.items.filter(g => g.doneOn == null).sort((a, b) => (due(a) ?? 1e9) - (due(b) ?? 1e9) || a.id - b.id).map(g => g.id); if (!ids.length) return snack('There are no open goals to review.'); rv = { ids, i: 0, a: {}, next: '' }; drawReview(); };
const drawReview = ask => { const keep = rv; rv.ids = rv.ids.filter(id => S.items.some(g => g.id === id && g.doneOn == null)); if (!rv.ids.length) return close(); rv.i = Math.min(rv.i, rv.ids.length);
  const n = rv.ids.length, top = `<div class="sp"><h2>Weekly review</h2><span class="soft">${rv.i < n ? rv.i + 1 + ' of ' + n : 'Summary'}</span></div><div class="bar" style="margin:0 0 18px"><i style="flex:${rv.i}"></i>${rv.i < n ? `<span style="flex:${n - rv.i}"></span>` : ''}</div>`, back = `<button type="button" class="btn" data-rv="back">${rv.i || ask ? 'Back' : 'Cancel'}</button>`;
  if (rv.i === n) { const of = k => rv.ids.filter(id => rv.a[id].what === k), name = id => S.items.find(g => g.id === id);
    sheet(`<form data-form="review-end">${top}${Object.entries({ keep: 'Kept', move: 'Moved', done: 'Done', drop: 'Dropped' }).map(([k, t]) => (of(k).length ? `<div class="rs"><b class="${k === 'drop' ? 'red' : ''}">${t} ${of(k).length}</b>${of(k).map(id => `<div class="soft">${esc(name(id).words)}${k === 'move' ? ', to ' + date(rv.a[id].to) : ''}</div>`).join('')}</div>` : '')).join('')}<label>What matters most next week? (optional)<input name="next" maxlength="200" value="${esc(rv.next)}" autocomplete="off"></label><p class="soft">You can read it again under History.</p><div class="acts">${back}<button class="btn go">Save</button></div></form>`); }
  else { const g = S.items.find(x => x.id === rv.ids[rv.i]), f = face(g), had = rv.a[g.id], p = progress(g), step = g.steps?.find(x => x.on == null);
    sheet(`<form data-form="review" data-what="${ask ?? ''}">${top}<div class="soft">${g.title ? esc(g.title) + ' · ' : ''}${TERMS[g.term][0]} term</div><div class="rw">${esc(g.words)}</div><div class="${f.cls}">${f.say}</div>${f.slider}${p == null ? '' : `<div class="ln" style="margin-top:8px"><span class="soft">${count(g)}${step ? ' · Next: ' + esc(step.w) : ''}</span>${behind(g) ? '<span class="soonly">Behind</span>' : ''}</div>`}${g.moved ? `<div class="soft" style="margin-top:8px">You have moved this date ${g.moved === 1 ? 'once' : g.moved + ' times'} before.</div>` : ''}`
      + (ask ? `<div style="height:18px"></div>${ask === 'move' ? `<label>New end date<input type="date" name="to" required min="${toText(today())}" value="${toText(had?.to ?? Math.max(due(g) ?? 0, today()) + 30)}"></label>` : ''}<label>Why? (optional)<input name="why" maxlength="200" value="${esc(had?.why)}" autocomplete="off"></label><div class="acts">${back}<button class="btn go">${ask === 'move' ? 'Move the date' : 'Drop this goal'}</button></div>`
        : `<div class="rq">${Object.entries(ANSWERS).map(([k, t]) => `<button type="button" class="btn ${k === (had?.what ?? 'keep') ? 'go' : ''}" data-rv="${k}">${t}</button>`).join('')}</div><div class="acts">${back}</div>`) + '</form>'); }
  rv = keep; };
const answer = (what, more = {}) => { rv.a[rv.ids[rv.i]] = { what, ...more }; rv.i++; drawReview(); };
const reviewBack = () => { if ($('sheet').querySelector('[name=why]')) return drawReview(); const next = $('sheet').querySelector('[name=next]'); if (next) rv.next = next.value; if (rv.i) { rv.i--; return drawReview(); } close(); };
const endReview = async next => { const before = JSON.stringify(S), lines = { keep: [], done: [], move: [], drop: [] }, why = a => (a.why ? '. Why: ' + a.why : '');
  for (const id of rv.ids) { const g = S.items.find(x => x.id === id), a = rv.a[id]; if (!g || !a) continue;
    lines[a.what].push(g.words + (a.what === 'move' ? ', from ' + (due(g) == null ? 'no date' : date(due(g))) + ' to ' + date(a.to) : '') + why(a));
    if (a.what === 'done') { g.due = due(g); g.doneOn = today(); }
    if (a.what === 'move') { g.by = a.to; g.due = null; g.moved = (g.moved ?? 0) + 1; }
    if (a.what === 'drop') S.items = S.items.filter(x => x !== g); }
  S.reviewed = today(); close(); save();
  const text = [['Kept', lines.keep], ['Done', lines.done], ['Moved', lines.move], ['Dropped', lines.drop]].filter(x => x[1].length).map(([t, l]) => t + ':\n' + l.map(x => '• ' + x).join('\n')).concat(next ? 'Next week: ' + next : []).join('\n\n');
  let old, kept = true; const KEY = REVIEWS, put = async x => { const d = await db(), o = d.transaction('docs', 'readwrite').objectStore('docs'); await ask(x ? o.put(x, KEY) : o.delete(KEY)); d.close(); };
  try { const d = await db(); old = await ask(d.transaction('docs').objectStore('docs').get(KEY)); d.close(); await put({ name: 'Weekly review', term: 'all', order: 1e15, ...old, blocks: [{ t: 'text', h: date(today()) + (date(today()).includes(new Date().getFullYear()) ? '' : ' ' + new Date().getFullYear()), v: text }, ...(old?.blocks ?? [])] }); } catch { kept = false; }
  snack(kept ? 'Review saved.' : 'Review done, but its text could not be saved.', async () => { S = JSON.parse(before); save(); if (kept) await put(old); }); };
// The reviews, the newest first, under History
const REVIEWS = 'goals/weekly-review';
const reviewDoc = async put => { const d = await db(); try { const o = d.transaction('docs', 'readwrite').objectStore('docs'), x = await ask(o.get(REVIEWS)); if (!put) return x?.blocks ?? []; await ask(o.put({ ...x, blocks: put }, REVIEWS)); } finally { d.close(); } };
const reviews = async () => { let l; try { l = await reviewDoc(); } catch { return snack('The reviews can’t be read now.'); }
  sheet(`<h2>Weekly reviews</h2>${l.map((b, i) => `<div class="rs rv"><div class="sp"><b>${esc(b.h)}</b><button class="ic x" data-rmrv="${i}" aria-label="Delete the review of ${esc(b.h)}">${icon('x')}</button></div><p>${esc(b.v ?? '')}</p></div>`).join('') || '<div class="none">Your answers are kept here after each weekly review.</div>'}<div class="acts"><button class="btn" data-do="close">Close</button></div>`); };
const settings = () => sheet(`<form data-form="dates"><h2>Settings</h2><div class="two">${Object.entries(TERMS).map(([k, t]) => `<label>${t[0]} term, usual end<input type="date" name="${k}" value="${toText(end(k))}"></label>`).join('')}<label>Terms start<input type="date" name="start" value="${toText(S.start ?? S.began)}"></label><label>Weekly review on<select name="day">${[1, 2, 3, 4, 5, 6, 0].map(d => `<option value="${d}" ${d === S.reviewDay ? 'selected' : ''}>${DAYS[d]}</option>`).join('')}</select></label><label>Notify me at<input type="time" name="at" required value="${String(Math.floor(S.remindAt / 60)).padStart(2, '0')}:${String(S.remindAt % 60).padStart(2, '0')}"></label></div><div class="acts" style="margin-bottom:22px"><button type="button" class="btn" data-do="close">Close</button><button class="btn go">Save</button></div><button type="button" class="btn wide" data-do="review">Start a weekly review</button><button type="button" class="btn wide" data-do="remind">Reminders: ${!S.remind ? 'off' : phone.mayRemind() ? 'on' : 'blocked by the phone'}</button><button type="button" class="btn wide" data-do="pin">Add the widget to the Home screen</button><button type="button" class="btn wide" data-do="backup">Save a backup file</button><button type="button" class="btn wide" data-do="restore">Restore from a backup file</button><p class="soft">The app keeps everything on this phone and sends it nowhere. If Android’s own backup is on, your Google account may hold a copy. A backup file holds your goals, plan, body journal and photos, so keep it somewhere private.</p></form>`);
const snack = (text, back, label = 'Undo') => { clearTimeout(timer); undo = back; $('snack').innerHTML = `<span>${esc(text)}</span>${back ? '<button data-do="undo">' + label + '</button>' : ''}`; $('snack').hidden = false; timer = setTimeout(() => { $('snack').hidden = true; undo = null; }, 5000); };
// More of a goal is done. At the end, offer to complete it
const more = (g, text, change) => { const before = JSON.stringify(S), was = progress(g); change(); save(); if (progress(g) === 1 && was < 1) return snack('That was the last one.', () => { const x = S.items.find(y => y.id === g.id); if (x && x.doneOn == null) { x.due = due(x); x.doneOn = today(); } save(); }, 'Complete the goal'); if (text) snack(text, () => { S = JSON.parse(before); save(); }); };
const drop = (text, change) => { const before = JSON.stringify(S); change(); save(); snack(text, () => { S = JSON.parse(before); save(); }); };

// Backup: the goals and plan, and the body journal's database with its pictures, which also keeps the weekly reviews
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
  S = { ...fresh(), ...x.state, remind: S.remind }; tab = page = null; close(); save(); snack('Backup restored.'); };

const go = {
  hide() { S.hidden = true; save(); }, unlock() { phone.unlock(); }, settings, close, pin() { phone.pin(); },
  remind() { if (S.remind && phone.mayRemind()) { S.remind = false; save(); if (!$('shade').hidden) settings(); snack('Reminders are off.'); } else phone.remind(); }, review() { startReview(); }, reviews() { reviews(); }, noreview() { S.reviewed = today(); save(); snack('See you next ' + DAYS[S.reviewDay] + '.'); }, noremind() { S.remind = false; save(); snack('You can turn them on in the settings.'); }, addstep() { addStep(); },
  page: b => pageSheet(+b.dataset.i), undo() { const f = undo; $('snack').hidden = true; undo = null; f?.(); },
  rmpage(b) { const i = +b.dataset.i; close(); page = null; drop('Page deleted', () => S.plan.splice(i, 1)); },
  backup() { phone.saveBegin('my-goals-backup-' + toText(today()) + '.json'); },
  restore() { const f = document.createElement('input'); f.type = 'file'; f.accept = 'application/json'; f.onchange = async () => { try { if (f.files[0]) await restore(await f.files[0].text()); } catch (e) { snack('Not restored: ' + e.message); } }; f.click(); },
};
document.addEventListener('click', e => {
  if (e.target === $('shade')) return rv ? undefined : close();   // a stray tap does not end a review
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, of = id => S.items.find(g => g.id === +id);
  if (b.id === 'fab') return view === 'plan' ? pageSheet() : goalSheet();
  if (d.do) return go[d.do](b);
  if (d.view) { view = d.view; page = null; $('main').scrollTop = 0; return draw(); }
  if (d.tab) { tab = d.tab; if (d.tab !== 'history') S.term = d.tab; return save(); }
  if (d.page) { page = +d.page; return draw(); }
  if (d.ph) return goalSheet(null, d.ph);
  if (d.title) { $('sheet').querySelector('[name=title]').value = d.title; return; }
  if (d.day || d.month) { b.classList.toggle('go'); b.setAttribute('aria-pressed', b.classList.contains('go')); return; }
  if (d.rmrv) return (async () => { const l = await reviewDoc(); await reviewDoc(l.filter((_, i) => i !== +d.rmrv)); close(); snack('Review deleted.', () => reviewDoc(l)); })();
  if (d.rv) return d.rv === 'back' ? reviewBack() : d.rv === 'move' || d.rv === 'drop' ? drawReview(d.rv) : answer(d.rv);
  if (d.track) { track(d.track); if (d.track === 'steps' && !$('steps').children.length) addStep(); return; }
  if (d.st) { const r = b.parentElement, on = r.dataset.on === ''; r.dataset.on = on ? today() : ''; b.classList.toggle('d', on); b.setAttribute('aria-pressed', on); return; }
  if (d.rmst) return b.parentElement.remove();
  if (d.step) { const g = of(d.step), x = g.steps.find(y => y.on == null); return more(g, 'Step done', () => { x.on = today(); }); }
  if (d.more) { const g = of(d.more); return more(g, '', () => { g.at = (g.at ?? 0) + 1; }); }
  if (d.less) { const g = of(d.less); return more(g, '', () => { g.at = Math.max(0, (g.at ?? 0) - 1); }); }
  if (d.edit) return goalSheet(of(d.edit));
  if (d.tick) { const g = of(d.tick); if (g.doneOn != null) g.doneOn = null; else { g.due = due(g); g.doneOn = today(); } return save(); }
  if (d.del) { const g = of(d.del); return g.doneOn != null ? drop('Kept in History', () => { g.old = true; }) : drop('Goal deleted', () => { S.items = S.items.filter(x => x !== g); }); }
  if (d.gone) return drop('Deleted from History', () => { S.items = S.items.filter(x => x.id !== +d.gone); });
});
// Enter in a step goes on to a new step
document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.classList.contains('sw')) { e.preventDefault(); if (e.target.value.trim()) addStep(e.target.parentElement); } });
// A new term brings its own end date, until the date is changed by hand
document.addEventListener('input', e => { if (e.target.name === 'by') e.target.dataset.own = 1; });
document.addEventListener('change', e => { const by = e.target.form?.elements.by; if (e.target.name === 'term' && by && !by.dataset.own && !S.items.find(g => g.id === +e.target.form.dataset.id)?.by) by.value = toText(end(e.target.value)); });
document.addEventListener('submit', e => { e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), kind = f.dataset.form;
  if (kind === 'review') { if (!f.dataset.what) return; const why = v.why.trim(); return answer(f.dataset.what, f.dataset.what === 'move' ? { to: toDay(v.to), why } : { why }); }
  if (kind === 'review-end') return endReview(v.next.trim());
  if (kind === 'goal') { const words = v.words.trim(); if (!words) return; const old = S.items.find(g => g.id === +f.dataset.id), x = { words, title: v.title.trim() || null, term: v.term, by: toDay(v.by) };
    const kind = f.dataset.track, steps = [...f.querySelectorAll('.st')].map(r => ({ w: r.querySelector('input').value.trim(), on: r.dataset.on === '' ? null : +r.dataset.on })).filter(s => s.w), target = +v.target || 0;
    Object.assign(x, { steps: kind === 'steps' && steps.length ? steps : null, target: kind === 'number' && target > 0 ? target : null, at: kind === 'number' && target > 0 ? Math.max(0, +v.at || 0) : null, unit: kind === 'number' && target > 0 ? v.unit.trim() || null : null });
    if (x.by === end(x.term) && !old?.by) x.by = null;   // it follows the term's date

    if (old) { if (old.due === toDay(v.by) && old.by == null && old.term === x.term) x.by = null; if (old.by !== x.by || old.term !== x.term) old.due = null; Object.assign(old, x); } else { S.items.push({ id: S.next++, created: today(), doneOn: null, due: null, old: false, ...x }); } S.term = tab = v.term; }
  if (kind === 'page') { const p = { name: v.name.trim() || 'Page', note: v.note.trim(), days: [...f.querySelectorAll('[data-day].go')].map(b => +b.dataset.day), months: [...f.querySelectorAll('[data-month].go')].map(b => +b.dataset.month), rows: v.rows.split('\n').filter(x => x.trim()).map(x => { const [a, b, ...c] = x.split('|').map(y => y.trim()); return [a, b || null, c.join(' | ') || null]; }) }; const i = f.dataset.i; if (i === '') page = S.plan.push(p) - 1; else S.plan[+i] = p; }
  if (kind === 'dates') { for (const k in TERMS) { const d = toDay(v[k]); if (d !== end(k)) S.ends[k] = d; } const s = toDay(v.start); if (s !== (S.start ?? S.began)) { for (const k in TERMS) S.ends[k] ??= end(k); S.start = s; }
    const [h, m] = v.at.split(':').map(Number), at = h * 60 + m, day = +v.day, news = at !== S.remindAt || day !== S.reviewDay; S.remindAt = at; S.reviewDay = day; close(); save(); return snack(news && !S.remind ? 'Saved. Turn reminders on to be notified.' : 'Saved.'); }
  close(); save(); });
// Files in the journal open in another app on the phone
$('journal').addEventListener('load', () => { const d = $('journal').contentDocument; if (d) size(d); });
$('journal').addEventListener('load', () => $('journal').contentDocument?.addEventListener('click', async e => { const a = e.target.closest('a[target=_blank]'); if (!a || !window.Phone) return; e.preventDefault(); try { const b = await (await fetch(a.href)).blob(); phone.openFile(a.textContent.replace(/^Open /, ''), b.type, await b64(b)); } catch { snack('This file can’t be opened.'); } }));

// Called by the phone
const App = window.App = {
  resume() { load(); draw(); }, unlocked() { S.hidden = false; save(); },
  open(what) { if (S.hidden) return phone.unlock(); close(); if (what === 'plan' || what === 'journal') view = what; else { view = 'goals'; tab = what === 'history' ? what : null; } draw(); if (what.startsWith('add')) goalSheet(null, what.slice(4)); if (what === 'review') startReview(); },
  back() { if (rv) { reviewBack(); return true; } if (!$('shade').hidden) { close(); return true; } if (S.hidden) return false; if (view !== 'goals' || tab === 'history') { view = 'goals'; tab = null; draw(); return true; } return false; },
  async saveReady(ok) { if (!ok) return; try { await backup(s => { for (let i = 0, j; i < s.length; i = j) { j = Math.min(s.length, i + 5e5); if (/[\uD800-\uDBFF]/.test(s[j - 1])) j++; phone.saveChunk(s.slice(i, j)); } }); snack(phone.saveEnd() === false ? 'The backup was not saved. Check the free space.' : 'Backup saved.'); } catch (e) { phone.saveEnd(); snack('The backup failed: ' + e.message); } },
  reminded(ok) { S.remind = ok; save(); if (!$('shade').hidden) settings(); snack(ok ? 'Reminders are on.' : 'Notifications are not allowed for this app.'); },
  say: t => snack(t), backup, restore,
};
size(document); load(); phone.set(JSON.stringify(S)); draw();
