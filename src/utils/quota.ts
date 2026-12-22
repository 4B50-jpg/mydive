import type {VideoScene} from '../types/chat';

export const IMAGE_DAILY_LIMIT = 108;
export const IMAGE_WINDOW_MS = 24 * 60 * 60 * 1000;
export const IMAGE_QUOTA_STORAGE_KEY = 'uv_image_quota_v1';

export const VIDEO_MIN_DURATION_SEC = 300; // 5:00
export const VIDEO_MAX_DURATION_SEC = 545; // 9:05

interface StoredQuotaPayload {
  timestamps: number[];
}

export interface ImageQuotaState {
  used: number;
  limit: number;
  remaining: number;
  resetAt: number | null;
  resetInMs: number;
}

function readTimestamps(now = Date.now()): number[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(IMAGE_QUOTA_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Partial<StoredQuotaPayload>;
    if (!Array.isArray(parsed.timestamps)) return [];
    const cutoff = now - IMAGE_WINDOW_MS;
    return parsed.timestamps
      .filter((ts): ts is number => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff && ts <= now + 60_000)
      .sort((a, b) => a - b);
  } catch {
    return [];
  }
}

function writeTimestamps(timestamps: number[]) {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const payload: StoredQuotaPayload = {timestamps};
    window.localStorage.setItem(IMAGE_QUOTA_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function computeImageQuotaState(timestamps: number[], now = Date.now()): ImageQuotaState {
  const cutoff = now - IMAGE_WINDOW_MS;
  const active = timestamps
    .filter((ts) => typeof ts === 'number' && Number.isFinite(ts) && ts > cutoff)
    .sort((a, b) => a - b);
  const used = active.length;
  const remaining = Math.max(0, IMAGE_DAILY_LIMIT - used);
  const oldest = active[0] ?? null;
  const resetAt = oldest !== null ? oldest + IMAGE_WINDOW_MS : null;
  const resetInMs = resetAt !== null ? Math.max(0, resetAt - now) : 0;
  return {
    used,
    limit: IMAGE_DAILY_LIMIT,
    remaining,
    resetAt,
    resetInMs,
  };
}

export function getImageQuotaState(now = Date.now()): ImageQuotaState {
  const active = readTimestamps(now);
  return computeImageQuotaState(active, now);
}

export function consumeImageQuota(now = Date.now()): {
  allowed: boolean;
  state: ImageQuotaState;
} {
  const active = readTimestamps(now);
  const current = computeImageQuotaState(active, now);
  if (current.remaining <= 0) {
    return {allowed: false, state: current};
  }
  const next = [...active, now];
  writeTimestamps(next);
  return {allowed: true, state: computeImageQuotaState(next, now)};
}

export function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSec / 3600);
  const minutes = Math.floor((totalSec % 3600) / 60);
  const seconds = totalSec % 60;
  return [hours, minutes, seconds].map((n) => String(n).padStart(2, '0')).join(':');
}

export function clampVideoDurationSec(seconds: number): number {
  if (!Number.isFinite(seconds)) return VIDEO_MIN_DURATION_SEC;
  return Math.min(VIDEO_MAX_DURATION_SEC, Math.max(VIDEO_MIN_DURATION_SEC, Math.round(seconds)));
}

export function formatDurationMMSS(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatSrtTime(seconds: number): string {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const hrs = Math.floor(totalMs / 3_600_000);
  const mins = Math.floor((totalMs % 3_600_000) / 60_000);
  const secs = Math.floor((totalMs % 60_000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')},${String(ms).padStart(3, '0')}`;
}

export function buildSrtFromScenes(scenes: VideoScene[]): string {
  return scenes
    .map((scene, idx) => {
      const start = formatSrtTime(scene.startSec);
      const end = formatSrtTime(Math.max(scene.endSec, scene.startSec + 1));
      const text = scene.narration.trim() || scene.title.trim();
      return `${idx + 1}\n${start} --> ${end}\n${text}`;
    })
    .join('\n\n') + '\n';
}

export function buildScriptText(params: {
  title: string;
  logline: string;
  totalDurationSec: number;
  scenes: VideoScene[];
}): string {
  const header = [
    params.title,
    `Runtime: ${formatDurationMMSS(params.totalDurationSec)}`,
    '',
    params.logline,
    '',
    '---',
    '',
  ];
  const body = params.scenes.map((scene) =>
    [
      `Scene ${scene.index}: ${scene.title} (${formatDurationMMSS(scene.startSec)} - ${formatDurationMMSS(scene.endSec)})`,
      `Camera: ${scene.camera}`,
      `Visual Prompt: ${scene.visualPrompt}`,
      `Narration: ${scene.narration}`,
      '',
    ].join('\n'),
  );
  return [...header, ...body].join('\n');
}

export function detectStudioIntent(rawText: string): {
  studio: 'image' | 'video';
  prompt: string;
} | null {
  const text = rawText.trim();
  if (!text) return null;

  const imgMatch = text.match(
    /^(?:please\s+)?(?:create|generate|make|draw|design|render)\s+(?:an?\s+)?(?:image|picture|photo|poster|artwork|illustration|logo|wallpaper)(?:\s+of|\s+for|\s+about|\s*:)?\s*(.+)?$/i,
  );
  if (imgMatch) {
    return {
      studio: 'image',
      prompt: (imgMatch[1] || text).trim(),
    };
  }

  const vidMatch = text.match(
    /^(?:please\s+)?(?:create|generate|make|produce|render)\s+(?:an?\s+)?(?:(?:5|6|7|8|9)(?::\d{2})?\s*(?:min|mins|minute|minutes)?\s+)?(?:video|reel|film|movie|storyboard|video\s+script)(?:\s+of|\s+for|\s+about|\s*:)?\s*(.+)?$/i,
  );
  if (vidMatch) {
    return {
      studio: 'video',
      prompt: (vidMatch[1] || text).trim(),
    };
  }

  return null;
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8') {
  try {
    const blob = new Blob([content], {type: mime});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    window.setTimeout(() => {
      a.remove();
      URL.revokeObjectURL(url);
    }, 300);
  } catch {
    // Ignore restricted download errors
  }
}
