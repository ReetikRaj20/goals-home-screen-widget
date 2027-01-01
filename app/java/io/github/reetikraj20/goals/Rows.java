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

/** The rows of the widget's list. */
public class Rows extends RemoteViewsService {
    @Override public RemoteViewsFactory onGetViewFactory(Intent i) { return new Factory(getApplicationContext(), i.getData() == null ? "short" : i.getData().getSchemeSpecificPart()); }

    private static final class Factory implements RemoteViewsFactory {
        private final Context c;
        private final String view;
        private Store s;
        private List<JSONObject> goals = new ArrayList<>();
        private JSONArray rows;

        Factory(Context c, String view) { this.c = c; this.view = view; }
        @Override public void onCreate() { onDataSetChanged(); }
        @Override public void onDataSetChanged() {
            s = new Store(c);
            goals = s.hidden() ? new ArrayList<JSONObject>() : s.goals(view);
            JSONObject page = s.hidden() || !"plan".equals(view) ? null : s.plan();
            rows = page == null ? null : page.optJSONArray("rows");
        }
        @Override public void onDestroy() {}
        @Override public int getCount() { return rows != null ? rows.length() : goals.size(); }
        @Override public RemoteViews getLoadingView() { return null; }
        @Override public int getViewTypeCount() { return 2; }
        @Override public long getItemId(int i) { return rows != null || i >= goals.size() ? i : goals.get(i).optInt("id"); }
        @Override public boolean hasStableIds() { return true; }

        @Override public RemoteViews getViewAt(int i) {
            if (i >= getCount()) return null;
            if (rows != null) {
                JSONArray r = rows.optJSONArray(i);
                RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.plan_row);
                v.setTextViewText(R.id.words, text(r, 0)); v.setTextViewText(R.id.amount, text(r, 1)); v.setTextViewText(R.id.meta, text(r, 2));
                v.setViewVisibility(R.id.meta, text(r, 2).isEmpty() ? View.GONE : View.VISIBLE);
                v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("open", "plan"));
                return v;
            }
            JSONObject g = goals.get(i);
            boolean done = Store.done(g);
            long late = s.late(g);
            String title = g.isNull("title") ? "" : g.optString("title"), by = g.isNull("by") ? "" : "by " + Widget.date(g.optLong("by"));
            String meta = late > 0 ? (done ? late + (late == 1 ? " day" : " days") + " late" : "Overdue") : done ? "done " + Widget.date(g.optLong("doneOn")) : by;
            String line = title.isEmpty() ? meta.isEmpty() ? "" : Character.toUpperCase(meta.charAt(0)) + meta.substring(1) : meta.isEmpty() ? title : late > 0 && !done ? meta + " · " + title : title + " · " + meta;
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.goal_row);
            v.setImageViewResource(R.id.tick, done ? R.drawable.done : late > 0 ? R.drawable.overdue : R.drawable.ring);
            v.setContentDescription(R.id.tick, (done ? "Done: " : late > 0 ? "Overdue: " : "Not done: ") + g.optString("words"));
            v.setTextViewText(R.id.meta, line); v.setTextViewText(R.id.late, line);
            v.setViewVisibility(R.id.meta, late > 0 || line.isEmpty() ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.late, late > 0 ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.words, g.optString("words")); v.setTextViewText(R.id.struck, g.optString("words"));
            v.setInt(R.id.struck, "setPaintFlags", Paint.ANTI_ALIAS_FLAG | Paint.STRIKE_THRU_TEXT_FLAG);
            v.setViewVisibility(R.id.words, done ? View.GONE : View.VISIBLE);
            v.setViewVisibility(R.id.struck, done ? View.VISIBLE : View.GONE);
            v.setOnClickFillInIntent(R.id.tick, new Intent().putExtra("toggle", g.optInt("id")));
            v.setOnClickFillInIntent(R.id.row, new Intent().putExtra("open", "goals").putExtra("term", view));
            return v;
        }
        private static String text(JSONArray r, int i) { return r == null || r.isNull(i) ? "" : r.optString(i); }
    }
}
