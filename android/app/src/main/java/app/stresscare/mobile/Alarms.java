package app.stresscare.mobile;

import android.app.*;
import android.content.*;
import android.os.Build;
import org.json.JSONObject;

final class Alarms {
    static final String FIRE = "app.stresscare.mobile.FIRE";
    static final int FLAGS = PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT;
    static final int COUNT = 5;
    static final String[] names = {"Break", "Sound timer", "Breathing", "Reset", "Focus"};
    private static SharedPreferences timers(Context c) {
        return c.getSharedPreferences("timers", Context.MODE_PRIVATE);
    }
    static boolean exact(Context c) {
        return Build.VERSION.SDK_INT < 31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }
    static PendingIntent open(Context c) {
        return PendingIntent.getActivity(c, 0, new Intent(c, MainActivity.class)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP), FLAGS);
    }
    private static PendingIntent event(Context c, int id, long end) {
        Intent i = new Intent(c, TimerReceiver.class).setAction(FIRE)
            .putExtra("id", id).putExtra("end", end);
        return PendingIntent.getBroadcast(c, id, i, FLAGS);
    }
    private static void schedule(Context c, int id, long end) {
        AlarmManager mgr = c.getSystemService(AlarmManager.class);
        PendingIntent pi = event(c, id, end);
        if (exact(c)) {
            try {
                mgr.setAlarmClock(new AlarmManager.AlarmClockInfo(end, open(c)), pi);
                return;
            } catch (SecurityException revoked) { /* permission changed */ }
        }
        mgr.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, end, pi);
    }
    static synchronized boolean start(Context c, int id, long end, int total, String tone) {
        long wait = end - System.currentTimeMillis();
        if (id < 0 || id >= COUNT || total < 60 || total > 3600 ||
            wait < 0 || wait > total * 1000L + 500 || tone == null ||
            !tone.matches("Soft chime|Warm bell|Birdsong|Silent")) return false;
        try {
            JSONObject data = new JSONObject().put("end", end).put("total", total).put("tone", tone);
            if (!timers(c).edit().putString("t"+id, data.toString()).commit()) return false;
            schedule(c, id, end);
            return true;
        } catch (Exception error) {
            cancel(c, id);
            return false;
        }
    }
    static synchronized void cancel(Context c, int id) {
        if (id < 0 || id >= COUNT) return;
        timers(c).edit().remove("t"+id).commit();
        c.getSystemService(AlarmManager.class).cancel(event(c, id, 0));
    }
    static synchronized String read(Context c, int id) {
        return timers(c).getString("t"+id, "null");
    }
    static synchronized void restore(Context c) {
        for (int id=0; id<COUNT; id++) {
            try {
                String raw = read(c, id);
                if ("null".equals(raw)) continue;
                long end = new JSONObject(raw).getLong("end");
                if (end > System.currentTimeMillis()) schedule(c, id, end);
                else if (System.currentTimeMillis() - end < 60000) fire(c, id, end);
                else cancel(c, id);
            } catch (Exception badTimer) { cancel(c, id); }
        }
    }
    static synchronized void fire(Context c, int id, long end) {
        if (id < 0 || id >= COUNT) return;
        try {
            String raw = read(c, id);
            if ("null".equals(raw)) return;
            JSONObject timer = new JSONObject(raw);
            if (end != timer.getLong("end") || end > System.currentTimeMillis() + 500) return;
            String tone = timer.getString("tone");
            timers(c).edit().remove("t"+id).commit();
            if ("Silent".equals(tone)) {
                RingService.post(c, id, true);
                return;
            }
            try {
                c.startForegroundService(new Intent(c, RingService.class)
                    .putExtra("id", id).putExtra("tone", tone));
            } catch (RuntimeException restricted) {
                RingService.post(c, id, false);
            }
        } catch (org.json.JSONException badTimer) { cancel(c, id); }
    }
}
