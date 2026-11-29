import { Capacitor, registerPlugin } from '@capacitor/core';

export interface MorningAlarmNativePlugin {
  scheduleDailyAlarm(options: {
    hour: number;
    minute: number;
    friendName: string;
  }): Promise<{ scheduled: boolean; nextTriggerEpochMs: number; needsExactPermission?: boolean }>;
  cancelDailyAlarm(): Promise<{ cancelled: boolean }>;
  stopRingingAlarm(): Promise<{ stopped: boolean }>;
  checkAlarmRinging(): Promise<{ ringing: boolean }>;
  triggerTestAlarmInSeconds(options: {
    seconds: number;
    friendName: string;
  }): Promise<{ scheduled: boolean }>;
}

const MorningAlarm = registerPlugin<MorningAlarmNativePlugin>('MorningAlarm');

let audioCtx: AudioContext | null = null;
let webAlarmTimer: number | null = null;
let isWebAlarmRinging = false;

/**
 * Plays a warm, escalating Morning Sunrise marimba/chime loop in browsers
 * (used for local testing & desktop preview). On Android APK, native
 * `AlarmRingService` plays loud system alarm audio over `STREAM_ALARM`.
 */
export function startWebSunriseAlarmSound(): void {
  if (isWebAlarmRinging) return;
  isWebAlarmRinging = true;

  const playPhrase = () => {
    if (!isWebAlarmRinging) return;
    try {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioCtx) {
        audioCtx = new Ctx();
      }
      if (audioCtx.state === 'suspended') {
        void audioCtx.resume();
      }

      // Warm major pentatonic sunrise motif: C5 - D5 - E5 - G5 - A5 - C6
      const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
      const now = audioCtx.currentTime;

      notes.forEach((freq, idx) => {
        if (!audioCtx) return;
        const osc = audioCtx.createOscillator();
        const gain = audioCtx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.16);

        gain.gain.setValueAtTime(0.001, now + idx * 0.16);
        gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.16 + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.16 + 0.42);

        osc.connect(gain);
        gain.connect(audioCtx.destination);
        osc.start(now + idx * 0.16);
        osc.stop(now + idx * 0.16 + 0.45);
      });

      if ('vibrate' in navigator) {
        navigator.vibrate([250, 120, 250]);
      }
    } catch {
      // Ignore autoplay restrictions before user gesture
    }
  };

  playPhrase();
  webAlarmTimer = window.setInterval(playPhrase, 1800);
}

export function stopWebSunriseAlarmSound(): void {
  isWebAlarmRinging = false;
  if (webAlarmTimer !== null) {
    clearInterval(webAlarmTimer);
    webAlarmTimer = null;
  }
  if ('vibrate' in navigator) {
    navigator.vibrate(0);
  }
}

export function playVictoryChime(): void {
  try {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!audioCtx) {
      audioCtx = new Ctx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }
    const now = audioCtx.currentTime;
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, i) => {
      if (!audioCtx) return;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.001, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.22, now + i * 0.07 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.75);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.8);
    });
  } catch {
    // Ignore audio context errors
  }
}

export async function syncNativeDailyAlarm(
  enabled: boolean,
  hour: number,
  minute: number,
  friendName: string
): Promise<{ isNative: boolean; message: string }> {
  if (!Capacitor.isNativePlatform()) {
    return {
      isNative: false,
      message: enabled
        ? `Browser preview mode: Armed for ${formatAlarmTime(hour, minute)} while tab is open (Android APK uses native lock-screen AlarmClock).`
        : 'Alarm paused.',
    };
  }

  try {
    if (enabled) {
      const res = await MorningAlarm.scheduleDailyAlarm({ hour, minute, friendName });
      if (res.needsExactPermission) {
        return {
          isNative: true,
          message: 'Please grant Exact Alarm permission in the Android screen that opened, then tap Save again.',
        };
      }
      return {
        isNative: true,
        message: `Android system alarm armed for ${formatAlarmTime(hour, minute)} daily.`,
      };
    } else {
      await MorningAlarm.cancelDailyAlarm();
      return { isNative: true, message: 'Android system alarm turned off.' };
    }
  } catch (err) {
    return {
      isNative: true,
      message: `Alarm update error: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}

export async function silenceAllAlarms(): Promise<void> {
  stopWebSunriseAlarmSound();
  if (Capacitor.isNativePlatform()) {
    try {
      await MorningAlarm.stopRingingAlarm();
    } catch {
      // Ignore if not ringing natively
    }
  }
}

export async function checkNativeRingingState(): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await MorningAlarm.checkAlarmRinging();
    return Boolean(res.ringing);
  } catch {
    return false;
  }
}

export async function scheduleNativeTestAlarm5s(friendName: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;
  try {
    const res = await MorningAlarm.triggerTestAlarmInSeconds({ seconds: 5, friendName });
    return Boolean(res.scheduled);
  } catch {
    return false;
  }
}

export function formatAlarmTime(hour: number, minute: number): string {
  const period = hour >= 12 ? 'PM' : 'AM';
  const displayHour = hour % 12 === 0 ? 12 : hour % 12;
  const displayMin = String(minute).padStart(2, '0');
  return `${displayHour}:${displayMin} ${period}`;
}
