import React, { useEffect, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import { BellRing, Flame, Smartphone, Sun, Sparkles } from 'lucide-react';
import { AlarmSettings } from '../types';
import {
  playVictoryChime,
  silenceAllAlarms,
  startWebSunriseAlarmSound,
} from '../services/alarmBridge';

interface WakeUpOverlayProps {
  settings: AlarmSettings;
  dayNumber: number;
  onWakeComplete: () => void;
}

export const WakeUpOverlay: React.FC<WakeUpOverlayProps> = ({
  settings,
  dayNumber,
  onWakeComplete,
}) => {
  const [progressPct, setProgressPct] = useState(0);
  const [shakeCount, setShakeCount] = useState(0);
  const [isHolding, setIsHolding] = useState(false);
  const [nowStr, setNowStr] = useState(() =>
    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
  );
  const [completed, setCompleted] = useState(false);

  const lastShakeRef = useRef<number>(0);
  const holdIntervalRef = useRef<number | null>(null);
  const completedRef = useRef(false);

  const targetShakes = Math.max(8, settings.shakeTarget || 24);
  const allowShake = settings.wakeMode !== 'hold-only';
  const allowHold = settings.wakeMode !== 'shake-only';

  // Start web sound on mount (if in browser; on Android native service is already ringing too)
  useEffect(() => {
    startWebSunriseAlarmSound();
    const clockTimer = window.setInterval(() => {
      setNowStr(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    }, 1000);
    return () => {
      clearInterval(clockTimer);
    };
  }, []);

  // Trigger completion once progress hits 100%
  useEffect(() => {
    if (progressPct >= 100 && !completedRef.current) {
      completedRef.current = true;
      setCompleted(true);
      void silenceAllAlarms();
      playVictoryChime();
      confetti({
        particleCount: 70,
        spread: 65,
        origin: { y: 0.6 },
        colors: ['#FF7E5F', '#F59E0B', '#FBBF24', '#FDE68A'],
      });
      setTimeout(() => {
        onWakeComplete();
      }, 900);
    }
  }, [progressPct, onWakeComplete]);

  // Accelerometer Shake-to-Wake listener
  useEffect(() => {
    if (!allowShake) return;

    const handleMotion = (event: DeviceMotionEvent) => {
      if (completedRef.current) return;
      const acc = event.accelerationIncludingGravity || event.acceleration;
      if (!acc) return;

      const x = acc.x ?? 0;
      const y = acc.y ?? 0;
      const z = acc.z ?? 0;
      const magnitude = Math.sqrt(x * x + y * y + z * z);

      // Gravity is ~9.8 m/s^2; vigorous shake peaks > 17.5 m/s^2
      if (magnitude > 17.5) {
        const now = Date.now();
        if (now - lastShakeRef.current > 150) {
          lastShakeRef.current = now;
          if ('vibrate' in navigator) {
            navigator.vibrate(35);
          }
          setShakeCount((prev) => {
            const next = prev + 1;
            const shakePct = Math.min(100, Math.round((next / targetShakes) * 100));
            setProgressPct((curr) => Math.max(curr, shakePct));
            return next;
          });
        }
      }
    };

    window.addEventListener('devicemotion', handleMotion);
    return () => window.removeEventListener('devicemotion', handleMotion);
  }, [allowShake, targetShakes]);

  // Hold-to-Charge anti-snooze loop (charges over ~4.2s, gently decays if released early)
  useEffect(() => {
    if (!allowHold) return;

    holdIntervalRef.current = window.setInterval(() => {
      if (completedRef.current) return;
      setProgressPct((curr) => {
        if (isHolding) {
          return Math.min(100, curr + 2.4);
        }
        // Only decay if not locked by shake milestones
        const minShakeFloor = Math.round((shakeCount / targetShakes) * 100);
        return Math.max(minShakeFloor, curr - 1.2);
      });
    }, 100);

    return () => {
      if (holdIntervalRef.current !== null) {
        clearInterval(holdIntervalRef.current);
      }
    };
  }, [allowHold, isHolding, shakeCount, targetShakes]);

  const simulateDesktopShakeStep = () => {
    if (completedRef.current) return;
    startWebSunriseAlarmSound(); // Ensures audio context unlocked if user taps
    setShakeCount((prev) => {
      const next = prev + 2;
      const pct = Math.min(100, Math.round((next / targetShakes) * 100));
      setProgressPct((curr) => Math.max(curr, pct));
      return next;
    });
  };

  const radius = 88;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (Math.min(100, progressPct) / 100) * circumference;

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-gradient-to-b from-[#FFEDD5] via-[#FFF7ED] to-[#FFFBF5] px-6 py-10 text-sunrise-ink select-none">
      {/* Ambient Rising Sun Aura */}
      <div
        className="pointer-events-none absolute -top-28 left-1/2 h-80 w-80 -translate-x-1/2 rounded-full bg-gradient-to-b from-amber-300/60 via-orange-300/30 to-transparent blur-3xl transition-transform duration-500"
        style={{ transform: `translateX(-50%) scale(${1 + progressPct / 140})` }}
      />

      {/* Top Pill */}
      <div className="relative z-10 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/80 bg-white/80 px-4 py-1.5 text-xs font-bold uppercase tracking-widest text-amber-800 shadow-sm backdrop-blur">
          <BellRing className="h-3.5 w-3.5 animate-bounce text-sunrise-coral" />
          Day {Math.min(30, dayNumber)} · No-Snooze Club
        </div>

        <h1 className="mt-5 font-serif text-6xl font-bold tracking-tight text-sunrise-ink">
          {nowStr}
        </h1>
        <p className="mt-2 text-lg font-medium text-sunrise-muted">
          Good morning, <span className="font-bold text-sunrise-ink">{settings.friendName}</span>!
        </p>
        <p className="mt-1 max-w-xs text-sm text-sunrise-muted">
          Your mystery workout card is sealed and waiting. Wake up your body to silence the alarm!
        </p>
      </div>

      {/* Center Sunrise Energy Ring */}
      <div className="relative z-10 my-4 flex items-center justify-center">
        <div className="animate-pulse-ring absolute h-52 w-52 rounded-full border-2 border-amber-400/50" />
        <svg className="h-56 w-56 -rotate-90 transform">
          <circle
            cx="112"
            cy="112"
            r={radius}
            stroke="rgba(245, 158, 11, 0.16)"
            strokeWidth="12"
            fill="white"
          />
          <circle
            cx="112"
            cy="112"
            r={radius}
            stroke="url(#sunriseGrad)"
            strokeWidth="12"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={strokeDashoffset}
            fill="transparent"
            className="transition-all duration-100"
          />
          <defs>
            <linearGradient id="sunriseGrad" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#FF7E5F" />
              <stop offset="100%" stopColor="#F59E0B" />
            </linearGradient>
          </defs>
        </svg>

        <div className="absolute flex flex-col items-center text-center">
          {completed ? (
            <>
              <Sparkles className="h-10 w-10 text-amber-500" />
              <span className="mt-1 font-serif text-xl font-bold text-sunrise-ink">Awake!</span>
            </>
          ) : (
            <>
              <Sun className="h-9 w-9 text-amber-500" />
              <span className="mt-1 text-3xl font-extrabold text-sunrise-ink">
                {Math.round(progressPct)}%
              </span>
              {allowShake && (
                <span className="text-[11px] font-semibold uppercase tracking-wider text-sunrise-muted">
                  {shakeCount}/{targetShakes} Shakes
                </span>
              )}
            </>
          )}
        </div>
      </div>

      {/* Bottom Anti-Snooze Controls */}
      <div className="relative z-10 flex w-full max-w-sm flex-col items-center gap-3">
        {allowHold && (
          <button
            type="button"
            onPointerDown={() => setIsHolding(true)}
            onPointerUp={() => setIsHolding(false)}
            onPointerLeave={() => setIsHolding(false)}
            onTouchStart={() => setIsHolding(true)}
            onTouchEnd={() => setIsHolding(false)}
            className={`flex w-full items-center justify-center gap-2.5 rounded-2xl px-6 py-4 text-base font-bold text-white shadow-card transition-all active:scale-[0.98] ${
              isHolding
                ? 'scale-[0.99] bg-gradient-to-r from-amber-500 to-rose-500 ring-4 ring-amber-300/60'
                : 'bg-gradient-to-r from-sunrise-coral to-sunrise-amber'
            }`}
          >
            <Flame className="h-5 w-5" />
            {isHolding ? 'Keep Holding to Rise...' : 'Press & Hold to Silence Alarm'}
          </button>
        )}

        {allowShake && (
          <button
            type="button"
            onClick={simulateDesktopShakeStep}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-200 bg-white/85 px-4 py-3 text-sm font-semibold text-amber-900 shadow-sm active:bg-amber-50"
          >
            <Smartphone className="h-4 w-4 text-sunrise-coral" />
            Shake Phone {targetShakes}x (or Tap Rapidly Here)
          </button>
        )}

        <p className="mt-1 text-center text-xs text-sunrise-muted">
          Zero snooze buttons allowed — unlock today&apos;s lucky draw card!
        </p>
      </div>
    </div>
  );
};
