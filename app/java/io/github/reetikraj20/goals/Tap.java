package io.github.reetikraj20.goals;

import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;

/** A tap on a row of the widget: change the goal, or open the app. It shows nothing itself. */
public class Tap extends Activity {
    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        Intent i = getIntent();
        String what = i.getStringExtra("do");
        int id = i.getIntExtra("id", -1);
        Store s = new Store(this);
        if (id >= 0 && !s.hidden()) { if ("toggle".equals(what)) s.toggle(id); else if ("more".equals(what)) s.more(id); else if ("less".equals(what)) s.less(id); else s.remove(id, what); Widget.refresh(this); }
        else startActivity(new Intent(this, Main.class).setAction(what == null ? "goals" : what).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
