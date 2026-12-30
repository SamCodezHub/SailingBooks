package com.sailingbooks.app;

import android.app.*;
import android.content.*;
import android.media.*;
import android.media.session.*;
import android.os.*;

public class ListeningService extends Service {
    static volatile boolean active;
    private MediaSession session;
    private PowerManager.WakeLock playbackLock;
    private final String channel="listening";
    private final BroadcastReceiver noisy=new BroadcastReceiver(){
        @Override public void onReceive(Context context,Intent intent){ Listening.control("pause",0); }
    };
    @Override public void onCreate(){
        super.onCreate();
        active=true;
        if(Build.VERSION.SDK_INT>=26)getSystemService(NotificationManager.class)
            .createNotificationChannel(new NotificationChannel(channel,"Audiobooks",NotificationManager.IMPORTANCE_LOW));
        PowerManager power=(PowerManager)getSystemService(POWER_SERVICE);
        playbackLock=power.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"SailingBooks:AudioPlayback");
        playbackLock.setReferenceCounted(false);
        session=new MediaSession(this,"Sailing Books");
        session.setFlags(MediaSession.FLAG_HANDLES_MEDIA_BUTTONS|MediaSession.FLAG_HANDLES_TRANSPORT_CONTROLS);
        session.setCallback(new MediaSession.Callback(){
            @Override public void onPlay(){Listening.control("play",0);}
            @Override public void onPause(){Listening.control("pause",0);}
            @Override public void onStop(){Listening.control("pause",0);}
            @Override public void onSeekTo(long ms){Listening.control("seek",ms);}
            @Override public void onSkipToNext(){Listening.control("next",0);}
            @Override public void onSkipToPrevious(){Listening.control("previous",0);}
            @Override public void onRewind(){Listening.control("previous",0);}
            @Override public void onFastForward(){Listening.control("next",0);}
        });
        session.setActive(true);
        androidx.core.content.ContextCompat.registerReceiver(this,noisy,new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY),androidx.core.content.ContextCompat.RECEIVER_NOT_EXPORTED);
    }
    private Notification.Action action(int icon,String label,String name){
        Intent command=new Intent(this,ListeningService.class).setAction(name);
        return new Notification.Action.Builder(icon,label,PendingIntent.getService(this,0,command,PendingIntent.FLAG_IMMUTABLE)).build();
    }
    @Override public int onStartCommand(Intent i,int flags,int startId){
        if(i==null)return START_NOT_STICKY;
        if(i.getAction()!=null){Listening.control(i.getAction(),0);return START_NOT_STICKY;}
        boolean playing=i.getBooleanExtra("playing",false);
        String title=i.getStringExtra("title");
        session.setMetadata(new MediaMetadata.Builder().putString(MediaMetadata.METADATA_KEY_TITLE,title)
            .putLong(MediaMetadata.METADATA_KEY_DURATION,i.getLongExtra("duration",0)).build());
        session.setPlaybackState(new PlaybackState.Builder().setActions(PlaybackState.ACTION_PLAY_PAUSE|PlaybackState.ACTION_PLAY|
            PlaybackState.ACTION_PAUSE|PlaybackState.ACTION_SEEK_TO|PlaybackState.ACTION_SKIP_TO_NEXT|PlaybackState.ACTION_SKIP_TO_PREVIOUS|
            PlaybackState.ACTION_FAST_FORWARD|PlaybackState.ACTION_REWIND|PlaybackState.ACTION_STOP)
            .setState(playing?PlaybackState.STATE_PLAYING:PlaybackState.STATE_PAUSED,i.getLongExtra("time",0),playing?i.getFloatExtra("speed",1):0).build());
        if(playing){
            if(!playbackLock.isHeld())playbackLock.acquire();
        }else if(playbackLock.isHeld())playbackLock.release();
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),PendingIntent.FLAG_IMMUTABLE);
        Notification.Builder builder=Build.VERSION.SDK_INT>=26?new Notification.Builder(this,channel):new Notification.Builder(this);
        Notification n=builder.setSmallIcon(android.R.drawable.ic_media_play).setContentTitle(title).setContentIntent(open)
            .setOnlyAlertOnce(true).setOngoing(playing).setCategory(Notification.CATEGORY_TRANSPORT).setVisibility(Notification.VISIBILITY_PUBLIC)
            .addAction(action(android.R.drawable.ic_media_rew,"Back 15 seconds","previous"))
            .addAction(playing?action(android.R.drawable.ic_media_pause,"Pause","pause"):action(android.R.drawable.ic_media_play,"Play","play"))
            .addAction(action(android.R.drawable.ic_media_ff,"Forward 30 seconds","next"))
            .setStyle(new Notification.MediaStyle().setMediaSession(session.getSessionToken()).setShowActionsInCompactView(0,1,2)).build();
        // Keep the media service foreground while paused so lock-screen and headset
        // controls can resume the same session. The wake lock is released above.
        startForeground(12,n);
        return START_NOT_STICKY;
    }
    @Override public IBinder onBind(Intent intent){return null;}
    @Override public void onDestroy(){
        active=false;
        unregisterReceiver(noisy);
        if(playbackLock!=null&&playbackLock.isHeld())playbackLock.release();
        session.setActive(false);
        session.release();
        getSystemService(NotificationManager.class).cancel(12);
        super.onDestroy();
    }
}
