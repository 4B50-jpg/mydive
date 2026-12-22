import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Trash2,
} from 'lucide-react';
import type {ImagePromptResult, ImageStudioDraft} from '../types/chat';
import {
  IMAGE_DAILY_LIMIT,
  consumeImageQuota,
  formatCountdown,
  getImageQuotaState,
  type ImageQuotaState,
} from '../utils/quota';

interface ImageStudioViewProps {
  initialPrompt?: string;
  onConsumeInitialPrompt?: () => void;
  onQuotaChange?: (remaining: number) => void;
}

const STYLES = ['Cinematic', 'Minimal', 'Editorial', 'Cosmic', 'Product', 'Abstract'] as const;
const RATIOS: Array<{id: ImageStudioDraft['aspectRatio']; label: string; w: number; h: number}> = [
  {id: '16:9', label: '16:9', w: 1280, h: 720},
  {id: '1:1', label: '1:1', w: 1024, h: 1024},
  {id: '4:3', label: '4:3', w: 1200, h: 900},
  {id: '9:16', label: '9:16', w: 720, h: 1280},
];

const DRAFTS_STORAGE_KEY = 'uv_image_drafts_v1';

function loadDrafts(): ImageStudioDraft[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(DRAFTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed.slice(0, 12) as ImageStudioDraft[]) : [];
  } catch {
    return [];
  }
}

function renderArtworkPosterToCanvas(canvas: HTMLCanvasElement, draft: ImageStudioDraft) {
  const ratio = RATIOS.find((r) => r.id === draft.aspectRatio) || RATIOS[0];
  canvas.width = ratio.w;
  canvas.height = ratio.h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = ratio.w;
  const h = ratio.h;
  const [c0, c1, c2, c3] = [
    draft.palette[0] || '#090d16',
    draft.palette[1] || '#1e3a5f',
    draft.palette[2] || '#38bdf8',
    draft.palette[3] || '#f59e0b',
  ];

  // Deep atmospheric base gradient
  const bg = ctx.createLinearGradient(0, 0, w, h);
  bg.addColorStop(0, c0);
  bg.addColorStop(0.55, c1);
  bg.addColorStop(1, c0);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // Soft volumetric glow orbs seeded from draft text
  let seed = 0;
  for (let i = 0; i < draft.rawPrompt.length; i++) {
    seed = (seed * 31 + draft.rawPrompt.charCodeAt(i)) >>> 0;
  }
  const rand = (n: number) => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return (seed / 0xffffffff) * n;
  };

  const orb1 = ctx.createRadialGradient(
    w * (0.25 + rand(0.35)),
    h * (0.22 + rand(0.3)),
    0,
    w * 0.45,
    h * 0.35,
    Math.max(w, h) * 0.65,
  );
  orb1.addColorStop(0, `${c2}aa`);
  orb1.addColorStop(0.5, `${c2}28`);
  orb1.addColorStop(1, 'transparent');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(
    w * (0.65 + rand(0.25)),
    h * (0.6 + rand(0.25)),
    0,
    w * 0.72,
    h * 0.68,
    Math.max(w, h) * 0.52,
  );
  orb2.addColorStop(0, `${c3}99`);
  orb2.addColorStop(0.45, `${c3}22`);
  orb2.addColorStop(1, 'transparent');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);

  // Subtle geometric horizon arcs
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(1.5, Math.min(w, h) * 0.0022);
  for (let i = 0; i < 3; i++) {
    const r = Math.min(w, h) * (0.26 + i * 0.14);
    ctx.beginPath();
    ctx.arc(w * (0.62 + rand(0.14) - 0.07), h * 0.48, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  // Crisp subtle grid lines
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  const step = Math.round(Math.min(w, h) / 10);
  for (let x = step; x < w; x += step) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, h);
    ctx.stroke();
  }
  ctx.restore();

  // Dark bottom scrim for crisp typography contrast
  const scrim = ctx.createLinearGradient(0, h * 0.45, 0, h);
  scrim.addColorStop(0, 'rgba(0,0,0,0)');
  scrim.addColorStop(1, 'rgba(4,7,14,0.84)');
  ctx.fillStyle = scrim;
  ctx.fillRect(0, 0, w, h);

  const pad = Math.round(Math.min(w, h) * 0.075);

  // Quiet top brand mark + style label
  ctx.fillStyle = 'rgba(255,255,255,0.78)';
  ctx.font = `600 ${Math.round(Math.min(w, h) * 0.026)}px "Inter", system-ui, sans-serif`;
  ctx.textBaseline = 'top';
  ctx.fillText(`UV  ·  ${draft.style.toUpperCase()}  ·  ${draft.aspectRatio}`, pad, pad);

  // Main headline wrapped nicely
  const headline = (draft.headline || draft.rawPrompt.split(/\s+/).slice(0, 4).join(' ')).trim();
  const titleSize = Math.round(Math.min(w, h) * (draft.aspectRatio === '9:16' ? 0.092 : 0.078));
  ctx.font = `700 ${titleSize}px "Inter", system-ui, sans-serif`;
  ctx.fillStyle = '#ffffff';
  const maxTextWidth = w - pad * 2;
  const words = headline.split(/\s+/);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxTextWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  const visibleLines = lines.slice(0, 3);

  const lineHeight = titleSize * 1.08;
  const captionSize = Math.round(Math.min(w, h) * 0.026);
  const baseY = h - pad - captionSize * 2.2;

  ctx.textBaseline = 'alphabetic';
  visibleLines.forEach((ln, idx) => {
    const y = baseY - (visibleLines.length - 1 - idx) * lineHeight;
    ctx.fillText(ln, pad, y);
  });

  // Palette swatches row bottom-right
  const swatchSize = Math.round(Math.min(w, h) * 0.028);
  const gap = Math.round(swatchSize * 0.45);
  draft.palette.slice(0, 4).forEach((hex, idx) => {
    const sx = w - pad - (4 - idx) * (swatchSize + gap) + gap;
    const sy = h - pad - swatchSize;
    ctx.fillStyle = hex;
    ctx.beginPath();
    ctx.roundRect(sx, sy, swatchSize, swatchSize, swatchSize * 0.25);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  });

  // Short bottom lighting caption
  ctx.fillStyle = 'rgba(226,232,240,0.82)';
  ctx.font = `400 ${captionSize}px "Inter", system-ui, sans-serif`;
  const shortLighting = draft.lighting.slice(0, 56);
  ctx.fillText(shortLighting, pad, h - pad - swatchSize * 0.2);
}

export const ImageStudioView: React.FC<ImageStudioViewProps> = ({
  initialPrompt,
  onConsumeInitialPrompt,
  onQuotaChange,
}) => {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState<string>('Cinematic');
  const [aspectRatio, setAspectRatio] = useState<ImageStudioDraft['aspectRatio']>('16:9');
  const [quota, setQuota] = useState<ImageQuotaState>(() => getImageQuotaState());
  const [drafts, setDrafts] = useState<ImageStudioDraft[]>(() => loadDrafts());
  const [activeDraft, setActiveDraft] = useState<ImageStudioDraft | null>(
    () => loadDrafts()[0] || null,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (initialPrompt && initialPrompt.trim()) {
      setPrompt(initialPrompt.trim());
      onConsumeInitialPrompt?.();
    }
  }, [initialPrompt, onConsumeInitialPrompt]);

  useEffect(() => {
    onQuotaChange?.(quota.remaining);
  }, [quota.remaining, onQuotaChange]);

  useEffect(() => {
    const id = window.setInterval(() => {
      setQuota(getImageQuotaState());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(DRAFTS_STORAGE_KEY, JSON.stringify(drafts.slice(0, 12)));
    } catch {
      // Ignore storage errors
    }
  }, [drafts]);

  useEffect(() => {
    if (activeDraft && canvasRef.current) {
      renderArtworkPosterToCanvas(canvasRef.current, activeDraft);
    }
  }, [activeDraft]);

  const handleGenerate = useCallback(async () => {
    const trimmed = prompt.trim();
    if (!trimmed || loading) return;

    const current = getImageQuotaState();
    if (current.remaining <= 0) {
      setQuota(current);
      setError(`Daily limit reached (${IMAGE_DAILY_LIMIT}/24h). Resets in ${formatCountdown(current.resetInMs)}.`);
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const res = await fetch('/api/studio/image-prompt', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({prompt: trimmed, style, aspectRatio}),
      });
      const data = (await res.json()) as ImagePromptResult & {error?: string};
      if (!res.ok) {
        throw new Error(data.error || 'Could not refine image prompt.');
      }

      const consumed = consumeImageQuota();
      setQuota(consumed.state);
      if (!consumed.allowed) {
        setError(`Daily limit reached (${IMAGE_DAILY_LIMIT}/24h).`);
        return;
      }

      const newDraft: ImageStudioDraft = {
        id: `img_${Date.now()}`,
        rawPrompt: trimmed,
        style,
        aspectRatio,
        enhancedPrompt: data.enhancedPrompt || trimmed,
        negativePrompt: data.negativePrompt || '',
        palette:
          Array.isArray(data.palette) && data.palette.length >= 4
            ? data.palette.slice(0, 4)
            : ['#090d16', '#1e3a5f', '#38bdf8', '#f59e0b'],
        lighting: data.lighting || 'Directional key light',
        camera: data.camera || `${aspectRatio} framing`,
        headline: data.headline || trimmed.split(/\s+/).slice(0, 4).join(' '),
        createdAt: Date.now(),
      };

      setDrafts((prev) => [newDraft, ...prev].slice(0, 12));
      setActiveDraft(newDraft);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  }, [prompt, style, aspectRatio, loading]);

  const handleDownloadPng = () => {
    const canvas = canvasRef.current;
    if (!canvas || !activeDraft) return;
    try {
      const url = canvas.toDataURL('image/png');
      const a = document.createElement('a');
      a.href = url;
      a.download = `uv_draft_${activeDraft.id}.png`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch {
      setError('Could not export PNG in this browser.');
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      setCopiedKey(null);
    }
  };

  const deleteDraft = (id: string) => {
    setDrafts((prev) => {
      const next = prev.filter((d) => d.id !== id);
      if (activeDraft?.id === id) setActiveDraft(next[0] || null);
      return next;
    });
  };

  const encodedPrompt = encodeURIComponent(activeDraft?.enhancedPrompt || prompt.trim());

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-col gap-3 border-b border-white/12 pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-white">Image Studio</h1>
          <p className="text-sm text-slate-300">
            Photorealistic AI rendering needs a paid API key; free mode crafts production prompts and downloadable PNG artwork drafts.
          </p>
        </div>

        <div className="flex shrink-0 flex-col items-start gap-0.5 text-left sm:items-end sm:text-right">
          <div className="text-lg font-semibold tracking-tight text-white tabular-nums">
            {quota.remaining} <span className="text-sm font-normal text-slate-300">/ {quota.limit} left</span>
          </div>
          <div className="text-xs text-slate-300/90 tabular-nums">
            {quota.used > 0
              ? `Resets in ${formatCountdown(quota.resetInMs)}`
              : 'Rolling 24-hour refresh'}
          </div>
        </div>
      </div>

      {/* Quota progress line */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-sky-400 transition-all duration-300"
          style={{width: `${(quota.remaining / quota.limit) * 100}%`}}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Controls Column */}
        <div className="space-y-4 lg:col-span-5">
          <div className="space-y-2">
            <label htmlFor="uv-image-prompt" className="block text-xs font-medium text-slate-200">
              Describe your image
            </label>
            <textarea
              id="uv-image-prompt"
              rows={4}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="e.g., Golden sunrise over a futuristic coastal city with glass skybridges"
              className="w-full resize-none rounded-2xl border border-white/15 bg-black/45 px-4 py-3 text-sm text-white placeholder-slate-400 focus:border-sky-400/70 focus:outline-none"
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-200">Style</div>
            <div className="grid grid-cols-3 gap-2">
              {STYLES.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setStyle(item)}
                  className={`uv-btn min-h-[38px] rounded-xl px-2.5 text-xs font-medium ${
                    style === item
                      ? 'bg-sky-500 text-white shadow-sm shadow-sky-500/30'
                      : 'border border-white/12 bg-white/[0.04] text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-200">Aspect ratio</div>
            <div className="grid grid-cols-4 gap-2">
              {RATIOS.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setAspectRatio(r.id)}
                  className={`uv-btn min-h-[38px] rounded-xl px-2 text-xs font-medium tabular-nums ${
                    aspectRatio === r.id
                      ? 'bg-white text-slate-950'
                      : 'border border-white/12 bg-white/[0.04] text-slate-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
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
            disabled={!prompt.trim() || loading || quota.remaining <= 0}
            className="uv-btn uv-btn-accent flex h-11 w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold disabled:opacity-50"
          >
            {loading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Building draft & prompt…</span>
              </>
            ) : quota.remaining <= 0 ? (
              <span>Limit reached · resets in {formatCountdown(quota.resetInMs)}</span>
            ) : (
              <>
                <ImageIcon className="h-4 w-4" />
                <span>Create Draft & Prompt</span>
              </>
            )}
          </button>

          {drafts.length > 0 && (
            <div className="space-y-2 border-t border-white/10 pt-4">
              <div className="text-xs font-medium text-slate-300">Recent drafts ({drafts.length})</div>
              <div className="space-y-1.5">
                {drafts.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className={`flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs transition-colors ${
                      activeDraft?.id === item.id
                        ? 'bg-white/12 text-white'
                        : 'text-slate-300 hover:bg-white/[0.06] hover:text-white'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveDraft(item)}
                      className="flex-1 truncate text-left"
                    >
                      {item.rawPrompt}
                    </button>
                    <span className="shrink-0 text-[11px] text-slate-400 tabular-nums">
                      {item.aspectRatio}
                    </span>
                    <button
                      type="button"
                      onClick={() => deleteDraft(item.id)}
                      aria-label="Delete draft"
                      className="uv-btn-icon rounded-md p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Preview & Prompt Column */}
        <div className="space-y-4 lg:col-span-7">
          {activeDraft ? (
            <>
              <div className="overflow-hidden rounded-2xl border border-white/15 bg-black/60 p-3">
                <canvas
                  ref={canvasRef}
                  className="mx-auto max-h-[380px] w-auto max-w-full rounded-xl object-contain"
                />
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-2">
                    {activeDraft.palette.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => void handleCopy(hex, hex)}
                        title={`Copy ${hex}`}
                        className="flex items-center gap-1.5 text-[11px] font-mono text-slate-200 hover:text-white"
                      >
                        <span
                          className="inline-block h-3.5 w-3.5 rounded border border-white/25"
                          style={{backgroundColor: hex}}
                        />
                        <span>{copiedKey === hex ? 'Copied' : hex}</span>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={handleDownloadPng}
                    className="uv-btn uv-btn-primary inline-flex h-9 items-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download PNG Draft</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 rounded-2xl border border-white/12 bg-black/45 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-200">Enhanced Prompt</span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeDraft.enhancedPrompt, 'prompt')}
                    className="uv-btn uv-btn-glass inline-flex min-h-[32px] items-center gap-1.5 rounded-lg px-2.5 text-xs"
                  >
                    {copiedKey === 'prompt' ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copy prompt</span>
                      </>
                    )}
                  </button>
                </div>
                <p className="text-sm leading-relaxed text-slate-100">
                  {activeDraft.enhancedPrompt}
                </p>

                <div className="grid gap-2 border-t border-white/10 pt-3 text-xs text-slate-300 sm:grid-cols-2">
                  <div>
                    <span className="font-medium text-slate-200">Lighting: </span>
                    {activeDraft.lighting}
                  </div>
                  <div>
                    <span className="font-medium text-slate-200">Camera: </span>
                    {activeDraft.camera}
                  </div>
                </div>

                {activeDraft.negativePrompt && (
                  <div className="border-t border-white/10 pt-3 text-xs text-slate-400">
                    <span className="font-medium text-slate-300">Avoid: </span>
                    {activeDraft.negativePrompt}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                  <span className="text-xs text-slate-400">Open prompt in:</span>
                  {[
                    {
                      label: 'Bing Creator',
                      url: `https://www.bing.com/images/create?q=${encodedPrompt}`,
                    },
                    {label: 'Ideogram', url: 'https://ideogram.ai/'},
                    {label: 'Playground', url: 'https://playground.com/'},
                    {label: 'Leonardo', url: 'https://app.leonardo.ai/'},
                  ].map((site) => (
                    <a
                      key={site.label}
                      href={site.url}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="uv-btn inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/12 bg-white/[0.05] px-2.5 text-xs text-sky-200 hover:bg-white/10 hover:text-white"
                    >
                      <span>{site.label}</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ))}
                </div>
              </div>
            </>
          ) : (
            <div className="flex min-h-[340px] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-white/15 bg-black/25 p-8 text-center">
              <ImageIcon className="h-8 w-8 text-slate-400" />
              <p className="text-sm font-medium text-slate-200">Your artwork draft & prompt appear here</p>
              <p className="max-w-sm text-xs text-slate-400">
                Each generation builds a downloadable PNG composition draft, color palette, and ready-to-paste creative prompt.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
