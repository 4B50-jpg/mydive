import React, {useState} from 'react';
import {Check, ChevronDown, ChevronUp, Copy, ArrowUpRight, BookOpen} from 'lucide-react';
import {BUILD_STEPS} from '../data/blueprint';

interface RoadmapViewProps {
  completedStepIds: string[];
  onToggleStep: (stepId: string) => void;
  onAskAssistant: (prompt: string) => void;
  onOpenMemory: () => void;
}

export const RoadmapView: React.FC<RoadmapViewProps> = ({
  completedStepIds,
  onToggleStep,
  onAskAssistant,
  onOpenMemory,
}) => {
  const [expandedId, setExpandedId] = useState<string>('step-1');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const completedCount = BUILD_STEPS.filter((s) => completedStepIds.includes(s.id)).length;
  const progressPct = Math.round((completedCount / BUILD_STEPS.length) * 100);

  const copyCode = async (id: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setCopiedId(null);
    }
  };

  return (
    <div className="mx-auto w-full max-w-3xl space-y-8 px-4 py-8 sm:px-6 lg:py-10">
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="space-y-1.5">
            <h1 className="text-3xl font-semibold tracking-tight text-[#f4f4f5]">
              Process To Build Step-By-Step
            </h1>
            <p className="text-[15px] text-[#a1a1aa]">
              Track your progress as we build your personal assistant layer by layer.
            </p>
          </div>
          <div className="shrink-0 text-sm text-[#d4d4d8] tabular-nums whitespace-nowrap">
            {completedCount} of {BUILD_STEPS.length} done
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#18181b]">
          <div
            className="h-full origin-left bg-[#f4f4f5] transition-transform duration-300"
            style={{transform: `scaleX(${progressPct / 100})`}}
          />
        </div>
      </section>

      <section className="divide-y divide-[#27272a] border-y border-[#27272a]">
        {BUILD_STEPS.map((step) => {
          const isDone = completedStepIds.includes(step.id);
          const isOpen = expandedId === step.id;

          return (
            <div key={step.id} className="py-5">
              <div className="flex items-start gap-4">
                <button
                  type="button"
                  onClick={() => onToggleStep(step.id)}
                  aria-label={isDone ? `Mark ${step.title} incomplete` : `Mark ${step.title} done`}
                  className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors ${
                    isDone
                      ? 'border-[#f4f4f5] bg-[#f4f4f5] text-[#0f0f10]'
                      : 'border-[#3f3f46] bg-transparent text-transparent hover:border-[#a1a1aa]'
                  }`}
                >
                  <Check className="h-3.5 w-3.5 stroke-[3]" />
                </button>

                <div className="min-w-0 flex-1">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isOpen ? '' : step.id)}
                    className="flex w-full items-start justify-between gap-4 text-left"
                  >
                    <div className="space-y-1">
                      <h2
                        className={`text-base font-semibold transition-colors ${
                          isDone ? 'text-[#71717a] line-through' : 'text-[#f4f4f5]'
                        }`}
                      >
                        {step.number}. {step.title}
                      </h2>
                      <p className="text-sm text-[#d4d4d8]">{step.goal}</p>
                    </div>
                    <span className="mt-1 shrink-0 text-[#a1a1aa]">
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4" />
                      ) : (
                        <ChevronDown className="h-4 w-4" />
                      )}
                    </span>
                  </button>

                  {isOpen && (
                    <div className="mt-4 space-y-4">
                      <p className="text-sm leading-relaxed text-[#a1a1aa]">{step.detail}</p>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-medium text-[#a1a1aa]">
                            Starter Python snippet
                          </span>
                          <button
                            type="button"
                            onClick={() => void copyCode(step.id, step.code)}
                            className="inline-flex items-center gap-1 text-xs text-[#a1a1aa] hover:text-white"
                          >
                            {copiedId === step.id ? (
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
                        <pre className="overflow-x-auto rounded-xl border border-[#27272a] bg-[#141416] p-4 font-mono text-[13px] leading-6 text-[#e4e4e7]">
                          <code>{step.code}</code>
                        </pre>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => onAskAssistant(step.askPrompt)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl bg-[#f4f4f5] px-4 py-2 text-xs font-semibold text-[#0f0f10] transition-colors hover:bg-white whitespace-nowrap"
                        >
                          Build this step in chat
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </button>

                        {step.id === 'step-5' && (
                          <button
                            type="button"
                            onClick={onOpenMemory}
                            className="min-h-[40px] inline-flex items-center gap-1.5 rounded-xl border border-[#27272a] px-4 py-2 text-xs font-medium text-[#d4d4d8] transition-colors hover:border-[#3f3f46] hover:text-white whitespace-nowrap"
                          >
                            <BookOpen className="h-3.5 w-3.5" />
                            Edit saved memory
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </section>
    </div>
  );
};
