import React, {useMemo, useState} from 'react';
import {Clock, CornerDownLeft, Search, Trash2} from 'lucide-react';
import type {CommandLogEntry} from '../types/chat';

interface HistoryViewProps {
  entries: CommandLogEntry[];
  onRerun: (text: string) => void;
  onClearAll: () => void;
  onDeleteEntry: (id: string) => void;
}

const CATEGORY_LABELS: Record<CommandLogEntry['category'], string> = {
  app: 'App / Site',
  search: 'Search',
  timer: 'Timer',
  sheet: 'Sheet',
  chat: 'Chat',
};

function formatDateHeading(ts: number): string {
  const date = new Date(ts);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString()) return 'Today';
  if (date.toDateString() === yesterday.toDateString()) return 'Yesterday';
  return date.toLocaleDateString([], {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

function formatTime(ts: number): string {
  return new Date(ts).toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
  });
}

export const HistoryView: React.FC<HistoryViewProps> = ({
  entries,
  onRerun,
  onClearAll,
  onDeleteEntry,
}) => {
  const [query, setQuery] = useState('');

  const grouped = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? entries.filter(
          (e) =>
            e.text.toLowerCase().includes(q) ||
            (e.detail || '').toLowerCase().includes(q) ||
            new Date(e.timestamp).toLocaleDateString().toLowerCase().includes(q),
        )
      : entries;

    const map = new Map<string, CommandLogEntry[]>();
    for (const entry of filtered) {
      const heading = formatDateHeading(entry.timestamp);
      const list = map.get(heading) || [];
      list.push(entry);
      map.set(heading, list);
    }
    return Array.from(map.entries());
  }, [entries, query]);

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight text-white">Command History</h1>
          <p className="text-sm text-slate-300">
            Every command and question saved privately on this device with exact date and time.
          </p>
        </div>

        {entries.length > 0 && (
          <button
            type="button"
            onClick={onClearAll}
            className="inline-flex min-h-[38px] w-fit items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.06] px-3.5 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-white/15 hover:text-white whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Clear history
          </button>
        )}
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-300/70" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter by command, app, or date…"
          aria-label="Filter command history"
          className="h-11 w-full rounded-xl border border-white/15 bg-black/35 pl-10 pr-4 text-sm text-white placeholder-slate-400 backdrop-blur-md focus:border-sky-400/60 focus:outline-none"
        />
      </div>

      {grouped.length === 0 ? (
        <div className="rounded-2xl border border-white/15 bg-black/35 px-6 py-12 text-center backdrop-blur-md">
          <Clock className="mx-auto mb-3 h-6 w-6 text-sky-300/80" />
          <p className="text-sm font-medium text-white">
            {entries.length === 0 ? 'No commands recorded yet.' : 'No matching history entries.'}
          </p>
          <p className="mt-1 text-xs text-slate-300">
            Commands and questions you send will automatically appear here with date and time.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(([heading, items]) => (
            <section key={heading} className="space-y-2.5">
              <div className="flex items-center justify-between px-1 text-xs font-medium text-sky-200/90">
                <span>{heading}</span>
                <span className="tabular-nums text-slate-300">{items.length} saved</span>
              </div>

              <div className="divide-y divide-white/10 overflow-hidden rounded-2xl border border-white/15 bg-black/40 backdrop-blur-md">
                {items.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 px-4 py-3.5 transition-colors hover:bg-white/[0.04] sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="text-sm font-medium text-white break-words">{item.text}</div>
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-300 tabular-nums">
                        <span>{formatTime(item.timestamp)}</span>
                        <span aria-hidden="true">·</span>
                        <span>{CATEGORY_LABELS[item.category]}</span>
                        {item.detail && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate text-sky-200/90">{item.detail}</span>
                          </>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onRerun(item.text)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-medium text-slate-100 transition-colors hover:border-sky-400/50 hover:bg-sky-500/20 hover:text-white whitespace-nowrap"
                      >
                        <CornerDownLeft className="h-3 w-3" />
                        Run again
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteEntry(item.id)}
                        aria-label="Delete history item"
                        className="flex h-[34px] w-[34px] items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
};
