import React, {useMemo, useState} from 'react';
import {Check, Copy, MessageCircle, Share2, Smartphone, X} from 'lucide-react';
import {launchUrlImmediately, normalizeIndianPhone} from '../utils/commands';

interface ShareModalProps {
  userName?: string;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({userName, onClose}) => {
  const [phoneInput, setPhoneInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const shareUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('shared', '1');
    if (userName?.trim()) {
      url.searchParams.set('by', userName.trim().slice(0, 28));
    }
    return url.toString();
  }, [userName]);

  const shareText = useMemo(() => {
    const sender = userName?.trim() ? `${userName.trim()} invited you to` : 'Join';
    return `${sender} UV.\n\nOpen now: ${shareUrl}`;
  }, [userName, shareUrl]);

  const normalizedPhone = useMemo(() => normalizeIndianPhone(phoneInput), [phoneInput]);
  const hasAnyDigits = phoneInput.replace(/\D/g, '').length > 0;
  const phoneValid = Boolean(normalizedPhone);

  const handleWhatsAppShare = () => {
    setFeedback(null);
    if (hasAnyDigits && !phoneValid) {
      setFeedback('Enter a valid 10-digit Indian mobile number.');
      return;
    }
    const target = normalizedPhone
      ? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(shareText)}`
      : `https://wa.me/?text=${encodeURIComponent(shareText)}`;
    launchUrlImmediately(target);
    setFeedback(
      normalizedPhone
        ? `Opening WhatsApp for +91 ${normalizedPhone.slice(2)}.`
        : 'Opening WhatsApp.',
    );
  };

  const handleSmsShare = () => {
    setFeedback(null);
    if (!normalizedPhone) {
      setFeedback('Enter a 10-digit mobile number first.');
      return;
    }
    const smsHref = `sms:+${normalizedPhone}?body=${encodeURIComponent(shareText)}`;
    try {
      const a = document.createElement('a');
      a.href = smsHref;
      a.style.display = 'none';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setFeedback(`Opening SMS to +91 ${normalizedPhone.slice(2)}.`);
    } catch {
      setFeedback('Could not open SMS on this device.');
    }
  };

  const handleCopyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setFeedback('Invite link copied.');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setFeedback('Could not copy automatically.');
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator === 'undefined' || !navigator.share) return;
    try {
      await navigator.share({
        title: 'UV',
        text: shareText,
        url: shareUrl,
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
      aria-label="Share UV"
      onClick={onClose}
    >
      <div
        className="animate-uv-modal w-full max-w-md space-y-5 rounded-3xl border border-white/15 bg-[#0b101b]/95 p-6 text-slate-100 shadow-2xl backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-white">Share UV</h2>
            <p className="text-xs leading-relaxed text-slate-400">
              Send a fresh invite link without any of your chats.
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

        <div className="space-y-2">
          <label
            htmlFor="uv-share-phone"
            className="block text-xs font-medium text-slate-300"
          >
            Mobile Number (optional for WhatsApp)
          </label>
          <div className="flex items-center overflow-hidden rounded-xl border border-white/15 bg-white/[0.05] transition-colors focus-within:border-sky-400/70">
            <span className="shrink-0 border-r border-white/12 px-3.5 py-2.5 text-sm font-medium text-slate-200">
              +91
            </span>
            <input
              id="uv-share-phone"
              type="tel"
              inputMode="numeric"
              maxLength={14}
              value={phoneInput}
              onChange={(e) => {
                setPhoneInput(e.target.value);
                setFeedback(null);
              }}
              placeholder="98765 43210"
              className="w-full bg-transparent px-3.5 py-2.5 text-sm text-white placeholder-slate-500 focus:outline-none tabular-nums"
            />
          </div>
          {hasAnyDigits && !phoneValid && (
            <p className="text-[11px] text-amber-300">
              Enter a 10-digit Indian mobile number starting with 6, 7, 8, or 9.
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleWhatsAppShare}
            className="uv-btn inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#25D366] px-4 text-sm font-semibold text-slate-950 shadow-[0_6px_18px_rgba(37,211,102,0.22)] hover:bg-[#31e073]"
          >
            <MessageCircle className="h-4 w-4" />
            WhatsApp
          </button>

          <button
            type="button"
            onClick={handleSmsShare}
            className="uv-btn uv-btn-glass inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-medium"
          >
            <Smartphone className="h-4 w-4" />
            Send SMS
          </button>
        </div>

        <div className="space-y-2">
          <div className="text-xs font-medium text-slate-400">Invite Link</div>
          <div className="flex items-center gap-2 rounded-xl border border-white/12 bg-black/45 p-2 pl-3">
            <span className="min-w-0 flex-1 truncate font-mono text-xs text-sky-200">
              {shareUrl}
            </span>
            <button
              type="button"
              onClick={() => void handleCopyLink()}
              className="uv-btn uv-btn-primary inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
          </div>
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
