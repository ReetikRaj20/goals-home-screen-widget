package io.github.reetikraj20.goals;

import android.content.Context;
import android.content.Intent;
import android.graphics.Paint;
import android.util.TypedValue;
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
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) {
        String[] p = (i.getData() == null ? "short/140" : i.getData().getSchemeSpecificPart()).split("/");
        return new Factory(getApplicationContext(), p[0], Integer.parseInt(p[1]), p.length > 2);
    }

    static final class Factory implements RemoteViewsFactory {
        private final Context c;
        private final String view;
        private final boolean narrow, cut, low;
        private Store s;
        private List<JSONObject> goals = new ArrayList<>();
        private JSONArray rows;

        /** room: the width of the list in dp. low: there is room for two lines only */
        Factory(Context c, String view, int room, boolean low) { this.c = c; this.low = low; this.view = view; narrow = room < 190; cut = room >= 135; }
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
            for (int id : new int[] {R.id.words, R.id.struck, R.id.pale}) v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_SP, narrow ? 13 : 15);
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
            String title = g.isNull("title") ? "" : g.optString("title"), over = late + (late == 1 ? " day late" : " days late"), line;
            if (past()) line = late > 0 ? join(over, narrow ? "" : title) : narrow && !title.isEmpty() ? title : join(title, Store.NAMES[Store.index(g.optString("term"))]);
            else if (late > 0) line = done ? join(narrow ? "" : title, over) : join("Overdue", narrow ? "" : title);
            else if (done) line = join(narrow ? "" : title, (narrow || title.isEmpty() ? "Done " : "done ") + Widget.date(g.optLong("doneOn"), narrow));
            else if (!g.isNull("by")) line = join(narrow ? "" : title, (narrow || title.isEmpty() ? "By " : "by ") + Widget.date(g.optLong("by"), narrow));
            else line = g.isNull("created") || (narrow && !title.isEmpty()) ? title : join(title, (title.isEmpty() ? "Added " : "added ") + Widget.date(g.optLong("created"), narrow));
            boolean only = low && !(past() && late > 0);
            if (late > 0) { text(v, R.id.late, line); see(v, !only, R.id.late_line); see(v, done, R.id.flag); see(v, false, R.id.meta); } else { text(v, R.id.meta, only ? "" : line); see(v, false, R.id.late_line); }
            see(v, !past(), R.id.tick);
            v.setImageViewResource(R.id.tick, done ? R.drawable.done : late > 0 ? R.drawable.overdue : R.drawable.ring);
            v.setContentDescription(R.id.tick, (done ? "Done: " : late > 0 ? "Overdue: " : "Not done: ") + words);
            words(v, done && !past() ? R.id.struck : R.id.words, words);
            v.setInt(R.id.struck, "setPaintFlags", Paint.ANTI_ALIAS_FLAG | Paint.STRIKE_THRU_TEXT_FLAG);
            if (past()) { String on = Widget.date(g.optLong("doneOn"), narrow), wrote = g.isNull("created") ? "" : Widget.date(g.optLong("created"), narrow); text(v, R.id.dates, wrote.isEmpty() ? "Done " + on : narrow ? wrote + " – " + on : "Written " + wrote + " · done " + on); if (low && late > 0) see(v, false, R.id.dates); } else see(v, false, R.id.dates);
            see(v, cut, R.id.cross); see(v, false, R.id.undo);
            v.setContentDescription(R.id.cross, "Remove: " + words);
            v.setOnClickFillInIntent(R.id.tick, act("toggle", id)); v.setOnClickFillInIntent(R.id.cross, act(key, id));
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("do", past() ? "history" : "goals"));
            return v;
        }

        private RemoteViews plan(JSONArray r) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.plan_row);
            String amount = at(r, 1);
            boolean beside = !narrow || low;
            if (low) v.setViewPadding(R.id.row, 0, 0, 0, 0);
            v.setTextViewTextSize(R.id.words, TypedValue.COMPLEX_UNIT_SP, narrow ? 13 : 15); v.setTextViewTextSize(R.id.amount, TypedValue.COMPLEX_UNIT_SP, narrow ? 13 : 15);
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
