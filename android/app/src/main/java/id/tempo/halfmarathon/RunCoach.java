package id.tempo.halfmarathon;

import android.content.Context;
import android.location.Location;
import org.json.JSONArray;
import org.json.JSONObject;

final class RunCoach {
    final boolean autoPause;
    private final CoachVoice voice;
    private final int interval, pace, run, walk, goal;
    private JSONArray turns;
    void redirect(JSONArray next){ turns=next;lastTurn=-1; }
    private final int drink, fuel;
    private long nextDrink,nextFuel;
    private int lap, phase, lastTurn=-1;
    private long nextPace;
    private boolean reached;
    volatile String message="";
    volatile long stamp;
    RunCoach(Context c,JSONObject settings,JSONArray turns,double metres,long millis) {
        autoPause=settings.optBoolean("autoPause",true);
        voice=settings.optBoolean("audio",true)?new CoachVoice(c):null;
        interval=Math.max(0,settings.optInt("interval",1000));
        pace=settings.optBoolean("pacer",true)?settings.optInt("pace",540):0;
        goal=settings.optInt("goal",5000);
        run=settings.optInt("run",0);
        walk=settings.optInt("walk",0);
        drink=settings.optInt("drink",0);
        fuel=settings.optInt("fuel",0);
        nextDrink=nextReminder(millis,drink);
        nextFuel=nextReminder(millis,fuel);
        this.turns=turns;
        lap=lapAt(metres,millis);
        phase=phaseAt(millis);
        reached=metres>=goal;
        nextPace=millis+90000;
    }
    void cue(String words,int clip) {
        message=words;
        stamp=android.os.SystemClock.elapsedRealtime();
        if(voice!=null) voice.say(words,clip);
    }
    private int lapAt(double m,long ms){return interval==0?(int)(ms/300000):(int)(m/interval);}
    private int phaseAt(long ms){
        if(run<=0 || walk<=0) return 0;
        int sec=(int)(ms/1000);
        return 2*(sec/(run+walk))+(sec%(run+walk)>=run?1:0);
    }
    static String time(int seconds){
        return seconds/60+" menit "+seconds%60+" detik";
    }
    static long nextReminder(long ms,int minutes){
        if(minutes<=0)return Long.MAX_VALUE;
        long interval=minutes*60000L;
        return (ms/interval+1)*interval;
    }
    void tick(double m,long ms,boolean signal) {
        if(ms>=nextDrink){
            nextDrink=nextReminder(ms,drink);
            cue("Periksa kebutuhan minum sesuai rasa haus dan rencana latihan.",R.raw.coach_ready);
            return;
        }
        if(ms>=nextFuel){
            nextFuel=nextReminder(ms,fuel);
            cue("Periksa jadwal nutrisi yang sudah kamu latih.",R.raw.coach_ready);
            return;
        }
        int step=phaseAt(ms);
        if(step!=phase) {
            phase=step;
            if(step%2==1) cue("Sekarang berjalan selama "+time(walk),R.raw.coach_walk);
            else cue("Lari lagi selama "+time(run),R.raw.coach_run);
            return;
        }
        if(!signal) return;
        if(!reached && m>=goal){
            reached=true;
            lap=lapAt(m,ms);
            cue("Target jarak tercapai. Mulai pendinginan.",R.raw.coach_goal);
            return;
        }
        int count=lapAt(m,ms);
        if(count>lap) {
            lap=count;
            int avg=m>0?(int)Math.round(ms/m):0;
            String total=(int)(m/1000)+" kilometer "+((int)m%1000)+" meter.";
            cue("Jarak "+total+" Waktu aktif "+time((int)(ms/1000))+". Tempo rata-rata "+time(avg)+" per kilometer.",
                interval==0?R.raw.coach_time:interval==500?R.raw.coach_half:R.raw.coach_kilo);
            nextPace=ms+45000;
        } else if(pace>0 && m>=100 && ms>=nextPace) {
            nextPace=ms+90000;
            int gap=(int)Math.round(ms/1000.0-m*pace/1000);
            if(gap>10) cue("Tertinggal "+gap+" detik. Tetap sesuaikan dengan kemampuanmu.",R.raw.coach_slow);
            else if(gap< -10) cue("Lebih cepat "+(-gap)+" detik. Perlambat sedikit.",R.raw.coach_fast);
            else cue("Ritme sesuai target.",R.raw.coach_steady);
        }
    }
    void turn(Location p,double m) {
        if(turns==null) return;
        for(int i=lastTurn+1;i<turns.length();i++){
            JSONArray t=turns.optJSONArray(i);
            if(t==null || t.optDouble(2)>m+200) break;
            if(t.optDouble(2)<m-150) continue;
            float[] metres=new float[1];
            Location.distanceBetween(p.getLatitude(),p.getLongitude(),t.optDouble(0)/1e5,t.optDouble(1)/1e5,metres);
            if(metres[0]>35) continue;
            String action=t.optString(3);
            lastTurn=i;
            cue("Sebentar lagi, "+action,action.contains("kiri")?R.raw.coach_left:
                action.contains("kanan")?R.raw.coach_right:R.raw.coach_uturn);
            break;
        }
    }
    void close(){if(voice!=null) voice.close();}
}
