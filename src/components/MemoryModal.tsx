import React, {useState} from 'react';
import {X} from 'lucide-react';
import type {MemoryProfile} from '../types/chat';

interface MemoryModalProps {
  initialProfile: MemoryProfile;
  onSave: (profile: MemoryProfile) => void;
  onClose: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({
  initialProfile,
  onSave,
  onClose,
}) => {
  const [draft, setDraft] = useState<MemoryProfile>(initialProfile);

  return (
    <div
      className="animate-uv-fade fixed inset-0 z-50 flex items-end justify-center bg-black/75 p-0 backdrop-blur-md sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="animate-uv-modal w-full max-w-lg rounded-t-3xl border border-white/15 bg-[#0b101b]/95 p-6 shadow-2xl backdrop-blur-2xl sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-white/25 sm:hidden" />

        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-[#f4f4f5]">Memory</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="uv-btn-icon flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Saved privately on this device.
        </p>

        <div className="mt-5 space-y-4">
          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Your name</span>
            <input
              type="text"
              value={draft.name}
              onChange={(e) => setDraft({...draft, name: e.target.value})}
              placeholder="Enter your name"
              className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Project paths</span>
            <input
              type="text"
              value={draft.projectPaths}
              onChange={(e) => setDraft({...draft, projectPaths: e.target.value})}
              placeholder="e.g. C:\Projects\Alpha"
              className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 font-mono text-xs text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Favorite apps</span>
            <input
              type="text"
              value={draft.favoriteApps}
              onChange={(e) => setDraft({...draft, favoriteApps: e.target.value})}
              placeholder="e.g. Chrome, VS Code, Spotify"
              className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Preferences</span>
            <textarea
              rows={3}
              value={draft.notes}
              onChange={(e) => setDraft({...draft, notes: e.target.value})}
              placeholder="Short answers, preferred language, etc."
              className="w-full resize-none rounded-xl border border-white/15 bg-white/[0.05] px-3.5 py-2.5 text-sm text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
            />
          </label>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setDraft({name: '', projectPaths: '', favoriteApps: '', notes: ''})}
            className="uv-btn min-h-[40px] rounded-xl px-3 text-xs font-medium text-slate-400 hover:bg-white/[0.06] hover:text-white"
          >
            Clear
          </button>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="uv-btn uv-btn-glass min-h-[42px] rounded-xl px-4 text-sm font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onSave({
                  name: draft.name.trim(),
                  projectPaths: draft.projectPaths.trim(),
                  favoriteApps: draft.favoriteApps.trim(),
                  notes: draft.notes.trim(),
                });
                onClose();
              }}
              className="uv-btn uv-btn-primary min-h-[42px] rounded-xl px-5 text-sm font-semibold"
            >
              Save
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
