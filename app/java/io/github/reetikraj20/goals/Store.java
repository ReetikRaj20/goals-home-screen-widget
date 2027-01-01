package io.github.reetikraj20.goals;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.List;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** The goals, as the JSON that assets/app.js writes. A day is a whole number: the count of days since 1 January 1970. */
final class Store {
    static final String[] TERMS = {"short", "mid", "long"}, NAMES = {"Short term", "Mid term", "Long term"};
    private static final int[] DAYS = {90, 180, 365};
    final JSONObject s;
    private final Context context;

    Store(Context c) { context = c; JSONObject o; try { o = new JSONObject(read(c)); } catch (JSONException e) { o = new JSONObject(); } s = o; }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("goals", Context.MODE_PRIVATE); }
    static String read(Context c) { return prefs(c).getString("state", ""); }
    static void write(Context c, String text) { prefs(c).edit().putString("state", text).commit(); }
    void save() { write(context, s.toString()); }

    static long today() {
        Calendar here = Calendar.getInstance(), utc = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
        utc.clear();
        utc.set(here.get(Calendar.YEAR), here.get(Calendar.MONTH), here.get(Calendar.DAY_OF_MONTH));
        return utc.getTimeInMillis() / 86400000L;
    }

    private static Calendar at(long day) { Calendar c = Calendar.getInstance(TimeZone.getTimeZone("UTC")); c.setTimeInMillis(day * 86400000L); return c; }
    private static long addMonths(long day, int n) { Calendar c = at(day); c.add(Calendar.MONTH, n); return c.getTimeInMillis() / 86400000L; }
    /** The time between two days in years, months and days of the calendar. brief: "1y 2m 3d" from a month on, else "1 yr 2 mon 3 days". The same rule as span() in app.js. */
    static String span(long a, long b, boolean brief) {
        int m = 0;
        while (addMonths(a, m + 1) <= b) m++;
        long[] n = {m / 12, m % 12, b - addMonths(a, m)};
        String[] words = {" yr", " mon", " day"}, letters = {"y", "m", "d"};
        StringBuilder t = new StringBuilder();
        for (int i = 0; i < 3; i++) if (n[i] > 0) t.append(t.length() > 0 ? " " : "").append(n[i]).append(brief && m > 0 ? letters[i] : words[i] + (i < 2 || n[i] == 1 ? "" : "s"));
        return t.length() == 0 ? "0 days" : t.toString();
    }

    private static Long day(JSONObject o, String key) { return o == null || o.isNull(key) ? null : Long.valueOf(o.optLong(key)); }
    boolean hidden() { return s.optBoolean("hidden"); }
    /** What the widget shows: a term, the plan or the history. */
    String view() { return s.optString("widget", s.optString("term", "short")); }
    private String term() { String t = s.optString("widgetTerm", s.optString("term", "short")); return TERMS[index(t)]; }
    void show(String view) {
        settle();
        if ("history".equals(view) && "history".equals(view())) view = term();
        put(s, "widget", view);
        if (!"history".equals(view) && !"plan".equals(view)) put(s, "widgetTerm", view);
        save();
    }
    static void put(JSONObject o, String key, Object value) { try { o.put(key, value); } catch (JSONException e) { throw new IllegalStateException(e); } }
    static int index(String term) { for (int i = 0; i < 3; i++) if (TERMS[i].equals(term)) return i; return 0; }
    long start() { Long a = day(s, "start"), b = day(s, "began"); return a != null ? a : b != null ? b : today(); }
    long end(String term) { Long e = day(s.optJSONObject("ends"), term); return e != null ? e : start() + DAYS[index(term)]; }
    static boolean done(JSONObject g) { return !g.isNull("doneOn"); }

    /** The same rule as due() in app.js. */
    Long due(JSONObject g) {
        Long by = day(g, "by"), due = day(g, "due"), created = day(g, "created");
        if (by != null) return by;
        if (due != null && (done(g) || due < today())) return due;
        long end = end(g.optString("term"));
        return done(g) || (created != null && end < created) ? null : Long.valueOf(end);
    }
    /** The share of a goal's time that is used, from the day it was added to its deadline. */
    double used(JSONObject g) { Long due = due(g), from = day(g, "created"); if (due == null) return 0; if (from == null) from = Math.min(start(), due); return due > from ? Math.min(1, Math.max(0, (today() - from) / (double) (due - from))) : 1; }
    private static int ticked(JSONArray steps) { int n = 0; for (int i = 0; i < steps.length(); i++) if (!steps.optJSONObject(i).isNull("on")) n++; return n; }
    private static JSONArray steps(JSONObject g) { JSONArray a = g.optJSONArray("steps"); return a == null || a.length() == 0 ? null : a; }
    private static String number(double x) { return x == Math.rint(x) ? String.valueOf((long) x) : String.valueOf(x); }
    /** How much is done, 0 to 1, by steps or by a number. -1: the goal tracks neither. The same rules as in app.js. */
    static double progress(JSONObject g) { JSONArray a = steps(g); double target = g.optDouble("target", 0); return a != null ? ticked(a) / (double) a.length() : target > 0 ? Math.min(1, Math.max(0, g.optDouble("at", 0) / target)) : -1; }
    boolean behind(JSONObject g) { double p = progress(g); return !done(g) && due(g) != null && late(g) == 0 && p >= 0 && p < 1 && used(g) - p > 0.15; }
    static String count(JSONObject g) { JSONArray a = steps(g); return a != null ? ticked(a) + " of " + a.length() : number(g.optDouble("at", 0)) + " of " + number(g.optDouble("target", 0)) + (g.isNull("unit") ? "" : " " + g.optString("unit")); }
    /** The next step, or nothing. */
    static String step(JSONObject g) { JSONArray a = steps(g); for (int i = 0; a != null && i < a.length(); i++) if (a.optJSONObject(i).isNull("on")) return a.optJSONObject(i).optString("w"); return ""; }
    /** The last day of the weekly review, today included. Its day of the week is set in the app, 0 is Sunday. */
    long reviewStart() { long t = today(); return t - ((t + 4 - s.optInt("reviewDay", 0)) % 7 + 7) % 7; }
    /** When reminders come, in minutes from midnight. */
    int remindAt() { return s.optInt("remindAt", 540); }
    /** Does the weekly review wait? The same rule as reviewDue() in app.js. */
    boolean review() {
        Long last = day(s, "reviewed");
        if (last != null && last >= reviewStart()) return false;
        JSONArray all = s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); Long created = g == null ? null : day(g, "created"); if (g != null && !done(g) && !g.optBoolean("gone") && (created == null || created < reviewStart())) return true; }
        return false;
    }
    /** What to remind of today: 7 once 7 days or fewer are left, 0 on the last day, -1 nothing. A goal that was written later than that gets no first reminder. */
    int remind(JSONObject g) {
        Long due = due(g), created = day(g, "created");
        if (done(g) || g.optBoolean("gone") || due == null) return -1;
        long left = due - today();
        if (left == 0) return created != null && created == today() ? -1 : 0;
        return left > 0 && left <= 7 && (created == null || created <= due - 7) ? 7 : -1;
    }
    long late(JSONObject g) { Long due = due(g); return due == null ? 0 : Math.max(0, (done(g) ? g.optLong("doneOn") : today()) - due); }

    /** The goals on the list, the nearest deadline first, the completed ones last. */
    List<JSONObject> goals(String term) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray all = s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g != null && term.equals(g.optString("term")) && !g.optBoolean("old")) out.add(g); }
        Collections.sort(out, new Comparator<JSONObject>() { @Override public int compare(JSONObject a, JSONObject b) { if (done(a) != done(b)) return done(a) ? 1 : -1; Long x = due(a), y = due(b); int d = Long.compare(x == null ? Long.MAX_VALUE : x, y == null ? Long.MAX_VALUE : y); return d != 0 ? d : a.optInt("id") - b.optInt("id"); } });
        return out;
    }

    List<JSONObject> all(String term) { List<JSONObject> out = new ArrayList<>(); JSONArray a = s.optJSONArray("items"); for (int i = 0; a != null && i < a.length(); i++) { JSONObject g = a.optJSONObject(i); if (g != null && term.equals(g.optString("term")) && !g.optBoolean("gone")) out.add(g); } return out; }

    /** Every completed goal, the newest first. */
    List<JSONObject> completed() {
        List<JSONObject> out = new ArrayList<>();
        JSONArray all = s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g != null && done(g)) out.add(g); }
        Collections.sort(out, new Comparator<JSONObject>() { @Override public int compare(JSONObject a, JSONObject b) { int d = Long.compare(b.optLong("doneOn"), a.optLong("doneOn")); return d != 0 ? d : b.optInt("id") - a.optInt("id"); } });
        return out;
    }

    private JSONObject find(int id) { JSONArray all = s.optJSONArray("items"); for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g != null && g.optInt("id") == id) return g; } return null; }

    void toggle(int id) {
        JSONObject g = find(id);
        if (g == null) return;
        if (done(g)) put(g, "doneOn", JSONObject.NULL);
        else { Long due = due(g); put(g, "due", due == null ? JSONObject.NULL : due); put(g, "doneOn", today()); }
        save();
    }

    static boolean stepped(JSONObject g) { return steps(g) != null; }
    static boolean undoable(JSONObject g) { JSONArray back = g.optJSONArray("back"); return back != null && back.length() > 0; }
    /** The widget ticks the next step, or adds one to the number. "back" keeps what each tap changed, for Undo, until the next list or the app. */
    void more(int id) {
        JSONObject g = find(id);
        if (g == null || done(g) || progress(g) < 0 || progress(g) >= 1) return;
        JSONArray steps = steps(g), back = undoable(g) ? g.optJSONArray("back") : new JSONArray();
        if (steps == null) { double at = g.optDouble("at", 0); put(back, at); put(g, "at", at + 1); }
        else for (int i = 0; i < steps.length(); i++) if (steps.optJSONObject(i).isNull("on")) { put(back, i); put(steps.optJSONObject(i), "on", today()); break; }
        put(g, "back", back);
        save();
    }
    void less(int id) {
        JSONObject g = find(id);
        if (g == null || done(g) || !undoable(g)) return;
        JSONArray steps = steps(g), back = g.optJSONArray("back"), rest = new JSONArray();
        for (int i = 0; i < back.length() - 1; i++) rest.put(back.opt(i));
        if (steps == null) put(g, "at", back.optDouble(back.length() - 1));
        else { JSONObject step = steps.optJSONObject(back.optInt(back.length() - 1)); if (step != null) put(step, "on", JSONObject.NULL); }
        put(g, "back", rest);
        save();
    }
    private static void put(JSONArray a, double x) { try { a.put(x); } catch (JSONException e) { throw new IllegalStateException(e); } }

    /** key: gone deletes, filed takes a completed goal off the list. The row stays with Undo until the next step: settle() in app.js does the same. */
    void remove(int id, String key) { JSONObject g = find(id); if (g != null) { put(g, key, !g.optBoolean(key)); save(); } }
    void settle() {
        JSONArray all = s.optJSONArray("items"), kept = new JSONArray();
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g == null || g.optBoolean("gone")) continue; g.remove("back"); if (g.optBoolean("filed")) { g.remove("filed"); put(g, "old", true); } kept.put(g); }
        put(s, "items", kept);
    }

    void next() { String now = view(); int i = "plan".equals(now) ? 3 : index(now); show(i == 2 && pages() > 0 ? "plan" : TERMS[i >= 2 ? 0 : i + 1]); }
    void hide() { settle(); put(s, "hidden", true); save(); }

    int pages() { JSONArray p = s.optJSONArray("plan"); return p == null ? 0 : p.length(); }
    private static boolean has(JSONObject p, String key) { JSONArray a = p.optJSONArray(key); return a != null && a.length() > 0; }
    private static boolean holds(JSONArray a, int x) { for (int i = 0; i < a.length(); i++) if (a.optInt(i, -1) == x) return true; return false; }
    /** The days until a page fits: by its weekdays, its months, or its weekdays in those months. The same rule as in app.js. */
    static int wait(JSONObject p, long from) {
        boolean days = has(p, "days"), months = has(p, "months");
        if (days || months) for (int n = 0; n < 366; n++) if ((!days || holds(p.optJSONArray("days"), (int) ((from + n + 4) % 7))) && (!months || holds(p.optJSONArray("months"), at(from + n).get(Calendar.MONTH)))) return n;
        return 999;
    }
    private static int fit(JSONObject p) { return (has(p, "days") ? 2 : 0) + (has(p, "months") ? 1 : 0); }
    int best(long from) {
        int out = 0;
        for (int i = 1, a; i < pages(); i++) { int c = wait(plan(out), from); a = wait(plan(i), from); if (a < c || a == c && fit(plan(i)) > fit(plan(out))) out = i; }
        return out;
    }
    /** The page that was turned to today, else the page that fits today best, else the next one that will. */
    int page() {
        int n = pages();
        if (s.optLong("widgetPageDay") == today() && s.has("widgetPage")) return n == 0 ? 0 : Math.min(s.optInt("widgetPage"), n - 1);
        return best(today());
    }
    void turn(int by) { int n = pages(); if (n > 0) { put(s, "widgetPage", (page() + by + n) % n); put(s, "widgetPageDay", today()); save(); } }
    JSONObject plan(int i) { JSONArray p = s.optJSONArray("plan"); JSONObject o = p == null ? null : p.optJSONObject(i); return o == null ? new JSONObject() : o; }
    /** "Today", "Tomorrow", "This month" or nothing. */
    String when(JSONObject page) { int w = wait(page, today()); return w > 1 ? "" : !has(page, "days") ? w == 0 ? "This month" : "" : w == 0 ? "Today" : "Tomorrow"; }
}
