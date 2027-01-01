package io.github.reetikraj20.goals;

import android.app.Activity;
import android.app.KeyguardManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.MimeTypeMap;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.util.ArrayList;
import java.util.List;
import org.json.JSONObject;

/** The app's one screen. It shows the pages in assets, which hold all of the app's own look and logic. */
public class Main extends Activity {
    private static final String HOST = "goals.localhost", HOME = "https://" + HOST + "/index.html";
    private static final int UNLOCK = 1, PICK = 2, SAVE = 3, NOTIFY = 4;
    private WebView web;
    private boolean ready;
    private String wanted;
    private ValueCallback<Uri[]> picked;
    private OutputStream out;
    private boolean failed;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.ground));
        setContentView(web);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true); s.setDomStorageEnabled(true); s.setAllowFileAccess(false); s.setAllowContentAccess(false);
        s.setTextZoom(100); // the pages follow the phone's text size by themselves: see scale()
        boolean night = (getResources().getConfiguration().uiMode & 0x30) == 0x20;
        getWindow().setNavigationBarColor(night ? 0xFF1A1D23 : 0xFFFFFFFF);
        getWindow().getDecorView().setSystemUiVisibility(night ? 0 : 0x2010); // dark icons in the bars of the phone
        web.addJavascriptInterface(new Phone(), "Phone");
        web.setWebViewClient(new WebViewClient() {
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (!"https".equals(u.getScheme())) return null;
                String path = u.getPath() == null ? "" : u.getPath().replaceFirst("^/", ""), type = path.endsWith(".js") ? "text/javascript" : "text/html";
                try { if (HOST.equals(u.getHost())) return new WebResourceResponse(type, "utf-8", getAssets().open(path)); } catch (IOException e) { /* not one of ours */ }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not found", null, new ByteArrayInputStream(new byte[0]));
            }
            /* in Android since 7.0 */ public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) { return !HOST.equals(r.getUrl().getHost()); }
            @Override public void onPageFinished(WebView v, String url) { ready = true; go(); }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> back, FileChooserParams p) {
                if (picked != null) picked.onReceiveValue(null);
                picked = back;
                List<String> types = new ArrayList<>();
                for (String t : p.getAcceptTypes()) for (String x : t.split(",")) if (x.contains("/")) types.add(x.trim());
                Intent i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(types.size() == 1 ? types.get(0) : "*/*");
                if (types.contains("application/json")) i.setType("*/*"); // many file apps do not know .json
                else if (types.size() > 1) i.putExtra(Intent.EXTRA_MIME_TYPES, types.toArray(new String[0]));
                return start(i, PICK);
            }
        });
        wanted = getIntent().getAction();
        web.loadUrl(HOME);
    }

    private boolean start(Intent i, int code) {
        try { startActivityForResult(i, code); return true; }
        catch (ActivityNotFoundException e) { if (code == PICK) picked = null; say("No app on this phone can do that."); return false; }
    }
    private void js(String code) { web.evaluateJavascript(code, null); }
    private void say(String text) { js("App.say(" + JSONObject.quote(text) + ")"); }
    private void go() {
        if (!ready || wanted == null) return;
        String w = wanted;
        wanted = null;
        if (!Intent.ACTION_MAIN.equals(w) && !"open".equals(w)) js("App.open(" + JSONObject.quote(w) + ")");
    }

    @Override protected void onNewIntent(Intent i) { super.onNewIntent(i); wanted = i.getAction(); }
    @Override protected void onResume() { super.onResume(); web.onResume(); if (ready) { js("App.resume()"); go(); } }
    @Override protected void onPause() { super.onPause(); web.onPause(); Widget.refresh(this); }
    @Override protected void onDestroy() { web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() {
        if (!ready) { super.onBackPressed(); return; }
        web.evaluateJavascript("App.back()", new ValueCallback<String>() { @Override public void onReceiveValue(String v) { if (!"true".equals(v)) moveTaskToBack(true); } });
    }

    @Override protected void onActivityResult(int code, int result, Intent data) {
        Uri u = result == RESULT_OK && data != null ? data.getData() : null;
        if (code == UNLOCK && result == RESULT_OK) js("App.unlocked()");
        if (code == PICK && picked != null) { picked.onReceiveValue(u == null ? null : new Uri[] {u}); picked = null; }
        if (code == SAVE) {
            failed = false;
            try { out = u == null ? null : getContentResolver().openOutputStream(u); } catch (IOException e) { out = null; }
            if (u != null && out == null) say("The backup could not be saved there.");
            js("App.saveReady(" + (out != null) + ")");
        }
    }

    @Override public void onRequestPermissionsResult(int code, String[] names, int[] answers) {
        if (code != NOTIFY || answers.length == 0) return;
        if (answers[0] == PackageManager.PERMISSION_GRANTED && Remind.allowed(this)) reminded(); else blocked();
    }
    private void reminded() { Remind.begin(this); js("App.reminded(true)"); }
    /** The phone asks only twice. After that, its settings are the way. */
    private void blocked() {
        js("App.reminded(false)");
        if (shouldShowRequestPermissionRationale(Remind.PERMISSION)) return;
        try { startActivity(new Intent("android.settings.APP_NOTIFICATION_SETTINGS").putExtra("android.provider.extra.APP_PACKAGE", getPackageName())); } catch (ActivityNotFoundException e) { /* the message says it */ }
    }

    /** What the pages can ask of the phone. */
    private final class Phone {
        @JavascriptInterface public String get() { return Store.read(Main.this); }
        @JavascriptInterface public void set(String text) {
            try {
                JSONObject now = new JSONObject(text), old = new Store(Main.this).s;
                for (String k : new String[] {"widget", "widgetTerm", "widgetPage", "widgetPageDay"}) if (old.has(k)) now.put(k, old.get(k)); // the widget's own place
                text = now.toString();
            } catch (org.json.JSONException e) { return; }
            Store before = new Store(Main.this);
            boolean was = before.hidden();
            Store.write(Main.this, text);
            if (new Store(Main.this).remindAt() != before.remindAt()) Remind.begin(Main.this);
            if (!was && new Store(Main.this).hidden()) Remind.clear(Main.this);
            Widget.refresh(Main.this);
        }
        @JavascriptInterface public void unlock() {
            runOnUiThread(new Runnable() { @Override public void run() {
                KeyguardManager k = (KeyguardManager) getSystemService(Context.KEYGUARD_SERVICE);
                Intent i = k.isDeviceSecure() ? k.createConfirmDeviceCredentialIntent("My Goals", "Confirm that it's you to show your goals") : null;
                if (i != null) start(i, UNLOCK);
                else { js("App.unlocked()"); say("Set a screen lock on your phone to protect this."); }
            } });
        }
        @JavascriptInterface public float scale() { return getResources().getConfiguration().fontScale; }
        @JavascriptInterface public boolean mayRemind() { return Remind.allowed(Main.this); }
        @JavascriptInterface public void remind() {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (Remind.allowed(Main.this)) reminded();
                else if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Remind.PERMISSION) != PackageManager.PERMISSION_GRANTED) requestPermissions(new String[] {Remind.PERMISSION}, NOTIFY);
                else blocked();
            } });
        }
        @JavascriptInterface public void pin() {
            boolean asked = false;
            try { // in Android since 8.0, after the version that this compiles against
                asked = (Boolean) AppWidgetManager.class.getMethod("requestPinAppWidget", ComponentName.class, Bundle.class, android.app.PendingIntent.class).invoke(AppWidgetManager.getInstance(Main.this), new ComponentName(Main.this, Widget.class), null, null);
            } catch (ReflectiveOperationException e) { /* said below */ }
            if (!asked) runOnUiThread(new Runnable() { @Override public void run() { say("Touch and hold the Home screen, tap Widgets, then My Goals."); } });
        }
        @JavascriptInterface public void saveBegin(final String name) {
            runOnUiThread(new Runnable() { @Override public void run() { start(new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("application/json").putExtra(Intent.EXTRA_TITLE, name), SAVE); } });
        }
        @JavascriptInterface public void saveChunk(String text) { try { if (out != null) out.write(text.getBytes("UTF-8")); } catch (IOException e) { failed = true; } }
        @JavascriptInterface public boolean saveEnd() { try { if (out != null) out.close(); } catch (IOException e) { failed = true; } out = null; return !failed; }
        @JavascriptInterface public void openFile(String name, String type, String data) {
            String end = MimeTypeMap.getSingleton().getExtensionFromMimeType(type), safe = name.replaceAll("[^\\p{L}\\p{N} ._-]", "_").trim();
            File dir = Files.folder(Main.this);
            File[] old = dir.listFiles();
            if (old != null) for (File f : old) f.delete();
            final File f = new File(dir, (safe.isEmpty() ? "file" : safe) + (end == null ? "" : "." + end));
            try (FileOutputStream o = new FileOutputStream(f)) { o.write(Base64.decode(data, Base64.DEFAULT)); } catch (IOException e) { return; }
            final Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(new Uri.Builder().scheme("content").authority("io.github.reetikraj20.goals.files").appendPath(f.getName()).build(), type).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            runOnUiThread(new Runnable() { @Override public void run() { try { startActivity(i); } catch (ActivityNotFoundException e) { say("No app on this phone opens this kind of file."); } } });
        }
    }
}
