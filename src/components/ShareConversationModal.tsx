import React, {useMemo, useState} from 'react';
import {Check, Copy, FileText, MessageCircle, Share2, X} from 'lucide-react';
import type {Conversation} from '../types/chat';
import {launchUrlImmediately} from '../utils/commands';
import {buildConversationShareUrl, formatConversationTranscript} from '../utils/shareCodec';

interface ShareConversationModalProps {
  conversation: Conversation;
  onClose: () => void;
}

export const ShareConversationModal: React.FC<ShareConversationModalProps> = ({
  conversation,
  onClose,
}) => {
  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedText, setCopiedText] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const {url: threadUrl, truncated} = useMemo(
    () => buildConversationShareUrl(conversation),
    [conversation],
  );
  const transcript = useMemo(
    () => formatConversationTranscript(conversation),
    [conversation],
  );

  const shareText = threadUrl
    ? `Shared UV conversation — "${conversation.title}"\n\nOpen thread: ${threadUrl}`
    : transcript;

  const handleCopyLink = async () => {
    if (!threadUrl) return;
    try {
      await navigator.clipboard.writeText(threadUrl);
      setCopiedLink(true);
      setFeedback('Conversation link copied.');
      setTimeout(() => setCopiedLink(false), 1800);
    } catch {
      setFeedback('Could not copy automatically.');
    }
  };

  const handleCopyTranscript = async () => {
    try {
      await navigator.clipboard.writeText(transcript);
      setCopiedText(true);
      setFeedback('Conversation text copied.');
      setTimeout(() => setCopiedText(false), 1800);
    } catch {
      setFeedback('Could not copy text.');
    }
  };

  const handleWhatsApp = () => {
    launchUrlImmediately(`https://wa.me/?text=${encodeURIComponent(shareText)}`);
    setFeedback('Opening WhatsApp.');
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: conversation.title || 'UV conversation',
        text: shareText,
        ...(threadUrl ? {url: threadUrl} : {}),
      });
    } catch {
      // User dismissed share sheet
    }
  };

  const canNativeShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  return (
    <div
      className="animate-uv-fade fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Share chat"
      onClick={onClose}
    >
      <div
        className="animate-uv-modal w-full max-w-md space-y-5 rounded-3xl border border-white/15 bg-[#0b101b]/95 p-6 text-slate-100 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <h2 className="text-lg font-semibold text-white">Share Chat</h2>
            <p className="text-xs leading-relaxed text-slate-400">
              {conversation.title} · {conversation.messages.length} messages
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="uv-btn-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-slate-300 hover:border-white/25 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {threadUrl && (
          <div className="space-y-2">
            <div className="text-xs font-medium text-slate-400">Thread Link</div>
            <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-black/45 p-2 pl-3">
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-sky-200">
                {threadUrl}
              </span>
              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="uv-btn uv-btn-primary inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
              >
                {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedLink ? 'Copied' : 'Copy'}
              </button>
            </div>
            {truncated && (
              <p className="text-[11px] text-slate-400">
                Showing latest messages in link. Use Copy Text for the full chat.
              </p>
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => void handleCopyTranscript()}
            className="uv-btn uv-btn-glass inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium"
          >
            {copiedText ? <Check className="h-4 w-4 text-emerald-300" /> : <FileText className="h-4 w-4" />}
            {copiedText ? 'Copied Text' : 'Copy Text'}
          </button>

          <button
            type="button"
            onClick={handleWhatsApp}
            className="uv-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-slate-950 shadow-[0_6px_18px_rgba(37,211,102,0.22)] hover:bg-[#31e073]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </button>
        </div>

        {canNativeShare && (
          <button
            type="button"
            onClick={() => void handleNativeShare()}
            className="uv-btn uv-btn-glass inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border-sky-400/30 bg-sky-500/15 px-4 text-sm font-medium text-sky-100"
          >
            <Share2 className="h-4 w-4" />
            More Options
          </button>
        )}

        {feedback && <p className="text-center text-xs text-sky-200">{feedback}</p>}
      </div>
    </div>
  );
};
