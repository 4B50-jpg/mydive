import type {ChatMessage, Conversation} from '../types/chat';

export interface SharedConversationPayload {
  v: 1;
  title: string;
  messages: Array<{
    role: 'user' | 'assistant';
    text: string;
    createdAt: number;
  }>;
}

function toBase64Url(str: string): string {
  const bytes = new TextEncoder().encode(str);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(encoded: string): string {
  const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new TextDecoder().decode(bytes);
}

/**
 * Formats a single conversation thread as clean readable plain text.
 */
export function formatConversationTranscript(conv: Conversation): string {
  const header = `UV — ${conv.title || 'Shared conversation'}\n`;
  const body = conv.messages
    .filter((m) => m.text.trim())
    .map((m) => `${m.role === 'user' ? 'You' : 'UV'}: ${m.text.trim()}`)
    .join('\n\n');
  return `${header}\n${body}`.trim();
}

/**
 * Builds a shareable URL containing ONLY the current conversation thread (`?chat=...`).
 * Never includes `shared=1` so it never mixes with the fresh new-user app invite link.
 */
export function buildConversationShareUrl(conv: Conversation): {url: string; truncated: boolean} {
  if (typeof window === 'undefined') return {url: '', truncated: false};
  const base = `${window.location.origin}${window.location.pathname}`;
  const cleanMessages = conv.messages
    .filter((m) => m.text.trim() && !m.error)
    .map((m) => ({
      role: m.role,
      text: m.text.trim().slice(0, 1200),
      createdAt: m.createdAt,
    }));

  // Cap payload size so URLs remain safely shareable across WhatsApp / browsers
  let truncated = false;
  let slice = cleanMessages;
  if (slice.length > 20) {
    slice = slice.slice(-20);
    truncated = true;
  }

  let encoded = '';
  while (slice.length > 0) {
    const payload: SharedConversationPayload = {
      v: 1,
      title: (conv.title || 'Shared chat').slice(0, 60),
      messages: slice,
    };
    const candidate = toBase64Url(JSON.stringify(payload));
    if (candidate.length <= 3600 || slice.length === 1) {
      encoded = candidate;
      break;
    }
    slice = slice.slice(1);
    truncated = true;
  }

  if (!encoded) return {url: '', truncated: true};
  const url = new URL(base);
  url.searchParams.set('chat', encoded);
  return {url: url.toString(), truncated};
}

/**
 * Decodes a `?chat=...` URL parameter into a standalone Conversation object.
 */
export function parseSharedConversationFromUrl(): Conversation | null {
  if (typeof window === 'undefined') return null;
  try {
    const params = new URLSearchParams(window.location.search);
    const raw = params.get('chat');
    if (!raw) return null;
    const decoded = JSON.parse(fromBase64Url(raw)) as Partial<SharedConversationPayload>;
    if (!decoded || !Array.isArray(decoded.messages) || decoded.messages.length === 0) {
      return null;
    }
    const now = Date.now();
    const messages: ChatMessage[] = decoded.messages
      .filter(
        (m): m is {role: 'user' | 'assistant'; text: string; createdAt: number} =>
          Boolean(m && (m.role === 'user' || m.role === 'assistant') && typeof m.text === 'string'),
      )
      .map((m, idx) => ({
        id: `shared_${now}_${idx}`,
        role: m.role,
        text: m.text,
        createdAt: typeof m.createdAt === 'number' ? m.createdAt : now,
        fastPath: true,
      }));
    if (messages.length === 0) return null;
    return {
      id: `shared_conv_${now}`,
      title: typeof decoded.title === 'string' && decoded.title.trim() ? decoded.title.trim() : 'Shared chat',
      updatedAt: now,
      messages,
    };
  } catch {
    return null;
  }
}
