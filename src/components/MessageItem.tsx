import React, {useEffect, useRef, useState} from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  CornerDownRight,
  Download,
  ExternalLink,
  Pause,
  Play,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Square,
  Table2,
  Terminal,
  Timer,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ChatMessage,
  CommandAction,
  DelegatedStep,
  ExecutionReceipt,
  PcWorkerConfig,
} from '../types/chat';
import {tryLocalPcBridge} from '../utils/commands';
import {executePcWorkerTask, getEndpointPath} from '../utils/worker';

interface MessageItemProps {
  message: ChatMessage;
  speakingId: string | null;
  onSpeak: (msg: ChatMessage) => void;
  onStopSpeak: () => void;
  onRegenerate?: (messageId: string) => void;
  onRetry?: (messageId: string) => void;
  onSwitchAuto?: () => void;
  pcWorkerConfig?: PcWorkerConfig;
  onUpdateReceipt?: (messageId: string, receipt: ExecutionReceipt) => void;
  onConfirmAppSignIn?: (
    appKey: string,
    appName: string,
    appUrl?: string,
    continuePrompt?: string,
  ) => void;
  onOpenStudio?: (studio: 'image' | 'video', prompt?: string) => void;
  onRedirectCommand?: (redirectedText: string) => void;
  onMarkAppConnected?: (appKey: string) => void;
}

function escapeCsvCell(value: string): string {
  const clean = value.replace(/\r?\n/g, ' ').trim();
  if (/[",]/.test(clean)) {
    return `"${clean.replace(/"/g, '""')}"`;
  }
  return clean;
}

function downloadCsvFile(filename: string, csvContent: string) {
  try {
    const blob = new Blob([csvContent], {type: 'text/csv;charset=utf-8;'});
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
    // Silently ignore download errors in restricted iframes
  }
}

const MarkdownTable: React.FC<{children: React.ReactNode; showTools?: boolean}> = ({
  children,
  showTools = false,
}) => {
  const tableRef = useRef<HTMLTableElement | null>(null);
  const [copiedTsv, setCopiedTsv] = useState(false);
  const [downloaded, setDownloaded] = useState(false);

  const extractRows = (): string[][] => {
    const table = tableRef.current;
    if (!table) return [];
    const rows: string[][] = [];
    table.querySelectorAll('tr').forEach((tr) => {
      const cells: string[] = [];
      tr.querySelectorAll('th, td').forEach((cell) => {
        cells.push((cell.textContent || '').replace(/\s+/g, ' ').trim());
      });
      if (cells.length > 0) rows.push(cells);
    });
    return rows;
  };

  const handleCopySheets = async () => {
    const rows = extractRows();
    if (rows.length === 0) return;
    const tsv = rows.map((r) => r.map((c) => c.replace(/\t/g, ' ')).join('\t')).join('\n');
    try {
      await navigator.clipboard.writeText(tsv);
      setCopiedTsv(true);
      setTimeout(() => setCopiedTsv(false), 1800);
    } catch {
      setCopiedTsv(false);
    }
  };

  const handleDownloadCsv = () => {
    const rows = extractRows();
    if (rows.length === 0) return;
    const csv = rows.map((r) => r.map(escapeCsvCell).join(',')).join('\n');
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`uv_sheet_${stamp}.csv`, csv);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1800);
  };

  if (!showTools) {
    return (
      <div className="my-3 overflow-x-auto rounded-xl border border-white/12 bg-black/35">
        <table ref={tableRef} className="w-full text-left text-sm tabular-nums">
          {children}
        </table>
      </div>
    );
  }

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/15 bg-black/50 backdrop-blur-md">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-white/[0.06] px-3 py-2 text-xs text-slate-200">
        <span className="inline-flex items-center gap-1.5 font-medium text-slate-200">
          <Table2 className="h-3.5 w-3.5 text-sky-300" />
          Spreadsheet Table
        </span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void handleCopySheets()}
            className="uv-btn uv-btn-glass inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium"
          >
            {copiedTsv ? (
              <>
                <Check className="h-3 w-3 text-emerald-400" />
                Copied for Sheets
              </>
            ) : (
              <>
                <Copy className="h-3 w-3" />
                Copy for Sheets
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="uv-btn uv-btn-accent inline-flex min-h-[30px] items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium"
          >
            {downloaded ? (
              <>
                <Check className="h-3 w-3 text-emerald-300" />
                Saved CSV
              </>
            ) : (
              <>
                <Download className="h-3 w-3" />
                Download CSV
              </>
            )}
          </button>
        </div>
      </div>
      <div className="overflow-x-auto">
        <table ref={tableRef} className="w-full text-left text-sm tabular-nums">
          {children}
        </table>
      </div>
    </div>
  );
};

const CodeBlock: React.FC<{language?: string; code: string}> = ({language, code}) => {
  const [copied, setCopied] = useState(false);
  const [downloaded, setDownloaded] = useState(false);
  const isCsv = (language || '').toLowerCase() === 'csv';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const handleDownloadCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`uv_data_${stamp}.csv`, code);
    setDownloaded(true);
    setTimeout(() => setDownloaded(false), 1600);
  };

  return (
    <div className="my-4 overflow-hidden rounded-xl border border-white/15 bg-black/55 backdrop-blur-md">
      <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-white/5 px-4 py-2 text-xs text-slate-300">
        <span className="font-mono">{language || 'code'}</span>
        <div className="flex items-center gap-1.5">
          {isCsv && (
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="inline-flex items-center gap-1.5 rounded-md border border-sky-400/35 bg-sky-500/20 px-2 py-1 text-xs text-sky-100 transition-colors hover:bg-sky-500/40 hover:text-white"
            >
              {downloaded ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-300" />
                  Saved CSV
                </>
              ) : (
                <>
                  <Download className="h-3.5 w-3.5" />
                  Download CSV
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy code
              </>
            )}
          </button>
        </div>
      </div>
      <pre className="overflow-x-auto p-4 font-mono text-[13px] leading-6 text-slate-100">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const LiveTimerCard: React.FC<{command: CommandAction}> = ({command}) => {
  const total = command.timerSeconds || 60;
  const [remaining, setRemaining] = useState(total);
  const [running, setRunning] = useState(true);

  useEffect(() => {
    if (!running || remaining <= 0) return;
    const id = window.setInterval(() => {
      setRemaining((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running, remaining]);

  const mins = Math.floor(remaining / 60);
  const secs = remaining % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  const done = remaining === 0;

  return (
    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-white/15 bg-black/50 px-4 py-3.5 backdrop-blur-xl">
      <div className="flex items-center gap-3">
        <Timer className={`h-5 w-5 ${done ? 'text-emerald-400' : 'text-sky-300'}`} />
        <div>
          <div className="font-mono text-xl font-semibold text-white tabular-nums">
            {done ? 'Done' : formatted}
          </div>
          <div className="text-xs text-slate-300">{command.title}</div>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {!done && (
          <button
            type="button"
            onClick={() => setRunning((r) => !r)}
            className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-400"
          >
            {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {running ? 'Pause' : 'Resume'}
          </button>
        )}
        <button
          type="button"
          onClick={() => {
            setRemaining(total);
            setRunning(true);
          }}
          className="min-h-[36px] inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/10"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>
    </div>
  );
};

const CommandActionCard: React.FC<{
  command: CommandAction;
  messageId: string;
  pcWorkerConfig?: PcWorkerConfig;
  onUpdateReceipt?: (messageId: string, receipt: ExecutionReceipt) => void;
  onConfirmAppSignIn?: (
    appKey: string,
    appName: string,
    appUrl?: string,
    continuePrompt?: string,
  ) => void;
  onRedirectCommand?: (redirectedText: string) => void;
  onMarkAppConnected?: (appKey: string) => void;
}> = ({
  command,
  messageId,
  pcWorkerConfig,
  onUpdateReceipt,
  onConfirmAppSignIn,
  onRedirectCommand,
  onMarkAppConnected,
}) => {
  const [copied, setCopied] = useState(false);
  const [copiedCli, setCopiedCli] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [running, setRunning] = useState(false);
  const [armed, setArmed] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const [showPayload, setShowPayload] = useState(false);
  const [stepsState, setStepsState] = useState<DelegatedStep[]>(() => command.steps || []);
  const [redirectOpen, setRedirectOpen] = useState(false);
  const [redirectText, setRedirectText] = useState('');
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setStepsState(command.steps || []);
  }, [command.steps]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  if (command.action === 'timer') {
    return <LiveTimerCard command={command} />;
  }

  if (command.action === 'pc_task') {
    const receipt = command.receipt;
    const endpointPath = receipt?.endpoint || getEndpointPath(command.bridgeEndpoint);
    const payloadStr = command.payload ? JSON.stringify(command.payload, null, 2) : '';
    const isDestructiveOrExternal =
      command.safetyLevel === 'destructive' ||
      command.safetyLevel === 'external' ||
      Boolean(command.confirmFirst);

    const statusColor =
      receipt?.status === 'success'
        ? 'text-emerald-300'
        : receipt?.status === 'stopped'
          ? 'text-amber-200'
          : receipt?.status === 'error' || receipt?.status === 'blocked'
            ? 'text-amber-300'
            : 'text-slate-300';

    const statusText =
      receipt?.status === 'success'
        ? 'Succeeded'
        : receipt?.status === 'stopped'
          ? 'Stopped'
          : receipt?.status === 'blocked'
            ? 'Blocked'
            : receipt?.status === 'error'
              ? 'Not run'
              : 'Queued';

    const safetyLabel =
      command.safetyLevel === 'destructive'
        ? 'Approval gate'
        : command.safetyLevel === 'external'
          ? 'External action gate'
          : command.safetyLevel === 'review'
            ? 'Staged for review'
            : 'Safe preview';

    const handleStopRun = () => {
      abortRef.current?.abort();
      abortRef.current = null;
      setRunning(false);
      setStepsState((prev) =>
        prev.map((s) => (s.status === 'running' || s.status === 'pending' ? {...s, status: 'stopped'} : s)),
      );
      onUpdateReceipt?.(messageId, {
        tool: receipt?.tool || 'PC Worker',
        target: command.target,
        endpoint: endpointPath,
        status: 'stopped',
        message: 'Stopped mid-run — no further steps executed.',
        timestamp: Date.now(),
      });
    };

    const handleSendToWorker = async () => {
      if (isDestructiveOrExternal && !armed) {
        setArmed(true);
        return;
      }
      if (!pcWorkerConfig) return;
      setArmed(false);
      setRunning(true);

      const controller = new AbortController();
      abortRef.current = controller;

      // Advance visible step 1 -> running
      setStepsState((prev) =>
        prev.map((s, idx) => ({
          ...s,
          status: idx === 0 ? 'running' : 'pending',
        })),
      );

      // Smoothly pulse progress if bridge responds slowly
      const progressTimer = window.setTimeout(() => {
        if (!controller.signal.aborted) {
          setStepsState((prev) =>
            prev.map((s, idx) => ({
              ...s,
              status: idx === 0 ? 'done' : idx === 1 ? 'running' : s.status,
            })),
          );
        }
      }, 450);

      const nextReceipt = await executePcWorkerTask(command, pcWorkerConfig, controller.signal);
      window.clearTimeout(progressTimer);

      if (controller.signal.aborted) {
        return;
      }

      abortRef.current = null;
      setRunning(false);
      setStepsState((prev) =>
        prev.map((s) => ({
          ...s,
          status:
            nextReceipt.status === 'success'
              ? 'done'
              : nextReceipt.status === 'stopped'
                ? 'stopped'
                : s.status === 'running'
                  ? 'stopped'
                  : s.status,
        })),
      );
      onUpdateReceipt?.(messageId, nextReceipt);
    };

    const handleCopyPayload = async () => {
      if (!payloadStr) return;
      try {
        await navigator.clipboard.writeText(payloadStr);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1600);
      } catch {
        setCopied(false);
      }
    };

    const handleCopyCli = async () => {
      if (!command.cliCommand) return;
      try {
        await navigator.clipboard.writeText(command.cliCommand);
        setCopiedCli(true);
        window.setTimeout(() => setCopiedCli(false), 1600);
      } catch {
        setCopiedCli(false);
      }
    };

    const handleRedirectSubmit = (e: React.FormEvent) => {
      e.preventDefault();
      const nextText = redirectText.trim();
      if (!nextText) return;
      if (running) handleStopRun();
      setRedirectOpen(false);
      setRedirectText('');
      onRedirectCommand?.(nextText);
    };

    return (
      <div className="mt-2.5 space-y-3 rounded-2xl border border-white/15 bg-black/55 p-4 backdrop-blur-xl">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-medium text-white">
              {isDestructiveOrExternal ? (
                <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
              ) : (
                <Terminal className="h-4 w-4 shrink-0 text-sky-300" />
              )}
              <span className="truncate">{command.title}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{command.description}</p>
          </div>
          <span
            className={`shrink-0 text-[11px] font-medium ${
              isDestructiveOrExternal ? 'text-amber-300' : 'text-sky-200'
            }`}
          >
            {safetyLabel} · <span className="font-mono text-slate-300">{endpointPath}</span>
          </span>
        </div>

        {command.safetyReason && (
          <p className="border-l-2 border-amber-400/60 pl-3 text-xs leading-relaxed text-amber-100/90">
            {command.safetyReason}
          </p>
        )}

        {/* Step-by-step action plan */}
        {stepsState.length > 0 && (
          <ol className="space-y-1.5 border-y border-white/10 py-2.5 text-xs">
            {stepsState.map((step, idx) => (
              <li key={step.id} className="flex items-start gap-2.5">
                <span
                  className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded-full text-[10px] font-semibold tabular-nums ${
                    step.status === 'done'
                      ? 'bg-emerald-500/25 text-emerald-300'
                      : step.status === 'running'
                        ? 'bg-sky-500/30 text-sky-200 animate-pulse'
                        : step.status === 'stopped'
                          ? 'bg-amber-500/25 text-amber-200'
                          : 'bg-white/10 text-slate-300'
                  }`}
                >
                  {step.status === 'done' ? <Check className="h-2.5 w-2.5" /> : idx + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <span
                    className={
                      step.status === 'done'
                        ? 'text-slate-200'
                        : step.status === 'stopped'
                          ? 'text-amber-200/90'
                          : 'text-slate-100'
                    }
                  >
                    {step.label}
                  </span>
                  {step.detail && (
                    <span className="ml-1.5 text-[11px] text-slate-400">({step.detail})</span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}

        {/* CLI reference snippet (when present) */}
        {command.cliCommand && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/65 px-3 py-2">
            <code className="min-w-0 flex-1 truncate font-mono text-[11px] text-sky-200">
              $ {command.cliCommand}
            </code>
            <button
              type="button"
              onClick={() => void handleCopyCli()}
              className="uv-btn inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/10 hover:text-white"
            >
              {copiedCli ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              {copiedCli ? 'Copied' : 'Copy CLI'}
            </button>
          </div>
        )}

        {/* Execution Receipt */}
        {receipt && (
          <div className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-300">
              <span>
                Tool: <strong className="text-white">{receipt.tool}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="truncate">
                Target: <strong className="text-white">{receipt.target}</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-[11px] text-slate-300">{endpointPath}</span>
              <span aria-hidden="true">·</span>
              <span className={`font-medium ${statusColor}`}>{statusText}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[11px] text-slate-400 tabular-nums">
                {new Date(receipt.timestamp).toLocaleTimeString(undefined, {
                  hour: '2-digit',
                  minute: '2-digit',
                  second: '2-digit',
                })}
              </span>
            </div>
            <p className="mt-1 text-slate-200">{receipt.message}</p>
          </div>
        )}

        {payloadStr && (
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setShowPayload((v) => !v)}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-300 hover:text-white"
            >
              {showPayload ? (
                <ChevronDown className="h-3.5 w-3.5" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5" />
              )}
              Structured action payload (JSON)
            </button>
            {showPayload && (
              <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/65 p-3 font-mono text-[11px] leading-5 text-sky-100">
                <code>{payloadStr}</code>
              </pre>
            )}
          </div>
        )}

        {/* Controls: Run / Approve Gate / Stop / Redirect / Copy JSON */}
        <div className="flex flex-wrap items-center gap-2">
          {running ? (
            <button
              type="button"
              onClick={handleStopRun}
              className="uv-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-4 text-xs font-semibold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
            >
              <Square className="h-3 w-3 fill-current" />
              Stop Task
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                command.receipt?.status === 'blocked' && command.cliCommand
                  ? void handleCopyCli()
                  : void handleSendToWorker()
              }
              className={`uv-btn inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-4 text-xs font-semibold whitespace-nowrap ${
                isDestructiveOrExternal && armed
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'uv-btn-accent'
              }`}
            >
              {isDestructiveOrExternal && armed
                ? 'Confirm & Execute'
                : command.buttonLabel || 'Run on PC Worker'}
            </button>
          )}

          {armed && !running && (
            <button
              type="button"
              onClick={() => setArmed(false)}
              className="uv-btn uv-btn-glass inline-flex min-h-[38px] items-center rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              Cancel
            </button>
          )}

          {onRedirectCommand && (
            <button
              type="button"
              onClick={() => setRedirectOpen((v) => !v)}
              className="uv-btn uv-btn-glass inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              <CornerDownRight className="h-3.5 w-3.5" />
              Redirect
            </button>
          )}

          {payloadStr && (
            <button
              type="button"
              onClick={() => void handleCopyPayload()}
              className="uv-btn uv-btn-glass inline-flex min-h-[38px] items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied JSON' : 'Copy JSON'}
            </button>
          )}
        </div>

        {/* Inline Redirect Box */}
        {redirectOpen && onRedirectCommand && (
          <form onSubmit={handleRedirectSubmit} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              autoFocus
              value={redirectText}
              onChange={(e) => setRedirectText(e.target.value)}
              placeholder="Steer or change this command (e.g., draft instead of send, use sandbox)…"
              className="h-10 min-w-0 flex-1 rounded-xl border border-white/15 bg-black/55 px-3 text-xs text-white placeholder-slate-400 focus:border-amber-400/70 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!redirectText.trim()}
              className="uv-btn inline-flex h-10 shrink-0 items-center rounded-xl bg-amber-400 px-3.5 text-xs font-semibold text-slate-950 disabled:opacity-45"
            >
              Apply
            </button>
          </form>
        )}
      </div>
    );
  }

  if (command.action === 'send_message') {
    const initialBody =
      typeof command.payload?.body === 'string' ? command.payload.body : '';
    const platform =
      typeof command.payload?.platform === 'string' ? command.payload.platform : 'whatsapp';
    const recipient =
      typeof command.payload?.recipient === 'string' ? command.payload.recipient : command.target;
    const isPhone = Boolean(command.payload?.isPhone);
    const buildFinalLink = (msgText: string, preferNative: boolean) => {
      const enc = encodeURIComponent(msgText);
      if (platform === 'whatsapp') {
        const digits = recipient.replace(/[^\d]/g, '');
        if (isPhone && digits) {
          return preferNative
            ? `whatsapp://send?phone=${digits.length === 10 ? `91${digits}` : digits}&text=${enc}`
            : `https://wa.me/${digits.length === 10 ? `91${digits}` : digits}?text=${enc}`;
        }
        return preferNative ? `whatsapp://send?text=${enc}` : command.url || 'https://web.whatsapp.com';
      }
      if (platform === 'sms') {
        const tel = recipient.replace(/[^\d+]/g, '');
        return isPhone && tel ? `sms:${tel}?body=${enc}` : `sms:?body=${enc}`;
      }
      return `mailto:${recipient}?body=${enc}`;
    };

    return (
      <div className="mt-2.5 space-y-3 rounded-2xl border border-amber-300/35 bg-black/55 p-4 backdrop-blur-xl">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0 space-y-0.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-white">
              <ShieldCheck className="h-4 w-4 shrink-0 text-amber-300" />
              <span className="truncate">{command.title}</span>
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{command.description}</p>
          </div>
          <span className="shrink-0 text-[11px] font-medium text-amber-300">Approval required</span>
        </div>

        <textarea
          rows={2}
          defaultValue={initialBody}
          onChange={(e) => setRedirectText(e.target.value)}
          aria-label="Message draft"
          className="w-full resize-none rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs leading-relaxed text-white placeholder-slate-400 focus:border-amber-400/70 focus:outline-none"
        />

        <div className="flex flex-wrap items-center gap-2">
          <a
            href={buildFinalLink(redirectText.trim() || initialBody, true)}
            onClick={() => {
              const finalText = redirectText.trim() || initialBody;
              navigator.clipboard?.writeText(finalText).catch(() => {});
              if (command.appKey) onMarkAppConnected?.(command.appKey);
              setStatus('Opening app with your message ready to send…');
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-amber-400 px-4 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-amber-300 whitespace-nowrap"
          >
            {command.buttonLabel || 'Open App to Send'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>

          {command.url && buildFinalLink(redirectText.trim() || initialBody, false) !== buildFinalLink(redirectText.trim() || initialBody, true) && (
            <a
              href={buildFinalLink(redirectText.trim() || initialBody, false)}
              target="_blank"
              rel="noreferrer noopener"
              onClick={() => {
                if (command.appKey) onMarkAppConnected?.(command.appKey);
              }}
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap"
            >
              Open Web
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          )}

          <button
            type="button"
            onClick={() => {
              const finalText = redirectText.trim() || initialBody;
              navigator.clipboard?.writeText(finalText).catch(() => {});
              setCopied(true);
              setTimeout(() => setCopied(false), 1500);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Copied' : 'Copy text'}
          </button>
        </div>

        {status && <p className="text-[11px] text-emerald-300">{status}</p>}
      </div>
    );
  }

  if (command.action === 'signin_prompt') {
    return (
      <div className="mt-2.5 space-y-3 rounded-2xl border border-amber-300/35 bg-black/55 p-4 backdrop-blur-xl">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-200">
            <ShieldCheck className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-1">
            <div className="text-sm font-semibold text-white">
              Sign-in needed for {command.title}
            </div>
            <p className="text-xs leading-relaxed text-slate-300">{command.description}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {command.signInUrl && (
            <a
              href={command.signInUrl}
              target="_blank"
              rel="noreferrer noopener"
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-slate-200 whitespace-nowrap"
            >
              Sign in to {command.title}
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          <button
            type="button"
            disabled={confirmed}
            onClick={() => {
              if (!command.appKey) return;
              setConfirmed(true);
              onConfirmAppSignIn?.(
                command.appKey,
                command.title,
                command.url,
                command.continuePrompt,
              );
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-sky-300/40 bg-sky-500/85 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-400 disabled:bg-emerald-500/30 disabled:text-emerald-200 whitespace-nowrap"
          >
            <Check className="h-3.5 w-3.5" />
            {confirmed ? 'Verified — Continuing…' : "I'm signed in — Continue"}
          </button>
        </div>
      </div>
    );
  }

  if (command.action === 'app_picker' && Array.isArray(command.quickLinks)) {
    return (
      <div className="mt-2.5 space-y-3 rounded-2xl border border-white/15 bg-black/50 p-4 backdrop-blur-xl">
        <div className="text-xs text-slate-300">{command.description}</div>
        <div className="flex flex-wrap gap-2">
          {command.quickLinks.map((item) => (
            <a
              key={item.label}
              href={item.url}
              target="_blank"
              rel="noreferrer noopener"
              className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-4 py-1.5 text-xs font-medium text-white transition-colors hover:bg-sky-500 hover:border-sky-400 whitespace-nowrap"
            >
              {item.label}
              <ExternalLink className="h-3 w-3 opacity-80" />
            </a>
          ))}
        </div>
      </div>
    );
  }

  const copyCommand = async () => {
    if (!command.shellCommand) return;
    try {
      await navigator.clipboard.writeText(command.shellCommand);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  const runDesktopCommand = async () => {
    if (command.confirmFirst && !armed) {
      setArmed(true);
      return;
    }
    setArmed(false);
    setRunning(true);
    setStatus(null);
    const result = await tryLocalPcBridge(command, {
      companionUrl: pcWorkerConfig?.companionUrl,
      pairingToken: pcWorkerConfig?.pairingToken,
      timeoutMs: 420,
    });
    if (result.ok) {
      setStatus(result.message);
    } else if (command.shellCommand) {
      try {
        await navigator.clipboard.writeText(command.shellCommand);
        setCopied(true);
        setStatus('Copied — paste in Windows Run (Win + R) or PowerShell.');
      } catch {
        setStatus('Copy the command above and paste it in Windows Run or PowerShell.');
      }
    }
    setRunning(false);
  };

  return (
    <div className="mt-2.5 space-y-3 rounded-2xl border border-white/15 bg-black/50 p-4 backdrop-blur-xl">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <div className="flex items-center gap-2 text-sm font-medium text-white">
            <Terminal className="h-4 w-4 shrink-0 text-sky-300" />
            <span className="truncate">{command.title}</span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{command.description}</p>
        </div>
        {command.confirmFirst && (
          <span className="shrink-0 text-[11px] font-medium text-amber-300">Needs confirm</span>
        )}
      </div>

      {command.shellCommand && !command.url && (
        <pre className="overflow-x-auto rounded-lg border border-white/10 bg-black/60 px-3 py-2 font-mono text-xs text-slate-200">
          <code>{command.shellCommand}</code>
        </pre>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {command.nativeUrl && (
          <a
            href={command.nativeUrl}
            onClick={() => {
              if (command.appKey) onMarkAppConnected?.(command.appKey);
            }}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-500/85 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-400 whitespace-nowrap"
          >
            {command.buttonLabel || 'Open App'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {command.url && (
          <a
            href={command.url}
            target="_blank"
            rel="noreferrer noopener"
            onClick={() => {
              if (command.appKey) onMarkAppConnected?.(command.appKey);
            }}
            className={
              command.nativeUrl
                ? 'min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap'
                : 'min-h-[38px] inline-flex items-center gap-1.5 rounded-full border border-sky-300/35 bg-sky-500/80 px-4 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-sky-400 whitespace-nowrap'
            }
          >
            {command.nativeUrl ? 'Open Web' : command.buttonLabel || 'Open again'}
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        )}

        {!command.url && (
          <button
            type="button"
            onClick={() => void runDesktopCommand()}
            disabled={running}
            className={`min-h-[40px] inline-flex items-center gap-1.5 rounded-full px-5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              command.confirmFirst && armed
                ? 'bg-amber-500 text-black hover:bg-amber-400'
                : 'bg-sky-500 text-white hover:bg-sky-400'
            }`}
          >
            {running ? 'Running…' : command.confirmFirst && armed ? 'Confirm & Copy' : 'Run command'}
          </button>
        )}

        {command.shellCommand && (
          <button
            type="button"
            onClick={() => void copyCommand()}
            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-1.5 text-xs font-medium text-slate-100 transition-colors hover:bg-white/15 whitespace-nowrap"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? 'Copied' : 'Copy command'}
          </button>
        )}
      </div>

      {status && <p className="text-xs leading-relaxed text-slate-300">{status}</p>}
    </div>
  );
};

export const MessageItem: React.FC<MessageItemProps> = ({
  message,
  speakingId,
  onSpeak,
  onStopSpeak,
  onRegenerate,
  onRetry,
  onSwitchAuto,
  pcWorkerConfig,
  onUpdateReceipt,
  onConfirmAppSignIn,
  onOpenStudio,
  onRedirectCommand,
  onMarkAppConnected,
}) => {
  const [copied, setCopied] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const isUser = message.role === 'user';
  const isSpeaking = speakingId === message.id;

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(message.text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setCopied(false);
    }
  };

  if (isUser) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[85%] space-y-2 rounded-3xl border border-sky-300/35 bg-[#0284c7]/90 px-4 py-2.5 text-[15px] leading-relaxed text-white shadow-lg shadow-sky-950/40 backdrop-blur-md sm:max-w-[75%]">
          {message.image && message.image.mimeType && message.image.data && (
            <img
              src={`data:${message.image.mimeType};base64,${message.image.data}`}
              alt={message.image.name || 'Uploaded image'}
              className="max-h-64 rounded-2xl border border-white/25 object-contain"
            />
          )}
          <p className="whitespace-pre-wrap break-words">{message.text || ''}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="group flex justify-start">
      <div className="w-full max-w-full space-y-2 text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
        {message.thought && message.thought.trim().length > 0 && (
          <div className="rounded-xl border border-white/15 bg-black/45 backdrop-blur-md">
            <button
              type="button"
              onClick={() => setThoughtOpen((prev) => !prev)}
              className="flex w-full items-center gap-2 px-3.5 py-2 text-left text-xs font-medium text-slate-300 transition-colors hover:text-white"
            >
              {thoughtOpen ? (
                <ChevronDown className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <ChevronRight className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>Thought / Steps</span>
            </button>
            {thoughtOpen && (
              <div className="border-t border-white/10 px-3.5 py-3 text-xs leading-relaxed text-slate-300 whitespace-pre-wrap">
                {message.thought.trim()}
              </div>
            )}
          </div>
        )}

        {message.fallbackNote && (
          <div className="text-xs text-slate-300">{message.fallbackNote}</div>
        )}

        {message.error ? (
          <div className="flex flex-col gap-3 rounded-2xl border border-white/15 bg-black/55 px-4 py-3.5 backdrop-blur-xl sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm leading-relaxed text-slate-200">{message.text}</p>
            <div className="flex shrink-0 items-center gap-2">
              {message.errorCode === 503 && onSwitchAuto && (
                <button
                  type="button"
                  onClick={onSwitchAuto}
                  className="min-h-[34px] rounded-full border border-white/20 px-3.5 py-1 text-xs font-medium text-white transition-colors hover:bg-white/10 whitespace-nowrap"
                >
                  Use Auto
                </button>
              )}
              {onRetry && (
                <button
                  type="button"
                  onClick={() => onRetry(message.id)}
                  className="min-h-[34px] inline-flex items-center gap-1.5 rounded-full bg-sky-500 px-3.5 py-1 text-xs font-medium text-white transition-colors hover:bg-sky-400 whitespace-nowrap"
                >
                  <RotateCcw className="h-3 w-3" />
                  Retry
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="text-[15px] leading-7 break-words">
            {message.text ? (
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{
                  h1: ({children}) => (
                    <h1 className="mt-5 mb-2 text-xl font-semibold text-white">{children}</h1>
                  ),
                  h2: ({children}) => (
                    <h2 className="mt-5 mb-2 text-lg font-semibold text-white">{children}</h2>
                  ),
                  h3: ({children}) => (
                    <h3 className="mt-4 mb-1.5 text-base font-semibold text-white">{children}</h3>
                  ),
                  p: ({children}) => <p className="mb-3 last:mb-0 text-slate-100">{children}</p>,
                  ul: ({children}) => (
                    <ul className="mb-3 list-disc space-y-1.5 pl-5 text-slate-100">{children}</ul>
                  ),
                  ol: ({children}) => (
                    <ol className="mb-3 list-decimal space-y-1.5 pl-5 text-slate-100">
                      {children}
                    </ol>
                  ),
                  li: ({children}) => <li className="leading-7">{children}</li>,
                  strong: ({children}) => (
                    <strong className="font-semibold text-white">{children}</strong>
                  ),
                  a: ({href, children}) => (
                    <a
                      href={href}
                      target="_blank"
                      rel="noreferrer noopener"
                      className="text-sky-300 underline decoration-sky-400/50 underline-offset-4 hover:text-sky-200"
                    >
                      {children}
                    </a>
                  ),
                  code: ({className, children}) => {
                    const raw = String(children).replace(/\n$/, '');
                    const match = /language-(\w+)/.exec(className || '');
                    const isBlock = Boolean(match) || raw.includes('\n');
                    if (!isBlock) {
                      return (
                        <code className="rounded-md bg-white/15 px-1.5 py-0.5 font-mono text-[13px] text-sky-100">
                          {children}
                        </code>
                      );
                    }
                    return <CodeBlock language={match?.[1]} code={raw} />;
                  },
                  blockquote: ({children}) => (
                    <blockquote className="my-3 rounded-xl bg-black/45 px-4 py-3 text-sm text-slate-200 backdrop-blur-md">
                      {children}
                    </blockquote>
                  ),
                  table: ({children}) => (
                    <MarkdownTable showTools={Boolean(message.allowTableTools)}>
                      {children}
                    </MarkdownTable>
                  ),
                  thead: ({children}) => (
                    <thead className="bg-white/10 text-white">{children}</thead>
                  ),
                  th: ({children}) => (
                    <th className="border-b border-white/15 px-3 py-2 font-medium">{children}</th>
                  ),
                  td: ({children}) => (
                    <td className="border-b border-white/10 px-3 py-2 text-slate-200">
                      {children}
                    </td>
                  ),
                }}
              >
                {message.text}
              </ReactMarkdown>
            ) : message.streaming ? (
              <span className="inline-flex items-center gap-1.5 text-sm text-sky-200">
                <span className="inline-block h-2 w-2 rounded-full bg-sky-400 animate-pulse" />
                <span className="sr-only">Generating reply</span>
              </span>
            ) : null}

            {message.command && (
              <CommandActionCard
                command={message.command}
                messageId={message.id}
                pcWorkerConfig={pcWorkerConfig}
                onUpdateReceipt={onUpdateReceipt}
                onConfirmAppSignIn={onConfirmAppSignIn}
                onRedirectCommand={onRedirectCommand}
                onMarkAppConnected={onMarkAppConnected}
              />
            )}
          </div>
        )}

        {!message.error && message.sources && message.sources.length > 0 && (
          <div className="space-y-2 border-t border-white/10 pt-3">
            <div className="text-[11px] font-medium uppercase tracking-wider text-slate-300/85">
              Sources & Resources
            </div>
            <div className="flex flex-wrap gap-2">
              {message.sources.map((src) => {
                let host = src.url;
                try {
                  host = new URL(src.url).hostname.replace(/^www\./, '');
                } catch {
                  host = src.url;
                }
                return (
                  <a
                    key={src.url}
                    href={src.url}
                    target="_blank"
                    rel="noreferrer noopener"
                    className="inline-flex min-h-[30px] max-w-[260px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-xs text-sky-200 backdrop-blur-md transition-colors hover:border-sky-400/50 hover:bg-sky-500/20 hover:text-white"
                  >
                    <span className="truncate">{src.title || host}</span>
                    <ExternalLink className="h-3 w-3 shrink-0 opacity-80" />
                  </a>
                );
              })}
            </div>
          </div>
        )}

        {!message.error && !message.streaming && message.text && (
          <div className="flex items-center gap-1 pt-0.5 text-xs text-slate-300/80 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100">
            <button
              type="button"
              onClick={() => void copyText()}
              title="Copy response"
              className="uv-btn inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 py-1 hover:bg-white/10 hover:text-white"
            >
              {copied ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>

            {onRegenerate && (
              <button
                type="button"
                onClick={() => onRegenerate(message.id)}
                title="Regenerate response"
                className="uv-btn inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 py-1 hover:bg-white/10 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => (isSpeaking ? onStopSpeak() : onSpeak(message))}
              title={isSpeaking ? 'Stop audio' : 'Read aloud'}
              className="uv-btn inline-flex min-h-[30px] items-center gap-1.5 rounded-lg px-2.5 py-1 hover:bg-white/10 hover:text-white"
            >
              {isSpeaking ? (
                <>
                  <VolumeX className="h-3.5 w-3.5 text-sky-300" />
                  <span>Stop</span>
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5" />
                  <span>Listen</span>
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
