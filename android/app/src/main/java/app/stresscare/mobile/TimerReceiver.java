package app.stresscare.mobile;

import android.content.*;

public final class TimerReceiver extends BroadcastReceiver {
    @Override public void onReceive(Context context, Intent intent) {
        if (Alarms.FIRE.equals(intent.getAction())) {
            Alarms.fire(context, intent.getIntExtra("id", -1), intent.getLongExtra("end", 0));
        } else {
            Alarms.restore(context);
        }
    }
}
