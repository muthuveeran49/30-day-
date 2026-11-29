import { AlarmSettings, CloudSyncConfig, DayProgressRecord, HabitCard } from '../types';
import { createPlaceholderDeck } from '../data/placeholderDeck';

const KEYS = {
  DECK: 'sunrise_deck_v1',
  PROGRESS: 'sunrise_progress_v1',
  ALARM: 'sunrise_alarm_v1',
  CLOUD: 'sunrise_cloud_v1',
};

export const DEFAULT_ALARM_SETTINGS: AlarmSettings = {
  enabled: true,
  hour: 6,
  minute: 0,
  wakeMode: 'shake-or-hold',
  shakeTarget: 18,
  friendName: 'Eashwar',
  creatorName: 'MV',
  creatorPin: '0600',
};

export const DEFAULT_CLOUD_CONFIG: CloudSyncConfig = {
  enabled: true,
  supabaseUrl: 'https://yaqinmkstjpuackhfhyk.supabase.co',
  supabaseAnonKey: 'sb_publishable_yUImAM1ETACATZ2SCJR3Xw_jq2F5tG4',
  roomCode: 'SUNRISE-30',
};

export function loadDeck(): HabitCard[] {
  try {
    const raw = localStorage.getItem(KEYS.DECK);
    if (!raw) {
      const initial = createPlaceholderDeck();
      saveDeck(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as HabitCard[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      const initial = createPlaceholderDeck();
      saveDeck(initial);
      return initial;
    }
    return parsed.sort((a, b) => a.slotNumber - b.slotNumber);
  } catch {
    return createPlaceholderDeck();
  }
}

export function saveDeck(deck: HabitCard[]): void {
  localStorage.setItem(KEYS.DECK, JSON.stringify(deck));
}

export function loadProgress(): DayProgressRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.PROGRESS);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as DayProgressRecord[];
    return Array.isArray(parsed) ? parsed.sort((a, b) => a.dayNumber - b.dayNumber) : [];
  } catch {
    return [];
  }
}

export function saveProgress(records: DayProgressRecord[]): void {
  localStorage.setItem(KEYS.PROGRESS, JSON.stringify(records));
}

export function loadAlarmSettings(): AlarmSettings {
  try {
    const raw = localStorage.getItem(KEYS.ALARM);
    if (!raw) return DEFAULT_ALARM_SETTINGS;
    return { ...DEFAULT_ALARM_SETTINGS, ...(JSON.parse(raw) as Partial<AlarmSettings>) };
  } catch {
    return DEFAULT_ALARM_SETTINGS;
  }
}

export function saveAlarmSettings(settings: AlarmSettings): void {
  localStorage.setItem(KEYS.ALARM, JSON.stringify(settings));
}

export function loadCloudConfig(): CloudSyncConfig {
  try {
    const raw = localStorage.getItem(KEYS.CLOUD);
    if (!raw) return DEFAULT_CLOUD_CONFIG;
    const parsed = JSON.parse(raw) as Partial<CloudSyncConfig>;
    return {
      ...DEFAULT_CLOUD_CONFIG,
      ...parsed,
      supabaseUrl: parsed.supabaseUrl || DEFAULT_CLOUD_CONFIG.supabaseUrl,
      supabaseAnonKey: parsed.supabaseAnonKey || DEFAULT_CLOUD_CONFIG.supabaseAnonKey,
      roomCode: parsed.roomCode || DEFAULT_CLOUD_CONFIG.roomCode,
    };
  } catch {
    return DEFAULT_CLOUD_CONFIG;
  }
}

export function saveCloudConfig(config: CloudSyncConfig): void {
  localStorage.setItem(KEYS.CLOUD, JSON.stringify(config));
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
