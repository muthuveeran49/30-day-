# 6 AM Sunrise Club — 30-Day Mystery Fitness & Alarm App

A personalized **30-Day Morning Habit Builder** built for Android + Web Creator Dashboard:
- **Real 6:00 AM Android Wake-Up Alarm** (`AlarmManager.setAlarmClock` + `STREAM_ALARM` foreground audio + lock-screen wakeup + reboot persistence).
- **No-Snooze Wake-Up Action**: Shake the phone (accelerometer) or Press-and-Hold to charge the Sunrise Energy Ring, silence the alarm, and unlock today's mystery card.
- **Smart 30-Card Lucky Draw Deck**: Never repeats a card, prioritizes tasks you've customized, and automatically balances intensity (`Gentle Dawn`, `Steady Sun`, `Solar Burn`, `Breeze Recovery`) so tough workouts never cluster back-to-back.
- **Polaroid Photo & Video Journal**: Captures morning workout photos & videos and stores them **100% locally on his phone** (IndexedDB blob storage) in a warm Polaroid scrapbook.
- **PIN-Protected Creator Studio + Hybrid Cloud Sync**: Write & edit all 30 tasks anytime (default PIN: `0600`), export/import JSON backups, and optionally connect a free **Supabase** project to push remote task edits & see lightweight daily streak check-ins.

---

## 1. Run & Preview Locally on Your PC

```powershell
npm install
npm run dev
```

Open **http://localhost:5173** in your browser:
1. **6 AM Draw Tab**: Click **Test Alarm** in the top-right to experience the No-Snooze Wake-Up screen, draw a mystery card with 3D flip, run the built-in workout stopwatch, and snap/upload a Polaroid photo or video.
2. **Polaroids Tab**: View the 30-Day Habit Stamp Card and Polaroid Scrapbook wall.
3. **Creator Tab** (Default PIN: **`0600`**): Write your 30 custom workouts rapidly using **Save & Next**, check your intensity balance, and click **Reset to Day 1** whenever you want to clear test draws while keeping your 30 written tasks.
4. **Alarm Tab**: Configure wake-up time (`6:00 AM`), shake count, names, and spoiler-protection PIN.

---

## 2. Optional: Enable Hybrid Cloud Sync (Edit Tasks Remotely)

1. Create a free project at [supabase.com](https://supabase.com) (no credit card required).
2. Inside the app, open **Creator Tab** (`PIN: 0600`) → **Hybrid Cloud Sync → Setup → View 1-Minute Setup SQL**.
3. Copy the SQL snippet, paste it into your Supabase **SQL Editor**, and click **Run**.
4. Paste your **Supabase Project URL**, **Anon Public Key**, and a shared **Challenge Room Code** (e.g., `SUNRISE-30`) on both your Creator Dashboard and your friend's phone.
   - *Privacy & Storage*: Only task text and lightweight check-in timestamps sync to the cloud. Heavy photos and videos stay strictly on his phone!

---

## 3. Build the Installable Android `.apk` (Zero 8 GB SDK Needed)

This repository includes [`.github/workflows/build-apk.yml`](./.github/workflows/build-apk.yml), which compiles the native Android APK in GitHub's cloud for free:

1. Create a new (private or public) repository on GitHub and push this folder:
   ```powershell
   git init
   git add .
   git commit -m "Initial 6 AM Sunrise Club app"
   git branch -M main
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```
2. On GitHub, open the **Actions** tab → click the **Build Android APK (6 AM Sunrise Club)** run.
3. In ~2–3 minutes, scroll down to **Artifacts** and download **`6AM-Sunrise-Club-Android-APK`**, unzip it, and send `6AM-Sunrise-Club.apk` to your friend's Android phone!

---

## 4. 30-Second Setup on Your Friend's Android Phone

1. Install `6AM-Sunrise-Club.apk` and open the app.
2. Go to the **Alarm** tab and tap **Save Alarm & Club Settings** — accept the Android **Notifications** and **Alarms & Reminders** permissions if prompted.
3. Tap **Test 5-Second Lock-Screen Alarm Wakeup** on the **6 AM Draw** tab and lock the phone screen—in 5 seconds, the screen will light up with the real morning alarm so he knows it's ready for 6:00 AM!
