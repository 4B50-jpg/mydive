import React, {useState} from 'react';
import {ArrowUpRight} from 'lucide-react';
import {COMMAND_CATALOG, COMMAND_LEVELS} from '../data/blueprint';
import type {CommandLevel} from '../types/chat';

interface CommandsViewProps {
  onAskAssistant: (prompt: string) => void;
}

const FILTER_OPTIONS: Array<{id: CommandLevel; label: string}> = [
  {id: 'all', label: 'All Levels'},
  {id: '1', label: 'Level 1'},
  {id: '2', label: 'Level 2'},
  {id: '3', label: 'Level 3'},
];

export const CommandsView: React.FC<CommandsViewProps> = ({onAskAssistant}) => {
  const [filter, setFilter] = useState<CommandLevel>('all');

  const visibleLevels =
    filter === 'all' ? COMMAND_LEVELS : COMMAND_LEVELS.filter((lvl) => lvl.id === filter);

  return (
    <div className="mx-auto w-full max-w-4xl space-y-10 px-4 py-8 sm:px-6 lg:py-10">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl space-y-2">
          <h1 className="text-3xl font-semibold tracking-tight text-[#f4f4f5]">
            What Commands It Can Do
          </h1>
          <p className="text-[15px] leading-relaxed text-[#a1a1aa]">
            Start with simple Week 1 functions, then level up to file understanding and full
            screen-aware automation.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Filter commands by level"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-[#27272a] bg-[#18181b] p-1"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.id)}
                className={`min-h-[36px] rounded-lg px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-[#f4f4f5] text-[#0f0f10]' : 'text-[#a1a1aa] hover:text-[#f4f4f5]'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="space-y-10">
        {visibleLevels.map((lvl) => {
          const items = COMMAND_CATALOG.filter((cmd) => cmd.level === lvl.id);
          return (
            <section key={lvl.id} className="space-y-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-[#a1a1aa]">
                  <span className="font-medium text-[#e4e4e7]">{lvl.timeline}</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">{items.length} commands</span>
                </div>
                <h2 className="text-xl font-semibold text-[#f4f4f5]">{lvl.title}</h2>
                <p className="text-sm text-[#a1a1aa]">{lvl.summary}</p>
              </div>

              <div className="divide-y divide-[#27272a] border-y border-[#27272a]">
                {items.map((cmd) => (
                  <div
                    key={cmd.id}
                    className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <h3 className="text-[15px] font-medium text-[#f4f4f5]">{cmd.name}</h3>
                        {cmd.confirmFirst && (
                          <>
                            <span aria-hidden="true" className="text-xs text-[#52525b]">
                              ·
                            </span>
                            <span className="text-xs text-amber-400">Asks confirmation</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm text-[#a1a1aa]">{cmd.description}</p>
                      <code className="block pt-0.5 font-mono text-xs text-[#d4d4d8]">
                        {cmd.signature}
                      </code>
                    </div>

                    <button
                      type="button"
                      onClick={() => onAskAssistant(cmd.askPrompt)}
                      className="min-h-[40px] inline-flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-[#27272a] px-3.5 py-2 text-xs font-medium text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-white whitespace-nowrap"
                    >
                      Get Python code
                      <ArrowUpRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
};
