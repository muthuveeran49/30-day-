export type IntensityLevel = 'gentle' | 'moderate' | 'spicy' | 'recovery';

export type WorkoutCategory = 'strength' | 'cardio' | 'mobility' | 'outdoor' | 'mindful';

export type MoodTag = 'energized' | 'proud' | 'sweaty' | 'sleepy-win' | 'zen';

export interface HabitCard {
  id: string;
  slotNumber: number; // 1 to 30
  title: string;
  instructions: string;
  durationLabel: string;
  intensity: IntensityLevel;
  category: WorkoutCategory;
  friendNote: string;
  isCustomized: boolean;
  updatedAt: string;
}

export interface DayProgressRecord {
  dayNumber: number; // 1 to 30
  dateKey: string; // YYYY-MM-DD
  cardId: string;
  cardTitleSnapshot: string;
  intensitySnapshot: IntensityLevel;
  categorySnapshot: WorkoutCategory;
  alarmWokeAt?: string;
  drawnAt: string;
  completedAt?: string;
  mood?: MoodTag;
  caption?: string;
  hasLocalMedia?: boolean;
  mediaType?: 'photo' | 'video';
}

export interface LocalMediaEntry {
  dayNumber: number;
  dateKey: string;
  cardId: string;
  mediaType: 'photo' | 'video';
  mimeType: string;
  blob: Blob;
  buffer?: ArrayBuffer;
  thumbnailDataUrl?: string;
  createdAt: string;
}

export interface AlarmSettings {
  enabled: boolean;
  hour: number; // 0-23, default 6
  minute: number; // 0-59, default 0
  wakeMode: 'shake-or-hold' | 'shake-only' | 'hold-only';
  shakeTarget: number; // default 24
  friendName: string;
  creatorName: string;
  creatorPin: string;
}

export interface CloudSyncConfig {
  enabled: boolean;
  supabaseUrl: string;
  supabaseAnonKey: string;
  roomCode: string;
  lastSyncedAt?: string;
}

export type AppTab = 'morning' | 'journal' | 'creator' | 'settings';
