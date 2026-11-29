import { DayProgressRecord, HabitCard } from '../types';

export interface SmartDrawResult {
  card: HabitCard;
  nextDayNumber: number;
  pacingNote: string;
}

/**
 * Smart 30-Card Lucky Draw Engine:
 * 1. Never repeats: excludes all card IDs already drawn in `progress`.
 * 2. Prefers Creator-customized tasks over untouched placeholders so if you
 *    customize the deck week-by-week, your friend always pulls real tasks first!
 * 3. Momentum & Anti-Cluster Intensity Pacing:
 *    - Days 1-2: avoids 'spicy' cards so the habit starts with an achievable win.
 *    - Anti-back-to-back Spicy: if yesterday was 'spicy', filters out 'spicy' today.
 *    - Active Recovery Weighting: if the last 2 days were 'moderate'/'spicy',
 *      boosts probability of 'gentle' and 'recovery' cards by 2.5x.
 */
export function drawSmartNextCard(
  deck: HabitCard[],
  progress: DayProgressRecord[]
): SmartDrawResult | null {
  const drawnIds = new Set(progress.map((p) => p.cardId));
  const undrawn = deck.filter((c) => !drawnIds.has(c.id));

  if (undrawn.length === 0) {
    return null;
  }

  const nextDayNumber = progress.length + 1;

  // Prefer customized cards whenever at least one customized card remains undrawn
  const customizedUndrawn = undrawn.filter((c) => c.isCustomized);
  let pool = customizedUndrawn.length > 0 ? customizedUndrawn : undrawn;

  const sortedHistory = [...progress].sort((a, b) => a.dayNumber - b.dayNumber);
  const lastDay = sortedHistory[sortedHistory.length - 1];
  const secondLastDay = sortedHistory[sortedHistory.length - 2];

  let pacingNote = 'Fresh random draw from unseen deck';

  // Rule A: Days 1-2 gentle/moderate momentum start
  if (nextDayNumber <= 2) {
    const starterPool = pool.filter(
      (c) => c.intensity === 'gentle' || c.intensity === 'moderate'
    );
    if (starterPool.length > 0) {
      pool = starterPool;
      pacingNote = 'Early-streak momentum pacing';
    }
  } else if (lastDay?.intensitySnapshot === 'spicy') {
    // Rule B: Never deal back-to-back spicy workouts if alternatives exist
    const nonSpicy = pool.filter((c) => c.intensity !== 'spicy');
    if (nonSpicy.length > 0) {
      pool = nonSpicy;
      pacingNote = 'Post-spicy recovery protection';
    }
  }

  // Rule C: Weighted random selection (boost recovery/gentle after 2 intense days)
  const twoHardDaysInRow =
    lastDay &&
    secondLastDay &&
    (lastDay.intensitySnapshot === 'moderate' || lastDay.intensitySnapshot === 'spicy') &&
    (secondLastDay.intensitySnapshot === 'moderate' || secondLastDay.intensitySnapshot === 'spicy');

  const weightedPool: Array<{ card: HabitCard; weight: number }> = pool.map((card) => {
    let weight = 1.0;
    if (twoHardDaysInRow && (card.intensity === 'gentle' || card.intensity === 'recovery')) {
      weight = 2.6;
      pacingNote = 'Balanced recovery weighting';
    }
    return { card, weight };
  });

  const totalWeight = weightedPool.reduce((sum, item) => sum + item.weight, 0);
  let roll = Math.random() * totalWeight;

  for (const item of weightedPool) {
    roll -= item.weight;
    if (roll <= 0) {
      return { card: item.card, nextDayNumber, pacingNote };
    }
  }

  return {
    card: weightedPool[weightedPool.length - 1].card,
    nextDayNumber,
    pacingNote,
  };
}
