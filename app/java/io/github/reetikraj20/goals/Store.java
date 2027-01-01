package io.github.reetikraj20.goals;

import android.content.Context;
import android.content.SharedPreferences;
import java.util.ArrayList;
import java.util.Calendar;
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

    private static Long day(JSONObject o, String key) { return o == null || o.isNull(key) ? null : Long.valueOf(o.optLong(key)); }
    boolean hidden() { return s.optBoolean("hidden"); }
    String view() { return s.optString("widget", s.optString("term", "short")); }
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
    long late(JSONObject g) { Long due = due(g); return due == null ? 0 : Math.max(0, (done(g) ? g.optLong("doneOn") : today()) - due); }

    List<JSONObject> goals(String term) {
        List<JSONObject> out = new ArrayList<>();
        JSONArray all = s.optJSONArray("items");
        for (int i = 0; all != null && i < all.length(); i++) { JSONObject g = all.optJSONObject(i); if (g != null && term.equals(g.optString("term")) && !g.optBoolean("old")) out.add(g); }
        return out;
    }

    void toggle(int id) {
        JSONArray all = s.optJSONArray("items");
        try {
            for (int i = 0; all != null && i < all.length(); i++) {
                JSONObject g = all.getJSONObject(i);
                if (g.optInt("id") != id) continue;
                if (done(g)) g.put("doneOn", JSONObject.NULL);
                else { Long due = due(g); g.put("due", due == null ? JSONObject.NULL : due); g.put("doneOn", today()); }
            }
            save();
        } catch (JSONException e) { throw new IllegalStateException(e); }
    }

    /** Short, mid, long, then the plan if there is one. */
    void next() {
        String now = view();
        int i = "plan".equals(now) ? 3 : index(now);
        String then = i == 2 && plan() != null ? "plan" : TERMS[i >= 2 ? 0 : i + 1];
        try { s.put("widget", then); save(); } catch (JSONException e) { throw new IllegalStateException(e); }
    }
    void hide() { try { s.put("hidden", true); save(); } catch (JSONException e) { throw new IllegalStateException(e); } }

    /** Today's page of the plan, else that of the next day that has one. */
    JSONObject plan() {
        JSONArray pages = s.optJSONArray("plan");
        int now = Calendar.getInstance().get(Calendar.DAY_OF_WEEK) - 1, best = 8;
        JSONObject out = null;
        for (int i = 0; pages != null && i < pages.length(); i++) {
            JSONObject p = pages.optJSONObject(i);
            if (p == null) continue;
            int wait = 7;
            JSONArray days = p.optJSONArray("days");
            for (int k = 0; days != null && k < days.length(); k++) wait = Math.min(wait, (days.optInt(k) - now + 7) % 7);
            if (wait < best) { best = wait; out = p; }
        }
        return out;
    }
}
