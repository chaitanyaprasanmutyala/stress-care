package app.stresscare.mobile;

import android.app.*;
import android.content.*;
import android.media.*;
import android.os.*;

public final class RingService extends Service {
    private static final int RING = 90;
    private static final String STOP = "app.stresscare.mobile.STOP";
    static final String UPDATE = "app.stresscare.mobile.UPDATE";
    static volatile boolean ringing;
    private MediaPlayer sound;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable end = this::stopSelf;
    private AudioFocusRequest focus;
    private static final AudioAttributes ATTRS = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_ALARM).setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build();

    private static Notification make(Context c, int id, boolean playing, boolean silent) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        String key = playing ? "alarm" : silent ? "quiet" : "alert";
        NotificationChannel channel = new NotificationChannel(key,
            playing ? "Ringing timers" : silent ? "Silent timers" : "Timer alerts",
            silent ? NotificationManager.IMPORTANCE_LOW : NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(playing || silent ? null : android.provider.Settings.System.DEFAULT_ALARM_ALERT_URI, ATTRS);
        nm.createNotificationChannel(channel);
        Notification.Builder n = new Notification.Builder(c,key)
            .setSmallIcon(R.drawable.ic_timer).setContentTitle(Alarms.names[id]+" complete")
            .setContentText(playing ? "Time’s up. Tap Stop to silence the bell." : "Your timer has ended.")
            .setVisibility(Notification.VISIBILITY_PUBLIC).setCategory(Notification.CATEGORY_ALARM)
            .setContentIntent(Alarms.open(c)).setOngoing(playing).setAutoCancel(!playing);
        if (playing) {
            PendingIntent stop = PendingIntent.getService(c, 5, new Intent(c,RingService.class)
                .setAction(STOP), Alarms.FLAGS);
            n.addAction(new Notification.Action.Builder((android.graphics.drawable.Icon)null, "Stop", stop).build());
            n.setDeleteIntent(stop);
            if (Build.VERSION.SDK_INT >= 31)
                n.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
        }
        return n.build();
    }

    static void post(Context c, int id, boolean silent) {
        NotificationManager nm = c.getSystemService(NotificationManager.class);
        if (nm.areNotificationsEnabled()) nm.notify(100+id,make(c,id,false,silent));
    }
    private void signal(boolean value) {
        ringing = value;
        sendBroadcast(new Intent(UPDATE).setPackage(getPackageName()));
    }
    private void releaseSound() {
        if (sound != null) { sound.release(); sound = null; }
        if (focus != null) {
            getSystemService(AudioManager.class).abandonAudioFocusRequest(focus);
            focus = null;
        }
    }
    @Override public int onStartCommand(Intent i, int flags, int startId) {
        if (i == null || STOP.equals(i.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        int id = i.getIntExtra("id",0);
        startForeground(RING, make(this,id,true,false));
        handler.removeCallbacks(end);
        releaseSound();
        int res = switch (i.getStringExtra("tone")) {
            case "Birdsong" -> R.raw.birds;
            case "Warm bell" -> R.raw.bell;
            default -> R.raw.chime;
        };
        try {
            focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                .setAudioAttributes(ATTRS).setOnAudioFocusChangeListener(change -> {
                    if (change == AudioManager.AUDIOFOCUS_LOSS) stopSelf();
                }).build();
            getSystemService(AudioManager.class).requestAudioFocus(focus);
            sound = MediaPlayer.create(this,res,ATTRS,AudioManager.AUDIO_SESSION_ID_GENERATE);
            if (sound == null) throw new IllegalStateException();
            sound.setWakeMode(this,PowerManager.PARTIAL_WAKE_LOCK);
            sound.setLooping(true);
            sound.start();
            android.util.Log.i("StresscareAlarm", "Playback active: " + sound.isPlaying());
            signal(true);
            handler.postDelayed(end, 24000);
        } catch (RuntimeException unavailable) {
            post(this,id,false);
            stopSelf();
        }
        return START_NOT_STICKY;
    }
    @Override public void onDestroy() {
        handler.removeCallbacks(end);
        releaseSound();
        signal(false);
        stopForeground(STOP_FOREGROUND_REMOVE);
        super.onDestroy();
    }
    @Override public IBinder onBind(Intent i) { return null; }
}
