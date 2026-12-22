import React, {useState} from 'react';
import {Check, Copy, ArrowRight} from 'lucide-react';
import {
  ARCHITECTURE_OPTIONS,
  HARDWARE_TIERS,
  PYTHON_LIBRARIES,
  SOFTWARE_REQUIREMENTS,
} from '../data/blueprint';
import type {BuildMode} from '../types/chat';

interface BuildModesViewProps {
  selectedMode: BuildMode;
  onSelectMode: (mode: BuildMode) => void;
  onAskAssistant: (prompt: string) => void;
}

export const BuildModesView: React.FC<BuildModesViewProps> = ({
  selectedMode,
  onSelectMode,
  onAskAssistant,
}) => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const activeOption =
    ARCHITECTURE_OPTIONS.find((opt) => opt.id === selectedMode) || ARCHITECTURE_OPTIONS[0];

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  };

  const allLibrariesCmd = `pip install ${PYTHON_LIBRARIES.map((lib) => lib.name).join(' ')}`;

  return (
    <div className="mx-auto w-full max-w-4xl space-y-12 px-4 py-8 sm:px-6 lg:py-10">
      <section className="space-y-2.5">
        <h1 className="text-3xl font-semibold tracking-tight text-[#f4f4f5]">
          2 Ways To Build It
        </h1>
        <p className="max-w-2xl text-[15px] leading-relaxed text-[#a1a1aa]">
          Start with <span className="font-medium text-[#f4f4f5]">Option B</span> first, then
          switch to <span className="font-medium text-[#f4f4f5]">Option A</span>. Same Python
          executor — just swap the brain.
        </p>
      </section>

      <section className="grid grid-cols-1 gap-5 lg:grid-cols-2 lg:items-stretch">
        {ARCHITECTURE_OPTIONS.map((option) => {
          const isSelected = selectedMode === option.id;
          return (
            <div
              key={option.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
                isSelected
                  ? 'border-[#f4f4f5]/50 bg-[#18181b]'
                  : 'border-[#27272a] bg-[#141416] hover:border-[#3f3f46]'
              }`}
            >
              <div className="space-y-5">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-x-2 text-xs text-[#a1a1aa]">
                    <span className="font-medium text-[#f4f4f5]">{option.label}</span>
                    <span aria-hidden="true">·</span>
                    <span>{option.subtitle}</span>
                    {option.recommended && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-400">Recommended</span>
                      </>
                    )}
                  </div>
                  <h2 className="text-xl font-semibold text-[#f4f4f5]">{option.title}</h2>
                  <p className="text-sm leading-relaxed text-[#a1a1aa]">{option.summary}</p>
                </div>

                <dl className="divide-y divide-[#27272a] border-y border-[#27272a]">
                  {option.specs.map((spec) => (
                    <div
                      key={spec.key}
                      className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                    >
                      <dt className="shrink-0 text-[#a1a1aa]">{spec.key}</dt>
                      <dd className="text-right font-medium text-[#f4f4f5]">{spec.value}</dd>
                    </div>
                  ))}
                </dl>

                <ul className="space-y-2 text-sm text-[#d4d4d8]">
                  {option.highlights.map((item) => (
                    <li key={item} className="leading-relaxed">
                      — {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onSelectMode(option.id)}
                  className={`min-h-[42px] flex-1 rounded-xl px-4 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                    isSelected
                      ? 'bg-[#f4f4f5] text-[#0f0f10]'
                      : 'bg-[#27272a] text-[#f4f4f5] hover:bg-[#3f3f46]'
                  }`}
                >
                  {isSelected ? `Selected: ${option.label}` : `Use ${option.label}`}
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onAskAssistant(
                      `Walk me through setting up ${option.label} (${option.title}) step-by-step on Windows.`,
                    )
                  }
                  className="min-h-[42px] inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] px-4 py-2 text-sm font-medium text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-white whitespace-nowrap"
                >
                  Ask guide
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })}
      </section>

      <section className="space-y-4 border-t border-[#27272a] pt-10">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2 className="text-lg font-semibold text-[#f4f4f5]">
              Quick setup for {activeOption.label}: {activeOption.title}
            </h2>
            <p className="mt-1 text-sm text-[#a1a1aa]">
              Run this in your terminal after installing Python 3.10+.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void copyText('mode-cmd', activeOption.setupCommand)}
            className="min-h-[38px] inline-flex items-center gap-1.5 rounded-lg border border-[#27272a] px-3 py-1.5 text-xs font-medium text-[#d4d4d8] hover:border-[#3f3f46] hover:text-white whitespace-nowrap"
          >
            {copiedId === 'mode-cmd' ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-400" />
                Copied
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy command
              </>
            )}
          </button>
        </div>

        <pre className="overflow-x-auto rounded-xl border border-[#27272a] bg-[#141416] p-4 font-mono text-[13px] leading-6 text-[#e4e4e7]">
          <code>{activeOption.setupCommand}</code>
        </pre>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#a1a1aa]">Configuration template</span>
            <button
              type="button"
              onClick={() => void copyText('mode-env', activeOption.envSnippet)}
              className="inline-flex items-center gap-1 text-xs text-[#a1a1aa] hover:text-white"
            >
              {copiedId === 'mode-env' ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                  Copied
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  Copy config
                </>
              )}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-xl border border-[#27272a] bg-[#141416] p-4 font-mono text-[13px] leading-6 text-[#d4d4d8]">
            <code>{activeOption.envSnippet}</code>
          </pre>
        </div>
      </section>

      <section className="space-y-8 border-t border-[#27272a] pt-10">
        <div className="space-y-1">
          <h2 className="text-2xl font-semibold tracking-tight text-[#f4f4f5]">Requirements</h2>
          <p className="text-sm text-[#a1a1aa]">
            If your PC is low spec, use Cloud Brain (Option B). Then any normal laptop works.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-5">
            <h3 className="text-sm font-semibold text-[#f4f4f5]">Software</h3>
            <ul className="divide-y divide-[#27272a] border-y border-[#27272a]">
              {SOFTWARE_REQUIREMENTS.map((sw) => (
                <li key={sw.name} className="py-3">
                  <div className="text-sm font-medium text-[#f4f4f5]">{sw.name}</div>
                  <div className="mt-0.5 text-xs text-[#a1a1aa]">{sw.note}</div>
                </li>
              ))}
            </ul>
          </div>

          <div className="space-y-3 lg:col-span-7">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#f4f4f5]">Python Libraries</h3>
              <button
                type="button"
                onClick={() => void copyText('all-libs', allLibrariesCmd)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#e4e4e7] hover:text-white whitespace-nowrap"
              >
                {copiedId === 'all-libs' ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    Copied pip command
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy pip install
                  </>
                )}
              </button>
            </div>
            <div className="divide-y divide-[#27272a] border-y border-[#27272a]">
              {PYTHON_LIBRARIES.map((lib) => (
                <div
                  key={lib.name}
                  className="flex items-baseline justify-between gap-4 py-2.5 text-sm"
                >
                  <code className="shrink-0 font-mono text-[13px] text-[#f4f4f5]">{lib.name}</code>
                  <span className="text-right text-xs text-[#a1a1aa]">{lib.role}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-[#f4f4f5]">PC Hardware for Local AI</h3>
          <div className="overflow-x-auto rounded-xl border border-[#27272a] bg-[#141416]">
            <table className="w-full min-w-[520px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#27272a] text-xs font-medium text-[#a1a1aa]">
                  <th className="px-4 py-3">Tier</th>
                  <th className="px-4 py-3">Memory</th>
                  <th className="px-4 py-3">Processor / GPU</th>
                  <th className="px-4 py-3">Local performance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#27272a] tabular-nums">
                {HARDWARE_TIERS.map((row) => (
                  <tr key={row.tier} className="hover:bg-[#18181b]">
                    <td className="px-4 py-3.5 font-medium text-[#f4f4f5]">{row.tier}</td>
                    <td className="px-4 py-3.5 text-[#d4d4d8]">{row.ram}</td>
                    <td className="px-4 py-3.5 text-[#d4d4d8]">{row.processor}</td>
                    <td className="px-4 py-3.5 text-[#a1a1aa]">{row.capability}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
