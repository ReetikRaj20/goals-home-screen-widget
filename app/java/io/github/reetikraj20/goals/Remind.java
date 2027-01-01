package io.github.reetikraj20.goals;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import java.util.Calendar;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Reminders, once a day at the time that is set in the app: when 7 days are left, on the last day, and for the weekly review. */
public class Remind extends BroadcastReceiver {
    static final String PERMISSION = "android.permission.POST_NOTIFICATIONS";
    private static final String CHANNEL = "deadlines";
    private static final int REVIEW = 0; // goals count from 1

    /** The alarm of the day, a restart of the phone, an update of the app, or a new time. */
    @Override public void onReceive(Context c, Intent i) { check(c); sync(c); }

    private static NotificationManager manager(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("reminders", Context.MODE_PRIVATE); }
    private static int minutes() { Calendar now = Calendar.getInstance(); return now.get(Calendar.HOUR_OF_DAY) * 60 + now.get(Calendar.MINUTE); }
    private static boolean time(Store s) { return minutes() >= s.remindAt(); }
    static boolean allowed(Context c) {
        try { return (Boolean) NotificationManager.class.getMethod("areNotificationsEnabled").invoke(manager(c)); } // since Android 7.0
        catch (ReflectiveOperationException e) { return false; }
    }
    /** Turned on, or set to another time: the next look is at that time, today if it is still ahead. */
    static void begin(Context c) { prefs(c).edit().putLong("checked", time(new Store(c)) ? Store.today() : 0).apply(); }
    static void clear(Context c) { manager(c).cancelAll(); }

    /** Takes back what no longer holds, and sets the next alarm. */
    static void sync(Context c) {
        Store s = new Store(c);
        JSONArray all = s.s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g != null && s.remind(g) < 0) manager(c).cancel(g.optInt("id")); }
        if (!s.review()) manager(c).cancel(REVIEW);
        AlarmManager alarms = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        PendingIntent me = PendingIntent.getBroadcast(c, 0, new Intent(c, Remind.class), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (!s.s.optBoolean("remind")) { alarms.cancel(me); return; }
        Calendar next = Calendar.getInstance();
        if (time(s)) next.add(Calendar.DAY_OF_MONTH, 1);
        next.set(Calendar.HOUR_OF_DAY, s.remindAt() / 60); next.set(Calendar.MINUTE, s.remindAt() % 60); next.set(Calendar.SECOND, 0);
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, next.getTimeInMillis(), me);
    }

    private static void check(Context c) {
        Store s = new Store(c);
        if (!s.s.optBoolean("remind") || !time(s) || prefs(c).getLong("checked", 0) == Store.today() || !allowed(c)) return;
        JSONObject told, now = new JSONObject();
        try { told = new JSONObject(prefs(c).getString("told", "{}")); } catch (JSONException e) { told = new JSONObject(); }
        JSONArray all = s.s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) {
            JSONObject g = all.optJSONObject(i);
            int what = g == null ? -1 : s.remind(g);
            if (what < 0) continue;
            String key = g.optString("id"), mark = s.due(g) + ":" + what; // a new deadline reminds again
            if (!mark.equals(told.optString(key))) show(c, s, g);
            Store.put(now, key, mark);
        }
        if (s.review()) {
            String mark = String.valueOf(s.reviewStart());
            if (!mark.equals(told.optString("review")) && Store.today() - s.reviewStart() <= 1) review(c); // a day later if the phone was off
            Store.put(now, "review", mark);
        }
        prefs(c).edit().putString("told", now.toString()).putLong("checked", Store.today()).apply();
    }

    private static Notification.Builder builder(Context c) throws ReflectiveOperationException { // channels came with Android 8.0, after the version that this compiles against
        Class<?> channel = Class.forName("android.app.NotificationChannel");
        NotificationManager.class.getMethod("createNotificationChannel", channel).invoke(manager(c), channel.getConstructor(String.class, CharSequence.class, int.class).newInstance(CHANNEL, "Deadlines", 3));
        return Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(c, CHANNEL);
    }
    private static void review(Context c) {
        try {
            PendingIntent open = PendingIntent.getActivity(c, REVIEW, new Intent(c, Main.class).setAction("review").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            manager(c).notify(REVIEW, builder(c).setSmallIcon(R.drawable.notify).setColor(c.getColor(R.color.blue)).setContentTitle("Weekly review").setContentText("Two minutes to keep, move or drop your goals").setContentIntent(open).setAutoCancel(true).build());
        } catch (ReflectiveOperationException e) { /* no channel, no reminder */ }
    }
    private static void show(Context c, Store s, JSONObject g) {
        long left = s.due(g) - Store.today();
        int id = g.optInt("id");
        String title = left == 0 ? "Last day" : left + (left == 1 ? " day left" : " days left"), step = Store.step(g), text = g.optString("words") + (Store.progress(g) < 0 ? "" : " (" + Store.count(g) + ")"), secret = "A goal has a deadline coming up";
        try {
            PendingIntent open = PendingIntent.getActivity(c, id, new Intent(c, Main.class).setAction("goals").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification closed = builder(c).setSmallIcon(R.drawable.notify).setColor(c.getColor(R.color.blue)).setContentTitle("My Goals").setContentText(secret).setContentIntent(open).setAutoCancel(true).build();
            if (s.hidden()) { manager(c).notify(id, closed); return; }
            String full = step.isEmpty() ? text : text + "\nNext: " + step;
            manager(c).notify(id, builder(c).setSmallIcon(R.drawable.notify).setColor(c.getColor(R.color.blue)).setContentTitle(title).setContentText(text).setStyle(new Notification.BigTextStyle().bigText(full))
                .setVisibility(Notification.VISIBILITY_PRIVATE).setPublicVersion(closed).setContentIntent(open).setAutoCancel(true).build());
        } catch (ReflectiveOperationException e) { /* no channel, no reminder */ }
    }
}
