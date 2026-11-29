import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookHeart, Sliders, Sparkles, Sun } from 'lucide-react';
import {
  AlarmSettings,
  AppTab,
  CloudSyncConfig,
  DayProgressRecord,
  HabitCard,
  LocalMediaEntry,
  MoodTag,
} from './types';
import {
  getLocalDateKey,
  loadAlarmSettings,
  loadCloudConfig,
  loadDeck,
  loadProgress,
  saveAlarmSettings,
  saveCloudConfig,
  saveDeck,
  saveProgress,
} from './services/localStore';
import { deleteDayMedia, getAllLocalMedia, saveDayMedia } from './services/mediaStore';
import { extractVideoPoster } from './utils/videoPoster';
import { drawSmartNextCard } from './services/smartDeck';
import {
  clearCloudProgressForRoom,
  pushProgressToCloud,
  pushTasksToCloud,
  syncWithCloud,
} from './services/cloudSync';
import { checkNativeRingingState, syncNativeDailyAlarm } from './services/alarmBridge';
import { WakeUpOverlay } from './components/WakeUpOverlay';
import { MorningDeckView } from './components/MorningDeckView';
import { PolaroidJournalView } from './components/PolaroidJournalView';
import { CreatorDashboardView } from './components/CreatorDashboardView';
import { SettingsView } from './components/SettingsView';

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>('morning');
  const [deck, setDeck] = useState<HabitCard[]>(() => loadDeck());
  const [progress, setProgress] = useState<DayProgressRecord[]>(() => loadProgress());
  const [alarmSettings, setAlarmSettings] = useState<AlarmSettings>(() => loadAlarmSettings());
  const [cloudConfig, setCloudConfig] = useState<CloudSyncConfig>(() => loadCloudConfig());
  const [mediaMap, setMediaMap] = useState<Record<number, LocalMediaEntry>>({});

  // Demo day offset for testing multiple days in browser before launch
  const [demoDayOffset, setDemoDayOffset] = useState(0);

  // Alarm overlay state
  const [showWakeOverlay, setShowWakeOverlay] = useState(false);
  const lastAutoAlarmDateRef = useRef<string | null>(null);

  // Creator spoiler vault unlock state
  const [creatorUnlocked, setCreatorUnlocked] = useState(false);

  // Cloud sync status
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncStatusMsg, setSyncStatusMsg] = useState<string | null>(null);

  const effectiveDateKey = useMemo(() => {
    const dt = new Date();
    dt.setDate(dt.getDate() + demoDayOffset);
    return getLocalDateKey(dt);
  }, [demoDayOffset]);

  const todayRecord = useMemo(
    () => progress.find((p) => p.dateKey === effectiveDateKey),
    [progress, effectiveDateKey]
  );

  // Calculate active morning streak
  const streakCount = useMemo(() => {
    const completed = [...progress]
      .filter((p) => Boolean(p.completedAt))
      .sort((a, b) => b.dayNumber - a.dayNumber);
    if (completed.length === 0) return 0;

    let streak = 0;
    let expectedDay = completed[0].dayNumber;
    for (const item of completed) {
      if (item.dayNumber === expectedDay) {
        streak++;
        expectedDay--;
      } else {
        break;
      }
    }
    return streak;
  }, [progress]);

  // Load IndexedDB media blobs on mount
  const refreshLocalMedia = useCallback(async () => {
    try {
      const all = await getAllLocalMedia();
      setMediaMap(all);
    } catch {
      // Ignore IndexedDB unavailability in private incognito edge cases
    }
  }, []);

  useEffect(() => {
    void refreshLocalMedia();
  }, [refreshLocalMedia]);

  // Check if launched or resumed from native Android 6:00 AM alarm wakeup
  useEffect(() => {
    const checkNativeAlarm = async () => {
      const params = new URLSearchParams(window.location.search);
      if (params.get('alarm') === '1') {
        setShowWakeOverlay(true);
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }
      const ringing = await checkNativeRingingState();
      if (ringing) {
        setShowWakeOverlay(true);
      }
    };

    void checkNativeAlarm();
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkNativeAlarm();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  // Ensure native Android alarm is armed on first launch if enabled
  useEffect(() => {
    void syncNativeDailyAlarm(
      alarmSettings.enabled,
      alarmSettings.hour,
      alarmSettings.minute,
      alarmSettings.friendName
    );
    // Only on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Live minute-watcher when app/browser tab is open at 6:00 AM
  useEffect(() => {
    if (!alarmSettings.enabled) return;
    const timer = window.setInterval(() => {
      const now = new Date();
      const todayKey = getLocalDateKey(now);
      if (
        now.getHours() === alarmSettings.hour &&
        now.getMinutes() === alarmSettings.minute &&
        lastAutoAlarmDateRef.current !== todayKey &&
        !showWakeOverlay
      ) {
        lastAutoAlarmDateRef.current = todayKey;
        setShowWakeOverlay(true);
      }
    }, 8000);

    return () => clearInterval(timer);
  }, [alarmSettings, showWakeOverlay]);

  // Cloud sync runner
  const handleTriggerCloudSync = useCallback(async () => {
    if (!cloudConfig.enabled || !cloudConfig.supabaseUrl || !cloudConfig.supabaseAnonKey) {
      return;
    }
    setIsSyncing(true);
    try {
      const res = await syncWithCloud(cloudConfig, deck, progress);
      setDeck(res.deck);
      saveDeck(res.deck);
      setProgress(res.progress);
      saveProgress(res.progress);

      const updatedCfg = { ...cloudConfig, lastSyncedAt: res.syncedAt };
      setCloudConfig(updatedCfg);
      saveCloudConfig(updatedCfg);
      setSyncStatusMsg(
        `Synced room ${cloudConfig.roomCode} at ${new Date(res.syncedAt).toLocaleTimeString([], {
          hour: 'numeric',
          minute: '2-digit',
        })}`
      );
    } catch (err) {
      setSyncStatusMsg(
        err instanceof Error ? err.message : 'Cloud sync offline — using cached local deck.'
      );
    } finally {
      setIsSyncing(false);
    }
  }, [cloudConfig, deck, progress]);

  // Background cloud sync on launch when enabled
  useEffect(() => {
    if (cloudConfig.enabled && cloudConfig.supabaseUrl && cloudConfig.supabaseAnonKey) {
      void handleTriggerCloudSync();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleWakeCleared = useCallback(() => {
    setShowWakeOverlay(false);
    setActiveTab('morning');
  }, []);

  const handleDrawTodayCard = useCallback((): DayProgressRecord | null => {
    if (todayRecord) return todayRecord;
    const draw = drawSmartNextCard(deck, progress);
    if (!draw) return null;

    const nowIso = new Date().toISOString();
    const newRecord: DayProgressRecord = {
      dayNumber: draw.nextDayNumber,
      dateKey: effectiveDateKey,
      cardId: draw.card.id,
      cardTitleSnapshot: draw.card.title,
      intensitySnapshot: draw.card.intensity,
      categorySnapshot: draw.card.category,
      alarmWokeAt: nowIso,
      drawnAt: nowIso,
    };

    const nextProgress = [...progress, newRecord].sort((a, b) => a.dayNumber - b.dayNumber);
    setProgress(nextProgress);
    saveProgress(nextProgress);

    if (cloudConfig.enabled) {
      void pushProgressToCloud(cloudConfig, nextProgress).catch(() => {});
    }

    return newRecord;
  }, [todayRecord, deck, progress, effectiveDateKey, cloudConfig]);

  const handleCompleteTodayWorkout = useCallback(
    async ({
      mood,
      caption,
      file,
    }: {
      mood: MoodTag;
      caption: string;
      file?: File | null;
    }) => {
      if (!todayRecord) return;
      const nowIso = new Date().toISOString();

      let hasMedia = Boolean(todayRecord.hasLocalMedia);
      let mediaType = todayRecord.mediaType;

      if (file) {
        const isVideo = file.type.startsWith('video/');
        mediaType = isVideo ? 'video' : 'photo';
        hasMedia = true;
        const thumbnailDataUrl = isVideo ? await extractVideoPoster(file) : undefined;
        const entry: LocalMediaEntry = {
          dayNumber: todayRecord.dayNumber,
          dateKey: todayRecord.dateKey,
          cardId: todayRecord.cardId,
          mediaType,
          mimeType: file.type || (isVideo ? 'video/mp4' : 'image/jpeg'),
          blob: file,
          thumbnailDataUrl,
          createdAt: nowIso,
        };
        await saveDayMedia(entry);
        await refreshLocalMedia();
      }

      const updatedRecord: DayProgressRecord = {
        ...todayRecord,
        completedAt: todayRecord.completedAt ?? nowIso,
        mood,
        caption,
        hasLocalMedia: hasMedia,
        mediaType,
      };

      const nextProgress = progress.map((p) =>
        p.dayNumber === todayRecord.dayNumber ? updatedRecord : p
      );
      setProgress(nextProgress);
      saveProgress(nextProgress);

      if (cloudConfig.enabled) {
        void pushProgressToCloud(cloudConfig, nextProgress).catch(() => {});
      }
    },
    [todayRecord, progress, cloudConfig, refreshLocalMedia]
  );

  const handleSaveCard = useCallback(
    (updatedCard: HabitCard) => {
      const nextDeck = deck.map((c) =>
        c.slotNumber === updatedCard.slotNumber ? updatedCard : c
      );
      setDeck(nextDeck);
      saveDeck(nextDeck);

      if (cloudConfig.enabled) {
        void pushTasksToCloud(cloudConfig, nextDeck)
          .then(() => setSyncStatusMsg(`Card #${updatedCard.slotNumber} synced to cloud.`))
          .catch(() =>
            setSyncStatusMsg(`Saved locally (cloud offline — will sync next connection).`)
          );
      }
    },
    [deck, cloudConfig]
  );

  const handleImportDeck = useCallback(
    (imported: HabitCard[]) => {
      const sorted = [...imported].sort((a, b) => a.slotNumber - b.slotNumber);
      setDeck(sorted);
      saveDeck(sorted);
      if (cloudConfig.enabled) {
        void pushTasksToCloud(cloudConfig, sorted).catch(() => {});
      }
    },
    [cloudConfig]
  );

  const handleResetProgressOnly = useCallback(async () => {
    for (const p of progress) {
      try {
        await deleteDayMedia(p.dayNumber);
      } catch {
        // Ignore
      }
    }
    if (cloudConfig.enabled) {
      try {
        await clearCloudProgressForRoom(cloudConfig);
      } catch {
        // Ignore if offline
      }
    }
    setProgress([]);
    saveProgress([]);
    setMediaMap({});
    setDemoDayOffset(0);
    setSyncStatusMsg('Progress & test Polaroids cleared locally & in cloud! Ready for Day 1.');
  }, [progress, cloudConfig]);

  const handleSaveAlarmSettings = useCallback(
    async (next: AlarmSettings): Promise<string> => {
      setAlarmSettings(next);
      saveAlarmSettings(next);
      const res = await syncNativeDailyAlarm(
        next.enabled,
        next.hour,
        next.minute,
        next.friendName
      );
      return res.message;
    },
    []
  );

  const handleSaveCloudConfig = useCallback((cfg: CloudSyncConfig) => {
    setCloudConfig(cfg);
    saveCloudConfig(cfg);
  }, []);

  return (
    <div className="sunrise-glow min-h-screen text-sunrise-ink">
      {/* Full-Screen 6:00 AM Anti-Snooze Wake-Up Overlay */}
      {showWakeOverlay && (
        <WakeUpOverlay
          settings={alarmSettings}
          dayNumber={todayRecord?.dayNumber ?? progress.length + 1}
          onWakeComplete={handleWakeCleared}
        />
      )}

      {/* Main Active Tab View */}
      <main>
        {activeTab === 'morning' && (
          <MorningDeckView
            deck={deck}
            progress={progress}
            todayRecord={todayRecord}
            todayMedia={todayRecord ? mediaMap[todayRecord.dayNumber] : undefined}
            alarmSettings={alarmSettings}
            streakCount={streakCount}
            onTriggerAlarmOverlay={() => setShowWakeOverlay(true)}
            onDrawTodayCard={handleDrawTodayCard}
            onCompleteTodayWorkout={handleCompleteTodayWorkout}
          />
        )}

        {activeTab === 'journal' && (
          <PolaroidJournalView
            progress={progress}
            mediaMap={mediaMap}
            streakCount={streakCount}
            friendName={alarmSettings.friendName}
          />
        )}

        {activeTab === 'creator' && (
          <CreatorDashboardView
            deck={deck}
            progress={progress}
            creatorPin={alarmSettings.creatorPin}
            isUnlocked={creatorUnlocked}
            onUnlock={() => setCreatorUnlocked(true)}
            onLock={() => setCreatorUnlocked(false)}
            onSaveCard={handleSaveCard}
            onImportDeck={handleImportDeck}
            onResetProgressOnly={handleResetProgressOnly}
            onSimulateNextDay={() => {
              setDemoDayOffset((d) => d + 1);
              setActiveTab('morning');
            }}
            cloudConfig={cloudConfig}
            onSaveCloudConfig={handleSaveCloudConfig}
            onTriggerCloudSync={handleTriggerCloudSync}
            syncStatusMsg={syncStatusMsg}
            isSyncing={isSyncing}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            alarmSettings={alarmSettings}
            onSaveAlarmSettings={handleSaveAlarmSettings}
            cloudConfig={cloudConfig}
            onSaveCloudConfig={handleSaveCloudConfig}
            onTriggerCloudSync={handleTriggerCloudSync}
            isSyncing={isSyncing}
            syncStatusMsg={syncStatusMsg}
          />
        )}
      </main>

      {/* Bottom Floating Sunrise Tab Navigation */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 border-t border-amber-200/60 bg-white/92 px-2 pb-safe pt-1.5 backdrop-blur-md">
        <div className="mx-auto grid max-w-md grid-cols-4 gap-1 py-1">
          {(
            [
              { id: 'morning', label: '6 AM Draw', icon: Sun },
              { id: 'journal', label: 'Polaroids', icon: BookHeart },
              { id: 'creator', label: 'Creator', icon: Sparkles },
              { id: 'settings', label: 'Alarm', icon: Sliders },
            ] as Array<{ id: AppTab; label: string; icon: React.FC<{ className?: string }> }>
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-0.5 rounded-2xl py-2 transition ${
                  active
                    ? 'bg-amber-100/80 text-sunrise-ink font-extrabold'
                    : 'text-sunrise-muted font-semibold hover:text-sunrise-ink'
                }`}
              >
                <Icon
                  className={`h-5 w-5 ${
                    active ? 'text-sunrise-coral' : 'text-sunrise-muted'
                  }`}
                />
                <span className="text-[11px]">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};

export default App;
