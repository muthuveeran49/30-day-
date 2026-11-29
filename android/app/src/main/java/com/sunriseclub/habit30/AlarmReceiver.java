package com.sunriseclub.habit30;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.PowerManager;
import androidx.core.content.ContextCompat;

public class AlarmReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
            PowerManager.WakeLock wl = pm.newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK,
                "sunriseclub:morning_alarm_wakelock"
            );
            wl.acquire(10_000L);
        }

        String friendName = intent != null ? intent.getStringExtra(AlarmScheduler.KEY_FRIEND) : "Eashwar";
        boolean isTest = intent != null && intent.getBooleanExtra("is_test_alarm", false);

        Intent serviceIntent = new Intent(context, AlarmRingService.class);
        serviceIntent.putExtra(AlarmScheduler.KEY_FRIEND, friendName);
        ContextCompat.startForegroundService(context, serviceIntent);

        // Automatically arm tomorrow's 6:00 AM alarm
        if (!isTest) {
            AlarmScheduler.rescheduleFromPrefs(context);
        }
    }
}
