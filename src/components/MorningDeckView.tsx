import React, { useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { Capacitor } from '@capacitor/core';
import {
  AlarmClock,
  Award,
  BellRing,
  Camera,
  CheckCircle2,
  Clock,
  Flame,
  Heart,
  ImagePlus,
  Pause,
  Play,
  RotateCcw,
  Sparkles,
  Sun,
  Video,
} from 'lucide-react';
import {
  AlarmSettings,
  DayProgressRecord,
  HabitCard,
  LocalMediaEntry,
  MoodTag,
} from '../types';
import { formatAlarmTime, playVictoryChime, scheduleNativeTestAlarm5s } from '../services/alarmBridge';
import { useObjectUrl } from '../utils/useObjectUrl';
import {
  CATEGORY_META,
  formatDateFriendly,
  formatIsoClock,
  INTENSITY_META,
  isEarlyBirdCompletion,
  MOOD_META,
} from '../utils/uiHelpers';

interface MorningDeckViewProps {
  deck: HabitCard[];
  progress: DayProgressRecord[];
  todayRecord?: DayProgressRecord;
  todayMedia?: LocalMediaEntry;
  alarmSettings: AlarmSettings;
  streakCount: number;
  onTriggerAlarmOverlay: () => void;
  onDrawTodayCard: () => DayProgressRecord | null;
  onCompleteTodayWorkout: (payload: {
    mood: MoodTag;
    caption: string;
    file?: File | null;
  }) => Promise<void>;
  onSimulateNextDay?: () => void;
}

export const MorningDeckView: React.FC<MorningDeckViewProps> = ({
  deck,
  progress,
  todayRecord,
  todayMedia,
  alarmSettings,
  streakCount,
  onTriggerAlarmOverlay,
  onDrawTodayCard,
  onCompleteTodayWorkout,
  onSimulateNextDay,
}) => {
  const [isShuffling, setIsShuffling] = useState(false);
  const [isFlipped, setIsFlipped] = useState(Boolean(todayRecord));

  // Built-in workout stopwatch
  const [timerSeconds, setTimerSeconds] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);

  // Proof journal form state
  const [selectedMood, setSelectedMood] = useState<MoodTag>(todayRecord?.mood ?? 'energized');
  const [caption, setCaption] = useState(todayRecord?.caption ?? '');
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [isSavingProof, setIsSavingProof] = useState(false);
  const [showEditProof, setShowEditProof] = useState(false);
  const [nativeTestBanner, setNativeTestBanner] = useState<string | null>(null);

  const pendingPreviewUrl = useObjectUrl(pendingFile);
  const savedMediaUrl = useObjectUrl(todayMedia?.blob);

  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const galleryInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setIsFlipped(Boolean(todayRecord));
    if (todayRecord?.mood) setSelectedMood(todayRecord.mood);
    if (todayRecord?.caption !== undefined) setCaption(todayRecord.caption);
  }, [todayRecord]);

  // Workout timer effect
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => {
      setTimerSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const activeCard = useMemo(() => {
    if (!todayRecord) return undefined;
    return deck.find((c) => c.id === todayRecord.cardId);
  }, [deck, todayRecord]);

  const unseenCount = Math.max(0, 30 - progress.length);
  const currentDayNumber = todayRecord ? todayRecord.dayNumber : Math.min(30, progress.length + 1);

  const handleDrawClick = () => {
    if (todayRecord || isShuffling) return;
    setIsShuffling(true);
    if ('vibrate' in navigator) {
      navigator.vibrate([40, 60, 40]);
    }
    setTimeout(() => {
      const drawn = onDrawTodayCard();
      setIsShuffling(false);
      if (drawn) {
        setTimeout(() => {
          setIsFlipped(true);
          playVictoryChime();
          confetti({
            particleCount: 55,
            spread: 60,
            origin: { y: 0.55 },
            colors: ['#FF7E5F', '#F59E0B', '#FBBF24'],
          });
        }, 80);
      }
    }, 650);
  };

  const handleFilePicked = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) {
      setPendingFile(f);
    }
  };

  const handleSaveProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!todayRecord || isSavingProof) return;
    setIsSavingProof(true);
    try {
      await onCompleteTodayWorkout({
        mood: selectedMood,
        caption: caption.trim(),
        file: pendingFile,
      });
      setPendingFile(null);
      setShowEditProof(false);
      setTimerRunning(false);
      playVictoryChime();
      confetti({
        particleCount: 90,
        spread: 75,
        origin: { y: 0.6 },
        colors: ['#FF7E5F', '#F59E0B', '#10B981', '#FBBF24'],
      });
    } finally {
      setIsSavingProof(false);
    }
  };

  const handle5sNativeLockTest = async () => {
    const ok = await scheduleNativeTestAlarm5s(alarmSettings.friendName);
    if (ok) {
      setNativeTestBanner(
        'Lock your phone screen now! Real Android alarm will wake it in 5 seconds.'
      );
      setTimeout(() => setNativeTestBanner(null), 7000);
    }
  };

  const formatStopwatch = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const challengeFinished = progress.length >= 30 && progress.every((p) => Boolean(p.completedAt));

  return (
    <div className="mx-auto max-w-lg pb-28 pt-4 px-4">
      {/* Top Sunrise Status Bar */}
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-amber-200/70 bg-white/85 px-4 py-3 shadow-sm backdrop-blur">
        <div className="flex items-center gap-2.5">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-amber-100 to-orange-100 text-amber-700">
            <AlarmClock className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                Daily Wake-Up
              </span>
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  alarmSettings.enabled ? 'bg-emerald-500' : 'bg-stone-300'
                }`}
              />
            </div>
            <p className="text-sm font-extrabold text-sunrise-ink">
              {alarmSettings.enabled
                ? `${formatAlarmTime(alarmSettings.hour, alarmSettings.minute)} Armed`
                : 'Alarm Off'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1.5 text-xs font-bold text-amber-900 border border-amber-200/80">
            <Flame className="h-3.5 w-3.5 text-sunrise-coral fill-sunrise-coral" />
            {streakCount}d Streak
          </div>
          <button
            type="button"
            onClick={onTriggerAlarmOverlay}
            title="Test the 6:00 AM Wake-Up Alarm screen"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-stone-50 px-2.5 py-1.5 text-xs font-semibold text-sunrise-ink hover:bg-amber-50 hover:border-amber-200 transition"
          >
            <BellRing className="h-3.5 w-3.5 text-sunrise-coral" />
            Test Alarm
          </button>
        </div>
      </div>

      {Capacitor.isNativePlatform() && (
        <div className="mt-2 flex justify-end">
          <button
            type="button"
            onClick={handle5sNativeLockTest}
            className="text-[11px] font-semibold text-amber-800 underline decoration-amber-400 underline-offset-2"
          >
            Test 5-Second Lock-Screen Alarm Wakeup
          </button>
        </div>
      )}

      {nativeTestBanner && (
        <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
          {nativeTestBanner}
        </div>
      )}

      {/* Greeting Header */}
      <div className="mt-6 text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
          Day {currentDayNumber} of 30 · {unseenCount} Mystery Cards Left
        </p>
        <h1 className="mt-1.5 font-serif text-3xl font-bold text-sunrise-ink">
          {todayRecord?.completedAt
            ? `Morning Won, ${alarmSettings.friendName}!`
            : todayRecord
            ? `Today's Morning Mission`
            : `Rise & Draw, ${alarmSettings.friendName}`}
        </h1>
      </div>

      {/* 30-Day Grand Completion Banner */}
      {challengeFinished && !todayRecord && (
        <div className="mt-6 rounded-3xl border border-amber-300 bg-gradient-to-br from-amber-50 via-white to-orange-50 p-6 text-center shadow-card">
          <Award className="mx-auto h-12 w-12 text-amber-500" />
          <h2 className="mt-3 font-serif text-2xl font-bold text-sunrise-ink">
            All 30 Sunrise Cards Conquered!
          </h2>
          <p className="mt-2 text-sm text-sunrise-muted">
            You showed up every morning and built an unbreakable 6:00 AM fitness habit. Visit your
            Polaroid Scrapbook to relive all 30 mornings!
          </p>
        </div>
      )}

      {/* MYSTERY LUCKY DRAW CARD (3D FLIP) */}
      {(!challengeFinished || todayRecord) && (
        <div className="mt-6 perspective-1200">
          <div
            className={`relative transition-transform duration-700 preserve-3d ${
              isFlipped ? 'rotate-y-180' : ''
            }`}
          >
            {/* FRONT OF SEALED CARD (Before Draw) */}
            {!todayRecord && (
              <div
                onClick={handleDrawClick}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => e.key === 'Enter' && handleDrawClick()}
                className={`sunrise-card-foil cursor-pointer rounded-3xl border-2 border-amber-300/90 p-7 shadow-card transition-all ${
                  isShuffling ? 'scale-95 rotate-1 animate-pulse' : 'animate-float-slow hover:scale-[1.01]'
                }`}
              >
                <div className="flex items-center justify-between text-xs font-bold uppercase tracking-widest text-amber-900/75">
                  <span>6:00 AM Club</span>
                  <span>Lucky Draw #{currentDayNumber}</span>
                </div>

                <div className="my-10 flex flex-col items-center text-center">
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-full bg-white/85 shadow-md ring-8 ring-white/40">
                    <Sun className="h-12 w-12 text-amber-500" />
                    <Sparkles className="absolute -right-1 -top-1 h-6 w-6 text-sunrise-coral" />
                  </div>
                  <h2 className="mt-6 font-serif text-2xl font-bold text-sunrise-ink">
                    {isShuffling ? 'Shuffling Smart Deck...' : 'Mystery Workout Sealed'}
                  </h2>
                  <p className="mt-2 max-w-xs text-sm text-amber-950/75">
                    {unseenCount} unseen workouts remain in the deck. Once drawn, today&apos;s card
                    is locked in!
                  </p>
                </div>

                <div className="flex w-full items-center justify-center gap-2 rounded-2xl bg-sunrise-ink px-5 py-4 text-sm font-bold text-white shadow-md">
                  <Sparkles className="h-4 w-4 text-amber-300" />
                  {isShuffling ? 'Drawing Your Card...' : 'Tap to Draw Today’s Card'}
                </div>
              </div>
            )}

            {/* REVEALED HABIT CARD */}
            {todayRecord && (
              <div className="rotate-y-180 rounded-3xl border border-amber-200/90 bg-white p-6 shadow-card">
                {(() => {
                  const intensity =
                    activeCard?.intensity ?? todayRecord.intensitySnapshot ?? 'moderate';
                  const category =
                    activeCard?.category ?? todayRecord.categorySnapshot ?? 'strength';
                  const intMeta = INTENSITY_META[intensity];
                  const catMeta = CATEGORY_META[category];
                  const title = activeCard?.title ?? todayRecord.cardTitleSnapshot;
                  const instructions =
                    activeCard?.instructions ??
                    'Complete your morning movement session with great form and energy!';
                  const duration = activeCard?.durationLabel ?? '15 mins';
                  const friendNote = activeCard?.friendNote ?? '';

                  return (
                    <>
                      {/* Card Top Meta */}
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold ${intMeta.badgeClass}`}
                        >
                          <span className={`h-2 w-2 rounded-full ${intMeta.dotClass}`} />
                          {intMeta.label}
                        </span>

                        <div className="flex items-center gap-2 text-xs font-semibold text-sunrise-muted">
                          <span className="rounded-full bg-sunrise-linen px-2.5 py-1 text-sunrise-ink">
                            {catMeta.emoji} {catMeta.label}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full bg-sunrise-linen px-2.5 py-1 text-sunrise-ink">
                            <Clock className="h-3.5 w-3.5 text-amber-600" />
                            {duration}
                          </span>
                        </div>
                      </div>

                      {/* Card Title & Instructions */}
                      <div className="mt-5">
                        <p className="text-[11px] font-bold uppercase tracking-widest text-amber-700">
                          Card #{String(activeCard?.slotNumber ?? todayRecord.dayNumber).padStart(2, '0')} · Drawn at{' '}
                          {formatIsoClock(todayRecord.drawnAt)}
                        </p>
                        <h2 className="mt-1 font-serif text-2xl font-bold leading-snug text-sunrise-ink">
                          {title}
                        </h2>
                        <div className="mt-3 rounded-2xl bg-sunrise-cream border border-sunrise-sand/80 p-4 text-sm leading-relaxed text-sunrise-ink whitespace-pre-line">
                          {instructions}
                        </div>
                      </div>

                      {/* Friend Note */}
                      {friendNote && (
                        <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200/70 bg-amber-50/60 px-4 py-3">
                          <Heart className="mt-0.5 h-4 w-4 shrink-0 text-sunrise-coral fill-sunrise-coral" />
                          <div className="text-xs leading-relaxed text-amber-950">
                            <span className="font-bold">Note from {alarmSettings.creatorName}: </span>
                            {friendNote}
                          </div>
                        </div>
                      )}

                      {/* Built-in Workout Stopwatch */}
                      {!todayRecord.completedAt && (
                        <div className="mt-5 flex items-center justify-between rounded-2xl border border-stone-200 bg-stone-50/80 px-4 py-3">
                          <div>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-sunrise-muted">
                              Workout Stopwatch
                            </span>
                            <p className="font-mono text-xl font-extrabold text-sunrise-ink">
                              {formatStopwatch(timerSeconds)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => setTimerRunning((r) => !r)}
                              className="inline-flex items-center gap-1.5 rounded-xl bg-sunrise-ink px-3.5 py-2 text-xs font-bold text-white"
                            >
                              {timerRunning ? (
                                <>
                                  <Pause className="h-3.5 w-3.5" /> Pause
                                </>
                              ) : (
                                <>
                                  <Play className="h-3.5 w-3.5" /> Start
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTimerRunning(false);
                                setTimerSeconds(0);
                              }}
                              className="rounded-xl border border-stone-200 bg-white p-2 text-sunrise-muted hover:text-sunrise-ink"
                              title="Reset Timer"
                            >
                              <RotateCcw className="h-4 w-4" />
                            </button>
                          </div>
                        </div>
                      )}
                    </>
                  );
                })()}
              </div>
            )}
          </div>
        </div>
      )}

      {/* JOURNAL PROOF CAPTURE OR COMPLETED POLAROID */}
      {todayRecord && (!todayRecord.completedAt || showEditProof) && (
        <form
          onSubmit={handleSaveProof}
          className="mt-6 rounded-3xl border border-sunrise-sand bg-white p-6 shadow-polaroid"
        >
          <div className="flex items-center justify-between">
            <h3 className="font-serif text-lg font-bold text-sunrise-ink">
              Snap Your Morning Polaroid
            </h3>
            <span className="text-xs font-semibold text-amber-700">Saved on device</span>
          </div>
          <p className="mt-1 text-xs text-sunrise-muted">
            Add a sweaty selfie, workout clip, or sunrise view to stamp Day {todayRecord.dayNumber}{' '}
            complete!
          </p>

          {/* Hidden Native Media Inputs */}
          <input
            ref={photoInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            onChange={handleFilePicked}
            className="hidden"
          />
          <input
            ref={videoInputRef}
            type="file"
            accept="video/*"
            capture="environment"
            onChange={handleFilePicked}
            className="hidden"
          />
          <input
            ref={galleryInputRef}
            type="file"
            accept="image/*,video/*"
            onChange={handleFilePicked}
            className="hidden"
          />

          {/* Capture Action Buttons */}
          <div className="mt-4 grid grid-cols-3 gap-2.5">
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 py-3.5 text-xs font-bold text-amber-950 hover:bg-amber-100/70 transition"
            >
              <Camera className="h-5 w-5 text-sunrise-coral" />
              Take Photo
            </button>
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-amber-200 bg-amber-50/70 py-3.5 text-xs font-bold text-amber-950 hover:bg-amber-100/70 transition"
            >
              <Video className="h-5 w-5 text-amber-600" />
              Record Video
            </button>
            <button
              type="button"
              onClick={() => galleryInputRef.current?.click()}
              className="flex flex-col items-center justify-center gap-1.5 rounded-2xl border border-stone-200 bg-stone-50 py-3.5 text-xs font-bold text-sunrise-ink hover:bg-stone-100 transition"
            >
              <ImagePlus className="h-5 w-5 text-sunrise-muted" />
              From Gallery
            </button>
          </div>

          {/* Live Polaroid Preview */}
          {(pendingPreviewUrl || savedMediaUrl) && (
            <div className="polaroid-frame mx-auto mt-5 max-w-xs rounded-xl p-3 pb-5">
              <div className="aspect-square w-full overflow-hidden rounded-lg bg-stone-100">
                {(pendingFile ? pendingFile.type.startsWith('video/') : todayMedia?.mediaType === 'video') ? (
                  <video
                    src={pendingPreviewUrl ?? savedMediaUrl ?? undefined}
                    controls
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={pendingPreviewUrl ?? savedMediaUrl ?? undefined}
                    alt="Morning workout proof"
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <p className="mt-3 text-center font-hand text-xl text-sunrise-ink">
                {caption || `Day ${todayRecord.dayNumber} · 6 AM Sunrise Club`}
              </p>
            </div>
          )}

          {/* Mood Selector */}
          <div className="mt-5">
            <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
              How do you feel post-workout?
            </label>
            <div className="mt-2 flex flex-wrap gap-2">
              {(Object.keys(MOOD_META) as MoodTag[]).map((mKey) => {
                const m = MOOD_META[mKey];
                const active = selectedMood === mKey;
                return (
                  <button
                    key={mKey}
                    type="button"
                    onClick={() => setSelectedMood(mKey)}
                    className={`rounded-full border px-3 py-1.5 text-xs font-bold transition ${
                      active
                        ? 'border-sunrise-coral bg-orange-50 text-sunrise-ink ring-2 ring-orange-200'
                        : 'border-stone-200 bg-white text-sunrise-muted hover:border-amber-200'
                    }`}
                  >
                    {m.emoji} {m.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Morning Caption */}
          <div className="mt-4">
            <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
              Polaroid Caption / Morning Note
            </label>
            <input
              type="text"
              maxLength={120}
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              placeholder="e.g., Woke up groggy, finished feeling unstoppable!"
              className="mt-1.5 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3.5 py-2.5 text-sm text-sunrise-ink placeholder:text-stone-400 focus:border-amber-400 focus:outline-none"
            />
          </div>

          <div className="mt-5 flex gap-2">
            {showEditProof && (
              <button
                type="button"
                onClick={() => setShowEditProof(false)}
                className="rounded-2xl border border-stone-200 px-4 py-3.5 text-sm font-bold text-sunrise-muted"
              >
                Cancel
              </button>
            )}
            <button
              type="submit"
              disabled={isSavingProof}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sunrise-coral to-sunrise-amber px-5 py-3.5 text-sm font-bold text-white shadow-md transition active:scale-[0.99] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {isSavingProof
                ? 'Saving Polaroid...'
                : todayRecord.completedAt
                ? 'Update Polaroid Entry'
                : `Complete & Stamp Day ${todayRecord.dayNumber}`}
            </button>
          </div>
        </form>
      )}

      {/* COMPLETED TODAY POLAROID SHOWCASE */}
      {todayRecord?.completedAt && !showEditProof && (
        <div className="mt-6">
          <div className="polaroid-frame mx-auto max-w-sm -rotate-1 rounded-2xl p-4 pb-6 transition hover:rotate-0">
            <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-sunrise-linen flex items-center justify-center">
              {savedMediaUrl ? (
                todayMedia?.mediaType === 'video' ? (
                  <video
                    src={savedMediaUrl}
                    controls
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={savedMediaUrl}
                    alt={`Day ${todayRecord.dayNumber} Polaroid`}
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <div className="flex flex-col items-center text-center p-6">
                  <Sun className="h-12 w-12 text-amber-400" />
                  <p className="mt-2 font-serif text-base font-bold text-sunrise-ink">
                    {todayRecord.cardTitleSnapshot}
                  </p>
                  <p className="mt-1 text-xs text-sunrise-muted">
                    Workout logged without camera media
                  </p>
                </div>
              )}

              {/* Early Bird Stamp */}
              {isEarlyBirdCompletion(todayRecord.completedAt) && (
                <div className="absolute right-3 top-3 rotate-6 rounded-full border-2 border-amber-300 bg-amber-400/95 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-amber-950 shadow">
                  ☀️ 6 AM Club Stamp
                </div>
              )}
            </div>

            <div className="mt-4 px-1">
              <div className="flex items-center justify-between text-xs font-semibold text-sunrise-muted">
                <span>
                  Day {String(todayRecord.dayNumber).padStart(2, '0')} ·{' '}
                  {formatDateFriendly(todayRecord.dateKey)}
                </span>
                <span>Done {formatIsoClock(todayRecord.completedAt)}</span>
              </div>
              <p className="mt-2 font-hand text-2xl leading-snug text-sunrise-ink">
                {todayRecord.caption || `Crushed ${todayRecord.cardTitleSnapshot}!`}
              </p>
              {todayRecord.mood && (
                <span className="mt-2 inline-block rounded-full bg-sunrise-linen px-2.5 py-0.5 text-xs font-bold text-sunrise-ink">
                  {MOOD_META[todayRecord.mood].emoji} {MOOD_META[todayRecord.mood].label}
                </span>
              )}
            </div>
          </div>

          <div className="mt-4 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => setShowEditProof(true)}
              className="text-xs font-bold text-sunrise-muted underline underline-offset-2 hover:text-sunrise-ink"
            >
              Edit Photo / Video / Note
            </button>
            {onSimulateNextDay && progress.length < 30 && (
              <button
                type="button"
                onClick={onSimulateNextDay}
                className="text-xs font-bold text-amber-700 underline underline-offset-2 hover:text-amber-900"
              >
                Simulate Next Morning (Demo)
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
