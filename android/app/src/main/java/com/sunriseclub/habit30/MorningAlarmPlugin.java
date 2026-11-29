package com.sunriseclub.habit30;

import android.Manifest;
import android.app.AlarmManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.app.ActivityCompat;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "MorningAlarm")
public class MorningAlarmPlugin extends Plugin {

    @PluginMethod
    public void scheduleDailyAlarm(PluginCall call) {
        int hour = call.getInt("hour", 6);
        int minute = call.getInt("minute", 0);
        String friendName = call.getString("friendName", "Eashwar");

        Context context = getContext();

        // Request Android 13+ notification permission if needed
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && getActivity() != null) {
            if (
                ContextCompat.checkSelfPermission(context, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                ActivityCompat.requestPermissions(
                    getActivity(),
                    new String[] { Manifest.permission.POST_NOTIFICATIONS },
                    6099
                );
            }
        }

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.S &&
            alarmManager != null &&
            !alarmManager.canScheduleExactAlarms()
        ) {
            try {
                Intent permIntent = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM);
                permIntent.setData(Uri.parse("package:" + context.getPackageName()));
                permIntent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                context.startActivity(permIntent);
            } catch (Exception ignored) {
            }
            JSObject ret = new JSObject();
            ret.put("scheduled", false);
            ret.put("nextTriggerEpochMs", 0);
            ret.put("needsExactPermission", true);
            call.resolve(ret);
            return;
        }

        long nextEpoch = AlarmScheduler.scheduleNextDailyAlarm(context, hour, minute, friendName);
        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        ret.put("nextTriggerEpochMs", nextEpoch);
        ret.put("needsExactPermission", false);
        call.resolve(ret);
    }

    @PluginMethod
    public void cancelDailyAlarm(PluginCall call) {
        AlarmScheduler.cancelDailyAlarm(getContext());
        JSObject ret = new JSObject();
        ret.put("cancelled", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopRingingAlarm(PluginCall call) {
        Context context = getContext();
        Intent stopIntent = new Intent(context, AlarmRingService.class);
        stopIntent.setAction("STOP_ALARM");
        context.stopService(stopIntent);
        AlarmRingService.isCurrentlyRinging = false;

        JSObject ret = new JSObject();
        ret.put("stopped", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void checkAlarmRinging(PluginCall call) {
        JSObject ret = new JSObject();
        ret.put("ringing", AlarmRingService.isCurrentlyRinging);
        call.resolve(ret);
    }

    @PluginMethod
    public void triggerTestAlarmInSeconds(PluginCall call) {
        int seconds = call.getInt("seconds", 5);
        String friendName = call.getString("friendName", "Eashwar");
        AlarmScheduler.scheduleTestAlarm(getContext(), seconds, friendName);

        JSObject ret = new JSObject();
        ret.put("scheduled", true);
        call.resolve(ret);
    }
}
