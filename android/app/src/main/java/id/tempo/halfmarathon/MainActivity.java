package id.tempo.halfmarathon;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle state) {
        registerPlugin(TempoJournalPlugin.class);
        registerPlugin(SkyGlassPlugin.class);
        registerPlugin(RunGPS.class);
        registerPlugin(TempoHealth.class);
        super.onCreate(state);
    }
}
