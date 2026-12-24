package id.tempo.halfmarathon;

import android.app.Activity;
import android.os.Bundle;
import android.widget.ScrollView;
import android.widget.TextView;

public class HealthPrivacyActivity extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        TextView text = new TextView(this);
        int pad = Math.round(24 * getResources().getDisplayMetrics().density);
        text.setPadding(pad, 3*pad, pad, 3*pad);
        text.setTextSize(18);
        text.setText(R.string.health_privacy);
        scroll.addView(text);
        setContentView(scroll);
    }
}
