package io.github.reetikraj20.goals;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** A tap on a row of the widget: tick the goal, or open the app. It shows nothing itself. */
public class Tap extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        int id = getIntent().getIntExtra("toggle", -1);
        if (id >= 0) { Store s = new Store(this); if (!s.hidden()) s.toggle(id); Widget.refresh(this); }
        else startActivity(new Intent(this, Main.class).setAction("plan".equals(getIntent().getStringExtra("open")) ? "plan" : "goals").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
