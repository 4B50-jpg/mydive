import React, {useCallback, useEffect, useState} from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  Film,
  Loader2,
  Pause,
  Play,
} from 'lucide-react';
import type {VideoPlan} from '../types/chat';
import {
  VIDEO_MAX_DURATION_SEC,
  VIDEO_MIN_DURATION_SEC,
  buildScriptText,
  buildSrtFromScenes,
  clampVideoDurationSec,
  downloadTextFile,
  formatDurationMMSS,
} from '../utils/quota';

interface VideoStudioViewProps {
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
}

const PRESETS = [300, 390, 465, 545]; // 5:00, 6:30, 7:45, 9:05
const PLAN_STORAGE_KEY = 'uv_video_plan_v1';

function loadSavedPlan(): VideoPlan | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(PLAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as VideoPlan;
    return parsed && Array.isArray(parsed.scenes) ? parsed : null;
  } catch {
    return null;
  }
}

export const VideoStudioView: React.FC<VideoStudioViewProps> = ({
  initialPrompt,
  onConsumeInitialPrompt,
}) => {
  const [prompt, setPrompt] = useState('');
  const [durationSec, setDurationSec] = useState<number>(360); // 6:00 default
  const [plan, setPlan] = useState<VideoPlan | null>(() => loadSavedPlan());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [activeSceneIdx, setActiveSceneIdx] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setPrompt(initialPrompt.trim());
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    if (!plan) return;
    try {
      window.localStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plan));
    } catch {
      // Ignore storage errors
    }
  }, [plan]);

  // Interactive storyboard reel auto-step
  useEffect(() => {
    if (!playing || !plan || plan.scenes.length === 0) return;
    const id = window.setInterval(() => {
      setActiveSceneIdx((prev) => {
        if (prev + 1 >= plan.scenes.length) {
          setPlaying(false);
          return 0;
        }
        return prev + 1;
      });
    }, 3500);
    return () => window.clearInterval(id);
  }, [playing, plan]);

  const handleGenerate = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    const safeDuration = clampVideoDurationSec(durationSec);
    setLoading(true);
    setError(null);
    setPlaying(false);

    try {
      const res = await fetch('/api/studio/video-plan', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({prompt: trimmed, durationSec: safeDuration}),
      });
      const data = (await res.json()) as Partial<VideoPlan> & {error?: string};
      if (!res.ok) {
        throw new Error(data.error || 'Could not generate video storyboard.');
      }
      if (!Array.isArray(data.scenes) || data.scenes.length === 0) {
        throw new Error('No scenes returned. Try a clearer topic.');
      }

      const nextPlan: VideoPlan = {
        id: `vid_${Date.now()}`,
        prompt: trimmed,
        title: data.title || trimmed.slice(0, 60),
        logline: data.logline || trimmed,
        totalDurationSec: clampVideoDurationSec(data.totalDurationSec ?? safeDuration),
        scenes: data.scenes,
        createdAt: Date.now(),
      };
      setPlan(nextPlan);
      setActiveSceneIdx(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, [prompt, durationSec, loading]);

  const handleCopy = async (text: string, id: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1500);
    } catch {
      setCopiedId(null);
    }
  };

  const handleDownloadTxt = () => {
    if (!plan) return;
    downloadTextFile(`uv_script_${plan.id}.txt`, buildScriptText(plan));
  };

  const handleDownloadSrt = () => {
    if (!plan) return;
    downloadTextFile(`uv_subtitles_${plan.id}.srt`, buildSrtFromScenes(plan.scenes));
  };

  const handleDownloadJson = () => {
    if (!plan) return;
    downloadTextFile(
      `uv_storyboard_${plan.id}.json`,
      JSON.stringify(plan, null, 2),
      'application/json;charset=utf-8',
    );
  };

  const currentScene = plan?.scenes[activeSceneIdx] || null;
  const reelProgressPct =
    plan && currentScene
      ? Math.min(100, (currentScene.endSec / plan.totalDurationSec) * 100)
      : 0;

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-2 border-b border-white/12 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Video Studio</h1>
          <p className="text-sm text-slate-300">
            Direct AI MP4 rendering needs a paid API key; free mode creates a full timestamped script, scene prompts, and SRT subtitles for 5:00–9:05 runtimes.
          </p>
        </div>

        <div className="shrink-0 text-left sm:text-right">
          <div className="text-xl font-semibold tracking-tight text-white tabular-nums">
            {formatDurationMMSS(durationSec)}
          </div>
          <div className="text-xs text-slate-300/85 tabular-nums">Range 5:00 – 9:05</div>
        </div>
      </div>

      {/* Prompt + Precision Runtime Slider */}
      <div className="space-y-4 rounded-2xl border border-white/12 bg-black/45 p-4 sm:p-5">
        <div className="space-y-2">
          <label htmlFor="uv-video-prompt" className="block text-xs font-medium text-slate-200">
            Video topic or story concept
          </label>
          <textarea
            id="uv-video-prompt"
            rows={3}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g., Documentary explaining how solar systems form from dust clouds to orbiting planets"
            className="w-full resize-none rounded-xl border border-white/15 bg-black/50 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-sky-400/70 focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <label htmlFor="uv-video-duration" className="font-medium text-slate-200">
              Target runtime
            </label>
            <div className="flex items-center gap-1.5">
              {PRESETS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setDurationSec(sec)}
                  className={`uv-btn min-h-[30px] rounded-lg px-2.5 text-[11px] font-medium tabular-nums ${
                    durationSec === sec
                      ? 'bg-white text-slate-950'
                      : 'border border-white/12 bg-white/[0.04] text-slate-200 hover:bg-white/10'
                  }`}
                >
                  {formatDurationMMSS(sec)}
                </button>
              ))}
            </div>
          </div>

          <input
            id="uv-video-duration"
            type="range"
            min={VIDEO_MIN_DURATION_SEC}
            max={VIDEO_MAX_DURATION_SEC}
            step={5}
            value={durationSec}
            onChange={(e) => setDurationSec(clampVideoDurationSec(Number(e.target.value)))}
            className="h-2 w-full cursor-pointer appearance-none rounded-full bg-white/15 accent-sky-400"
          />
          <div className="flex justify-between text-[11px] text-slate-400 tabular-nums">
            <span>5:00 min</span>
            <span className="text-sky-200 font-medium">{formatDurationMMSS(durationSec)} selected</span>
            <span>9:05 max</span>
          </div>
        </div>

        {error && (
          <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-100">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={() => void handleGenerate()}
          disabled={!prompt.trim() || loading}
          className="uv-btn uv-btn-accent flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50 sm:w-auto sm:min-w-[240px]"
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Writing full storyboard…</span>
            </>
          ) : (
            <>
              <Film className="h-4 w-4" />
              <span>Build {formatDurationMMSS(durationSec)} Storyboard</span>
            </>
          )}
        </button>
      </div>

      {/* Storyboard Output & Reel Preview */}
      {plan && (
        <div className="space-y-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1">
              <h2 className="text-xl font-semibold text-white">{plan.title}</h2>
              <p className="max-w-2xl text-sm text-slate-300">{plan.logline}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownloadTxt}
                className="uv-btn uv-btn-glass inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Script .TXT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadSrt}
                className="uv-btn uv-btn-glass inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Subtitles .SRT</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadJson}
                className="uv-btn uv-btn-primary inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                <span>JSON Plan</span>
              </button>
            </div>
          </div>

          {/* Interactive Reel Preview */}
          {currentScene && (
            <div className="overflow-hidden rounded-2xl border border-white/15 bg-gradient-to-br from-slate-950 via-[#0d1c33] to-black p-5">
              <div className="flex items-center justify-between gap-2 text-xs text-slate-300 tabular-nums">
                <span>
                  Scene {currentScene.index} of {plan.scenes.length} · {currentScene.camera}
                </span>
                <span>
                  {formatDurationMMSS(currentScene.startSec)} – {formatDurationMMSS(currentScene.endSec)} /{' '}
                  {formatDurationMMSS(plan.totalDurationSec)}
                </span>
              </div>

              <div className="mt-4 space-y-2.5">
                <h3 className="text-lg font-semibold text-white">{currentScene.title}</h3>
                <p className="text-sm leading-relaxed text-slate-100">{currentScene.narration}</p>
                <p className="border-l-2 border-sky-400/70 pl-3 text-xs leading-relaxed text-sky-100/90">
                  Visual prompt: {currentScene.visualPrompt}
                </p>
              </div>

              <div className="mt-5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full bg-sky-400 transition-all duration-300"
                  style={{width: `${reelProgressPct}%`}}
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveSceneIdx((i) => Math.max(0, i - 1))}
                    disabled={activeSceneIdx === 0}
                    aria-label="Previous scene"
                    className="uv-btn-icon flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-white disabled:opacity-40"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setPlaying((p) => !p)}
                    className="uv-btn uv-btn-accent inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold"
                  >
                    {playing ? (
                      <>
                        <Pause className="h-3.5 w-3.5" />
                        <span>Pause Preview</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        <span>Play Reel</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setActiveSceneIdx((i) => Math.min(plan.scenes.length - 1, i + 1))
                    }
                    disabled={activeSceneIdx >= plan.scenes.length - 1}
                    aria-label="Next scene"
                    className="uv-btn-icon flex h-9 w-9 items-center justify-center rounded-xl border border-white/12 bg-white/[0.06] text-white disabled:opacity-40"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopy(currentScene.visualPrompt, `scene_${currentScene.index}`)}
                  className="uv-btn uv-btn-glass inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs"
                >
                  {copiedId === `scene_${currentScene.index}` ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Prompt copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy scene prompt</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* Scene Timeline List */}
          <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/12 bg-black/40">
            {plan.scenes.map((scene, idx) => (
              <div
                key={scene.index}
                onClick={() => {
                  setActiveSceneIdx(idx);
                  setPlaying(false);
                }}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveSceneIdx(idx);
                    setPlaying(false);
                  }
                }}
                className={`cursor-pointer space-y-1.5 px-4 py-3.5 transition-colors ${
                  idx === activeSceneIdx ? 'bg-sky-500/12' : 'hover:bg-white/[0.04]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-medium text-white">
                    <span className="text-xs font-mono text-sky-300 tabular-nums">
                      {String(scene.index).padStart(2, '0')}
                    </span>
                    <span>{scene.title}</span>
                  </div>
                  <span className="text-xs font-mono text-slate-300 tabular-nums">
                    {formatDurationMMSS(scene.startSec)} – {formatDurationMMSS(scene.endSec)}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-slate-300">{scene.narration}</p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
