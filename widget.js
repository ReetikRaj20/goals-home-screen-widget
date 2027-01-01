// Goals for three terms, each with its own end date. The days count down by themselves. Private mode shows only a calendar.
// To make it yours, change the lists below: how long each term runs, the placeholders of an empty term, the goals to start with, and the plan.
const TERMS = [["short", "Short", 90], ["mid", "Mid", 180], ["long", "Long", 365]];   // key, name, days until it ends if no date is set
const PLACEHOLDERS = {   // [title, example]. A tap on one adds a goal under its title
  short: [["Academic", "Pass one exam"], ["Career", "Update my CV"], ["Relationship", "Call a friend"]],
  mid: [["Academic", "Finish a course"], ["Career", "Learn a skill"], ["Health", "Run 5 km"]],
  long: [["Academic", "Get my degree"], ["Career", "Find a job I love"], ["Relationship", "Family time"]],
};
// Goals to start with: [term, title, goal, own end date or null]. They are added once.
const GOALS = [];
// Your plan, in pages. days: 0 is Sunday, 1 is Monday. A row is [name, value, text]; value and text are optional. Set PLAN to null to leave it out.
const PLAN = { pages: [
  { name: "Monday", short: "Mon", days: [1], note: "3 tasks", rows: [["Deep work", "90 min", "Your hardest task first"], ["Exercise", "30 min", "Walk, run or gym"], ["Reading", "20 min", "One chapter"]] },
  { name: "Thursday", short: "Thu", days: [4], note: "3 tasks", rows: [["Study", "60 min", "One course lesson"], ["Exercise", "30 min", "Walk, run or gym"], ["Review", "15 min", "What moved this week"]] },
  { name: "Phases", note: "Long term", rows: [["Start", "3 months", "Build the habit"], ["Grow", "3 months", "Do a little more"], ["Keep", "6 months", "Hold the level"]] },
  { name: "Notes", note: "Good to know", rows: [["Be steady", null, "A small step each day beats one big push"], ["Look back", "Monthly", "Compare with last month"]] },
] };
const M = Modifier, P = ColorProvider;
const K = { ground: P("#FFFFFF", "#16181D"), ink: P("#15181E", "#F2F4F7"), soft: P("#586170", "#A6AEBB"), box: P("#E8ECF2", "#282C34"), accent: P("#1F5FD6", "#7FB0FF"), onAccent: P("#FFFFFF", "#0B1B33"), track: P("#D9DFE8", "#3A404B"), warn: P("#B42318", "#FF9C8F") };
const settingsOf = ctx => ctx.settings ?? Object.fromEntries(Object.entries(widget.settings).map(([k, s]) => [k, s.default]));

const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const MID = { verticalAlignment: Alignment.CenterVertically };
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-z .,:]/.test(c) ? 0.52 : c > '\u2E7F' ? 1 : 0.6), 0) * s <= room * 0.92) ?? 20;
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
const lane = (K, share, head, says) => Box(M.fillMaxWidth().height(36).semantics({ contentDescription: says }), { contentAlignment: Alignment.CenterStart }, Box(M.fillMaxWidth().height(12).background(K.track, CircleShape)), Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically }, Box(M.weight(Math.max(0.001, share || 0)).height(12).background(K.accent, RoundedCornerShape({ topStart: 6, bottomStart: 6 }))), Box(M.size(36).background(K.accent, CircleShape), { contentAlignment: Alignment.Center }, head), Spacer(M.weight(Math.max(0.001, 1 - (share || 0))))));

const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const count = (n, one, many = one + "s") => n + " " + (+n === 1 ? one : many);
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const midnights = (now, n = 3) => Array.from({ length: n }, (_, i) => { const d = new Date(now); return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} }; });

const utf8 = s => unescape(encodeURIComponent(JSON.stringify(s))).length;
const isFull = s => s.items.filter(g => !g.old).length >= 90 || utf8(s) > 60000;
const termDays = (ctx, key) => {   // the first and last day of a term
  const set = settingsOf(ctx), from = set.start ? dayOf(set.start, ctx.timeZone) : ctx.state.began ?? dayOf(ctx.now, ctx.timeZone), end = set[key] ? dayOf(set[key], ctx.timeZone) : from + TERMS.find(t => t[0] === key)[2];
  return { end, start: Math.min(from, end) };
};
// A goal: created, doneOn and due are days. due stays once it is missed or the goal is done, so a new end date does not wipe the flag.
const dueOf = (ctx, g) => { const today = dayOf(ctx.now, ctx.timeZone), { end } = termDays(ctx, g.term); return g.by != null ? g.by : g.due != null && (g.done || g.due < today) ? g.due : g.done || (g.created != null && end < g.created) ? null : end; };
const lateOf = (ctx, g) => { const due = dueOf(ctx, g), day = g.done ? g.doneOn : dayOf(ctx.now, ctx.timeZone); return due == null || day == null ? 0 : Math.max(0, day - due); };   // days over the deadline
// A removed goal stays as a row with Undo until the next step. A completed one only leaves the list: History keeps it (old).
const settle = ctx => { const s = ctx.state; s.items = s.items.filter(g => !g.gone).map(g => ({ ...g, filed: false, old: !!(g.old || g.filed), due: dueOf(ctx, g) })); };
const change = (s, id, more) => { s.items = s.items.map(g => (g.id === id ? { ...g, ...more(g) } : g)); };
const termOf = ctx => {   // what the open term shows
  const key = ctx.state.term, today = dayOf(ctx.now, ctx.timeZone), term = TERMS.find(t => t[0] === key), { start, end } = termDays(ctx, key), left = end - today;
  return { key, name: term[1], today, end, start, left, used: end > start ? Math.min(1, Math.max(0, (today - start) / (end - start))) : 1,
    value: left > 0 ? count(left, "day") : left === 0 ? "Last day" : left < 0 ? "Ended" : "No date" };
};
const shortDay = (day, ctx) => (isNaN(day) ? "" : sayDay(day, ctx.locale, partsOf(day).year === partsOf(dayOf(ctx.now, ctx.timeZone)).year ? { month: "short", day: "numeric" } : { month: "short", year: "numeric" }));

// With the day also in another year, for the dates on record
const longDay = (day, ctx) => (partsOf(day).year === partsOf(dayOf(ctx.now, ctx.timeZone)).year ? shortDay(day, ctx) : sayDay(day, ctx.locale, { month: "short", day: "numeric", year: "numeric" }));
const bar = (share, m) => Row(m.height(8).clip(CircleShape).background(K.track), share > 0 ? Box(M.weight(Math.min(1, share)).fillMaxHeight().background(K.accent)) : null, share < 1 ? Spacer(M.weight(1 - share)) : null);
const eye = hidden => IconButton(M.size(20).requiredSize(32), { onClick: action("hide") }, Icon(hidden ? "eyeSlash" : "eye", M.size(20), { tint: K.ink, contentDescription: hidden ? "Show" : "Hide goals" }));
const cycle = (t, room, m = M) => Row(m.height(32).clickable(action("pick")).semantics({ contentDescription: "Next term" }), { ...MID, horizontalArrangement: Arrangement.spacedBy(4) }, say(t.plan ? "Plan" : t.name + (room >= 135 ? " term" : ""), 17, FontWeight.SemiBold, K.ink), Icon("caretRight", M.size(20), { tint: K.soft, bold: true }));
const past = (on, m = M, size = 40) => disc(on ? "listBullet" : "history", on ? "Back to goals" : "History", action("history"), on ? K.accent : K.box, on ? K.onAccent : K.ink, m, size);
const addPill = (full, m = M, high = 40) => Button(m.height(high), { onClick: action("add"), enabled: !full, shape: CircleShape, colors: ButtonDefaults.buttonColors({ containerColor: K.accent, contentColor: K.onAccent }), contentPadding: PaddingValues({ horizontal: 10 }) }, Icon("add", M.size(20), { bold: true }), Spacer(M.width(4)), say(full ? "Full" : "Add", 15, FontWeight.SemiBold));

// The foot: Add and History. In History, what the list holds
const foot = (full, w, high, hist) => (w < 130 ? addPill(full, M.fillMaxWidth(), high) : Row(M.fillMaxWidth().height(high), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) }, hist ? say("All terms", 15, FontWeight.Medium, K.soft, M.weight(1)) : addPill(full, M.weight(1), high), past(hist)));
const flag = size => Canvas(M.size(size), { viewport: [12, 12] }, d => d.drawPath({ path: Path("M1.5 0.5L3 0.5L3 1.2L11 1.2L8.8 4.2L11 7.2L3 7.2L3 12L1.5 12Z"), color: K.warn }));
// The first of some texts that fits a width. late: in red, with a flag
const meta = (texts, width, late, open) => { const list = texts.filter(Boolean), room = width - (late ? 16 : 0), text = list.find(x => x.length * 7.2 <= room) ?? list[list.length - 1], more = width < 105 ? { fontFamily: FontFamily.Condensed } : {};
  return late ? Row({ ...MID, horizontalArrangement: Arrangement.spacedBy(4) }, open ? null : flag(12), say(text, 13, FontWeight.Bold, K.warn, M, more)) : say(text, 13, FontWeight.Normal, K.soft, M, more); };
const over = n => count(n, "day") + " late";
const rowOf = (k, gap, g, ...kids) => Row((m => (g?.tap ? m.toggleable(g.on, g.tap) : m))(M.fillMaxWidth().fillParentMaxHeight(1 / k)), { ...MID, horizontalArrangement: Arrangement.spacedBy(gap) }, kids);
const undo = (k, gap, text, size, id, key, place) => rowOf(k, gap, null, say(text, size, FontWeight.Medium, K.soft, M.weight(1)), IconButton(M.size(32), { onClick: action("remove", { id, key }) }, Icon("arrowBendUpLeft", M.size(20), { tint: K.ink, contentDescription: "Undo, " + place })));
const cross = (id, key, place) => IconButton(M.size(32), { onClick: action("remove", { id, key }) }, Icon("x", M.size(20), { tint: K.soft, contentDescription: "Remove, " + place }));
// How many lines a text takes in a width
const linesOf = (text, size, width) => text.split(" ").reduce(([n, x], word) => { const l = word.length * size * 0.56, gap = x ? size * 0.3 : 0; return x + gap + l > width && x ? [n + 1, l] : [n + Math.floor(l / width), x + gap + l]; }, [1, 0])[0];
// The goals of the open term, room x high. All rows are as high as the longest goal needs, 3 lines at most. A wide row has Remove at its end.
const goals = (ctx, t, room, high, m) => {
  const mine = ctx.state.items.filter(g => g.term === t.key && !g.old), narrow = room < 190, size = narrow ? 13 : 15, cut = room >= 135 * Math.min(ctx.fontScale, 1.5), gap = narrow ? 8 : 12, big = Math.min(ctx.fontScale, 1.5);
  const titled = !mine.length || (mine.some(g => g.title || g.created != null) && high >= (size * 3.9 + 12) * big), tag = titled ? size * 1.3 + 2 : 0, n = mine.length || 3, whole = n <= 5 && high / n >= (40 + tag / 2) * big;
  const two = (title, words, ink, more) => Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, title ? say(title, 13, FontWeight.Normal, K.soft, M, room < 125 ? { fontFamily: FontFamily.Condensed } : {}) : null, say(words, size, FontWeight.Medium, ink, M, more));
  if (!mine.length) { const k = whole && high / n < 72 ? n : Math.min(n, fits(high, 50, ctx)); return LazyColumn(m.fillMaxWidth(), items(PLACEHOLDERS[t.key], { key: p => p[0] }, ([title, words]) =>
    Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(action("add", { title })), { ...MID, horizontalArrangement: Arrangement.spacedBy(gap) }, room < 125 ? null : Icon("addCircle", M.size(20), { tint: K.soft }), two(title, words, K.soft)))); }
  const width = (room - 22 - gap - (cut ? 32 + gap : 0)) / big, fitAll = whole && Math.max(...mine.map(g => linesOf(g.words, size, width))) * size * 1.3 * big + tag * big + 6 <= high / n, most = Math.max(high >= size * 2.6 ? 2 : 1, Math.min(3, Math.floor(((fitAll ? high / n - 6 : high) - tag * big) / (size * 1.3 * big)))), need = g => linesOf(g.words, size, width);
  const pitch = Math.max(narrow ? 40 : 48, (tag + Math.min(most, Math.max(...mine.map(need))) * size * 1.3) * big + 8), k = fitAll && high / n < 72 ? n : Math.max(1, Math.floor(high / pitch));
  const day = d => longDay(d, ctx), metaOf = g => { const late = lateOf(ctx, g), T = g.title, wrote = g.created != null ? day(g.created) : null, done = g.doneOn != null ? "done " + day(g.doneOn) : "done";
    return late && !g.done ? [T && "Overdue · " + T, "Overdue"] : late ? [T && T + " · " + over(late), over(late), late + "d late", "Late"] : g.done ? [T && T + " · " + done, done[0].toUpperCase() + done.slice(1), g.doneOn != null && "Done " + shortDay(g.doneOn, ctx), "Done"] : g.by != null ? [T && T + " · by " + day(g.by), "By " + day(g.by), "By " + shortDay(g.by, ctx)] : [T && wrote && T + " · added " + wrote, T && wrote && T + " · " + wrote, T, !T && wrote && "Added " + wrote, !T && wrote, !T && shortDay(g.created, ctx)]; };
  return LazyColumn(m.fillMaxWidth(), itemsIndexed(mine, { key: (i, g) => g.id }, (i, g) => { const place = (i + 1) + " of " + mine.length, late = lateOf(ctx, g), texts = metaOf(g).filter(Boolean), key = g.done ? "filed" : "gone";
    if (g.gone || g.filed) return undo(k, gap, g.gone ? "Removed" : room < 125 ? "Filed" : "In History", size, g.id, g.gone ? "gone" : "filed", place);
    return rowOf(k, gap, { on: g.done, tap: action("toggle", { id: g.id }) },
      late && !g.done ? Box(M.size(22).border(2, K.warn, CircleShape).semantics({ contentDescription: (titled ? "Not ticked, " : "Overdue, ") + place }), { contentAlignment: Alignment.Center }, flag(10)) : tick(g.done, K.soft, K.accent, K.onAccent, (g.done ? (titled ? "Ticked, " : "Done, ") : titled ? "Not ticked, " : "Not done, ") + place),
      Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) }, titled && texts.length ? meta(texts, width, late > 0, !g.done) : null,
        say(g.words, size, FontWeight.Medium, g.done ? K.soft : K.ink, M, { maxLines: most, textDecoration: g.done ? TextDecoration.LineThrough : TextDecoration.None })),
      cut ? cross(g.id, key, place) : null); }));
};
// History: every completed goal of all terms, the newest first: written, done, and late or not
const completed = s => s.items.filter(g => g.done).sort((a, b) => (b.doneOn ?? 0) - (a.doneOn ?? 0) || b.id - a.id);
const history = (ctx, room, high, m) => {
  const all = completed(ctx.state), list = all.slice(0, 90), narrow = room < 190, size = narrow ? 13 : 15, cut = room >= 200, width = room - (cut ? 40 : 0), big = Math.min(ctx.fontScale, 1.5), full = high >= 62 * big, day = d => (d == null ? "?" : longDay(d, ctx)), brief = d => (d == null ? "?" : shortDay(d, ctx));
  if (!all.length) return Column(m.fillMaxWidth(), { verticalArrangement: Arrangement.Center, horizontalAlignment: high > 110 ? Alignment.CenterHorizontally : Alignment.Start },
    high > 110 ? [Icon("history", M.size(48), { tint: K.accent }), Spacer(M.height(8))] : null, say("No goals done yet", 13, FontWeight.Medium, K.soft, M, { maxLines: 2 }));
  const lines = full ? Math.max(1, Math.min(2, Math.floor((high - 44 * big) / (size * 1.3 * big)), Math.max(...list.map(g => linesOf(g.words, size, width / big))))) : 1, k = Math.max(1, Math.floor(high / (((full ? 40 : 20) + lines * size * 1.3) * big + 10)));
  return LazyColumn(m.fillMaxWidth(), itemsIndexed(list, { key: (i, g) => g.id }, (i, g) => { const place = (i + 1) + " of " + list.length, late = lateOf(ctx, g), name = TERMS.find(x => x[0] === g.term)[1];
    if (g.gone) return undo(k, 8, "Removed", size, g.id, "gone", place);
    return rowOf(k, 8, null, Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) },
      full ? meta(late ? [g.title && over(late) + " · " + g.title, over(late)] : [g.title && g.title + " · " + name + " term", g.title, name + " term"], width, late > 0) : null,
      say(g.words, size, FontWeight.Medium, K.ink, M, { maxLines: lines }),
      meta(full || !late ? [g.created != null && "Written " + day(g.created) + " · done " + day(g.doneOn), g.created != null && day(g.created) + " – " + day(g.doneOn), g.created != null && brief(g.created) + " – " + brief(g.doneOn), "Done " + brief(g.doneOn)] : [over(late)], width, !full && late > 0)),
      cut ? cross(g.id, "gone", place) : null); }), all.length > 90 ? item({ key: "more" }, say(all.length - 90 + " older", 13, FontWeight.Normal, K.soft)) : null);
};
// How much is done in each term, for high cells
const totals = (ctx, wide) => Column(M.fillMaxWidth().background(K.box, RoundedCornerShape(16)).padding({ horizontal: wide ? 16 : 12, vertical: 12 }), { verticalArrangement: Arrangement.spacedBy(12) }, TERMS.map(([key, name]) => {
  const all = ctx.state.items.filter(g => g.term === key && !g.gone), done = all.filter(g => g.done).length, late = all.filter(g => !g.done && lateOf(ctx, g)).length;
  return Row(M.fillMaxWidth(), { ...MID, horizontalArrangement: Arrangement.spacedBy(wide ? 12 : 4) }, say(name, 13, FontWeight.Medium, K.ink, wide ? M.width(48) : M.weight(1)),
    wide ? bar(all.length ? done / all.length : 0, M.weight(1)) : null,
    say(wide ? (late ? late + " overdue" : all.length ? done + " of " + all.length + " done" : "No goals") : done + "/" + all.length, 13, late ? FontWeight.Bold : FontWeight.Normal, late ? K.warn : K.soft, wide ? M.width(80) : M, { textAlign: TextAlign.End }));
}));
const wideLeft = w => Math.max(98, Math.round(w * 0.42)), wideGap = W => (W < 300 ? 12 : 20);
// Private mode: today and the month, nothing on goals
const calendar = ctx => {
  const E = edge(ctx), W = ctx.width, H = ctx.height, today = dayOf(ctx.now, ctx.timeZone), p = partsOf(today), blank = (partsOf(dayAt(p.year, p.month, 1)).weekday + 6) % 7;
  const data = [...Array(blank).fill(null), ...Array.from({ length: daysInMonth(p.year, p.month) }, (_, i) => (i + 1 === p.n ? 1 : i + 1 < p.n ? 0.4 : 0))];
  const dots = m => Dots(m.semantics({ contentDescription: "Month, today is day " + p.n }), { data, columns: 7, gap: 0.3, color: K.accent, empty: K.track, today: blank + p.n - 1 });
  const day = say(sayDay(today, ctx.locale, { weekday: W < 170 || (ctx.size === "wide" && W < 330) ? "short" : "long" }), 15, FontWeight.Normal, K.soft, M.weight(1)), month = say(sayDay(today, ctx.locale, { month: "long" }), 17, FontWeight.SemiBold, K.ink), n = say(p.n, 48, FontWeight.Bold, K.ink);
  if (ctx.size === "wide" && H < 160) return Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { ...MID, horizontalArrangement: Arrangement.spacedBy(12) },
    say(shortDay(today, ctx), 28, FontWeight.Bold, K.ink, M.weight(1)), dots(M.weight(1).fillMaxHeight()), eye(true));
  if (ctx.size === "wide") return Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(wideGap(W)) },
    Column(M.width(wideLeft(W - 2 * E)).fillMaxHeight(), Row(M.fillMaxWidth().height(32), MID, day, eye(true)), Spacer(M.weight(1)), n, month), dots(M.weight(1).fillMaxHeight()));
  return Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth().height(ctx.size === "large" || (ctx.size === "small" && H - 2 * E < 150) ? 36 : 32), MID, day, eye(true)), n, month, Spacer(M.height(12)), ctx.size === "small" && H < 230 ? null : dots(M.weight(1).fillMaxWidth()));
};

// The plan: pages of a table or short texts. It opens on today's page, else on the next day that has one.
const pageOf = ctx => { const pages = PLAN.pages, today = dayOf(ctx.now, ctx.timeZone), wd = partsOf(today).weekday, kept = ctx.state.page, wait = p => Math.min(...(p.days ?? []).map(d => (d - wd + 7) % 7));
  const next = pages.reduce((b, p, i) => (wait(p) < wait(pages[b]) ? i : b), 0), i = kept?.day === today && kept.i < pages.length ? kept.i : next, far = wait(pages[i]);
  return { ...pages[i], i, n: pages.length, note: [far === 0 ? "Today" : far === 1 ? "Tomorrow" : null, pages[i].note].filter(Boolean) }; };
const turn = (by, m, size = 40) => disc(by > 0 ? "caretRight" : "caretLeft", by > 0 ? "Next page" : "Page before", action("page", { by }), by > 0 ? K.accent : K.box, by > 0 ? K.onAccent : K.ink, m, size);
// A row: [name, value, text]. Value and text are optional. In a narrow room the value stands under the name
const planRows = (page, room, high, ctx, m) => {
  const stack = room < 200, size = stack ? 13 : 15, big = Math.min(ctx.fontScale, 1.5), rows = page.rows, side = v => (v && !stack ? v.length * size * 0.56 + 12 : 0), wide = Math.max(...rows.map(r => side(r[1])));
  const first = Math.max(...rows.map(r => Math.min(2, linesOf(r[0], size, (room - side(r[1])) / big)))), second = stack && rows.some(r => r[1]) ? 1 : 0, base = (first * size + second * 13) * 1.3, longest = Math.max(0, ...rows.map(r => (r[2] ? linesOf(r[2], 13, room / big) : 0)));
  const fit = Math.min(longest, 4, Math.floor((high / big - base - 4) / 16.9)), third = fit < longest ? 0 : fit, pitch = (base + third * 16.9 + 4) * big + 8, many = Math.max(1, Math.floor(high / pitch)), k = rows.length <= many && high / rows.length < 76 ? rows.length : many;
  return LazyColumn(m.fillMaxWidth(), itemsIndexed(rows, { key: (i, r) => page.i + "-" + i }, (i, [name, value, text]) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), MID,
    Column(M.weight(1), { verticalArrangement: Arrangement.spacedBy(2) },
      Row(M.fillMaxWidth(), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) }, say(name, size, FontWeight.SemiBold, K.ink, M.weight(1), { maxLines: first }), value && !stack ? say(value, size, FontWeight.Medium, K.accent) : null),
      value && stack ? say(value, 13, FontWeight.Medium, K.accent, M, room < 125 ? { fontFamily: FontFamily.Condensed } : {}) : null, text && third ? say(text, 13, FontWeight.Normal, K.soft, M, { maxLines: third }) : null))));
};
const planView = (ctx, tabs) => {
  const W = ctx.width, H = ctx.height, E = edge(ctx), w = W - 2 * E, h = H - 2 * E, p = pageOf(ctx), t = { plan: true }, size = ctx.size, note = room => { const all = p.note.join(" · "); return say(all.length * 7.2 <= room ? all : p.note.at(-1).length * 7.2 <= room ? p.note.at(-1) : p.note[0].length * 7.2 <= room ? p.note[0] : (p.i + 1) + " of " + p.n, 13, FontWeight.Normal, K.soft); };
  const named = room => (p.short && p.name.length * 11.5 > room ? p.short : p.name), head = (room, most) => say(named(room), heroSize(named(room), room * 0.94, most), FontWeight.Bold, K.ink), pages = room => Row(M.fillMaxWidth().height(40), { ...MID, horizontalArrangement: Arrangement.SpaceBetween }, turn(-1), room >= 150 ? say((p.i + 1) + " of " + p.n, 13, FontWeight.Normal, K.soft) : null, turn(1));
  if (size === "wide" && H < 160) { const rows = W >= 400; return Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) }, Column(rows ? M.width(120) : M.weight(1), cycle(t, 120), head(rows ? 120 : w - 88, 28)), rows ? planRows(p, w - 216, H - 24, ctx, M.weight(1).fillMaxHeight()) : null, turn(1), eye(false)); }
  const top = Row(M.fillMaxWidth().height(32), MID, cycle(t, w, M.weight(1)), eye(false));
  if (size === "wide") { const left = wideLeft(w), gap = wideGap(W); return Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(gap) }, Column(M.width(left).fillMaxHeight(), top, head(left, 28), h > 135 ? note(left) : null, Spacer(M.weight(1)), pages(left)), planRows(p, w - left - gap, h, ctx, M.weight(1).fillMaxHeight())); }
  if (size === "small" && h < 150) return Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth().height(36), MID, Column(M.weight(1).clickable(action("pick")).semantics({ contentDescription: "Next term" }), say("Plan", 13, FontWeight.Normal, K.soft), say(p.short ?? p.name, 17, FontWeight.Bold, K.ink)), eye(false)), planRows(p, w, h - 76, ctx, M.weight(1)), pages(w));
  if (size !== "large") return Column(M.fillMaxSize().padding(E), top, head(w, 28), note(w), Spacer(M.height(4)), planRows(p, w, h - 32 - heroSize(p.name, w, 28) * 1.2 - 72, ctx, M.weight(1)), Spacer(M.height(8)), pages(w));
  return Column(M.fillMaxSize().padding(E), tabs, Spacer(M.height(12)), Row(M.fillMaxWidth().height(44), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) }, Box(M.weight(1), head(w - 108)), turn(-1, M, 44), turn(1, M, 44)), note(w), Spacer(M.height(8)), planRows(p, w, h - 120, ctx, M.weight(1)));
};

widget = {
  initialState: {
    term: "short", hidden: false, next: 1, began: null, items: [], view: "goals", page: null, seeded: false,
  },
  settings: {
    short: { title: "Short term ends", type: "date", default: null },
    mid: { title: "Mid term ends", type: "date", default: null },
    long: { title: "Long term ends", type: "date", default: null },
    start: { title: "Counting from", type: "date", default: null },
  },
  refreshMinutes: 720,
  load(ctx) { ctx.state.items = ctx.state.items.filter(g => !g.gone); ctx.state.began ??= dayOf(ctx.now, ctx.timeZone);
    if (!ctx.state.seeded) { const s = ctx.state; s.items = [...s.items, ...GOALS.map(([term, title, words, by]) => ({ id: s.next++, term, title, words, by: by ? dayOf(by) : null, created: dayOf(ctx.now, ctx.timeZone), done: false, doneOn: null, due: null, gone: false }))]; s.seeded = true; } },
  timeline(ctx) { return midnights(ctx.now); },
  actions: {
    add(ctx, a) {   // "Career: New job" gives the goal the title Career. Any title works, and none is fine
      const s = ctx.state, [, typed, rest] = a.text.trim().match(/^([^:]{1,16}):\s+(.+)$/) ?? [], words = rest ?? a.text.trim(), title = typed?.trim() || a.title || null;
      if (!words) throw new Error("empty");
      settle(ctx);
      if (isFull(s)) throw new Error("full");
      const g = { id: s.next++, term: s.term, title, words, created: dayOf(ctx.now, ctx.timeZone), done: false, doneOn: null, due: null, gone: false };
      s.items = [...s.items, { ...g, due: dueOf(ctx, g) }];
      s.view = "goals";
    },
    toggle(ctx, a) { change(ctx.state, a.id, g => (g.done ? { done: false, doneOn: null } : { due: dueOf(ctx, g), done: true, doneOn: dayOf(ctx.now, ctx.timeZone) })); },
    remove(ctx, a) { change(ctx.state, a.id, g => ({ [a.key]: !g[a.key] })); },
    pick(ctx, a) { const s = ctx.state, keys = [...TERMS.map(t => t[0]), ...(PLAN ? ["plan"] : [])], key = a?.term ?? keys[(keys.indexOf(s.view === "plan" ? "plan" : s.term) + 1) % keys.length]; settle(ctx); s.view = key === "plan" ? "plan" : "goals"; if (key !== "plan") s.term = key; },
    page(ctx, a) { const p = pageOf(ctx); ctx.state.page = { i: (p.i + a.by + p.n) % p.n, day: dayOf(ctx.now, ctx.timeZone) }; },
    hide(ctx) { settle(ctx); ctx.state.hidden = !ctx.state.hidden; },
    history(ctx) { settle(ctx); ctx.state.view = ctx.state.view === "history" ? "goals" : "history"; },
  },
  leftOut: { small: ["remove", "history", "page"], wide: ["remove", "history", "page"], tall: ["remove", "history"] },
  lockScreen: {
    circular: ctx => { const t = termOf(ctx), h = ctx.state.hidden, n = h ? partsOf(t.today).n : Math.max(0, t.left || 0);
      return Box(M.fillMaxSize().padding(4).semantics({ contentDescription: h ? "Today is day " + n : n + " days left" }), { contentAlignment: Alignment.Center },
        h ? null : CircularProgressIndicator(M.fillMaxSize(), { progress: t.used, color: Color.White, trackColor: Color(0x40FFFFFF) }),
        Column(M.padding(8), { horizontalAlignment: Alignment.CenterHorizontally }, Text(String(n), { fontSize: 17, fontWeight: 700, lineHeight: 19, maxLines: 1 }), Text(h ? "day" : "days", { fontSize: 11, lineHeight: 12, maxLines: 1 }))); },
    rectangular: ctx => { const t = termOf(ctx), h = ctx.state.hidden;
      return Column(M.fillMaxSize().padding({ horizontal: 18, vertical: 8 }), { verticalArrangement: Arrangement.Center }, Text(h ? sayDay(t.today, ctx.locale, { weekday: "long" }) : t.name + " term", { fontSize: 12, maxLines: 1 }),
        Text(h ? shortDay(t.today, ctx) : t.left > 0 && ctx.width >= 150 ? t.value + " left" : t.value, { fontSize: ctx.width < 150 ? 14 : 18, fontWeight: 700, maxLines: 1 })); },
  },
  render(ctx) {
    const root = child => MaterialTheme({ colorScheme: { primary: K.accent, onPrimary: K.onAccent } }, Surface({ color: K.ground, contentColor: K.ink }, child));
    if (ctx.state.hidden) return root(calendar(ctx));
    const W = ctx.width, H = ctx.height, E = edge(ctx), t = termOf(ctx), full = isFull(ctx.state), w = W - 2 * E, h = H - 2 * E, size = ctx.size;
    const plan = PLAN && ctx.state.view === "plan", slim = PLAN && w < 300;
    const tabs = Row(M.fillMaxWidth(), { ...MID, horizontalArrangement: Arrangement.spacedBy(slim ? 4 : 8) }, [...TERMS, ...(PLAN ? [["plan", "Plan"]] : [])].map(([key, name]) => { const on = plan ? key === "plan" : ctx.state.view !== "history" && key === t.key;
      return Box(M.weight(1).height(36).background(on ? K.accent : K.box, CircleShape).selectable(on, action("pick", { term: key })), { contentAlignment: Alignment.Center }, say(name, slim ? 13 : 15, on ? FontWeight.Bold : FontWeight.Medium, on ? K.onAccent : K.ink)); }));
    if (plan) return root(planView(ctx, Row(M.fillMaxWidth().height(36), { ...MID, horizontalArrangement: Arrangement.spacedBy(12) }, Box(M.weight(1), tabs), eye(false))));
    const hist = ctx.state.view === "history" && (size === "large" || (size === "wide" ? H >= 160 && wideLeft(w) >= 130 : w >= 130 && h >= 150)), all = completed(ctx.state).filter(g => !g.gone), lates = all.filter(g => lateOf(ctx, g)).length;
    const value = hist ? all.length + " done" : t.value, head = (room, most) => say(value, heroSize(value, room, most), FontWeight.Bold, K.ink);
    const split = m => Row(m, { ...MID, horizontalArrangement: Arrangement.spacedBy(4) }, all.length - lates || !all.length ? Box(M.weight(Math.max(1, all.length - lates)).fillMaxHeight().background(all.length ? K.accent : K.track, CircleShape)) : null, lates ? Box(M.weight(lates).fillMaxHeight().background(K.warn, CircleShape)) : null);
    const list = (...a) => (hist ? history(ctx, ...a) : goals(ctx, t, ...a));
    const road = hist ? Box(M.fillMaxWidth().height(36), { contentAlignment: Alignment.Center }, split(M.fillMaxWidth().height(12))) : lane(K, t.used, Icon("goal", M.size(20), { tint: K.onAccent, bold: true }), share100(t.used) + " percent of the time used");
    const thin = hist ? split(M.fillMaxWidth().height(8)) : bar(Math.max(0.06, t.used), M.fillMaxWidth());
    const top = Row(M.fillMaxWidth().height(32), MID, hist ? say("History", 17, FontWeight.SemiBold, K.ink, M.weight(1)) : cycle(t, ctx.size === "wide" ? wideLeft(w) : w, M.weight(1)), eye(false));
    const until = say(hist ? (lates ? lates + " late" : "all on time") : (t.left < 0 ? "on " : "until ") + shortDay(t.end, ctx), 13, FontWeight.Normal, K.soft);

    if (ctx.size === "wide" && H < 160) {
      const rows = W >= 400;
      return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 12 }), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) },
        Column(rows ? M.width(120) : M.weight(1), cycle(t, rows ? 120 : w - 88), head(rows ? 120 : w - 88, 28)), rows ? goals(ctx, t, w - 216, H - 24, M.weight(1).fillMaxHeight()) : null,
        disc("add", full ? "Full" : "Add a goal", action("add"), K.accent, K.onAccent, M, 40, !full), eye(false)));
    }
    if (ctx.size === "wide") {
      const left = wideLeft(w), gap = wideGap(W);
      return root(Row(M.fillMaxSize().padding(E), { horizontalArrangement: Arrangement.spacedBy(gap) },
        Column(M.width(left).fillMaxHeight(), top, head(left, 28), h > 155 ? until : null, Spacer(M.weight(1)), h > 155 ? [road, Spacer(M.height(8))] : null, foot(full, left, h < 150 ? 32 : 40, hist)),
        list(w - left - gap, h, M.weight(1).fillMaxHeight())));
    }
    if (ctx.size === "small") {
      if (h < 150) return root(Column(M.fillMaxSize().padding(E), Row(M.fillMaxWidth().height(36), MID, Column(M.weight(1).clickable(action("pick")).semantics({ contentDescription: "Next term" }), say(t.name, 13, FontWeight.Normal, K.soft), say(t.value, 17, FontWeight.Bold, K.ink)), eye(false)),
        goals(ctx, t, w, h - 74, M.weight(1)), addPill(full, M.fillMaxWidth(), 32)));
      const high = 40, hs = heroSize(value, w, 28);
      return root(Column(M.fillMaxSize().padding(E), top, head(w, 28), Spacer(M.height(4)), thin, list(w, h - 32 - hs * 1.2 - high - 16, M.weight(1)), Spacer(M.height(4)), foot(full, w, high, hist)));
    }
    const large = ctx.size === "large", more = H >= 480;
    const ends = Row(M.fillMaxWidth(), { horizontalArrangement: Arrangement.SpaceBetween }, hist || w >= 130 ? say(hist ? all.length - lates + " on time" : shortDay(t.start, ctx), 13, FontWeight.Normal, K.soft) : Spacer(M.width(1)), say(hist ? lates + " late" : shortDay(t.end, ctx), 13, FontWeight.Normal, hist && lates ? K.warn : K.soft));
    const used = (large ? 36 + 12 + 44 : 32 + 42) + 36 + 16 + 20 + (large ? 0 : 48) + (more ? 130 : 0);
    return root(Column(M.fillMaxSize().padding(E),
      large ? [Row(M.fillMaxWidth().height(36), { ...MID, horizontalArrangement: Arrangement.spacedBy(12) }, Box(M.weight(1), tabs), eye(false)), Spacer(M.height(12)), Row(M.fillMaxWidth().height(44), { ...MID, horizontalArrangement: Arrangement.spacedBy(8) }, Box(M.weight(1), head(w - 108)), hist ? null : disc("add", full ? "Full" : "Add a goal", action("add"), K.accent, K.onAccent, M, 44, !full), past(hist, M, 44))] : [top, head(w)],
      Spacer(M.height(4)), road, ends, Spacer(M.height(8)), list(w, h - used, M.weight(1)), more ? [Spacer(M.height(8)), totals(ctx, large)] : null,
      large ? null : [Spacer(M.height(8)), foot(full, w, 40, hist)]));
  },
};
function share100(x) { return Math.round(x * 100); }
