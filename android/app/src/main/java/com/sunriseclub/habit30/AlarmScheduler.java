package com.sunriseclub.habit30;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import java.util.Calendar;

public class AlarmScheduler {

    public static final String PREFS_NAME = "sunrise_native_alarm";
    public static final String KEY_ENABLED = "enabled";
    public static final String KEY_HOUR = "hour";
    public static final String KEY_MINUTE = "minute";
    public static final String KEY_FRIEND = "friend_name";

    private static final int DAILY_ALARM_REQ_CODE = 6001;
    private static final int TEST_ALARM_REQ_CODE = 6002;
    private static final int SHOW_UI_REQ_CODE = 6003;

    public static long scheduleNextDailyAlarm(Context context, int hour, int minute, String friendName) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit()
            .putBoolean(KEY_ENABLED, true)
            .putInt(KEY_HOUR, hour)
            .putInt(KEY_MINUTE, minute)
            .putString(KEY_FRIEND, friendName != null ? friendName : "Eashwar")
            .apply();

        Calendar cal = Calendar.getInstance();
        cal.set(Calendar.HOUR_OF_DAY, hour);
        cal.set(Calendar.MINUTE, minute);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);

        if (cal.getTimeInMillis() <= System.currentTimeMillis()) {
            cal.add(Calendar.DAY_OF_YEAR, 1);
        }

        long triggerAtMillis = cal.getTimeInMillis();
        setExactAlarmClock(context, triggerAtMillis, friendName, false, DAILY_ALARM_REQ_CODE);
        return triggerAtMillis;
    }

    public static void scheduleTestAlarm(Context context, int seconds, String friendName) {
        long triggerAtMillis = System.currentTimeMillis() + (Math.max(2, seconds) * 1000L);
        setExactAlarmClock(context, triggerAtMillis, friendName, true, TEST_ALARM_REQ_CODE);
    }

    private static void setExactAlarmClock(
        Context context,
        long triggerAtMillis,
        String friendName,
        boolean isTest,
        int requestCode
    ) {
        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && !alarmManager.canScheduleExactAlarms()) {
            return;
        }

        Intent receiverIntent = new Intent(context, AlarmReceiver.class);
        receiverIntent.setAction("com.sunriseclub.habit30.ACTION_MORNING_ALARM");
        receiverIntent.putExtra(KEY_FRIEND, friendName != null ? friendName : "Eashwar");
        receiverIntent.putExtra("is_test_alarm", isTest);

        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent alarmPending = PendingIntent.getBroadcast(context, requestCode, receiverIntent, flags);

        Intent showUiIntent = new Intent(context, MainActivity.class);
        showUiIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showUiPending = PendingIntent.getActivity(context, SHOW_UI_REQ_CODE, showUiIntent, flags);

        AlarmManager.AlarmClockInfo clockInfo = new AlarmManager.AlarmClockInfo(triggerAtMillis, showUiPending);
        alarmManager.setAlarmClock(clockInfo, alarmPending);
    }

    public static void cancelDailyAlarm(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        prefs.edit().putBoolean(KEY_ENABLED, false).apply();

        AlarmManager alarmManager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (alarmManager == null) return;

        Intent receiverIntent = new Intent(context, AlarmReceiver.class);
        receiverIntent.setAction("com.sunriseclub.habit30.ACTION_MORNING_ALARM");
        int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
        PendingIntent alarmPending = PendingIntent.getBroadcast(context, DAILY_ALARM_REQ_CODE, receiverIntent, flags);
        alarmManager.cancel(alarmPending);
    }

    public static void rescheduleFromPrefs(Context context) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        boolean enabled = prefs.getBoolean(KEY_ENABLED, false);
        if (!enabled) return;

        int hour = prefs.getInt(KEY_HOUR, 6);
        int minute = prefs.getInt(KEY_MINUTE, 0);
        String friendName = prefs.getString(KEY_FRIEND, "Eashwar");
        scheduleNextDailyAlarm(context, hour, minute, friendName);
    }
}
