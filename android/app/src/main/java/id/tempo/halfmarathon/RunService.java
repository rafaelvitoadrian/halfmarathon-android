package id.tempo.halfmarathon;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.location.*;
import android.hardware.*;
import android.os.*;
import com.getcapacitor.JSObject;
import org.json.*;
import java.util.UUID;

public class RunService extends Service implements LocationListener {
    // The service and Capacitor share this lock. Disk writes run on SharedPreferences' worker.
    private static RunService active;
    private static JSONArray points = new JSONArray(), pulseLog=new JSONArray();
    private long nextPulse;
    private double accuracy;
    private SensorManager sensors;
    private final Cadence cadence=new Cadence();
    private final SensorEventListener steps=new SensorEventListener(){
        @Override public void onSensorChanged(SensorEvent e){
            synchronized(RunService.class){
                if(active!=RunService.this||gate.paused())return;
                float x=e.values[0],y=e.values[1],z=e.values[2];
                cadence.sample(e.timestamp/1000000,Math.sqrt(x*x+y*y+z*z));
            }
        }
        @Override public void onAccuracyChanged(Sensor sensor,int accuracy){}
    };
    static synchronized void redirect(JSONArray route){
        if(active==null||route==null)return;
        turns=route;
        active.coach.redirect(route);
        prefs(active).edit().putString("turns",route.toString()).apply();
    }
    static synchronized JSObject watchStatus(Context c)throws JSONException{
        restore(c);
        return new JSObject().put("active",active!=null).put("recorded",!id.isEmpty()).put("meters",meters).put("seconds",duration()/1000);
    }
    static synchronized void speak(String words) {
        if(active!=null && active.coach!=null)active.coach.cue(words,R.raw.coach_ready);
    }
    private static String id = "";
    private static long started, elapsed, since;
    private static double meters;
    private static int leg;
    private static boolean loaded;
    private final HandlerThread worker = new HandlerThread("TempoGPS");
    private Location last;
    private long lastFix;
    private MotionGate gate;
    private RunCoach coach;
    private Handler ticker;
    private Notification.Builder notification;
    private boolean hasSignal(){return lastFix!=0 && now()-lastFix<15000;}
    private static JSONObject settings=new JSONObject();
    private static JSONArray turns=new JSONArray();
    private final Runnable pulse=new Runnable(){
        @Override public void run(){
            synchronized(RunService.class){
                if(active!=RunService.this) return;
                if(duration()>=86399000){pause();return;}
                if(!gate.paused() && now()-coach.stamp>4000) coach.tick(meters,duration(),hasSignal());
                if(!gate.paused() && duration()>=nextPulse && TempoDevices.pulse()>0){
                    pulseLog.put(new JSONArray().put(duration()/1000).put(TempoDevices.pulse()));
                    nextPulse=duration()+5000;
                }
                ticker.postDelayed(this,1000);
            }
        }
    };
    private LocationManager manager;
    private static long now() { return SystemClock.elapsedRealtime(); }
    private static long duration() { return elapsed + (active == null || active.gate.paused() ? 0 : now()-since); }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("run-gps",MODE_PRIVATE); }

    private static void restore(Context c) throws JSONException {
        if (loaded) return;
        SharedPreferences p = prefs(c);
        pulseLog=new JSONArray(p.getString("pulse","[]"));
        points = new JSONArray(p.getString("points","[]"));
        id = p.getString("id","");
        started = p.getLong("started",0);
        elapsed = p.getLong("elapsed",0);
        meters = p.getFloat("meters",0);
        leg = p.getInt("leg",0);
        settings=new JSONObject(p.getString("settings","{}"));
        turns=new JSONArray(p.getString("turns","[]"));
        loaded = true;
    }
    private static void checkpoint(Context c) {
        prefs(c).edit().putString("id",id).putLong("started",started).putLong("elapsed",duration())
            .putFloat("meters",(float)meters).putInt("leg",leg).putString("points",points.toString()).putString("pulse",pulseLog.toString()).apply();
    }
    static synchronized JSObject command(Context c,String action,String expected,int offset) throws JSONException {
        restore(c);
        if (action.equals("pause") && active != null) active.pause();
        if (action.equals("clear") && active == null && id.equals(expected)) {
            id = "";
            meters = elapsed = started = leg = 0;
            points = new JSONArray();
            pulseLog = new JSONArray();
            prefs(c).edit().clear().apply();
        }
        JSONArray delta = new JSONArray();
        int from = id.equals(expected) && offset >= 0 && offset <= points.length() ? offset : 0;
        for (int i=from;i<points.length();i++) delta.put(points.get(i));
        return new JSObject().put("autoPaused",active!=null && active.gate.paused())
            .put("settings",settings).put("accuracy",active==null?0:active.accuracy)
            .put("cadence",active==null||active.gate.paused()?0:active.cadence.at(now()))
            .put("bpm",TempoDevices.pulse()).put("pulse",active==null?pulseLog:new JSONArray())
            .put("cue",active!=null && now()-active.coach.stamp<8000?active.coach.message:"")
            .put("id",id).put("started",started).put("active",active!=null)
            .put("elapsed",duration()).put("meters",meters).put("offset",from).put("points",delta)
            .put("signal",active!=null && active.hasSignal());
    }
    @Override public IBinder onBind(Intent intent) { return null; }

    @SuppressLint("MissingPermission")
    @Override public int onStartCommand(Intent intent,int flags,int startId) {
        synchronized (RunService.class) {
            if ("pause".equals(intent.getAction())) {
                if (active != null) pause(); else stopSelf();
                return START_NOT_STICKY;
            }
            if (active != null) return START_NOT_STICKY;
            try {
                restore(this);
                NotificationManager notifications = getSystemService(NotificationManager.class);
                notifications.createNotificationChannel(new NotificationChannel("gps","Rekaman lari",NotificationManager.IMPORTANCE_LOW));
                PendingIntent open = PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class),PendingIntent.FLAG_IMMUTABLE);
                PendingIntent stop = PendingIntent.getService(this,1,new Intent(this,RunService.class).setAction("pause"),PendingIntent.FLAG_IMMUTABLE);
                notification=new Notification.Builder(this,"gps").setSmallIcon(android.R.drawable.ic_menu_mylocation)
                    .setContentTitle("Tempo merekam lari").setContentText("Buka Rekam untuk melihat rute dan menyimpan sesi.")
                    .setOngoing(true).setContentIntent(open).addAction(new Notification.Action.Builder(
                        android.graphics.drawable.Icon.createWithResource(this,android.R.drawable.ic_media_pause),"Jeda",stop).build());
                startForeground(71,notification.build());
                manager = getSystemService(LocationManager.class);
                if (!worker.isAlive()) worker.start();
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,intent.getBooleanExtra("eco",false)?5000:2000,0,this,worker.getLooper());
                if (id.isEmpty()) {
                    id = UUID.randomUUID().toString();
                    started = System.currentTimeMillis();
                }
                if(intent.hasExtra("settings")) settings=new JSONObject(intent.getStringExtra("settings"));
                if(intent.hasExtra("turns")) turns=new JSONArray(intent.getStringExtra("turns"));
                prefs(this).edit().putString("settings",settings.toString()).putString("turns",turns.toString()).apply();
                gate=new MotionGate();
                coach=new RunCoach(this,settings,turns,meters,elapsed);
                lastFix=0;
                since = now();
                active = this;
                leg++;
                last = null;
                boolean resumed=elapsed>0;
                coach.cue(resumed?"Lanjutkan berlari.":"Mulai berlari. Jaga ritme yang nyaman.",resumed?R.raw.coach_resume:R.raw.coach_start);
                ticker=new Handler(worker.getLooper());
                if(!settings.optBoolean("eco",false)){
                    sensors=getSystemService(SensorManager.class);
                    Sensor sensor=sensors==null?null:sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
                    if(sensor!=null)sensors.registerListener(steps,sensor,40000,ticker);
                }
                ticker.postDelayed(pulse,1000);
                checkpoint(this);
            } catch (Exception e) { stopSelf(); }
            return START_NOT_STICKY;
        }
    }
    private void pause() {
        elapsed = duration();
        active = null;
        ticker.removeCallbacks(pulse);
        coach.close();
        if(sensors!=null)sensors.unregisterListener(steps);
        manager.removeUpdates(this);
        checkpoint(this);
        stopForeground(STOP_FOREGROUND_REMOVE);
        stopSelf();
    }
    @Override public void onDestroy() {
        synchronized (RunService.class) {
            if (active == this) pause();
        }
        worker.quitSafely();
        super.onDestroy();
    }
    @Override public void onProviderDisabled(String provider) {
        synchronized (RunService.class) { if (active==this) pause(); }
    }
    @Override public void onProviderEnabled(String provider) {}
    @Override public void onStatusChanged(String provider,int status,Bundle extras) {}
    @Override public void onLocationChanged(Location p) {
        synchronized (RunService.class) {
            if (active != this) return;
            if (duration() >= 86399000 || points.length() >= 18000 || meters >= 149900) { pause(); return; }
            if (!p.hasAccuracy() || p.getAccuracy()>25 || now()-p.getElapsedRealtimeNanos()/1000000 > 10000) return;
            long fix=p.getElapsedRealtimeNanos()/1000000;
            if(fix<=lastFix) return;
            lastFix=fix; accuracy=p.getAccuracy();
            double distance=last==null?0:last.distanceTo(p);
            MotionGate.Result motion=gate.update(fix,distance,p.getAccuracy(),coach.autoPause);
            if(motion==MotionGate.Result.STOP){
                elapsed+=now()-since;
                coach.cue("Jeda otomatis.",R.raw.coach_pause);
                startForeground(71,notification.setContentTitle("Jeda otomatis · menunggu gerakan").build());
                checkpoint(this);
                return;
            }
            if(motion==MotionGate.Result.HOLD || motion==MotionGate.Result.STILL) return;
            if(motion==MotionGate.Result.RESUME){
                since=now();
                leg++;
                last=null;
                coach.cue("Lanjutkan berlari.",R.raw.coach_resume);
                startForeground(71,notification.setContentTitle("Tempo merekam lari").build());
            }
            if (last != null) {
                double seconds = (p.getElapsedRealtimeNanos()-last.getElapsedRealtimeNanos())/1e9;

                if (seconds<=0 || distance<4) return;
                if (seconds>30) leg++;
                else if (distance/seconds>10) return;
                else meters += distance;
            }
            last = p;
            coach.turn(p,meters);
            JSONArray sample = new JSONArray().put(Math.round(p.getLatitude()*1e5)).put(Math.round(p.getLongitude()*1e5))
                .put(Math.round(duration()/1000.0)).put(Math.round(meters)).put(leg);
            if (p.hasAltitude() && p.hasVerticalAccuracy() && p.getVerticalAccuracyMeters() <= 10
                    && p.getAltitude() >= -500 && p.getAltitude() <= 10000) {
                sample.put(Math.round(p.getAltitude()));
            }
            points.put(sample);
            if (points.length()%5==1) checkpoint(this);
        }
    }
}
