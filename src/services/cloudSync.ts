import { CloudSyncConfig, DayProgressRecord, HabitCard } from '../types';

export const SUPABASE_SETUP_SQL = `-- Run once in your free Supabase Project -> SQL Editor:
create table if not exists public.sunrise_tasks (
  room_code text not null,
  slot_number int not null,
  card_id text not null,
  title text not null,
  instructions text not null,
  duration_label text not null,
  intensity text not null,
  category text not null,
  friend_note text not null default '',
  is_customized boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (room_code, slot_number)
);

create table if not exists public.sunrise_progress (
  room_code text not null,
  day_number int not null,
  date_key text not null,
  card_id text not null,
  card_title_snapshot text not null,
  intensity_snapshot text not null,
  category_snapshot text not null,
  alarm_woke_at text,
  drawn_at text not null,
  completed_at text,
  mood text,
  caption text,
  has_local_media boolean default false,
  media_type text,
  primary key (room_code, day_number)
);

alter table public.sunrise_tasks enable row level security;
alter table public.sunrise_progress enable row level security;

create policy "Allow room access tasks" on public.sunrise_tasks
  for all using (true) with check (true);

create policy "Allow room access progress" on public.sunrise_progress
  for all using (true) with check (true);`;

interface RemoteTaskRow {
  room_code: string;
  slot_number: number;
  card_id: string;
  title: string;
  instructions: string;
  duration_label: string;
  intensity: HabitCard['intensity'];
  category: HabitCard['category'];
  friend_note: string;
  is_customized: boolean;
  updated_at: string;
}

interface RemoteProgressRow {
  room_code: string;
  day_number: number;
  date_key: string;
  card_id: string;
  card_title_snapshot: string;
  intensity_snapshot: HabitCard['intensity'];
  category_snapshot: HabitCard['category'];
  alarm_woke_at: string | null;
  drawn_at: string;
  completed_at: string | null;
  mood: DayProgressRecord['mood'] | null;
  caption: string | null;
  has_local_media: boolean;
  media_type: 'photo' | 'video' | null;
}

function cleanBaseUrl(url: string): string {
  return url.trim().replace(/\/+$/, '');
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs = 6000): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function buildHeaders(apiKey: string, extra?: Record<string, string>): Record<string, string> {
  const cleanKey = apiKey.trim();
  if (cleanKey.startsWith('sb_secret_')) {
    throw new Error(
      'Use your Supabase Publishable key (sb_publishable_...), not the Secret key (sb_secret_...).'
    );
  }
  const headers: Record<string, string> = {
    apikey: cleanKey,
    'Content-Type': 'application/json',
    ...extra,
  };
  // Legacy anon keys are JWTs ('eyJ...') and use Authorization: Bearer;
  // modern 'sb_publishable_...' keys use 'apikey' only.
  if (cleanKey.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${cleanKey}`;
  }
  return headers;
}

export async function pushTasksToCloud(config: CloudSyncConfig, deck: HabitCard[]): Promise<void> {
  if (!config.enabled || !config.supabaseUrl || !config.supabaseAnonKey) return;
  const base = cleanBaseUrl(config.supabaseUrl);
  const room = config.roomCode.trim().toUpperCase();

  const payload: RemoteTaskRow[] = deck.map((c) => ({
    room_code: room,
    slot_number: c.slotNumber,
    card_id: c.id,
    title: c.title,
    instructions: c.instructions,
    duration_label: c.durationLabel,
    intensity: c.intensity,
    category: c.category,
    friend_note: c.friendNote,
    is_customized: c.isCustomized,
    updated_at: c.updatedAt,
  }));

  const res = await fetchWithTimeout(
    `${base}/rest/v1/sunrise_tasks?on_conflict=room_code,slot_number`,
    {
      method: 'POST',
      headers: buildHeaders(config.supabaseAnonKey, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloud task push failed (${res.status}): ${errText}`);
  }
}

export async function pushProgressToCloud(
  config: CloudSyncConfig,
  progress: DayProgressRecord[]
): Promise<void> {
  if (!config.enabled || !config.supabaseUrl || !config.supabaseAnonKey || progress.length === 0) {
    return;
  }
  const base = cleanBaseUrl(config.supabaseUrl);
  const room = config.roomCode.trim().toUpperCase();

  // Strictly lightweight text metadata only — photos & videos NEVER leave local phone storage!
  const payload: RemoteProgressRow[] = progress.map((p) => ({
    room_code: room,
    day_number: p.dayNumber,
    date_key: p.dateKey,
    card_id: p.cardId,
    card_title_snapshot: p.cardTitleSnapshot,
    intensity_snapshot: p.intensitySnapshot,
    category_snapshot: p.categorySnapshot,
    alarm_woke_at: p.alarmWokeAt ?? null,
    drawn_at: p.drawnAt,
    completed_at: p.completedAt ?? null,
    mood: p.mood ?? null,
    caption: p.caption ?? null,
    has_local_media: Boolean(p.hasLocalMedia),
    media_type: p.mediaType ?? null,
  }));

  const res = await fetchWithTimeout(
    `${base}/rest/v1/sunrise_progress?on_conflict=room_code,day_number`,
    {
      method: 'POST',
      headers: buildHeaders(config.supabaseAnonKey, {
        Prefer: 'resolution=merge-duplicates,return=minimal',
      }),
      body: JSON.stringify(payload),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloud progress push failed (${res.status}): ${errText}`);
  }
}

export async function clearCloudProgressForRoom(config: CloudSyncConfig): Promise<void> {
  if (!config.enabled || !config.supabaseUrl || !config.supabaseAnonKey) return;
  const base = cleanBaseUrl(config.supabaseUrl);
  const room = encodeURIComponent(config.roomCode.trim().toUpperCase());

  const res = await fetchWithTimeout(
    `${base}/rest/v1/sunrise_progress?room_code=eq.${room}`,
    {
      method: 'DELETE',
      headers: buildHeaders(config.supabaseAnonKey),
    }
  );

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to clear cloud progress (${res.status}): ${errText}`);
  }
}

export async function syncWithCloud(
  config: CloudSyncConfig,
  localDeck: HabitCard[],
  localProgress: DayProgressRecord[]
): Promise<{ deck: HabitCard[]; progress: DayProgressRecord[]; syncedAt: string }> {
  const base = cleanBaseUrl(config.supabaseUrl);
  const room = encodeURIComponent(config.roomCode.trim().toUpperCase());

  const [tasksRes, progRes] = await Promise.all([
    fetchWithTimeout(
      `${base}/rest/v1/sunrise_tasks?room_code=eq.${room}&order=slot_number.asc`,
      { method: 'GET', headers: buildHeaders(config.supabaseAnonKey) }
    ),
    fetchWithTimeout(
      `${base}/rest/v1/sunrise_progress?room_code=eq.${room}&order=day_number.asc`,
      { method: 'GET', headers: buildHeaders(config.supabaseAnonKey) }
    ),
  ]);

  if (!tasksRes.ok) {
    throw new Error(`Unable to read cloud tasks (${tasksRes.status}). Did you run the Setup SQL?`);
  }
  if (!progRes.ok) {
    throw new Error(`Unable to read cloud progress (${progRes.status}).`);
  }

  const remoteTasks = (await tasksRes.json()) as RemoteTaskRow[];
  const remoteProgress = (await progRes.json()) as RemoteProgressRow[];

  // Merge deck by newest updatedAt per slot
  const remoteBySlot = new Map<number, RemoteTaskRow>();
  for (const r of remoteTasks) {
    remoteBySlot.set(r.slot_number, r);
  }

  let shouldPushTasks = remoteTasks.length === 0;
  const mergedDeck: HabitCard[] = localDeck.map((localCard) => {
    const remote = remoteBySlot.get(localCard.slotNumber);
    if (!remote) {
      shouldPushTasks = true;
      return localCard;
    }
    const remoteTime = new Date(remote.updated_at).getTime();
    const localTime = new Date(localCard.updatedAt).getTime();
    if (remoteTime > localTime) {
      return {
        id: remote.card_id,
        slotNumber: remote.slot_number,
        title: remote.title,
        instructions: remote.instructions,
        durationLabel: remote.duration_label,
        intensity: remote.intensity,
        category: remote.category,
        friendNote: remote.friend_note,
        isCustomized: remote.is_customized,
        updatedAt: remote.updated_at,
      };
    }
    if (localTime > remoteTime) {
      shouldPushTasks = true;
    }
    return localCard;
  });

  // Merge progress records (prefer record that has completedAt or newer fields)
  const progByDay = new Map<number, DayProgressRecord>();
  for (const lp of localProgress) {
    progByDay.set(lp.dayNumber, lp);
  }
  for (const rp of remoteProgress) {
    const existing = progByDay.get(rp.day_number);
    const converted: DayProgressRecord = {
      dayNumber: rp.day_number,
      dateKey: rp.date_key,
      cardId: rp.card_id,
      cardTitleSnapshot: rp.card_title_snapshot,
      intensitySnapshot: rp.intensity_snapshot,
      categorySnapshot: rp.category_snapshot,
      alarmWokeAt: rp.alarm_woke_at ?? undefined,
      drawnAt: rp.drawn_at,
      completedAt: rp.completed_at ?? undefined,
      mood: rp.mood ?? undefined,
      caption: rp.caption ?? undefined,
      hasLocalMedia: rp.has_local_media,
      mediaType: rp.media_type ?? undefined,
    };
    if (!existing) {
      progByDay.set(rp.day_number, converted);
    } else {
      // Combine completion fields cleanly without overwriting local media flags
      progByDay.set(rp.day_number, {
        ...converted,
        ...existing,
        completedAt: existing.completedAt ?? converted.completedAt,
        caption: existing.caption ?? converted.caption,
        mood: existing.mood ?? converted.mood,
        hasLocalMedia: Boolean(existing.hasLocalMedia || converted.hasLocalMedia),
        mediaType: existing.mediaType ?? converted.mediaType,
      });
    }
  }

  const mergedProgress = Array.from(progByDay.values()).sort((a, b) => a.dayNumber - b.dayNumber);

  if (shouldPushTasks) {
    await pushTasksToCloud(config, mergedDeck);
  }
  if (mergedProgress.length > remoteProgress.length || localProgress.length > 0) {
    await pushProgressToCloud(config, mergedProgress);
  }

  return {
    deck: mergedDeck,
    progress: mergedProgress,
    syncedAt: new Date().toISOString(),
  };
}
