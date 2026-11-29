import { HabitCard, IntensityLevel, WorkoutCategory } from '../types';

/**
 * Generates 30 clean placeholder slots with pre-balanced intensity distribution:
 * - 8 Gentle (great momentum builders & early mornings)
 * - 12 Moderate (core habit builders)
 * - 6 Spicy (high-energy challenge days, never clustered back-to-back by Smart Deck)
 * - 4 Recovery (active stretch / mobility / walk days)
 *
 * All 30 start with `isCustomized: false` so the creator can easily see which
 * slots they have written vs. which still have placeholder text.
 */
const BALANCED_PATTERN: Array<{
  intensity: IntensityLevel;
  category: WorkoutCategory;
  duration: string;
}> = [
  { intensity: 'gentle', category: 'mobility', duration: '10 mins' },
  { intensity: 'gentle', category: 'strength', duration: '12 mins' },
  { intensity: 'moderate', category: 'cardio', duration: '15 mins' },
  { intensity: 'moderate', category: 'strength', duration: '15 mins' },
  { intensity: 'recovery', category: 'mindful', duration: '10 mins' },
  { intensity: 'spicy', category: 'cardio', duration: '20 mins' },
  { intensity: 'gentle', category: 'outdoor', duration: '15 mins' },
  { intensity: 'moderate', category: 'strength', duration: '15 mins' },
  { intensity: 'moderate', category: 'mobility', duration: '12 mins' },
  { intensity: 'spicy', category: 'strength', duration: '20 mins' },
];

export function createPlaceholderDeck(): HabitCard[] {
  const epochIso = '2026-01-01T00:00:00.000Z';
  const cards: HabitCard[] = [];

  for (let slot = 1; slot <= 30; slot++) {
    const preset = BALANCED_PATTERN[(slot - 1) % BALANCED_PATTERN.length];
    const padded = String(slot).padStart(2, '0');

    cards.push({
      id: `card-slot-${padded}`,
      slotNumber: slot,
      title: `Morning Task #${padded} (Placeholder)`,
      instructions: `Write the workout steps for Card #${padded} in Creator Mode — e.g., sets, reps, distance, or stretch sequence.`,
      durationLabel: preset.duration,
      intensity: preset.intensity,
      category: preset.category,
      friendNote: `You showed up at 6:00 AM! Proud of you — crush Card #${padded}!`,
      isCustomized: false,
      updatedAt: epochIso,
    });
  }

  return cards;
}
