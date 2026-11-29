import React, { useEffect, useMemo, useState } from 'react';
import { Award, Calendar, Camera, Check, Flame, Play, Sparkles, Sun, Video, X } from 'lucide-react';
import { DayProgressRecord, LocalMediaEntry } from '../types';
import { useObjectUrl } from '../utils/useObjectUrl';
import { useVideoPoster } from '../utils/videoPoster';
import {
  formatDateFriendly,
  formatIsoClock,
  INTENSITY_META,
  isEarlyBirdCompletion,
  MOOD_META,
} from '../utils/uiHelpers';

interface PolaroidJournalViewProps {
  progress: DayProgressRecord[];
  mediaMap: Record<number, LocalMediaEntry>;
  streakCount: number;
  friendName: string;
}

const PolaroidTile: React.FC<{
  record: DayProgressRecord;
  media?: LocalMediaEntry;
  index: number;
  onSelect: () => void;
}> = ({ record, media, index, onSelect }) => {
  const mediaUrl = useObjectUrl(media?.blob);
  const videoPoster = useVideoPoster(media);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    setLoadFailed(false);
  }, [mediaUrl, videoPoster]);

  const tiltClass = index % 2 === 0 ? '-rotate-1' : 'rotate-1';

  return (
    <button
      type="button"
      onClick={onSelect}
      className={`polaroid-frame w-full rounded-2xl p-3 pb-4 text-left transition hover:rotate-0 hover:scale-[1.01] ${tiltClass}`}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-xl bg-sunrise-linen flex items-center justify-center">
        {media?.mediaType === 'video' && mediaUrl ? (
          <div className="relative h-full w-full flex items-center justify-center bg-gradient-to-br from-amber-100 via-orange-50 to-sunrise-linen">
            {videoPoster && !loadFailed ? (
              <img
                src={videoPoster}
                alt={`Day ${record.dayNumber} video cover`}
                onError={() => setLoadFailed(true)}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex flex-col items-center justify-center p-4 text-center">
                <Video className="h-8 w-8 text-sunrise-coral" />
                <span className="mt-1.5 text-[11px] font-bold text-sunrise-ink line-clamp-2">
                  {record.cardTitleSnapshot}
                </span>
              </div>
            )}
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/15">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-white/90 text-sunrise-ink shadow-md">
                <Play className="ml-0.5 h-5 w-5 fill-sunrise-ink" />
              </div>
            </div>
            <div className="absolute bottom-2 right-2 flex items-center gap-1 rounded-full bg-black/65 px-2 py-0.5 text-[10px] font-bold text-white">
              <Video className="h-3 w-3" /> Video
            </div>
          </div>
        ) : mediaUrl && !loadFailed ? (
          <img
            src={mediaUrl}
            alt={`Day ${record.dayNumber}`}
            onError={() => setLoadFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center p-4 text-center">
            <Sun className="h-9 w-9 text-amber-400" />
            <span className="mt-1.5 text-xs font-bold text-sunrise-ink line-clamp-2">
              {record.cardTitleSnapshot}
            </span>
          </div>
        )}

        <div className="absolute left-2 top-2 rounded-full bg-white/90 px-2.5 py-0.5 text-[10px] font-extrabold text-sunrise-ink shadow-sm">
          Day {String(record.dayNumber).padStart(2, '0')}
        </div>

        {isEarlyBirdCompletion(record.completedAt) && (
          <div
            title="6 AM Club Early Bird"
            className="absolute right-2 top-2 rounded-full bg-amber-400 px-2 py-0.5 text-[10px] font-extrabold text-amber-950 shadow-sm"
          >
            ☀️ 6AM
          </div>
        )}
      </div>

      <div className="mt-3 px-0.5">
        <p className="truncate text-xs font-bold text-sunrise-ink">{record.cardTitleSnapshot}</p>
        <p className="mt-1 line-clamp-2 font-hand text-lg leading-tight text-sunrise-muted">
          {record.caption || (record.completedAt ? 'Morning workout complete!' : 'Drawn — in progress')}
        </p>
        <div className="mt-2 flex items-center justify-between text-[10px] font-semibold text-stone-400">
          <span>{formatDateFriendly(record.dateKey)}</span>
          <span>{record.completedAt ? formatIsoClock(record.completedAt) : 'Pending'}</span>
        </div>
      </div>
    </button>
  );
};

export const PolaroidJournalView: React.FC<PolaroidJournalViewProps> = ({
  progress,
  mediaMap,
  streakCount,
  friendName,
}) => {
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const completedRecords = useMemo(
    () => [...progress].filter((p) => Boolean(p.completedAt)).sort((a, b) => b.dayNumber - a.dayNumber),
    [progress]
  );

  const earlyBirdCount = useMemo(
    () => completedRecords.filter((p) => isEarlyBirdCompletion(p.completedAt)).length,
    [completedRecords]
  );

  const progressByDay = useMemo(() => {
    const map = new Map<number, DayProgressRecord>();
    for (const p of progress) map.set(p.dayNumber, p);
    return map;
  }, [progress]);

  const activeRecord = selectedDay !== null ? progressByDay.get(selectedDay) : undefined;
  const activeMedia = selectedDay !== null ? mediaMap[selectedDay] : undefined;
  const activeModalUrl = useObjectUrl(activeMedia?.blob);
  const activeModalPoster = useVideoPoster(activeMedia);

  return (
    <div className="mx-auto max-w-lg pb-28 pt-4 px-4">
      {/* Header */}
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
          {friendName}&apos;s Morning Scrapbook
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold text-sunrise-ink">
          30-Day Polaroid Journal
        </h1>
      </div>

      {/* Stats Strip */}
      <div className="mt-5 grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl border border-amber-200/70 bg-white p-3.5 text-center shadow-sm">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-amber-50 text-amber-600">
            <Calendar className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-sunrise-ink">
            {completedRecords.length}
            <span className="text-xs font-semibold text-sunrise-muted">/30</span>
          </p>
          <p className="text-[11px] font-semibold text-sunrise-muted">Mornings Done</p>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-white p-3.5 text-center shadow-sm">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-orange-50 text-sunrise-coral">
            <Flame className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-sunrise-ink">{streakCount}</p>
          <p className="text-[11px] font-semibold text-sunrise-muted">Day Streak</p>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-white p-3.5 text-center shadow-sm">
          <div className="mx-auto flex h-8 w-8 items-center justify-center rounded-full bg-yellow-50 text-amber-500">
            <Award className="h-4 w-4" />
          </div>
          <p className="mt-1.5 text-xl font-extrabold text-sunrise-ink">{earlyBirdCount}</p>
          <p className="text-[11px] font-semibold text-sunrise-muted">6 AM Stamps</p>
        </div>
      </div>

      {/* 30-Day Stamp Board */}
      <div className="mt-5 rounded-3xl border border-sunrise-sand bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-sunrise-ink">
            30-Day Habit Stamp Card
          </h2>
          <span className="text-xs font-semibold text-sunrise-muted">
            {Math.round((completedRecords.length / 30) * 100)}% Complete
          </span>
        </div>

        <div className="mt-3 grid grid-cols-6 gap-2">
          {Array.from({ length: 30 }, (_, idx) => {
            const day = idx + 1;
            const rec = progressByDay.get(day);
            const isDone = Boolean(rec?.completedAt);
            const isDrawnOnly = Boolean(rec && !rec.completedAt);

            return (
              <button
                key={day}
                type="button"
                disabled={!rec}
                onClick={() => rec && setSelectedDay(day)}
                className={`flex h-11 flex-col items-center justify-center rounded-xl border text-xs font-bold transition ${
                  isDone
                    ? 'border-amber-300 bg-gradient-to-br from-amber-100 to-orange-100 text-amber-950 shadow-sm'
                    : isDrawnOnly
                    ? 'border-amber-300 border-dashed bg-amber-50/50 text-amber-800'
                    : 'border-stone-200/80 bg-sunrise-cream text-stone-400 cursor-default'
                }`}
              >
                <span>{day}</span>
                {isDone && <Check className="h-3 w-3 text-emerald-700 stroke-[3]" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Polaroid Gallery Grid */}
      <div className="mt-6">
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-serif text-xl font-bold text-sunrise-ink">Polaroid Memories</h2>
          <span className="text-xs text-sunrise-muted">Stored privately on device</span>
        </div>

        {progress.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-amber-300 bg-white/70 p-8 text-center">
            <Camera className="mx-auto h-10 w-10 text-amber-400" />
            <p className="mt-3 font-serif text-lg font-bold text-sunrise-ink">
              Your First Polaroid Awaits
            </p>
            <p className="mt-1 text-xs text-sunrise-muted">
              Wake up at 6:00 AM, draw your first mystery workout card, and snap a morning photo or
              video to start your wall!
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            {[...progress]
              .sort((a, b) => b.dayNumber - a.dayNumber)
              .map((rec, i) => (
                <PolaroidTile
                  key={rec.dayNumber}
                  record={rec}
                  media={mediaMap[rec.dayNumber]}
                  index={i}
                  onSelect={() => setSelectedDay(rec.dayNumber)}
                />
              ))}
          </div>
        )}
      </div>

      {/* Lightbox Modal */}
      {activeRecord && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
          onClick={() => setSelectedDay(null)}
        >
          <div
            className="polaroid-frame relative w-full max-w-sm rounded-3xl p-4 pb-6"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setSelectedDay(null)}
              className="absolute right-3 top-3 z-10 rounded-full bg-white/90 p-2 text-sunrise-ink shadow"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="aspect-square w-full overflow-hidden rounded-2xl bg-sunrise-linen flex items-center justify-center">
              {activeModalUrl ? (
                activeMedia?.mediaType === 'video' ? (
                  <video
                    src={activeModalUrl}
                    poster={activeModalPoster}
                    controls
                    autoPlay
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <img
                    src={activeModalUrl}
                    alt={`Day ${activeRecord.dayNumber}`}
                    className="h-full w-full object-cover"
                  />
                )
              ) : (
                <div className="p-6 text-center">
                  <Sparkles className="mx-auto h-10 w-10 text-amber-400" />
                  <p className="mt-2 font-serif text-lg font-bold text-sunrise-ink">
                    {activeRecord.cardTitleSnapshot}
                  </p>
                </div>
              )}
            </div>

            <div className="mt-4 px-1">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800">
                  Day {activeRecord.dayNumber} · {formatDateFriendly(activeRecord.dateKey)}
                </span>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold ${
                    INTENSITY_META[activeRecord.intensitySnapshot].badgeClass
                  }`}
                >
                  {INTENSITY_META[activeRecord.intensitySnapshot].label}
                </span>
              </div>

              <h3 className="mt-1.5 font-serif text-xl font-bold text-sunrise-ink">
                {activeRecord.cardTitleSnapshot}
              </h3>

              <p className="mt-2 font-hand text-2xl text-sunrise-ink">
                {activeRecord.caption || 'Morning mission accomplished!'}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-sunrise-muted">
                <span>
                  Drawn {formatIsoClock(activeRecord.drawnAt)}
                  {activeRecord.completedAt
                    ? ` · Done ${formatIsoClock(activeRecord.completedAt)}`
                    : ''}
                </span>
                {activeRecord.mood && (
                  <span className="font-bold text-sunrise-ink">
                    {MOOD_META[activeRecord.mood].emoji} {MOOD_META[activeRecord.mood].label}
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
