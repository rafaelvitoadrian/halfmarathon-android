package id.tempo.watch;

import android.app.Activity;
import android.os.*;
import android.widget.*;
import android.view.Gravity;
import android.graphics.Color;
import com.google.android.gms.wearable.*;
import org.json.JSONObject;
import java.nio.charset.StandardCharsets;
import java.util.Locale;

public class WatchActivity extends Activity implements MessageClient.OnMessageReceivedListener {
    final Handler handler=new Handler(Looper.getMainLooper());
    TextView stats;
    Button action,finish;
    long received;
    String node,command;
    boolean visible;
    final Runnable poll=new Runnable(){
        public void run(){
            if(SystemClock.elapsedRealtime()-received>8500){
                stats.setText("Buka Rekam di HP dan aktifkan kontrol jam.");
                action.setEnabled(false);finish.setEnabled(false);
            }
            Wearable.getNodeClient(WatchActivity.this).getConnectedNodes().addOnSuccessListener(nodes->{
                if(visible)for(Node n:nodes)if(n.isNearby())send(n.getId(),"status");
            });
            handler.postDelayed(this,3000);
        }
    };
    private void send(String id,String cmd){
        Wearable.getMessageClient(this).sendMessage(id,"/tempo/"+cmd,new byte[0]);
    }
    @Override public void onCreate(Bundle state){
        super.onCreate(state);
        ScrollView scroll=new ScrollView(this);
        LinearLayout column=new LinearLayout(this);
        column.setOrientation(LinearLayout.VERTICAL);
        column.setGravity(Gravity.CENTER);
        int pad=getResources().getDisplayMetrics().widthPixels/7;
        column.setPadding(pad,pad,pad,pad);
        stats=new TextView(this);
        stats.setGravity(Gravity.CENTER);stats.setTextSize(16);stats.setTextColor(Color.WHITE);
        stats.setText("Menghubungkan…");column.addView(stats);
        action=new Button(this);action.setText("Mulai");action.setEnabled(false);
        action.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xffff692e));
        action.setTextColor(Color.BLACK);column.addView(action);
        finish=new Button(this);finish.setText("Selesai");finish.setEnabled(false);column.addView(finish);
        action.setOnClickListener(v->{action.setEnabled(false);send(node,command);});
        finish.setOnClickListener(v->{finish.setEnabled(false);send(node,"finish");stats.setText("Simpan di HP");});
        scroll.addView(column);setContentView(scroll);
    }
    @Override protected void onResume(){super.onResume();visible=true;Wearable.getMessageClient(this).addListener(this);handler.post(poll);}
    @Override protected void onPause(){visible=false;handler.removeCallbacks(poll);Wearable.getMessageClient(this).removeListener(this);super.onPause();}
    @Override public void onMessageReceived(MessageEvent e){
        if(!visible||!e.getPath().equals("/tempo/state"))return;
        try{
            JSONObject s=new JSONObject(new String(e.getData(),StandardCharsets.UTF_8));
            node=e.getSourceNodeId();received=SystemClock.elapsedRealtime();
            boolean active=s.getBoolean("active"),has=s.getBoolean("recorded");
            command=active?"pause":has?"resume":"start";
            int sec=s.getInt("seconds");
            stats.setText(String.format(Locale.forLanguageTag("id"),"Tempo · %.2f km%n%02d:%02d",s.getDouble("meters")/1000,sec/60,sec%60));
            action.setText(active?"Jeda":has?"Lanjut":"Mulai");action.setEnabled(true);
            finish.setEnabled(has);
        }catch(Exception ignored){}
    }
}
