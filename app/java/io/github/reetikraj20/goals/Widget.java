package io.github.reetikraj20.goals;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.net.Uri;
import android.os.Bundle;
import android.util.TypedValue;
import android.view.View;
import android.widget.RemoteViews;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

/** The Home screen widget, in four layouts: small, wide, tall and large. A view that a layout lacks is skipped. */
public class Widget extends AppWidgetProvider {
    private static final String SHOW = "show", NEXT = "next", HIDE = "hide", TURN = "turn", DAY = "day";
    private static final int FIXED = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE, OPEN = PendingIntent.FLAG_UPDATE_CURRENT | 0x02000000; // FLAG_MUTABLE, for the rows of the list
    private static final int[] ON = {R.id.short_on, R.id.mid_on, R.id.long_on, R.id.plan_on}, OFF = {R.id.short_off, R.id.mid_off, R.id.long_off, R.id.plan_off};
    private static final int[] BARS = {R.id.bar_short, R.id.bar_mid, R.id.bar_long}, SUMS = {R.id.sum_short, R.id.sum_mid, R.id.sum_long}, OVER = {R.id.over_short, R.id.over_mid, R.id.over_long};

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction(), what = i.getData() == null ? "" : i.getData().getSchemeSpecificPart();
        if (SHOW.equals(a)) new Store(c).show(what);
        else if (NEXT.equals(a)) new Store(c).next();
        else if (HIDE.equals(a)) { new Store(c).hide(); Remind.clear(c); }
        else if (TURN.equals(a)) new Store(c).turn("back".equals(what) ? -1 : 1);
        else if (!DAY.equals(a) && !Intent.ACTION_TIME_CHANGED.equals(a) && !Intent.ACTION_TIMEZONE_CHANGED.equals(a)) { super.onReceive(c, i); return; }
        refresh(c);
    }
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle b) { refresh(c); }

    static void refresh(Context c) {
        Remind.sync(c);
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, Widget.class));
        if (ids.length == 0) return;
        for (int id : ids) {
            Bundle b = m.getAppWidgetOptions(id);
            int w = b.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH), h = b.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT);
            m.updateAppWidget(id, draw(c, w > 0 ? w : 180, h > 0 ? h : 200));
        }
        m.notifyAppWidgetViewDataChanged(ids, R.id.list);
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_MONTH, 1);
        next.set(Calendar.HOUR_OF_DAY, 0); next.set(Calendar.MINUTE, 0); next.set(Calendar.SECOND, 5);
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).set(AlarmManager.RTC, next.getTimeInMillis(), tell(c, DAY, ""));
    }

    private static PendingIntent tell(Context c, String action, String what) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(action).setData(Uri.parse("do:" + what)), FIXED); }
    private static PendingIntent app(Context c, String what) { return PendingIntent.getActivity(c, 0, new Intent(c, Main.class).setAction(what).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FIXED); }
    /** The day and month, and the year if it is another one. */
    static String date(long day) { return date(day, false); }
    /** brief: of another year only the month and the year */
    static String date(long day, boolean brief) {
        SimpleDateFormat y = new SimpleDateFormat("yyyy", Locale.US);
        y.setTimeZone(TimeZone.getTimeZone("UTC"));
        boolean same = y.format(new Date(day * 86400000L)).equals(y.format(new Date(Store.today() * 86400000L)));
        SimpleDateFormat f = new SimpleDateFormat(android.text.format.DateFormat.getBestDateTimePattern(Locale.getDefault(), same ? "MMMd" : brief ? "MMMy" : "MMMdy"), Locale.getDefault());
        f.setTimeZone(TimeZone.getTimeZone("UTC"));
        return f.format(new Date(day * 86400000L));
    }
    /** The phone's text size, as far as a widget has room for it. The layouts set type in dp, and the lists and notes grow by this. */
    static float type(Context c) { return Math.min(1.2f, Math.max(0.9f, c.getResources().getConfiguration().fontScale)); }
    static void size(RemoteViews v, float dp, int... ids) { for (int id : ids) v.setTextViewTextSize(id, TypedValue.COMPLEX_UNIT_DIP, dp); }
    private static String now(String pattern) { return new SimpleDateFormat(pattern, Locale.getDefault()).format(new Date()); }
    private static void see(RemoteViews v, boolean on, int... ids) { for (int id : ids) v.setViewVisibility(id, on ? View.VISIBLE : View.GONE); }
    /** The largest of 34, 28 and 20 that fits. */
    private static float heroSize(String text, int room, int most) { for (int s : new int[] {34, 28}) if (s <= most && text.length() * 0.56f * s <= room) return s; return 20; }

    static RemoteViews draw(Context c, int W, int H) {
        Store s = new Store(c);
        boolean broad = W >= 250, high = H >= 280, wide = broad && !high, large = broad && high, small = !broad && !high;
        float px = c.getResources().getDisplayMetrics().density, type = type(c);
        int room = W - 40, left = wide ? Math.round((room - 20) * 0.42f) : room;
        boolean low = small && H < 240, flat = small && H < 190, tiny = H < 150; // room for one short row, for its words alone, for no buttons
        if (s.hidden()) return calendar(c, wide, tiny, small && H < 230, wide ? room - 20 - left : room, wide ? H - 40 : H - 180, px);

        String view = s.view();
        boolean plan = "plan".equals(view) && s.pages() > 0, past = "history".equals(view);
        if (!plan && !past) view = Store.TERMS[Store.index(view)];
        RemoteViews v = new RemoteViews(c.getPackageName(), large ? R.layout.large : wide ? R.layout.wide : high ? R.layout.tall : R.layout.small);
        size(v, 13 * type, R.id.note, R.id.note_late, R.id.from, R.id.to, R.id.to_late, R.id.empty);
        String hero, note = "";
        boolean late = false; // the note in red
        int at = plan ? 3 : past ? -1 : Store.index(view);
        v.setTextViewText(R.id.term, plan ? "Plan" : past ? "History" : left >= 135 ? Store.NAMES[at] : Store.NAMES[at].replace(" term", ""));
        see(v, !past, R.id.caret);
        for (int i = 0; i < 4; i++) { see(v, i == at, ON[i]); see(v, i != at && (i < 3 || s.pages() > 0), OFF[i]); if (i < 3 || s.pages() > 0) v.setOnClickPendingIntent(OFF[i], tell(c, SHOW, i < 3 ? Store.TERMS[i] : "plan")); }

        if (plan) {
            JSONObject page = s.plan(s.page());
            hero = page.optString("name");
            String when = s.when(page), more = page.optString("note");
            note = when.isEmpty() ? more : more.isEmpty() ? when : when + " · " + more;
            if (note.length() * 7 * type > left && !when.isEmpty()) note = when;
            v.setTextViewText(R.id.count, (s.page() + 1) + " of " + s.pages());
        } else if (past) {
            List<JSONObject> all = s.completed();
            int tardy = 0, n = 0;
            for (JSONObject g : all) if (!g.optBoolean("gone")) { n++; if (s.late(g) > 0) tardy++; }
            hero = n + " done";
            note = tardy > 0 ? tardy + " late" : "all on time";
            v.setTextViewText(R.id.from, n - tardy + " on time");
            v.setTextViewText(R.id.to, tardy + " late"); v.setTextViewText(R.id.to_late, tardy + " late");
            see(v, tardy == 0, R.id.to); see(v, tardy > 0, R.id.to_late);
            float gap = n > tardy && tardy > 0 ? 4 : 0, cut = n == 0 ? 0 : (left - gap) * (n - tardy) / n;
            v.setImageViewBitmap(R.id.on_time, pill(left, 0, cut, px)); v.setImageViewBitmap(R.id.too_late, pill(left, cut + gap, n == 0 ? 0 : left, px)); v.setImageViewBitmap(R.id.nothing, pill(left, 0, n == 0 ? left : 0, px));
        } else {
            int open = 0, over = 0;
            Long next = null;
            List<JSONObject> goals = s.goals(view);
            for (JSONObject g : goals) if (!Store.done(g)) { open++; Long d = s.due(g); if (s.late(g) > 0) over++; else if (d != null && (next == null || d < next)) next = d; }
            hero = goals.isEmpty() ? ((large ? room - 108 : left) < 140 ? "No goals" : "No goals yet") : open == 0 ? "All done" : open + " to do";
            long days = next == null ? 0 : next - Store.today();
            String soon = next == null ? "" : days == 0 ? "next: today" : "next in " + Store.span(Store.today(), next, true);
            note = over > 0 ? over + " overdue" + (soon.isEmpty() || (over + " overdue · " + soon).length() * 7.2f * type > (large ? room : left) ? "" : " · " + soon) : soon.isEmpty() ? "" : "N" + soon.substring(1);
            late = over > 0;
        }
        v.setTextViewText(R.id.hero, hero); see(v, !flat, R.id.hero); see(v, !tiny, R.id.foot);
        v.setTextViewTextSize(R.id.hero, TypedValue.COMPLEX_UNIT_DIP, heroSize(hero, large ? room - 108 : left, large ? 34 : 28));
        v.setTextViewText(R.id.note, note); v.setTextViewText(R.id.note_late, note);
        boolean noted = !note.isEmpty() && !low && (wide ? H > 150 : !past);
        see(v, noted && !late, R.id.note); see(v, noted && late, R.id.note_late);
        see(v, past && (high || H > 190), R.id.road); see(v, past && !tiny, R.id.ends); // the share of goals done on time
        boolean two = large || left >= 130; // room for the button beside Add
        see(v, !plan && !past, R.id.add); see(v, past, R.id.all);
        see(v, !plan && !past && two, R.id.history); see(v, past, R.id.back);
        see(v, plan, R.id.before, R.id.after); see(v, plan && (large || left >= 130), R.id.count);

        see(v, large && H >= 480 && !plan, R.id.totals);
        if (large && H >= 480) for (int i = 0; i < 3; i++) {
            int n = 0, done = 0, over = 0;
            for (JSONObject g : s.all(Store.TERMS[i])) { n++; if (Store.done(g)) done++; else if (s.late(g) > 0) over++; }
            v.setProgressBar(BARS[i], Math.max(1, n), done, false);
            v.setTextViewText(SUMS[i], n == 0 ? "No goals" : done + " of " + n + " done"); v.setTextViewText(OVER[i], over + " overdue");
            see(v, over == 0, SUMS[i]); see(v, over > 0, OVER[i]);
        }

        int list = wide ? room - 20 - left : room;
        v.setRemoteAdapter(R.id.list, new Intent(c, Rows.class).setData(Uri.parse("rows:" + view + "/" + list + (flat ? "/flat" : low ? "/low" : ""))));
        v.setTextViewText(R.id.empty, past ? "No goals done yet" : "This page is empty");
        v.setEmptyView(R.id.list, R.id.empty);
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 1, new Intent(c, Tap.class), OPEN));
        v.setOnClickPendingIntent(R.id.root, app(c, view.equals("plan") || past ? view : "goals"));
        if (!past) { v.setOnClickPendingIntent(R.id.term, tell(c, NEXT, "")); v.setOnClickPendingIntent(R.id.caret, tell(c, NEXT, "")); }
        v.setOnClickPendingIntent(R.id.eye, tell(c, HIDE, ""));
        v.setOnClickPendingIntent(R.id.add, app(c, "add"));
        v.setOnClickPendingIntent(R.id.history, tell(c, SHOW, "history")); v.setOnClickPendingIntent(R.id.back, tell(c, SHOW, "history"));
        v.setOnClickPendingIntent(R.id.before, tell(c, TURN, "back")); v.setOnClickPendingIntent(R.id.after, tell(c, TURN, "on"));
        return v;
    }

    /** Private mode: today and the month, nothing on goals. */
    private static RemoteViews calendar(Context c, boolean wide, boolean tiny, boolean low, int w, int h, float px) {
        RemoteViews v = new RemoteViews(c.getPackageName(), wide ? R.layout.hidden_wide : R.layout.hidden);
        v.setTextViewText(R.id.week, now(w < 130 ? "EEE" : "EEEE")); v.setTextViewText(R.id.day, now("d")); v.setTextViewText(R.id.month, now("MMMM"));
        v.setOnClickPendingIntent(R.id.root, app(c, "open")); v.setOnClickPendingIntent(R.id.eye, app(c, "unlock"));
        see(v, !low, R.id.dots); see(v, !tiny, R.id.month); size(v, tiny ? 30 : 48, R.id.day);
        if (low) return v;
        Calendar k = Calendar.getInstance();
        int today = k.get(Calendar.DAY_OF_MONTH), n = k.getActualMaximum(Calendar.DAY_OF_MONTH);
        k.set(Calendar.DAY_OF_MONTH, 1);
        int blank = (k.get(Calendar.DAY_OF_WEEK) + 5) % 7, rows = (blank + n + 6) / 7;
        float cell = Math.max(8, Math.min(w / 7f, h / (float) rows)) * px;
        int[] ids = {R.id.dots_past, R.id.dots_today, R.id.dots_ahead, R.id.dots_ring};
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        for (int part = 0; part < 4; part++) { // white shapes: the layout tints each in the colors of the day or the night
            Bitmap b = Bitmap.createBitmap(Math.round(cell * 7), Math.round(cell * rows), Bitmap.Config.ARGB_8888);
            Canvas to = new Canvas(b);
            p.setColor(0xFFFFFFFF);
            for (int d = 1; d <= n; d++) {
                int i = blank + d - 1, kind = d < today ? 0 : d == today ? 1 : 2;
                p.setStyle(part == 3 ? Paint.Style.STROKE : Paint.Style.FILL); p.setStrokeWidth(2.4f * px);
                if (kind == part || (part == 3 && kind == 1)) to.drawCircle((i % 7 + 0.5f) * cell, (i / 7 + 0.5f) * cell, cell * (kind == 1 ? 0.33f : 0.38f), p);
            }
            v.setImageViewBitmap(ids[part], b);
        }
        return v;
    }
    /** A white pill from a to b in a strip that is w wide and 12 high. The layout tints it. */
    private static Bitmap pill(int w, float a, float b, float px) {
        Bitmap m = Bitmap.createBitmap(Math.max(1, Math.round(w * px)), Math.round(12 * px), Bitmap.Config.ARGB_8888);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(0xFFFFFFFF);
        if (b > a) new Canvas(m).drawRoundRect(a * px, 0, b * px, 12 * px, 6 * px, 6 * px, p);
        return m;
    }
}
