package id.tempo.halfmarathon;

import android.annotation.SuppressLint;
import android.app.*;
import android.content.*;
import android.location.*;
import android.os.*;
import com.getcapacitor.JSObject;
import org.json.*;
import java.util.UUID;

public class RunService extends Service implements LocationListener {
    // The service and Capacitor share this lock. Disk writes run on SharedPreferences' worker.
    private static RunService active;
    private static JSONArray points = new JSONArray();
    private static String id = "";
    private static long started, elapsed, since;
    private static double meters;
    private static int leg;
    private static boolean loaded;
    private final HandlerThread worker = new HandlerThread("TempoGPS");
    private Location last;
    private LocationManager manager;
    private static long now() { return SystemClock.elapsedRealtime(); }
    private static long duration() { return elapsed + (active == null ? 0 : now()-since); }
    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("run-gps",MODE_PRIVATE); }

    private static void restore(Context c) throws JSONException {
        if (loaded) return;
        SharedPreferences p = prefs(c);
        points = new JSONArray(p.getString("points","[]"));
        id = p.getString("id","");
        started = p.getLong("started",0);
        elapsed = p.getLong("elapsed",0);
        meters = p.getFloat("meters",0);
        leg = p.getInt("leg",0);
        loaded = true;
    }
    private static void checkpoint(Context c) {
        prefs(c).edit().putString("id",id).putLong("started",started).putLong("elapsed",duration())
            .putFloat("meters",(float)meters).putInt("leg",leg).putString("points",points.toString()).apply();
    }
    static synchronized JSObject command(Context c,String action,String expected,int offset) throws JSONException {
        restore(c);
        if (action.equals("pause") && active != null) active.pause();
        if (action.equals("clear") && active == null && id.equals(expected)) {
            id = "";
            meters = elapsed = started = leg = 0;
            points = new JSONArray();
            prefs(c).edit().clear().apply();
        }
        JSONArray delta = new JSONArray();
        int from = id.equals(expected) && offset >= 0 && offset <= points.length() ? offset : 0;
        for (int i=from;i<points.length();i++) delta.put(points.get(i));
        return new JSObject().put("id",id).put("started",started).put("active",active!=null)
            .put("elapsed",duration()).put("meters",meters).put("offset",from).put("points",delta)
            .put("signal",active!=null && active.last!=null && now()-active.last.getElapsedRealtimeNanos()/1000000 < 20000);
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
                startForeground(71,new Notification.Builder(this,"gps").setSmallIcon(android.R.drawable.ic_menu_mylocation)
                    .setContentTitle("Tempo merekam lari").setContentText("Buka Catat untuk melihat rute dan menyimpan sesi.")
                    .setOngoing(true).setContentIntent(open).addAction(new Notification.Action.Builder(
                        android.graphics.drawable.Icon.createWithResource(this,android.R.drawable.ic_media_pause),"Jeda",stop).build()).build());
                manager = getSystemService(LocationManager.class);
                if (!worker.isAlive()) worker.start();
                manager.requestLocationUpdates(LocationManager.GPS_PROVIDER,2000,0,this,worker.getLooper());
                if (id.isEmpty()) {
                    id = UUID.randomUUID().toString();
                    started = System.currentTimeMillis();
                }
                since = now();
                active = this;
                leg++;
                last = null;
                checkpoint(this);
            } catch (Exception e) { stopSelf(); }
            return START_NOT_STICKY;
        }
    }
    private void pause() {
        elapsed = duration();
        active = null;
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
            if (last != null) {
                double seconds = (p.getElapsedRealtimeNanos()-last.getElapsedRealtimeNanos())/1e9;
                double distance = last.distanceTo(p);
                if (seconds<=0 || distance<4) return;
                if (seconds>30) leg++;
                else if (distance/seconds>10) return;
                else meters += distance;
            }
            last = p;
            points.put(new JSONArray().put(Math.round(p.getLatitude()*1e5)).put(Math.round(p.getLongitude()*1e5))
                .put(Math.round(duration()/1000.0)).put(Math.round(meters)).put(leg));
            if (points.length()%5==1) checkpoint(this);
        }
    }
}
