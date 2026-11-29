import React, { useState } from 'react';
import { AlarmClock, Bell, Cloud, RefreshCw, Shield, Smartphone, User } from 'lucide-react';
import { AlarmSettings, CloudSyncConfig } from '../types';
import { formatAlarmTime } from '../services/alarmBridge';

interface SettingsViewProps {
  alarmSettings: AlarmSettings;
  onSaveAlarmSettings: (next: AlarmSettings) => Promise<string>;
  cloudConfig: CloudSyncConfig;
  onSaveCloudConfig: (cfg: CloudSyncConfig) => void;
  onTriggerCloudSync: () => Promise<void>;
  isSyncing: boolean;
  syncStatusMsg: string | null;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  alarmSettings,
  onSaveAlarmSettings,
  cloudConfig,
  onSaveCloudConfig,
  onTriggerCloudSync,
  isSyncing,
  syncStatusMsg,
}) => {
  const [draft, setDraft] = useState<AlarmSettings>(alarmSettings);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const timeInputVal = `${String(draft.hour).padStart(2, '0')}:${String(draft.minute).padStart(
    2,
    '0'
  )}`;

  const handleTimeChange = (val: string) => {
    const [hStr, mStr] = val.split(':');
    const h = Number(hStr);
    const m = Number(mStr);
    if (!Number.isNaN(h) && !Number.isNaN(m)) {
      setDraft((prev) => ({ ...prev, hour: h, minute: m }));
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const msg = await onSaveAlarmSettings(draft);
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner(null), 5000);
  };

  return (
    <div className="mx-auto max-w-lg pb-28 pt-4 px-4">
      <div className="text-center">
        <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-700">
          Alarm & Club Setup
        </p>
        <h1 className="mt-1 font-serif text-3xl font-bold text-sunrise-ink">
          Morning Preferences
        </h1>
      </div>

      <form onSubmit={handleSave} className="mt-6 space-y-5">
        {/* 6:00 AM Alarm Card */}
        <div className="rounded-3xl border border-amber-200/80 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
                <AlarmClock className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-sm font-extrabold text-sunrise-ink">Daily Wake-Up Alarm</h2>
                <p className="text-xs text-sunrise-muted">
                  Currently {formatAlarmTime(draft.hour, draft.minute)}
                </p>
              </div>
            </div>

            <label className="relative inline-flex cursor-pointer items-center">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
                className="peer sr-only"
              />
              <div className="h-7 w-12 rounded-full bg-stone-200 after:absolute after:left-[3px] after:top-[3px] after:h-5 after:w-5 after:rounded-full after:bg-white after:transition-all peer-checked:bg-emerald-500 peer-checked:after:translate-x-5" />
            </label>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sunrise-muted">
                Wake-Up Time
              </label>
              <input
                type="time"
                value={timeInputVal}
                onChange={(e) => handleTimeChange(e.target.value)}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2.5 text-base font-extrabold text-sunrise-ink"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-wider text-sunrise-muted">
                Shakes to Wake ({draft.shakeTarget})
              </label>
              <input
                type="range"
                min={10}
                max={45}
                step={2}
                value={draft.shakeTarget}
                onChange={(e) => setDraft({ ...draft, shakeTarget: Number(e.target.value) })}
                className="mt-3 w-full accent-sunrise-coral"
              />
            </div>
          </div>

          <div className="mt-4">
            <label className="block text-[11px] font-bold uppercase tracking-wider text-sunrise-muted">
              Anti-Snooze Challenge Mode
            </label>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {(
                [
                  ['shake-or-hold', 'Shake or Hold'],
                  ['shake-only', 'Shake Only'],
                  ['hold-only', 'Hold Only'],
                ] as Array<[AlarmSettings['wakeMode'], string]>
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setDraft({ ...draft, wakeMode: mode })}
                  className={`rounded-xl border py-2 text-xs font-bold transition ${
                    draft.wakeMode === mode
                      ? 'border-sunrise-coral bg-orange-50 text-sunrise-ink ring-1 ring-sunrise-coral'
                      : 'border-stone-200 bg-white text-sunrise-muted'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Personalization Card */}
        <div className="rounded-3xl border border-sunrise-sand bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 text-sm font-extrabold text-sunrise-ink">
            <User className="h-4 w-4 text-sunrise-coral" />
            Names & Spoiler Vault PIN
          </div>

          <div className="mt-3 grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold uppercase text-sunrise-muted">
                Friend&apos;s Name
              </label>
              <input
                type="text"
                value={draft.friendName}
                onChange={(e) => setDraft({ ...draft, friendName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-sm font-semibold"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-sunrise-muted">
                Your Name (Coach)
              </label>
              <input
                type="text"
                value={draft.creatorName}
                onChange={(e) => setDraft({ ...draft, creatorName: e.target.value })}
                className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-sm font-semibold"
              />
            </div>
          </div>

          <div className="mt-3">
            <label className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-sunrise-muted">
              <Shield className="h-3.5 w-3.5 text-amber-600" />
              Creator Vault PIN (Prevents peeking at future tasks)
            </label>
            <input
              type="text"
              maxLength={8}
              value={draft.creatorPin}
              onChange={(e) => setDraft({ ...draft, creatorPin: e.target.value })}
              className="mt-1 w-full rounded-xl border border-stone-200 bg-sunrise-cream px-3 py-2 text-sm font-bold tracking-widest"
            />
          </div>
        </div>

        {statusBanner && (
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-bold text-emerald-900">
            {statusBanner}
          </div>
        )}

        <button
          type="submit"
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-sunrise-coral to-sunrise-amber py-4 text-sm font-bold text-white shadow-md"
        >
          <Bell className="h-4 w-4" />
          Save Alarm & Club Settings
        </button>
      </form>

      {/* Quick Cloud Deck Sync for Friend's Device */}
      <div className="mt-6 rounded-3xl border border-sunrise-sand bg-white p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-extrabold text-sunrise-ink">
            <Cloud className="h-4 w-4 text-sky-600" />
            Cloud Deck Connection
          </div>
          {cloudConfig.enabled && (
            <button
              type="button"
              disabled={isSyncing}
              onClick={onTriggerCloudSync}
              className="inline-flex items-center gap-1 rounded-xl bg-sunrise-ink px-3 py-1.5 text-xs font-bold text-white"
            >
              <RefreshCw className={`h-3 w-3 ${isSyncing ? 'animate-spin' : ''}`} />
              Refresh Deck
            </button>
          )}
        </div>
        <p className="mt-1 text-xs text-sunrise-muted">
          {cloudConfig.enabled
            ? `Connected to room ${cloudConfig.roomCode}. Latest tasks cache automatically offline for 6:00 AM.`
            : 'Offline local mode active. Configure Supabase Cloud Sync inside Creator Mode to push remote task updates.'}
        </p>
        {syncStatusMsg && (
          <p className="mt-2 text-xs font-semibold text-amber-800">{syncStatusMsg}</p>
        )}
      </div>

      {/* Android Battery / Alarm Tip */}
      <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-amber-200/60 bg-amber-50/50 p-4 text-xs text-amber-950">
        <Smartphone className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <div>
          <span className="font-bold">Android 6:00 AM Tip:</span> On first install, allow{' '}
          <strong>Notifications</strong> & <strong>Alarms &amp; Reminders</strong> permissions and
          set Battery usage to <em>Unrestricted</em> so the morning alarm always rings loud over the
          lock screen.
        </div>
      </div>
    </div>
  );
};
