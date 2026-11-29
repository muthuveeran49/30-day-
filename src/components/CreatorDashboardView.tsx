import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  Edit3,
  EyeOff,
  Lock,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  CloudSyncConfig,
  DayProgressRecord,
  HabitCard,
  IntensityLevel,
  WorkoutCategory,
} from '../types';
import { SUPABASE_SETUP_SQL } from '../services/cloudSync';
import {
  CATEGORY_META,
  formatDateFriendly,
  formatIsoClock,
  INTENSITY_META,
  MOOD_META,
} from '../utils/uiHelpers';

interface CreatorDashboardViewProps {
  deck: HabitCard[];
  progress: DayProgressRecord[];
  creatorPin: string;
  isUnlocked: boolean;
  onUnlock: () => void;
  onLock: () => void;
  onSaveCard: (updatedCard: HabitCard) => void;
  onImportDeck: (importedDeck: HabitCard[]) => void;
  onResetProgressOnly: () => Promise<void>;
  onSimulateNextDay?: () => void;
  cloudConfig: CloudSyncConfig;
  onSaveCloudConfig: (cfg: CloudSyncConfig) => void;
  onTriggerCloudSync: () => Promise<void>;
  syncStatusMsg: string | null;
  isSyncing: boolean;
}

type DeckFilter = 'all' | 'todo' | 'unseen' | 'drawn';

export const CreatorDashboardView: React.FC<CreatorDashboardViewProps> = ({
  deck,
  progress,
  creatorPin,
  isUnlocked,
  onUnlock,
  onLock,
  onSaveCard,
  onImportDeck,
  onResetProgressOnly,
  onSimulateNextDay,
  cloudConfig,
  onSaveCloudConfig,
  onTriggerCloudSync,
  syncStatusMsg,
  isSyncing,
}) => {
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  const [filter, setFilter] = useState<DeckFilter>('all');
  const [editingSlot, setEditingSlot] = useState<number | null>(null);

  // Editor fields
  const [editTitle, setEditTitle] = useState('');
  const [editInstructions, setEditInstructions] = useState('');
  const [editDuration, setEditDuration] = useState('');
  const [editIntensity, setEditIntensity] = useState<IntensityLevel>('moderate');
  const [editCategory, setEditCategory] = useState<WorkoutCategory>('strength');
  const [editFriendNote, setEditFriendNote] = useState('');

  // Cloud setup collapsible
  const [showCloudPanel, setShowCloudPanel] = useState(false);
  const [showSqlModal, setShowSqlModal] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);

  const importFileRef = useRef<HTMLInputElement | null>(null);

  const progressByCardId = useMemo(() => {
    const map = new Map<string, DayProgressRecord>();
    for (const p of progress) {
      map.set(p.cardId, p);
    }
    return map;
  }, [progress]);

  const customizedCount = useMemo(
    () => deck.filter((c) => c.isCustomized).length,
    [deck]
  );

  const intensityCounts = useMemo(() => {
    const counts: Record<IntensityLevel, number> = {
      gentle: 0,
      moderate: 0,
      spicy: 0,
      recovery: 0,
    };
    for (const c of deck) counts[c.intensity]++;
    return counts;
  }, [deck]);

  const filteredDeck = useMemo(() => {
    return deck.filter((c) => {
      const drawn = progressByCardId.has(c.id);
      if (filter === 'todo') return !c.isCustomized;
      if (filter === 'unseen') return !drawn;
      if (filter === 'drawn') return drawn;
      return true;
    });
  }, [deck, filter, progressByCardId]);

  const openEditorForSlot = (slotNumber: number) => {
    const target = deck.find((c) => c.slotNumber === slotNumber);
    if (!target) return;
    setEditingSlot(slotNumber);
    setEditTitle(target.isCustomized ? target.title : '');
    setEditInstructions(target.isCustomized ? target.instructions : '');
    setEditDuration(target.durationLabel);
    setEditIntensity(target.intensity);
    setEditCategory(target.category);
    setEditFriendNote(target.friendNote);
  };

  const commitCardSave = (goNext: boolean) => {
    if (editingSlot === null) return;
    const existing = deck.find((c) => c.slotNumber === editingSlot);
    if (!existing) return;

    const padded = String(editingSlot).padStart(2, '0');
    const cleanTitle = editTitle.trim() || `Morning Task #${padded}`;
    const cleanInstr =
      editInstructions.trim() || 'Complete today’s morning workout with full focus!';

    const updated: HabitCard = {
      ...existing,
      title: cleanTitle,
      instructions: cleanInstr,
      durationLabel: editDuration.trim() || '15 mins',
      intensity: editIntensity,
      category: editCategory,
      friendNote: editFriendNote.trim(),
      isCustomized: Boolean(editTitle.trim() || editInstructions.trim()),
      updatedAt: new Date().toISOString(),
    };

    onSaveCard(updated);

    if (goNext && editingSlot < 30) {
      openEditorForSlot(editingSlot + 1);
    } else {
      setEditingSlot(null);
    }
  };

  const handlePinSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pinInput.trim() === creatorPin) {
      setPinError(false);
      setPinInput('');
      onUnlock();
    } else {
      setPinError(true);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(deck, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sunrise-30-deck-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as HabitCard[];
      if (Array.isArray(parsed) && parsed.length > 0 && parsed[0].slotNumber) {
        onImportDeck(parsed);
      }
    } catch {
      alert('Invalid deck JSON file.');
    }
  };

  const copySqlToClipboard = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopiedSql(true);
      setTimeout(() => setCopiedSql(false), 2500);
    } catch {
      // Fallback ignored
    }
  };

  // SPOILER-SAFE PIN GATE
  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md px-5 pt-12 pb-28 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-700 shadow-sm">
          <Lock className="h-8 w-8" />
        </div>
        <h1 className="mt-4 font-serif text-2xl font-bold text-sunrise-ink">
          Creator Deck Vault
        </h1>
        <p className="mt-2 text-xs leading-relaxed text-sunrise-muted">
          Locked so mystery workouts stay a surprise! Enter the Creator PIN to write/edit the 30
          cards, configure Cloud Sync, or check live streaks.
        </p>

        <form onSubmit={handlePinSubmit} className="mt-6 rounded-3xl border border-sunrise-sand bg-white p-6 shadow-sm">
          <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
            Enter Creator PIN
          </label>
          <input
            type="password"
            inputMode="numeric"
            value={pinInput}
            onChange={(e) => {
              setPinInput(e.target.value);
              setPinError(false);
            }}
            placeholder="••••"
            className="mt-2 w-full rounded-2xl border border-stone-200 bg-sunrise-cream px-4 py-3 text-center text-2xl font-extrabold tracking-[0.4em] text-sunrise-ink focus:border-amber-400 focus:outline-none"
          />
          {pinError && (
            <p className="mt-2 text-xs font-bold text-rose-600">
              Incorrect PIN. Try again!
            </p>
          )}
          <button
            type="submit"
            className="mt-4 w-full rounded-2xl bg-sunrise-ink py-3.5 text-sm font-bold text-white shadow-sm"
          >
            Unlock Creator Dashboard
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg pb-28 pt-4 px-4">
      {/* Top Bar */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-amber-700">
            Game Master Mode
          </p>
          <h1 className="font-serif text-2xl font-bold text-sunrise-ink">
            30-Card Task Studio
          </h1>
        </div>
        <button
          type="button"
          onClick={onLock}
          className="inline-flex items-center gap-1.5 rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs font-bold text-sunrise-ink shadow-sm hover:bg-stone-50"
        >
          <EyeOff className="h-3.5 w-3.5 text-amber-700" />
          Lock Vault
        </button>
      </div>

      {/* Authoring Progress & Intensity Balance */}
      <div className="mt-4 rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs font-extrabold uppercase tracking-wider text-sunrise-ink">
            Tasks Written: {customizedCount} / 30
          </span>
          {customizedCount < 30 ? (
            <button
              type="button"
              onClick={() => {
                const firstTodo = deck.find((c) => !c.isCustomized);
                if (firstTodo) openEditorForSlot(firstTodo.slotNumber);
              }}
              className="text-xs font-bold text-sunrise-coral hover:underline"
            >
              Write Next Blank Card →
            </button>
          ) : (
            <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Deck Ready!
            </span>
          )}
        </div>

        <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-sunrise-linen">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sunrise-coral to-sunrise-amber transition-all duration-300"
            style={{ width: `${Math.round((customizedCount / 30) * 100)}%` }}
          />
        </div>

        {/* Intensity Balance Pills */}
        <div className="mt-4 grid grid-cols-4 gap-1.5 text-center">
          {(Object.keys(INTENSITY_META) as IntensityLevel[]).map((k) => (
            <div
              key={k}
              className={`rounded-xl border px-2 py-1.5 ${INTENSITY_META[k].badgeClass}`}
            >
              <p className="text-sm font-extrabold">{intensityCounts[k]}</p>
              <p className="truncate text-[10px] font-bold">{INTENSITY_META[k].label.split(' ')[0]}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Hybrid Cloud Sync & Remote Streak Panel */}
      <div className="mt-4 rounded-3xl border border-sunrise-sand bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-700">
              <Cloud className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold text-sunrise-ink">
                Hybrid Cloud Sync{' '}
                {cloudConfig.enabled && (
                  <span className="ml-1 rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                    Active · {cloudConfig.roomCode}
                  </span>
                )}
              </h2>
              <p className="text-[11px] text-sunrise-muted">
                Push task edits remotely & view drawn-card streaks (media stays on phone)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {cloudConfig.enabled && (
              <button
                type="button"
                disabled={isSyncing}
                onClick={onTriggerCloudSync}
                className="inline-flex items-center gap-1 rounded-xl bg-sunrise-ink px-3 py-2 text-xs font-bold text-white disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                Sync
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCloudPanel((s) => !s)}
              className="rounded-xl border border-stone-200 px-3 py-2 text-xs font-bold text-sunrise-ink hover:bg-stone-50"
            >
              {showCloudPanel ? 'Hide' : 'Setup'}
            </button>
          </div>
        </div>

        {syncStatusMsg && (
          <p className="mt-2.5 rounded-xl bg-sunrise-linen px-3 py-2 text-xs font-semibold text-sunrise-ink">
            {syncStatusMsg}
          </p>
        )}

        {showCloudPanel && (
          <div className="mt-4 space-y-3 border-t border-stone-100 pt-4">
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs font-bold text-sunrise-ink">
                <input
                  type="checkbox"
                  checked={cloudConfig.enabled}
                  onChange={(e) =>
                    onSaveCloudConfig({ ...cloudConfig, enabled: e.target.checked })
                  }
                  className="h-4 w-4 accent-amber-600"
                />
                Enable Supabase Cloud Sync
              </label>

              <button
                type="button"
                onClick={() => setShowSqlModal(true)}
                className="text-xs font-bold text-sky-700 underline"
              >
                View 1-Minute Setup SQL
              </button>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-sunrise-muted">
                Challenge Room Code (use same code on your dashboard & his phone)
              </label>
              <input
                type="text"
                value={cloudConfig.roomCode}
                onChange={(e) =>
                  onSaveCloudConfig({
                    ...cloudConfig,
                    roomCode: e.target.value.toUpperCase(),
                  })
                }
                placeholder="SUNRISE-30"
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-xs font-bold uppercase tracking-wider"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-sunrise-muted">
                Supabase Project URL
              </label>
              <input
                type="url"
                value={cloudConfig.supabaseUrl}
                onChange={(e) =>
                  onSaveCloudConfig({ ...cloudConfig, supabaseUrl: e.target.value })
                }
                placeholder="https://xyzcompany.supabase.co"
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-xs"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-sunrise-muted">
                Supabase Publishable / Anon Key
              </label>
              <input
                type="password"
                value={cloudConfig.supabaseAnonKey}
                onChange={(e) =>
                  onSaveCloudConfig({ ...cloudConfig, supabaseAnonKey: e.target.value })
                }
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6..."
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-xs"
              />
            </div>

            <button
              type="button"
              disabled={isSyncing || !cloudConfig.supabaseUrl || !cloudConfig.supabaseAnonKey}
              onClick={onTriggerCloudSync}
              className="w-full rounded-xl bg-gradient-to-r from-sunrise-coral to-sunrise-amber py-2.5 text-xs font-bold text-white shadow-sm disabled:opacity-50"
            >
              {isSyncing ? 'Syncing with Supabase...' : 'Save & Test Cloud Sync Now'}
            </button>
          </div>
        )}
      </div>

      {/* Live Friend Check-In Feed (Lightweight Metadata) */}
      {progress.length > 0 && (
        <div className="mt-4 rounded-3xl border border-sunrise-sand bg-white p-5 shadow-sm">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-sunrise-ink">
            Recent Morning Check-Ins ({progress.filter((p) => p.completedAt).length} Completed)
          </h2>
          <div className="mt-3 max-h-44 space-y-2 overflow-y-auto pr-1">
            {[...progress]
              .sort((a, b) => b.dayNumber - a.dayNumber)
              .slice(0, 6)
              .map((rec) => (
                <div
                  key={rec.dayNumber}
                  className="flex items-center justify-between rounded-xl bg-sunrise-cream px-3 py-2 text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <p className="truncate font-bold text-sunrise-ink">
                      Day {rec.dayNumber}: {rec.cardTitleSnapshot}
                    </p>
                    <p className="truncate text-[11px] text-sunrise-muted">
                      {rec.caption
                        ? `“${rec.caption}”`
                        : rec.completedAt
                        ? 'Workout completed'
                        : `Drawn at ${formatIsoClock(rec.drawnAt)}`}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="block font-bold text-emerald-700">
                      {rec.completedAt ? formatIsoClock(rec.completedAt) : 'In Progress'}
                    </span>
                    <span className="text-[10px] text-stone-400">
                      {formatDateFriendly(rec.dateKey)}
                      {rec.hasLocalMedia ? ` · 📷 ${rec.mediaType ?? 'media'}` : ''}
                      {rec.mood ? ` · ${MOOD_META[rec.mood].emoji}` : ''}
                    </span>
                  </div>
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Deck Filters & Backup Actions */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-1.5 overflow-x-auto">
          {(
            [
              ['all', `All (30)`],
              ['todo', `Placeholders (${30 - customizedCount})`],
              ['unseen', `Unseen (${30 - progress.length})`],
              ['drawn', `Drawn (${progress.length})`],
            ] as Array<[DeckFilter, string]>
          ).map(([fKey, label]) => (
            <button
              key={fKey}
              type="button"
              onClick={() => setFilter(fKey)}
              className={`rounded-full px-3 py-1.5 text-xs font-bold transition ${
                filter === fKey
                  ? 'bg-sunrise-ink text-white'
                  : 'bg-white border border-stone-200 text-sunrise-muted hover:text-sunrise-ink'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <input
            ref={importFileRef}
            type="file"
            accept="application/json"
            onChange={handleImportJson}
            className="hidden"
          />
          <button
            type="button"
            onClick={handleExportJson}
            title="Export 30-card deck as JSON backup"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-sunrise-ink"
          >
            <Download className="h-3.5 w-3.5" /> Export
          </button>
          <button
            type="button"
            onClick={() => importFileRef.current?.click()}
            title="Import 30-card deck JSON"
            className="inline-flex items-center gap-1 rounded-xl border border-stone-200 bg-white px-2.5 py-1.5 text-xs font-bold text-sunrise-ink"
          >
            <Upload className="h-3.5 w-3.5" /> Import
          </button>
        </div>
      </div>

      {/* 30-Card Slot List */}
      <div className="mt-3 space-y-2.5">
        {filteredDeck.map((card) => {
          const drawnRecord = progressByCardId.get(card.id);
          const intMeta = INTENSITY_META[card.intensity];
          const catMeta = CATEGORY_META[card.category];

          return (
            <button
              key={card.id}
              type="button"
              onClick={() => openEditorForSlot(card.slotNumber)}
              className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-4 text-left transition hover:border-amber-300 ${
                drawnRecord
                  ? 'border-stone-200 bg-stone-50/80 opacity-85'
                  : card.isCustomized
                  ? 'border-amber-200/80 bg-white shadow-sm'
                  : 'border-dashed border-stone-300 bg-white/70'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="rounded-md bg-sunrise-linen px-2 py-0.5 text-[11px] font-extrabold text-sunrise-ink">
                    #{String(card.slotNumber).padStart(2, '0')}
                  </span>
                  <span
                    className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${intMeta.badgeClass}`}
                  >
                    {intMeta.label}
                  </span>
                  <span className="text-[11px] font-semibold text-sunrise-muted">
                    {catMeta.emoji} {card.durationLabel}
                  </span>
                  {drawnRecord && (
                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800">
                      Drawn Day {drawnRecord.dayNumber}
                    </span>
                  )}
                  {!card.isCustomized && !drawnRecord && (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-bold text-amber-800">
                      Placeholder
                    </span>
                  )}
                </div>

                <h3 className="mt-1.5 truncate font-serif text-base font-bold text-sunrise-ink">
                  {card.title}
                </h3>
                <p className="mt-0.5 line-clamp-1 text-xs text-sunrise-muted">
                  {card.instructions}
                </p>
              </div>

              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sunrise-cream text-sunrise-ink">
                <Edit3 className="h-4 w-4" />
              </div>
            </button>
          );
        })}
      </div>

      {/* Testing & Day 1 Launch Controls */}
      <div className="mt-8 rounded-3xl border border-stone-200 bg-white p-5">
        <div className="flex flex-col gap-3">
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-sunrise-ink">
              Testing &amp; Day 1 Launch Controls
            </h3>
            <p className="mt-1 text-xs text-sunrise-muted">
              Test multi-day card draws safely here, then reset back to Day 1 (keeping all 30
              written tasks) before Eashwar begins.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            {onSimulateNextDay && progress.length < 30 && (
              <button
                type="button"
                onClick={onSimulateNextDay}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-100"
              >
                <Sparkles className="h-3.5 w-3.5 text-sunrise-coral" />
                Simulate Next Morning
              </button>
            )}

            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset to Day 1
              </button>
            ) : (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={async () => {
                    await onResetProgressOnly();
                    setConfirmReset(false);
                  }}
                  className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-bold text-white"
                >
                  Confirm Reset
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="rounded-xl border border-stone-200 px-2.5 py-2 text-xs font-bold text-sunrise-muted"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* CARD EDITOR MODAL */}
      {editingSlot !== null && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 p-0 sm:p-4 backdrop-blur-sm">
          <div className="max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-t-3xl sm:rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-extrabold text-amber-900">
                  Card #{String(editingSlot).padStart(2, '0')} of 30
                </span>
                {(() => {
                  const cardObj = deck.find((c) => c.slotNumber === editingSlot);
                  const drawn = cardObj ? progressByCardId.get(cardObj.id) : undefined;
                  return drawn ? (
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-bold text-emerald-800">
                      Already Drawn on Day {drawn.dayNumber}
                    </span>
                  ) : null;
                })()}
              </div>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="rounded-full bg-stone-100 p-2 text-sunrise-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                  Workout Title
                </label>
                <input
                  type="text"
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  placeholder="e.g., Sunrise 50 Squats + 2-Minute Plank"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3.5 py-2.5 text-sm font-bold text-sunrise-ink focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                    Duration / Target
                  </label>
                  <input
                    type="text"
                    value={editDuration}
                    onChange={(e) => setEditDuration(e.target.value)}
                    placeholder="e.g., 15 mins or 3 Sets"
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-sm text-sunrise-ink focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                    Category
                  </label>
                  <select
                    value={editCategory}
                    onChange={(e) => setEditCategory(e.target.value as WorkoutCategory)}
                    className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-sm font-semibold text-sunrise-ink focus:border-amber-400 focus:outline-none"
                  >
                    {(Object.keys(CATEGORY_META) as WorkoutCategory[]).map((cat) => (
                      <option key={cat} value={cat}>
                        {CATEGORY_META[cat].emoji} {CATEGORY_META[cat].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                  Intensity Tier (Used by Smart Deck Pacing)
                </label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  {(Object.keys(INTENSITY_META) as IntensityLevel[]).map((lvl) => {
                    const m = INTENSITY_META[lvl];
                    const selected = editIntensity === lvl;
                    return (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() => setEditIntensity(lvl)}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          selected
                            ? `${m.badgeClass} ring-2 ring-amber-400`
                            : 'border-stone-200 bg-white text-sunrise-ink'
                        }`}
                      >
                        <p className="text-xs font-extrabold">{m.label}</p>
                        <p className="text-[10px] opacity-80">{m.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                  Step-by-Step Workout Instructions
                </label>
                <textarea
                  rows={4}
                  value={editInstructions}
                  onChange={(e) => setEditInstructions(e.target.value)}
                  placeholder="Write exact exercises, reps, rest times, or warm-up cues..."
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream p-3 text-sm text-sunrise-ink focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-sunrise-muted">
                  Personal Friend Note (Revealed After Card Flip!)
                </label>
                <input
                  type="text"
                  value={editFriendNote}
                  onChange={(e) => setEditFriendNote(e.target.value)}
                  placeholder="e.g., No excuses bro — send me that post-plank selfie!"
                  className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3.5 py-2.5 text-sm text-sunrise-ink focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => commitCardSave(false)}
                  className="flex-1 rounded-2xl bg-sunrise-ink py-3.5 text-sm font-bold text-white shadow-sm"
                >
                  Save Card #{String(editingSlot).padStart(2, '0')}
                </button>
                {editingSlot < 30 && (
                  <button
                    type="button"
                    onClick={() => commitCardSave(true)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-2xl bg-gradient-to-r from-sunrise-coral to-sunrise-amber py-3.5 text-sm font-bold text-white shadow-sm"
                  >
                    Save & Next (#{String(editingSlot + 1).padStart(2, '0')})
                    <ChevronRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SUPABASE SQL MODAL */}
      {showSqlModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl bg-white p-6 shadow-2xl">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <h3 className="font-serif text-lg font-bold text-sunrise-ink">
                  1-Minute Free Supabase Setup
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowSqlModal(false)}
                className="rounded-full bg-stone-100 p-1.5"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-xs text-sunrise-muted">
              <li>Create a free project at supabase.com (no credit card needed).</li>
              <li>Open <strong>SQL Editor</strong>, paste the SQL below, and click <strong>Run</strong>.</li>
              <li>Copy your <strong>Project URL</strong> & <strong>anon public key</strong> from Project Settings → API into this screen and on his phone!</li>
            </ol>

            <pre className="mt-3 max-h-60 overflow-auto rounded-2xl bg-stone-900 p-3.5 text-[11px] text-amber-100">
              {SUPABASE_SETUP_SQL}
            </pre>

            <button
              type="button"
              onClick={copySqlToClipboard}
              className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-sunrise-ink py-3 text-xs font-bold text-white"
            >
              <Copy className="h-4 w-4" />
              {copiedSql ? 'Copied SQL to Clipboard!' : 'Copy SQL Snippet'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
