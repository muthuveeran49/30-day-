import { IntensityLevel, MoodTag, WorkoutCategory } from '../types';

export const INTENSITY_META: Record<
  IntensityLevel,
  { label: string; badgeClass: string; dotClass: string; desc: string }
> = {
  gentle: {
    label: 'Gentle Dawn',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-500',
    desc: 'Light movement & momentum starter',
  },
  moderate: {
    label: 'Steady Sun',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    desc: 'Core energizing morning sweat',
  },
  spicy: {
    label: 'Solar Burn',
    badgeClass: 'bg-rose-50 text-rose-800 border-rose-200',
    dotClass: 'bg-rose-500',
    desc: 'High-effort challenge (never back-to-back)',
  },
  recovery: {
    label: 'Breeze Recovery',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
    desc: 'Active stretch, mobility & reset',
  },
};

export const CATEGORY_META: Record<WorkoutCategory, { label: string; emoji: string }> = {
  strength: { label: 'Strength', emoji: '💪' },
  cardio: { label: 'Cardio', emoji: '🏃' },
  mobility: { label: 'Mobility', emoji: '🧘' },
  outdoor: { label: 'Outdoor', emoji: '🌅' },
  mindful: { label: 'Mindful', emoji: '🌿' },
};

export const MOOD_META: Record<MoodTag, { label: string; emoji: string }> = {
  energized: { label: 'Energized', emoji: '⚡' },
  proud: { label: 'Proud', emoji: '🏅' },
  sweaty: { label: 'Sweaty', emoji: '💦' },
  'sleepy-win': { label: 'Sleepy Win', emoji: '☕' },
  zen: { label: 'Calm & Zen', emoji: '🌤️' },
};

export function formatIsoClock(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
  } catch {
    return '';
  }
}

export function formatDateFriendly(dateKey: string): string {
  try {
    const [y, m, d] = dateKey.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return dateKey;
  }
}

export function isEarlyBirdCompletion(iso?: string): boolean {
  if (!iso) return false;
  try {
    const d = new Date(iso);
    const totalMinutes = d.getHours() * 60 + d.getMinutes();
    // Completed between 4:30 AM and 7:45 AM counts for the "6 AM Club" stamp!
    return totalMinutes >= 270 && totalMinutes <= 465;
  } catch {
    return false;
  }
}
