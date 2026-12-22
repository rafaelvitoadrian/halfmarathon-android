package id.tempo.halfmarathon;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.MediaPlayer;
import android.os.Handler;
import android.os.Looper;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import java.util.Set;

/** All engine and player operations are serialized on the main looper. */
final class CoachVoice {
    private final Handler ui=new Handler(Looper.getMainLooper());
    private final Context context;
    private TextToSpeech engine;
    private MediaPlayer player;
    private boolean ready;
    private volatile boolean closed;
    private final AudioAttributes attributes=new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ASSISTANCE_NAVIGATION_GUIDANCE)
        .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build();

    CoachVoice(Context context) {
        this.context=context.getApplicationContext();
        ui.post(()->{
            if(closed) return;
            try {
                engine=new TextToSpeech(this.context, status->ui.post(()->{
                    if(closed || status!=TextToSpeech.SUCCESS || engine==null) return;
                    try {
                        Set<Voice> voices=engine.getVoices();
                        if(voices==null) return;
                        for(Voice v:voices) {
                            String lang=v.getLocale().getLanguage();
                            if((lang.equals("id") || lang.equals("in")) && !v.isNetworkConnectionRequired()
                                && !v.getFeatures().contains(TextToSpeech.Engine.KEY_FEATURE_NOT_INSTALLED)
                                && engine.setVoice(v)==TextToSpeech.SUCCESS) {
                                engine.setAudioAttributes(attributes);
                                ready=true;
                                break;
                            }
                        }
                    } catch(RuntimeException unavailable) { ready=false; }
                }));
            } catch(RuntimeException unavailable) { ready=false; }
        });
    }
    private void releasePlayer() {
        if(player!=null) {player.release();player=null;}
    }
    void say(String text,int resource) {
        ui.post(()->{
            if(closed) return;
            releasePlayer();
            try {
                if(ready && engine.speak(text,TextToSpeech.QUEUE_FLUSH,null,"tempo-"+resource)==TextToSpeech.SUCCESS) return;
            } catch(RuntimeException unavailable) { ready=false; }
            try {
                player=MediaPlayer.create(context,resource,attributes,0);
                if(player!=null) {
                    player.setOnCompletionListener(p->{
                        if(p==player){
                            android.util.Log.d("TempoAudio","Local cue completed");
                            releasePlayer();
                        }
                    });
                    player.start();
                }
            } catch(RuntimeException unavailable) { releasePlayer(); }
        });
    }
    void close() {
        closed=true;
        ui.post(()->{
            releasePlayer();
            if(engine!=null){engine.stop();engine.shutdown();engine=null;}
        });
    }
}
