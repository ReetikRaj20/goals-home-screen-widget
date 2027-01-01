package io.github.reetikraj20.goals;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.widget.RemoteViews;
import java.text.DateFormat;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONObject;

/** The Home screen widget: a term's countdown and goals, or today's plan. Taps open the app. */
public class Widget extends AppWidgetProvider {
    private static final String NEXT = "next", HIDE = "hide", DAY = "day";
    static final int FIXED = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE, OPEN = PendingIntent.FLAG_UPDATE_CURRENT | 0x02000000; // FLAG_MUTABLE, for the rows of the list

    @Override public void onReceive(Context c, Intent i) {
        String a = i.getAction();
        if (NEXT.equals(a)) { new Store(c).next(); refresh(c); }
        else if (HIDE.equals(a)) { new Store(c).hide(); refresh(c); }
        else if (DAY.equals(a) || Intent.ACTION_TIME_CHANGED.equals(a) || Intent.ACTION_TIMEZONE_CHANGED.equals(a)) refresh(c);
        else super.onReceive(c, i);
    }
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) { refresh(c); }
    @Override public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle b) { refresh(c); }

    static void refresh(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, Widget.class));
        if (ids.length == 0) return;
        for (int id : ids) m.updateAppWidget(id, draw(c, m.getAppWidgetOptions(id)));
        m.notifyAppWidgetViewDataChanged(ids, R.id.list);
        Calendar next = Calendar.getInstance();
        next.add(Calendar.DAY_OF_MONTH, 1);
        next.set(Calendar.HOUR_OF_DAY, 0); next.set(Calendar.MINUTE, 0); next.set(Calendar.SECOND, 5);
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).set(AlarmManager.RTC, next.getTimeInMillis(), tell(c, DAY));
    }

    private static PendingIntent tell(Context c, String action) { return PendingIntent.getBroadcast(c, 0, new Intent(c, Widget.class).setAction(action), FIXED); }
    private static PendingIntent app(Context c, String what) { return PendingIntent.getActivity(c, 0, new Intent(c, Main.class).setAction(what).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), FIXED); }
    static String date(long day) { DateFormat f = new SimpleDateFormat("d MMM", Locale.getDefault()); f.setTimeZone(TimeZone.getTimeZone("UTC")); return f.format(new Date(day * 86400000L)); }
    private static String now(String pattern) { return new SimpleDateFormat(pattern, Locale.getDefault()).format(new Date()); }

    private static RemoteViews draw(Context c, Bundle size) {
        Store s = new Store(c);
        if (s.hidden()) {
            RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.hidden);
            v.setTextViewText(R.id.week, now("EEEE")); v.setTextViewText(R.id.day, now("d")); v.setTextViewText(R.id.month, now("MMMM"));
            v.setOnClickPendingIntent(R.id.root, app(c, "open")); v.setOnClickPendingIntent(R.id.eye, app(c, "unlock"));
            return v;
        }
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget);
        String view = s.view();
        JSONObject page = "plan".equals(view) ? s.plan() : null;
        boolean plan = page != null, low = size != null && size.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 999) < 190;
        if (!plan && "plan".equals(view)) view = "short";
        v.setTextViewText(R.id.term, plan ? "Plan" : Store.NAMES[Store.index(view)]);
        if (plan) {
            v.setTextViewText(R.id.hero, page.optString("name"));
            v.setTextViewText(R.id.note, page.optString("note"));
            v.setViewVisibility(R.id.late, View.GONE);
        } else {
            long end = s.end(view), from = Math.min(s.start(), end), today = Store.today(), left = end - today;
            List<JSONObject> goals = s.goals(view);
            int over = 0, done = 0;
            for (JSONObject g : goals) { if (Store.done(g)) done++; else if (s.late(g) > 0) over++; }
            v.setTextViewText(R.id.hero, left > 1 ? left + " days" : left == 1 ? "1 day" : left == 0 ? "Last day" : "Ended");
            v.setTextViewText(R.id.note, (left < 0 ? "on " : "until ") + date(end) + (goals.isEmpty() || over > 0 ? "" : " · " + done + " of " + goals.size() + " done"));
            v.setViewVisibility(R.id.late, over > 0 ? View.VISIBLE : View.GONE);
            v.setTextViewText(R.id.late, over + " overdue");
            v.setProgressBar(R.id.bar, 1000, end > from ? (int) Math.max(20, Math.min(1000, (today - from) * 1000 / (end - from))) : 1000, false);
        }
        v.setViewVisibility(R.id.note, low ? View.GONE : View.VISIBLE);
        v.setViewVisibility(R.id.bar, plan || low ? View.GONE : View.VISIBLE);
        v.setTextViewText(R.id.empty, plan ? "This page is empty" : "No goals yet. Tap + to add one.");
        v.setRemoteAdapter(R.id.list, new Intent(c, Rows.class).setData(Uri.parse("rows:" + view)));
        v.setEmptyView(R.id.list, R.id.empty);
        v.setPendingIntentTemplate(R.id.list, PendingIntent.getActivity(c, 1, new Intent(c, Tap.class), OPEN));
        v.setOnClickPendingIntent(R.id.root, app(c, plan ? "plan" : "goals"));
        v.setOnClickPendingIntent(R.id.empty, app(c, plan ? "plan" : "add"));
        v.setOnClickPendingIntent(R.id.term, tell(c, NEXT));
        v.setOnClickPendingIntent(R.id.eye, tell(c, HIDE));
        v.setOnClickPendingIntent(R.id.add, app(c, "add"));
        return v;
    }
}
