package io.github.reetikraj20.goals;

import android.content.Context;
import android.content.Intent;
import android.graphics.Paint;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONArray;
import org.json.JSONObject;

/** The rows of the widget's list: goals, examples for an empty term, completed goals, or a page of the plan. */
public class Rows extends RemoteViewsService {
    private static final String[][][] EXAMPLES = {
        {{"Academic", "Pass one exam"}, {"Career", "Update my CV"}, {"Relationship", "Call a friend"}},
        {{"Academic", "Finish a course"}, {"Career", "Learn a skill"}, {"Health", "Run 5 km"}},
        {{"Academic", "Get my degree"}, {"Career", "Find a job I love"}, {"Relationship", "Family time"}},
    };
    private static final int SOON = 7; // from this many days left, the slider reminds in another color
    private static final int[] BARS = {R.id.bar, R.id.bar_soon, R.id.bar_late}, DAYS = {R.id.days, R.id.days_soon, R.id.days_late}, DOTS = {R.drawable.dot, R.drawable.dot_soon, R.drawable.dot_late};
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) {
        String[] p = (i.getData() == null ? "short/140" : i.getData().getSchemeSpecificPart()).split("/");
        return new Factory(getApplicationContext(), p[0], Integer.parseInt(p[1]), p.length > 2, p.length > 2 && "flat".equals(p[2]));
    }

    static final class Factory implements RemoteViewsFactory {
        private final Context c;
        private final String view;
        private final boolean narrow, cut, low, flat;
        private final int room;
        private final float type;
        private String beside = "";
        private Store s;
        private List<JSONObject> goals = new ArrayList<>();
        private JSONArray rows;

        /** room: the width of the list in dp. low: there is room for one row only. flat: and not for its slider */
        Factory(Context c, String view, int room, boolean low, boolean flat) { this.c = c; this.flat = flat; this.low = low; this.room = room; this.view = view; type = low ? 1 : Widget.type(c); narrow = room / type < 190; cut = room >= 135; }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() {
            s = new Store(c);
            goals = s.hidden() ? new ArrayList<JSONObject>() : past() ? s.completed() : s.goals(view);
            rows = s.hidden() || !"plan".equals(view) ? null : s.plan(s.page()).optJSONArray("rows");
        }
        private boolean past() { return "history".equals(view); }
        private boolean examples() { return !s.hidden() && !"plan".equals(view) && !past() && goals.isEmpty(); }
        @Override public void onDestroy() {}
        @Override public int getCount() { return rows != null ? rows.length() : "plan".equals(view) ? 0 : examples() ? 3 : goals.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int i) { return rows != null || i >= goals.size() ? i : goals.get(i).optInt("id"); }
        @Override public boolean hasStableIds() { return true; }

        @Override public RemoteViews getViewAt(int i) {
            if (i >= getCount()) return null;
            if (rows != null) return plan(rows.optJSONArray(i));
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.goal_row);
            if (low) v.setViewPadding(R.id.row, 0, 0, 0, 0);
            Widget.size(v, (narrow ? 13 : 15) * type, R.id.words, R.id.struck, R.id.pale);
            Widget.size(v, 13 * type, R.id.meta, R.id.days, R.id.days_soon, R.id.days_late, R.id.late, R.id.dates, R.id.work, R.id.behind);
            see(v, false, R.id.work_line, R.id.slider, R.id.days, R.id.days_soon, R.id.days_late);
            if (examples()) {
                String[] e = EXAMPLES[Store.index(view)][i];
                v.setImageViewResource(R.id.tick, R.drawable.add_circle);
                text(v, R.id.meta, e[0]); words(v, R.id.pale, e[1]);
                see(v, false, R.id.late_line, R.id.dates, R.id.cross, R.id.undo);
                v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("do", "add:" + e[0])); v.setOnClickFillInIntent(R.id.tick, new Intent().putExtra("do", "add:" + e[0]));
                return v;
            }
            JSONObject g = goals.get(i);
            int id = g.optInt("id");
            boolean done = Store.done(g), gone = g.optBoolean("gone"), filed = g.optBoolean("filed");
            String key = past() || !done ? "gone" : "filed", words = g.optString("words");
            if (gone || (filed && !past())) {
                words(v, R.id.pale, gone ? "Removed" : "In History");
                see(v, false, R.id.tick, R.id.meta, R.id.late_line, R.id.dates, R.id.cross); see(v, true, R.id.undo);
                v.setContentDescription(R.id.undo, "Undo: " + words);
                v.setOnClickFillInIntent(R.id.undo, act(gone ? "gone" : "filed", id));
                return v;
            }
            long late = s.late(g);
            String title = g.isNull("title") ? "" : g.optString("title"), over = late > 0 ? shorten(Store.span(s.due(g), done ? g.optLong("doneOn") : Store.today(), true), " late", past() ? room - 16 - (cut ? 32 : 0) : width() - 16) : "", line;
            if (past()) line = late > 0 ? join(over, narrow ? "" : title) : narrow && !title.isEmpty() ? title : join(title, Store.NAMES[Store.index(g.optString("term"))]);
            else if (done) line = late > 0 ? join(narrow ? "" : title, over) : join(narrow ? "" : title, (narrow || title.isEmpty() ? "Done " : "done ") + Widget.date(g.optLong("doneOn"), narrow));
            else line = title;
            beside = "";
            Long due = s.due(g);
            if (!past() && !done && due != null) {
                String dates = join(title, (g.isNull("created") ? "by " : Widget.date(g.optLong("created"), true) + " – ") + Widget.date(due, true)), time = time(due, late, false);
                if (!fits(title, time)) time = time(due, late, true); // "11m 20d" where the full words have no room
                line = !narrow && fits(dates, time) ? dates : fits(title, time) ? title : "";
                slider(v, g, time, due - Store.today(), late);
            }
            boolean only = low && !(past() && late > 0);
            if (late > 0 && (done || past())) { text(v, R.id.late, line); see(v, !only, R.id.late_line); see(v, false, R.id.meta); } else { text(v, R.id.meta, only ? "" : line); see(v, false, R.id.late_line); }
            see(v, !past(), R.id.tick);
            v.setImageViewResource(R.id.tick, done ? R.drawable.done : late > 0 ? R.drawable.overdue : R.drawable.ring);
            v.setContentDescription(R.id.tick, (done ? "Done: " : late > 0 ? "Overdue: " : "Not done: ") + words);
            words(v, done && !past() ? R.id.struck : R.id.words, beside + words);
            v.setInt(R.id.struck, "setPaintFlags", Paint.ANTI_ALIAS_FLAG | Paint.STRIKE_THRU_TEXT_FLAG);
            if (past()) { String on = Widget.date(g.optLong("doneOn"), narrow), wrote = g.isNull("created") ? "" : Widget.date(g.optLong("created"), narrow); text(v, R.id.dates, wrote.isEmpty() ? "Done " + on : narrow ? wrote + " – " + on : "Written " + wrote + " · done " + on); if (low && late > 0) see(v, false, R.id.dates); } else see(v, false, R.id.dates);
            see(v, cut, R.id.cross); see(v, false, R.id.undo);
            v.setContentDescription(R.id.cross, "Remove: " + words);
            v.setOnClickFillInIntent(R.id.tick, act("toggle", id)); v.setOnClickFillInIntent(R.id.cross, act(key, id));
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("do", past() ? "history" : "goals"));
            return v;
        }

        private int width() { return room - 32 - (cut ? 32 : 0); }
        /** Do the two texts of a row's first line fit beside each other? */
        private boolean fits(String a, String b) { return (a.length() * 6.6f + b.length() * 7.2f) * type + 8 <= width(); }
        private String time(long due, long late, boolean brief) { long today = Store.today(); String t = late > 0 ? Store.span(due, today, brief) : Store.span(today, due, brief), end = late > 0 ? (brief && narrow ? " over" : " overdue") : brief && narrow ? "" : " left"; return due == today ? "Last day" : brief ? shorten(t, end, width()) : t + end; }
        /** As much of a time as has room, the large units first: "2y 11m 30d over", "2y 11m over", "2y over", "2y". */
        private String shorten(String time, String end, int width) {
            String t = time;
            while (((t + end).length() * 7.2f) * type > width && t.matches("\\d+[ym] .*")) t = t.substring(0, t.lastIndexOf(' '));
            return ((t + end).length() * 7.2f) * type > width ? t : t + end;
        }

        /** The goal's own slider and days left. */
        private void slider(RemoteViews v, JSONObject g, String text, long left, long late) {
            int kind = late > 0 ? 2 : left <= SOON ? 1 : 0, width = width();
            v.setTextViewText(DAYS[kind], text);
            double done = Store.progress(g); float used = late > 0 ? 1 : (float) s.used(g), shift = Math.max(0, width - 14) * used;
            see(v, true, DAYS[kind]); see(v, !flat, R.id.slider);
            for (int i = 0; i < 3; i++) see(v, i == kind, BARS[i]);
            v.setProgressBar(BARS[kind], 1000, done >= 0 ? (int) Math.round(1000 * done) : late > 0 ? 1000 : Math.round(1000 * (shift + 7) / Math.max(1, width)), false);
            v.setImageViewResource(R.id.dot, DOTS[kind]);
            v.setViewPadding(R.id.shift, Math.round(shift * c.getResources().getDisplayMetrics().density), 0, 0, 0);
            v.setInt(R.id.words, "setMaxLines", low ? 1 : 2);
            if (done < 0 || low) return;
            boolean slow = s.behind(g);
            String step = Store.step(g);
            // the next step gets a box, a number gets a +, and what was just tapped gets Undo
            boolean counts = g.optDouble("target", 0) > 0 && !Store.stepped(g), open = done < 1, undo = Store.undoable(g);
            int id = g.optInt("id");
            float free = width() - (open ? counts ? 32 : 30 : 0) - (undo ? 32 : 0), letter = 6.8f * type;
            String full = Store.count(g), brief = full.replaceFirst("^(\\S+) of (\\S+).*", "$1/$2"), say;
            if (slow && (brief.length() + 6) * letter + 10 > free) slow = false; // the slider still shows it
            if (slow) free -= 6 * letter + 10;
            if (!open) say = Store.stepped(g) ? full.length() * letter + 11 * letter > free ? "All done" : full + " steps done" : full;
            else if (!step.isEmpty()) say = (step.length() + full.length() + 3) * letter <= free ? step + " · " + full : (step.length() * letter <= free || free >= 9 * letter) ? step : brief.length() * letter <= free ? brief : "";
            else say = full.length() * letter <= free ? full : brief.length() * letter <= free + 4 ? brief : "";
            if (say.isEmpty()) beside = brief + " · "; // no room here: the count goes before the goal's name
            v.setTextViewText(R.id.work, say);
            see(v, open && !counts, R.id.step); see(v, open && counts, R.id.more); see(v, undo, R.id.unstep);
            v.setContentDescription(R.id.step, "Step done: " + step); v.setContentDescription(R.id.more, "One more: " + g.optString("words")); v.setContentDescription(R.id.unstep, "Undo the last step: " + g.optString("words"));
            v.setOnClickFillInIntent(R.id.step, act("more", id)); v.setOnClickFillInIntent(R.id.more, act("more", id)); v.setOnClickFillInIntent(R.id.unstep, act("less", id));
            see(v, true, R.id.work_line); see(v, slow, R.id.behind);
        }

        private RemoteViews plan(JSONArray r) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.plan_row);
            String amount = at(r, 1);
            boolean beside = !narrow || low;
            if (low) v.setViewPadding(R.id.row, 0, 0, 0, 0);
            Widget.size(v, (narrow ? 13 : 15) * type, R.id.words, R.id.amount); Widget.size(v, 13 * type, R.id.meta, R.id.below);
            v.setTextViewText(R.id.words, at(r, 0));
            v.setTextViewText(R.id.amount, amount); v.setTextViewText(R.id.below, amount); v.setTextViewText(R.id.meta, at(r, 2));
            see(v, beside && !amount.isEmpty(), R.id.amount); see(v, !beside && !amount.isEmpty(), R.id.below); see(v, !at(r, 2).isEmpty(), R.id.meta);
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("do", "plan"));
            return v;
        }
        private static Intent act(String what, int id) { return new Intent().putExtra("do", what).putExtra("id", id); }
        private static String join(String a, String b) { return a.isEmpty() ? b : b.isEmpty() ? a : a + " · " + b; }
        private static String at(JSONArray r, int i) { return r == null || r.isNull(i) ? "" : r.optString(i); }
        private static void see(RemoteViews v, boolean on, int... ids) { for (int id : ids) v.setViewVisibility(id, on ? View.VISIBLE : View.GONE); }
        private static void text(RemoteViews v, int id, String t) { v.setTextViewText(id, t); see(v, !t.isEmpty(), id); }
        private static void words(RemoteViews v, int id, String t) { for (int x : new int[] {R.id.words, R.id.struck, R.id.pale}) see(v, x == id, x); v.setTextViewText(id, t); }
    }
}
