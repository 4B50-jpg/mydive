import React, {useState} from 'react';
import {Download, Share, X} from 'lucide-react';
import {usePWAInstall} from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'card' | 'compact';
  className?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'sidebar',
  className = '',
}) => {
  const {isInstallable, isInstalled, isIOS, promptInstall} = usePWAInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
      return;
    }
    setShowInstructions(true);
  };

  const buttonClasses =
    variant === 'compact'
      ? 'uv-btn uv-btn-glass inline-flex h-9 items-center gap-1.5 rounded-xl border-sky-300/30 bg-sky-500/15 px-3 text-xs font-medium text-sky-100 whitespace-nowrap shrink-0'
      : variant === 'card'
        ? 'uv-btn uv-btn-accent inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold'
        : 'uv-btn flex h-10 w-full items-center gap-2.5 rounded-xl border border-sky-300/20 bg-sky-500/15 px-3 text-[13px] font-medium text-sky-100 shadow-[inset_0_1px_0_rgba(255,255,255,0.08)] hover:border-sky-300/40 hover:bg-sky-500/28 hover:text-white';

  return (
    <>
      <button type="button" onClick={() => void handleClick()} className={`${buttonClasses} ${className}`}>
        <Download className="h-4 w-4 shrink-0" />
        <span>Install App</span>
      </button>

      {showInstructions && (
        <div
          className="animate-uv-fade fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Install UV"
          onClick={() => setShowInstructions(false)}
        >
          <div
            className="animate-uv-modal w-full max-w-sm space-y-4 rounded-3xl border border-white/15 bg-[#0b101b]/95 p-6 text-slate-100 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <h3 className="text-base font-semibold text-white">Install UV</h3>
              <button
                type="button"
                onClick={() => setShowInstructions(false)}
                aria-label="Close"
                className="uv-btn-icon flex h-8 w-8 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <div className="space-y-2.5 text-sm leading-relaxed text-slate-200">
                <p className="flex items-center gap-2">
                  <span>1. Tap</span>
                  <span className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-xs font-medium text-white">
                    <Share className="h-3.5 w-3.5" /> Share
                  </span>
                  <span>in Safari.</span>
                </p>
                <p>2. Tap <strong>Add to Home Screen</strong>.</p>
                <p>3. Launch <strong>UV</strong> directly from your home screen.</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-sm leading-relaxed text-slate-200">
                <p>
                  Open your browser menu and choose <strong>Install UV</strong> or{' '}
                  <strong>Add to Home screen</strong>.
                </p>
              </div>
            )}

            <button
              type="button"
              onClick={() => setShowInstructions(false)}
              className="uv-btn uv-btn-primary min-h-[44px] w-full rounded-xl px-4 text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      )}
    </>
  );
};
