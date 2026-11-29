import { useEffect, useState } from 'react';
import { LocalMediaEntry } from '../types';
import { saveDayMedia } from '../services/mediaStore';

/**
 * Extracts a crisp JPEG cover frame from a video Blob/File using an offscreen
 * HTML5 <video> + <canvas>. Android WebViews otherwise leave paused <video>
 * elements transparent/blank inside gallery grids.
 */
export function extractVideoPoster(blob: Blob): Promise<string | undefined> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve(undefined);
      return;
    }

    const url = URL.createObjectURL(blob);
    const video = document.createElement('video');
    let settled = false;

    const cleanup = () => {
      video.pause();
      video.removeAttribute('src');
      video.load();
      URL.revokeObjectURL(url);
    };

    const finish = (result?: string) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeoutId);
      cleanup();
      resolve(result);
    };

    const timeoutId = window.setTimeout(() => finish(undefined), 4000);

    const captureFrame = () => {
      try {
        const rawW = video.videoWidth || 480;
        const rawH = video.videoHeight || 480;
        const maxDim = 640;
        const scale = Math.min(1, maxDim / Math.max(rawW, rawH));
        const w = Math.max(1, Math.round(rawW * scale));
        const h = Math.max(1, Math.round(rawH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          finish(undefined);
          return;
        }
        ctx.drawImage(video, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
        finish(dataUrl.length > 100 ? dataUrl : undefined);
      } catch {
        finish(undefined);
      }
    };

    video.muted = true;
    video.playsInline = true;
    video.preload = 'auto';

    video.addEventListener(
      'loadeddata',
      () => {
        const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 0;
        const targetTime = dur > 0.3 ? 0.2 : 0.01;
        try {
          video.currentTime = targetTime;
        } catch {
          captureFrame();
        }
      },
      { once: true }
    );

    video.addEventListener('seeked', () => captureFrame(), { once: true });
    video.addEventListener('error', () => finish(undefined), { once: true });

    video.src = url;
    video.load();
  });
}

/**
 * Returns `media.thumbnailDataUrl` if already extracted, or extracts & caches
 * it into IndexedDB on the fly for older video entries.
 */
export function useVideoPoster(media?: LocalMediaEntry): string | undefined {
  const [poster, setPoster] = useState<string | undefined>(media?.thumbnailDataUrl);

  useEffect(() => {
    let cancelled = false;

    if (!media || media.mediaType !== 'video') {
      setPoster(undefined);
      return;
    }

    if (media.thumbnailDataUrl) {
      setPoster(media.thumbnailDataUrl);
      return;
    }

    if (media.blob) {
      void extractVideoPoster(media.blob).then((generated) => {
        if (!cancelled && generated) {
          setPoster(generated);
          // Persist back to IndexedDB so future opens are instant
          void saveDayMedia({ ...media, thumbnailDataUrl: generated }).catch(() => {});
        }
      });
    }

    return () => {
      cancelled = true;
    };
  }, [media]);

  return poster;
}
