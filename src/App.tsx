/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  ArrowUp,
  BookOpen,
  ChevronDown,
  Clock,
  ImagePlus,
  MessageSquare,
  Mic,
  MicOff,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import galaxyBg from './assets/images/realistic_galaxy_stars_1797855801051.jpg';
import {BuildModesView} from './components/BuildModesView';
import {CommandsView} from './components/CommandsView';
import {GalaxyCanvas, type GalaxyIntroPhase} from './components/GalaxyCanvas';
import {HistoryView} from './components/HistoryView';
import {MemoryModal} from './components/MemoryModal';
import {MessageItem} from './components/MessageItem';
import {OfflineIndicator} from './components/OfflineIndicator';
import {OnboardingModal, type SetupStep} from './components/OnboardingModal';
import {PWAInstallButton} from './components/PWAInstallButton';
import {RoadmapView} from './components/RoadmapView';
import {ShareConversationModal} from './components/ShareConversationModal';
import {ShareModal} from './components/ShareModal';
import type {
  AppTab,
  AttachedImage,
  AuditLogEntry,
  BuildMode,
  ChatMessage,
  CommandLogEntry,
  Conversation,
  ExecutionReceipt,
  ExecutionTarget,
  MemoryProfile,
  ModelProfile,
  PcWorkerConfig,
  SourceLink,
  WidgetSettings,
} from './types/chat';
import {
  CONNECTED_APPS,
  VOICE_LANGUAGES,
  extractNameFromMessage,
  getLocalInstantReply,
  launchUrlImmediately,
  parseAppTaskIntent,
  parseCommandIntent,
  parseMessageIntent,
  tryLocalPcBridge,
} from './utils/commands';
import {evaluatePlainMath} from './utils/math';
import {parseSharedConversationFromUrl} from './utils/shareCodec';
import {
  DEFAULT_PC_WORKER_CONFIG,
  detectClientDevice,
  getEndpointPath,
  getTargetLabel,
  parseDelegatedCommandIntent,
  resolveExecutionTarget,
} from './utils/worker';

const STORAGE_CHATS_KEY = 'vvchat_chats_v1';
const STORAGE_LEGACY_CHATS_KEY = 'mydive_assistant_chats_v1';
const STORAGE_MEMORY_PROFILE_KEY = 'vvchat_memory_profile_v1';
const STORAGE_LEGACY_MEMORY_PROFILE_KEY = 'mydive_memory_profile_v1';
const STORAGE_BUILD_MODE_KEY = 'vvchat_build_mode_v1';
const STORAGE_STEPS_KEY = 'vvchat_build_steps_v1';
const STORAGE_MODEL_KEY = 'vvchat_model_profile_v2';
const STORAGE_HISTORY_KEY = 'vvchat_command_history_v1';
const STORAGE_CONNECTED_APPS_KEY = 'vvchat_connected_apps_v1';
const STORAGE_VOICE_LANG_KEY = 'vvchat_voice_lang_v1';
const STORAGE_ONBOARDING_DONE_KEY = 'vvchat_onboarding_done_v1';
const STORAGE_WIDGET_SETTINGS_KEY = 'vvchat_widget_settings_v1';
const STORAGE_PC_WORKER_KEY = 'vvchat_pc_worker_v1';
const STORAGE_EXEC_TARGET_KEY = 'vvchat_exec_target_v1';
const STORAGE_AUDIT_LOG_KEY = 'uv_worker_audit_v1';

const EXECUTION_TARGETS: ExecutionTarget[] = ['auto', 'pc', 'mobile', 'web'];

function loadAuditLog(): AuditLogEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = localStorage.getItem(STORAGE_AUDIT_LOG_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed.slice(0, 50) as AuditLogEntry[]) : [];
  } catch {
    return [];
  }
}

const EMPTY_PROFILE: MemoryProfile = {
  name: '',
  projectPaths: '',
  favoriteApps: '',
  notes: '',
};

const DEFAULT_WIDGET_SETTINGS: WidgetSettings = {
  placeholder: 'Ask anything, speak, or command any app…',
  accent: 'sky',
  defaultMode: 'ask',
  compact: false,
};

const WORKSPACE_NAV: Array<{id: AppTab; label: string; icon: React.ElementType}> = [
  {id: 'assistant', label: 'Chat', icon: MessageSquare},
  {id: 'history', label: 'History', icon: Clock},
];

function makeId(prefix = 'id'): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
  } catch {
    // Fallback below
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

function createEmptyConversation(): Conversation {
  return {
    id: makeId('chat'),
    title: 'New chat',
    updatedAt: Date.now(),
    messages: [],
  };
}

function sanitizeMessage(raw: unknown): ChatMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const m = raw as Partial<ChatMessage>;
  if (m.role !== 'user' && m.role !== 'assistant') return null;
  return {
    id: typeof m.id === 'string' && m.id ? m.id : makeId('msg'),
    role: m.role,
    text: typeof m.text === 'string' ? m.text : '',
    thought: typeof m.thought === 'string' ? m.thought : undefined,
    createdAt: typeof m.createdAt === 'number' ? m.createdAt : Date.now(),
    streaming: false,
    error: Boolean(m.error),
    errorCode: typeof m.errorCode === 'number' ? m.errorCode : undefined,
    fastPath: Boolean(m.fastPath),
    allowTableTools: Boolean(m.allowTableTools),
    fallbackNote: typeof m.fallbackNote === 'string' ? m.fallbackNote : undefined,
    routeLabel: typeof m.routeLabel === 'string' ? m.routeLabel : undefined,
    inputMode: m.inputMode === 'command' || m.inputMode === 'ask' ? m.inputMode : undefined,
    answerKind: typeof m.answerKind === 'string' ? m.answerKind : undefined,
    studioRedirect:
      m.studioRedirect === 'image' || m.studioRedirect === 'video' ? m.studioRedirect : undefined,
    studioPrompt: typeof m.studioPrompt === 'string' ? m.studioPrompt : undefined,
    sources: Array.isArray(m.sources)
      ? m.sources.filter(
          (s): s is SourceLink => Boolean(s && typeof s === 'object' && typeof s.url === 'string'),
        )
      : undefined,
    image:
      m.image &&
      typeof m.image === 'object' &&
      typeof m.image.mimeType === 'string' &&
      typeof m.image.data === 'string'
        ? {
            mimeType: m.image.mimeType,
            data: m.image.data,
            name: typeof m.image.name === 'string' ? m.image.name : undefined,
          }
        : undefined,
    command: m.command && typeof m.command === 'object' ? m.command : undefined,
  };
}

function loadConversations(): Conversation[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return [createEmptyConversation()];
    }
    const raw =
      localStorage.getItem(STORAGE_CHATS_KEY) || localStorage.getItem(STORAGE_LEGACY_CHATS_KEY);
    if (!raw) return [createEmptyConversation()];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [createEmptyConversation()];
    const cleaned: Conversation[] = parsed
      .map((item) => {
        if (!item || typeof item !== 'object') return null;
        const c = item as Partial<Conversation>;
        const messages = Array.isArray(c.messages)
          ? c.messages.map(sanitizeMessage).filter((m): m is ChatMessage => m !== null)
          : [];
        return {
          id: typeof c.id === 'string' && c.id ? c.id : makeId('chat'),
          title: typeof c.title === 'string' && c.title.trim() ? c.title : 'New chat',
          updatedAt: typeof c.updatedAt === 'number' ? c.updatedAt : Date.now(),
          messages,
        };
      })
      .filter((c): c is Conversation => c !== null);
    return cleaned.length > 0 ? cleaned : [createEmptyConversation()];
  } catch {
    return [createEmptyConversation()];
  }
}

function loadMemoryProfile(): MemoryProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return EMPTY_PROFILE;
    const raw =
      localStorage.getItem(STORAGE_MEMORY_PROFILE_KEY) ||
      localStorage.getItem(STORAGE_LEGACY_MEMORY_PROFILE_KEY);
    if (!raw) return EMPTY_PROFILE;
    const parsed = JSON.parse(raw) as Partial<MemoryProfile>;
    if (!parsed || typeof parsed !== 'object') return EMPTY_PROFILE;
    return {
      name: typeof parsed.name === 'string' ? parsed.name : '',
      projectPaths: typeof parsed.projectPaths === 'string' ? parsed.projectPaths : '',
      favoriteApps: typeof parsed.favoriteApps === 'string' ? parsed.favoriteApps : '',
      notes: typeof parsed.notes === 'string' ? parsed.notes : '',
    };
  } catch {
    return EMPTY_PROFILE;
  }
}

function loadBuildMode(): BuildMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'option-b';
    return localStorage.getItem(STORAGE_BUILD_MODE_KEY) === 'option-a' ? 'option-a' : 'option-b';
  } catch {
    return 'option-b';
  }
}

function loadModelProfile(): ModelProfile {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    const saved = localStorage.getItem(STORAGE_MODEL_KEY);
    if (
      saved === 'auto' ||
      saved === 'fast' ||
      saved === 'web' ||
      saved === 'deep' ||
      saved === 'openai' ||
      saved === 'ollama'
    ) {
      return saved;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

function loadCompletedSteps(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = localStorage.getItem(STORAGE_STEPS_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function loadCommandHistory(): CommandLogEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = localStorage.getItem(STORAGE_HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item): item is CommandLogEntry => {
        if (!item || typeof item !== 'object') return false;
        const e = item as Partial<CommandLogEntry>;
        return typeof e.id === 'string' && typeof e.text === 'string' && typeof e.timestamp === 'number';
      })
      .map((e) => ({
        id: e.id,
        text: e.text,
        category:
          e.category === 'app' ||
          e.category === 'search' ||
          e.category === 'timer' ||
          e.category === 'sheet' ||
          e.category === 'chat'
            ? e.category
            : 'chat',
        detail: typeof e.detail === 'string' ? e.detail : undefined,
        timestamp: e.timestamp,
      }))
      .slice(0, 200);
  } catch {
    return [];
  }
}

function isHistoryQuery(text: string): boolean {
  const cleaned = text.trim();
  return (
    /^(?:show|view|get|display|open|list|tell\s+me)?\s*(?:my\s+)?(?:command|chat|past|saved)?\s*(?:history|commands|logs?)(?:\s+with\s+date\s+and\s+time)?[?!.]*$/i.test(
      cleaned,
    ) ||
    /^what\s+did\s+i\s+(?:command|ask|search|type)(?:\s+earlier|\s+today|\s+before)?[?!.]*$/i.test(
      cleaned,
    )
  );
}

function formatHistoryMarkdown(entries: CommandLogEntry[]): string {
  if (entries.length === 0) {
    return 'No saved commands yet. Anything you ask or open in **UV** will be saved automatically with date and time.';
  }
  const rows = entries.slice(0, 30).map((entry) => {
    const d = new Date(entry.timestamp);
    const dateStr = d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
    const timeStr = d.toLocaleTimeString(undefined, {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const safeCmd = entry.text.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ').slice(0, 120);
    return `| ${dateStr} | ${timeStr} | ${entry.category} | ${safeCmd} |`;
  });
  return [
    `Here are your latest **${Math.min(entries.length, 30)}** saved commands (tap **History** in the sidebar to search or manage all **${entries.length}**):`,
    '',
    '| Date | Time | Type | Command |',
    '| --- | --- | --- | --- |',
    ...rows,
  ].join('\n');
}

function loadConnectedApps(): Record<string, boolean> {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return {};
    const raw = localStorage.getItem(STORAGE_CONNECTED_APPS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    const result: Record<string, boolean> = {};
    for (const [k, v] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof v === 'boolean') result[k] = v;
    }
    return result;
  } catch {
    return {};
  }
}

function loadVoiceLang(): string {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'en-IN';
    const saved = localStorage.getItem(STORAGE_VOICE_LANG_KEY);
    if (saved && VOICE_LANGUAGES.some((l) => l.code === saved)) return saved;
    return 'en-IN';
  } catch {
    return 'en-IN';
  }
}

function loadOnboardingDone(): boolean {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return false;
    return localStorage.getItem(STORAGE_ONBOARDING_DONE_KEY) === '1';
  } catch {
    return false;
  }
}

function loadWidgetSettings(): WidgetSettings {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_WIDGET_SETTINGS;
    const raw = localStorage.getItem(STORAGE_WIDGET_SETTINGS_KEY);
    if (!raw) return DEFAULT_WIDGET_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<WidgetSettings>;
    return {
      placeholder:
        typeof parsed.placeholder === 'string' && parsed.placeholder.trim()
          ? parsed.placeholder.slice(0, 42)
          : DEFAULT_WIDGET_SETTINGS.placeholder,
      accent:
        parsed.accent === 'white' || parsed.accent === 'emerald' ? parsed.accent : 'sky',
      defaultMode: parsed.defaultMode === 'voice' ? 'voice' : 'ask',
      compact: Boolean(parsed.compact),
    };
  } catch {
    return DEFAULT_WIDGET_SETTINGS;
  }
}

function loadPcWorkerConfig(): PcWorkerConfig {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return DEFAULT_PC_WORKER_CONFIG;
    const raw = localStorage.getItem(STORAGE_PC_WORKER_KEY);
    if (!raw) return DEFAULT_PC_WORKER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PcWorkerConfig>;
    return {
      companionUrl:
        typeof parsed.companionUrl === 'string' && parsed.companionUrl.trim()
          ? parsed.companionUrl.trim()
          : DEFAULT_PC_WORKER_CONFIG.companionUrl,
      pairingToken: typeof parsed.pairingToken === 'string' ? parsed.pairingToken : '',
      permissions: {
        files:
          typeof parsed.permissions?.files === 'boolean'
            ? parsed.permissions.files
            : DEFAULT_PC_WORKER_CONFIG.permissions.files,
        apps:
          typeof parsed.permissions?.apps === 'boolean'
            ? parsed.permissions.apps
            : DEFAULT_PC_WORKER_CONFIG.permissions.apps,
        browser:
          typeof parsed.permissions?.browser === 'boolean'
            ? parsed.permissions.browser
            : DEFAULT_PC_WORKER_CONFIG.permissions.browser,
      },
    };
  } catch {
    return DEFAULT_PC_WORKER_CONFIG;
  }
}

function loadExecutionTarget(): ExecutionTarget {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return 'auto';
    const saved = localStorage.getItem(STORAGE_EXEC_TARGET_KEY);
    if (saved === 'pc' || saved === 'mobile' || saved === 'web' || saved === 'auto') {
      return saved;
    }
    return 'auto';
  } catch {
    return 'auto';
  }
}

function getLaunchParams(): {
  isShared: boolean;
  invitedBy: string | null;
  widgetMode: 'search' | 'voice' | null;
} {
  if (typeof window === 'undefined') {
    return {isShared: false, invitedBy: null, widgetMode: null};
  }
  try {
    const params = new URLSearchParams(window.location.search);
    const isShared = params.get('shared') === '1';
    const by = params.get('by')?.trim() || null;
    const w = params.get('widget');
    const widgetMode = w === 'search' || w === 'voice' ? w : null;
    return {isShared, invitedBy: by ? by.slice(0, 28) : null, widgetMode};
  } catch {
    return {isShared: false, invitedBy: null, widgetMode: null};
  }
}

function serializeMemory(profile: MemoryProfile): string {
  const lines: string[] = [];
  if (profile.name) lines.push(`User name: ${profile.name}`);
  if (profile.projectPaths) lines.push(`Projects: ${profile.projectPaths}`);
  if (profile.favoriteApps) lines.push(`Apps: ${profile.favoriteApps}`);
  if (profile.notes) lines.push(`Style: ${profile.notes}`);
  return lines.join('\n');
}

function stripForSpeech(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?```/g, ' Code shown on screen. ')
    .replace(/[#*_`>~]/g, '')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 600);
}

interface SpeechResultItem {
  isFinal?: boolean;
  0?: {transcript?: string};
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechResultItem>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event?: {error?: string}) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('assistant');
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(
    () => (typeof window !== 'undefined' ? window.innerWidth >= 1024 : true),
  );
  const [searchQuery, setSearchQuery] = useState('');

  const [buildMode, setBuildMode] = useState<BuildMode>(() => loadBuildMode());
  const [modelProfile, setModelProfile] = useState<ModelProfile>(() => loadModelProfile());
  const [completedSteps, setCompletedSteps] = useState<string[]>(() => loadCompletedSteps());

  const [conversations, setConversations] = useState<Conversation[]>(() => loadConversations());
  const [activeId, setActiveId] = useState<string>(() => conversations[0]?.id || '');
  const [commandHistory, setCommandHistory] = useState<CommandLogEntry[]>(() =>
    loadCommandHistory(),
  );
  const [memoryProfile, setMemoryProfile] = useState<MemoryProfile>(() => loadMemoryProfile());
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [shareConversationOpen, setShareConversationOpen] = useState(false);
  const [connectedApps, setConnectedApps] = useState<Record<string, boolean>>(() =>
    loadConnectedApps(),
  );
  const [voiceLang, setVoiceLang] = useState<string>(() => loadVoiceLang());
  const [widgetSettings, setWidgetSettings] = useState<WidgetSettings>(() => loadWidgetSettings());
  const [pcWorkerConfig, setPcWorkerConfig] = useState<PcWorkerConfig>(() => loadPcWorkerConfig());
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>(() => loadAuditLog());
  const [executionTarget, setExecutionTarget] = useState<ExecutionTarget>(() =>
    loadExecutionTarget(),
  );
  const lastEscTimeRef = useRef<number>(0);
  const deviceInfo = useMemo(() => detectClientDevice(), []);
  const resolvedTarget = useMemo(
    () => resolveExecutionTarget(executionTarget, deviceInfo),
    [executionTarget, deviceInfo],
  );
  const [inviteInfo] = useState(() => getLaunchParams());
  const [onboardingDone, setOnboardingDone] = useState<boolean>(() => loadOnboardingDone());
  const [onboardingOpen, setOnboardingOpen] = useState<boolean>(false);
  const [onboardingInitialStep, setOnboardingInitialStep] = useState<SetupStep>('name');

  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState<AttachedImage | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [voiceHint, setVoiceHint] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const hasSavedLocalProfile = Boolean(onboardingDone || memoryProfile.name.trim());
  const skipIntroForWidget = Boolean(
    inviteInfo.widgetMode && !inviteInfo.isShared && hasSavedLocalProfile,
  );

  const [introReplayKey, setIntroReplayKey] = useState(0);
  const [introPhase, setIntroPhase] = useState<GalaxyIntroPhase>(
    skipIntroForWidget ? 'settled' : 'star',
  );
  const [bgReveal, setBgReveal] = useState<number>(skipIntroForWidget ? 1 : 0);
  const [showIntroOverlay, setShowIntroOverlay] = useState<boolean>(!skipIntroForWidget);
  const [introFadingOut, setIntroFadingOut] = useState<boolean>(false);
  const autoOnboardingShownRef = useRef(false);
  const sharedThreadHandledRef = useRef(false);

  const abortRef = useRef<AbortController | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const sendMessageRef = useRef<(overrideText?: string) => Promise<void>>(async () => {});
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeId) || conversations[0],
    [conversations, activeId],
  );

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.text.toLowerCase().includes(q)),
    );
  }, [conversations, searchQuery]);

  const hasSavedMemory = Boolean(
    memoryProfile.name ||
      memoryProfile.projectPaths ||
      memoryProfile.favoriteApps ||
      memoryProfile.notes,
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CHATS_KEY, JSON.stringify(conversations));
    } catch {
      // Ignore storage quota errors
    }
  }, [conversations]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MEMORY_PROFILE_KEY, JSON.stringify(memoryProfile));
    } catch {
      // Ignore storage errors
    }
  }, [memoryProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_BUILD_MODE_KEY, buildMode);
    } catch {
      // Ignore storage errors
    }
  }, [buildMode]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MODEL_KEY, modelProfile);
    } catch {
      // Ignore storage errors
    }
  }, [modelProfile]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_STEPS_KEY, JSON.stringify(completedSteps));
    } catch {
      // Ignore storage errors
    }
  }, [completedSteps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_HISTORY_KEY, JSON.stringify(commandHistory));
    } catch {
      // Ignore storage quota errors
    }
  }, [commandHistory]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_CONNECTED_APPS_KEY, JSON.stringify(connectedApps));
    } catch {
      // Ignore storage quota errors
    }
  }, [connectedApps]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VOICE_LANG_KEY, voiceLang);
    } catch {
      // Ignore storage quota errors
    }
  }, [voiceLang]);

  useEffect(() => {
    try {
      if (onboardingDone) {
        localStorage.setItem(STORAGE_ONBOARDING_DONE_KEY, '1');
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [onboardingDone]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_WIDGET_SETTINGS_KEY, JSON.stringify(widgetSettings));
    } catch {
      // Ignore storage quota errors
    }
  }, [widgetSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PC_WORKER_KEY, JSON.stringify(pcWorkerConfig));
    } catch {
      // Ignore storage quota errors
    }
  }, [pcWorkerConfig]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_EXEC_TARGET_KEY, executionTarget);
    } catch {
      // Ignore storage quota errors
    }
  }, [executionTarget]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_AUDIT_LOG_KEY, JSON.stringify(auditLog.slice(0, 50)));
    } catch {
      // Ignore storage quota errors
    }
  }, [auditLog]);

  // Double-Esc shortcut halts active streaming generation immediately (Skydive-style live control)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !isLoading) return;
      const now = Date.now();
      if (now - lastEscTimeRef.current < 450) {
        abortRef.current?.abort();
        abortRef.current = null;
        setIsLoading(false);
        setConversations((prev) =>
          prev.map((conv) => ({
            ...conv,
            messages: conv.messages.map((m) => (m.streaming ? {...m, streaming: false} : m)),
          })),
        );
        lastEscTimeRef.current = 0;
      } else {
        lastEscTimeRef.current = now;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isLoading]);

  // Handle opening a shared conversation link (`?chat=...`) separately from app invites (`?shared=1`)
  useEffect(() => {
    if (sharedThreadHandledRef.current) return;
    sharedThreadHandledRef.current = true;
    const sharedConv = parseSharedConversationFromUrl();
    if (!sharedConv) return;
    setConversations((prev) => [sharedConv, ...prev]);
    setActiveId(sharedConv.id);
    setActiveTab('assistant');
    setBgReveal(1);
    setIntroPhase('settled');
    setShowIntroOverlay(false);
    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // Ignore history errors
    }
  }, []);

  // Auto-focus quick-launch search bar when launched from widget shortcut for returning users
  useEffect(() => {
    if (!inviteInfo.widgetMode || !hasSavedLocalProfile || onboardingOpen) return;
    if (inviteInfo.widgetMode === 'search') {
      const id = window.setTimeout(() => {
        textareaRef.current?.focus();
      }, 120);
      return () => window.clearTimeout(id);
    }
  }, [inviteInfo.widgetMode, hasSavedLocalProfile, onboardingOpen]);

  const recordCommand = useCallback(
    (text: string, category: CommandLogEntry['category'], detail?: string) => {
      const cleaned = text.trim();
      if (!cleaned) return;
      const entry: CommandLogEntry = {
        id: makeId('cmd'),
        text: cleaned,
        category,
        detail,
        timestamp: Date.now(),
      };
      setCommandHistory((prev) => [entry, ...prev].slice(0, 200));
    },
    [],
  );

  useEffect(() => {
    if (activeTab === 'assistant') {
      bottomRef.current?.scrollIntoView({behavior: 'smooth', block: 'end'});
    }
  }, [activeConversation?.messages.length, isLoading, activeTab]);

  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const stopSpeaking = useCallback(() => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setSpeakingId(null);
  }, []);

  const speakMessage = useCallback(
    (msg: ChatMessage) => {
      if (!('speechSynthesis' in window)) return;
      stopSpeaking();
      const spoken = stripForSpeech(msg.text);
      if (!spoken) return;
      const utter = new SpeechSynthesisUtterance(spoken);
      utter.lang = voiceLang;
      utter.rate = 1.03;
      utter.onend = () => setSpeakingId(null);
      utter.onerror = () => setSpeakingId(null);
      setSpeakingId(msg.id);
      window.speechSynthesis.speak(utter);
    },
    [stopSpeaking, voiceLang],
  );

  const stopGeneration = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopSpeaking();
    setIsLoading(false);
    setConversations((prev) =>
      prev.map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) => (m.streaming ? {...m, streaming: false} : m)),
      })),
    );
  }, [stopSpeaking]);

  const closeSidebarOnMobile = () => {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  };

  const newChat = () => {
    stopGeneration();
    const fresh = createEmptyConversation();
    setConversations((prev) => [fresh, ...prev]);
    setActiveId(fresh.id);
    setActiveTab('assistant');
    setInput('');
    setAttachment(null);
    closeSidebarOnMobile();
  };

  const deleteChat = (id: string) => {
    if (id === activeId) stopGeneration();
    setConversations((prev) => {
      const remaining = prev.filter((c) => c.id !== id);
      if (remaining.length === 0) {
        const fresh = createEmptyConversation();
        setActiveId(fresh.id);
        return [fresh];
      }
      if (id === activeId) setActiveId(remaining[0].id);
      return remaining;
    });
  };

  const toggleStep = (stepId: string) => {
    setCompletedSteps((prev) =>
      prev.includes(stepId) ? prev.filter((id) => id !== stepId) : [...prev, stepId],
    );
  };

  const handleImageFile = (file: File) => {
    if (!file.type.startsWith('image/')) return;
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      if (commaIdx === -1) return;
      setAttachment({
        mimeType: file.type,
        data: result.slice(commaIdx + 1),
        previewUrl: result,
        name: file.name,
      });
    };
    reader.readAsDataURL(file);
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    const items = e.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          handleImageFile(file);
          e.preventDefault();
          return;
        }
      }
    }
  };

  const streamAssistantTurn = async (params: {
    convId: string;
    historyForRequest: ChatMessage[];
    profileOverride?: ModelProfile;
    allowTableTools?: boolean;
  }) => {
    const {convId, historyForRequest, profileOverride, allowTableTools} = params;
    const replyId = `a_${Date.now()}`;

    const placeholder: ChatMessage = {
      id: replyId,
      role: 'assistant',
      text: '',
      thought: '',
      inputMode: 'ask',
      createdAt: Date.now(),
      streaming: true,
      allowTableTools,
    };

    setConversations((prev) =>
      prev.map((c) =>
        c.id === convId
          ? {...c, updatedAt: Date.now(), messages: [...historyForRequest, placeholder]}
          : c,
      ),
    );

    setIsLoading(true);
    stopSpeaking();

    const controller = new AbortController();
    abortRef.current = controller;

    const patchReply = (updater: (msg: ChatMessage) => ChatMessage) => {
      setConversations((prev) =>
        prev.map((c) =>
          c.id === convId
            ? {
                ...c,
                updatedAt: Date.now(),
                messages: c.messages.map((m) => (m.id === replyId ? updater(m) : m)),
              }
            : c,
        ),
      );
    };

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        signal: controller.signal,
        body: JSON.stringify({
          messages: historyForRequest.map((m) => ({
            role: m.role,
            text: m.text,
            ...(m.image ? {image: {mimeType: m.image.mimeType, data: m.image.data}} : {}),
          })),
          memory: serializeMemory(memoryProfile),
          modelProfile: profileOverride || modelProfile,
          inputMode: 'ask',
        }),
      });

      if (!res.ok || !res.body) {
        const errText = await res.text().catch(() => `Request failed (${res.status})`);
        patchReply((m) => ({
          ...m,
          text: errText || `Could not reach assistant (${res.status}).`,
          error: true,
          errorCode: res.status,
          streaming: false,
        }));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const {done, value} = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, {stream: true});

        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const chunk of parts) {
          const line = chunk.trim();
          if (!line.startsWith('data:')) continue;
          const payloadStr = line.slice(5).trim();
          if (!payloadStr) continue;

          try {
            const event = JSON.parse(payloadStr) as {
              type?: string;
              text?: string;
              note?: string;
              label?: string;
              message?: string;
              code?: number;
              sources?: SourceLink[];
            };

            if (event.type === 'route' && event.label) {
              patchReply((m) => ({...m, routeLabel: event.label}));
            } else if (event.type === 'thought' && event.text) {
              patchReply((m) => ({...m, thought: (m.thought || '') + event.text}));
            } else if (event.type === 'delta' && event.text) {
              patchReply((m) => ({...m, text: m.text + event.text}));
            } else if (event.type === 'fallback' && event.note) {
              patchReply((m) => ({...m, fallbackNote: event.note}));
            } else if (event.type === 'error') {
              patchReply((m) => ({
                ...m,
                text: event.message || 'Something went wrong. Please retry.',
                error: true,
                errorCode: event.code,
                streaming: false,
              }));
            } else if (event.type === 'done') {
              patchReply((m) => ({
                ...m,
                sources: event.sources || m.sources,
                streaming: false,
              }));
            }
          } catch {
            // Skip malformed SSE event
          }
        }
      }

      patchReply((m) => ({...m, streaming: false}));
    } catch (err: unknown) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        patchReply((m) => ({...m, streaming: false}));
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      patchReply((m) => ({
        ...m,
        text: `Connection interrupted: ${msg}`,
        error: true,
        streaming: false,
      }));
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
      setIsLoading(false);
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if ((!text && !attachment) || isLoading || !activeConversation) return;

    setVoiceHint(null);
    const convId = activeConversation.id;
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: text || 'Solve and explain this image.',
      inputMode: 'ask',
      createdAt: Date.now(),
      ...(attachment
        ? {
            image: {
              mimeType: attachment.mimeType,
              data: attachment.data,
              name: attachment.name,
            },
          }
        : {}),
    };

    const nextMessages = [...activeConversation.messages, userMsg];
    const nextTitle =
      activeConversation.messages.length === 0
        ? userMsg.text.slice(0, 34) + (userMsg.text.length > 34 ? '…' : '')
        : activeConversation.title;

    setInput('');
    setAttachment(null);

    if (!userMsg.image) {
      // 1. Instant deterministic plain math (zero currency assumptions, zero spreadsheet cards, zero essays)
      const plainMathResult = evaluatePlainMath(text);
      if (plainMathResult !== null) {
        recordCommand(text, 'chat', `= ${plainMathResult}`);
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: plainMathResult,
          inputMode: 'ask',
          answerKind: 'Math · Exact',
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      if (isHistoryQuery(text)) {
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: formatHistoryMarkdown(commandHistory),
          inputMode: 'command',
          answerKind: 'Command · History',
          createdAt: Date.now(),
          fastPath: true,
          allowTableTools: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      const detectedName = extractNameFromMessage(text);
      if (detectedName) {
        recordCommand(text, 'chat', `Set profile name to ${detectedName}`);
        setMemoryProfile((prev) => ({...prev, name: detectedName}));
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: `Welcome to **UV**, **${detectedName}**!`,
          inputMode: 'ask',
          answerKind: 'Ask · Instant',
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      const instant = getLocalInstantReply(text, memoryProfile.name || undefined);
      if (instant) {
        recordCommand(text, 'chat', 'Instant reply');
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: instant,
          inputMode: 'ask',
          answerKind: 'Ask · Instant',
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      // 1.9. Direct messaging intents (always gated behind editable approval card — never auto-send)
      const msgCmd = parseMessageIntent(text);
      if (msgCmd) {
        recordCommand(text, 'app', msgCmd.title);
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: msgCmd.description,
          inputMode: 'command',
          answerKind: 'Command · Approval Gate',
          command: msgCmd,
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      // 2. Ultra-fast instant command execution FIRST (public searches/links NEVER blocked behind sign-in walls)
      const cmd = parseCommandIntent(text);
      if (cmd) {
        const logCategory: CommandLogEntry['category'] =
          cmd.action === 'timer'
            ? 'timer'
            : cmd.action === 'search_youtube' || cmd.action === 'search_google'
              ? 'search'
              : 'app';
        recordCommand(text, logCategory, cmd.title);

        const replyId = `a_${Date.now()}`;
        const hasWebFallback = cmd.action === 'open_app' && Boolean(cmd.url);
        const isDesktopApp = cmd.action === 'open_app' && !cmd.url;

        let launchNote = '';
        if (hasWebFallback) {
          launchNote = `Opening **${cmd.title}**…`;
        } else if (deviceInfo.isMobile && cmd.nativeUrl) {
          launchUrlImmediately(cmd.nativeUrl);
          launchNote = `Opening **${cmd.title}** app…`;
        } else if (cmd.url) {
          launchUrlImmediately(cmd.url);
          launchNote = `Opening **${cmd.title}**…`;
        } else if (cmd.action === 'timer') {
          launchNote = 'Timer running.';
        } else if (cmd.action === 'app_picker') {
          launchNote = cmd.target === 'clarify' ? cmd.description : 'Tap an app to open.';
        } else if (cmd.confirmFirst) {
          launchNote = 'Confirm before running this system power command.';
        } else if (isDesktopApp) {
          launchNote = `Opening **${cmd.title}**…`;
        } else {
          launchNote = `Opening **${cmd.title}**…`;
        }

        const replyMsg: ChatMessage = {
          id: replyId,
          role: 'assistant',
          text: launchNote,
          inputMode: 'command',
          answerKind: 'Command · Instant',
          command: cmd.url ? {...cmd, buttonLabel: `Open ${cmd.title}`} : cmd,
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );

        if ((hasWebFallback || isDesktopApp) && !cmd.confirmFirst) {
          const bridgeOpts = {
            companionUrl: pcWorkerConfig.companionUrl,
            pairingToken: pcWorkerConfig.pairingToken,
            timeoutMs: 420,
          };
          void tryLocalPcBridge(cmd, bridgeOpts).then((res) => {
            const ts = Date.now();
            if (res.ok) {
              const receipt: ExecutionReceipt = {
                tool: 'Local Companion',
                target: cmd.title,
                endpoint: '/execute',
                status: 'success',
                message: res.message,
                timestamp: ts,
              };
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === replyId
                            ? {
                                ...m,
                                text: `Launched **${cmd.title}** locally.`,
                                command: m.command ? {...m.command, receipt} : m.command,
                              }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
              setAuditLog((prev) =>
                [
                  {
                    id: makeId('aud'),
                    tool: receipt.tool,
                    target: receipt.target,
                    endpoint: '/execute',
                    status: receipt.status,
                    message: receipt.message,
                    timestamp: ts,
                  },
                  ...prev,
                ].slice(0, 50),
              );
              return;
            }

            if (hasWebFallback && cmd.url) {
              launchUrlImmediately(cmd.url);
              const receipt: ExecutionReceipt = {
                tool: 'Web Fallback',
                target: cmd.url,
                endpoint: '/execute',
                status: 'success',
                message: `Bridge offline — opened ${cmd.title} web.`,
                timestamp: ts,
              };
              setConversations((prev) =>
                prev.map((c) =>
                  c.id === convId
                    ? {
                        ...c,
                        messages: c.messages.map((m) =>
                          m.id === replyId
                            ? {
                                ...m,
                                text: `Opening **${cmd.title}** web…`,
                                command: m.command ? {...m.command, receipt} : m.command,
                              }
                            : m,
                        ),
                      }
                    : c,
                ),
              );
              setAuditLog((prev) =>
                [
                  {
                    id: makeId('aud'),
                    tool: receipt.tool,
                    target: receipt.target,
                    endpoint: '/execute',
                    status: receipt.status,
                    message: receipt.message,
                    timestamp: ts,
                  },
                  ...prev,
                ].slice(0, 50),
              );
              return;
            }

            if (cmd.shellCommand) {
              navigator.clipboard?.writeText(cmd.shellCommand).catch(() => {});
            }
            const offlineMsg =
              res.message === 'BRIDGE_OFFLINE'
                ? 'Local companion offline — run python uv_agent.py or copy command.'
                : res.message;
            setConversations((prev) =>
              prev.map((c) =>
                c.id === convId
                  ? {
                      ...c,
                      messages: c.messages.map((m) =>
                        m.id === replyId ? {...m, text: offlineMsg} : m,
                      ),
                    }
                  : c,
              ),
            );
          });
        }
        return;
      }

      // 2.5. Skydive-style delegated work commands & PC automation payloads (honest status + approval gates)
      const pcCmd = parseDelegatedCommandIntent(text, {
        inputMode: 'command',
        hasAttachment: Boolean(userMsg.image),
        conversations,
      });
      if (pcCmd) {
        const logCategory: CommandLogEntry['category'] =
          pcCmd.category === 'sheet_doc' ? 'sheet' : 'app';
        recordCommand(text, logCategory, pcCmd.title);

        if (pcCmd.receipt) {
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            tool: pcCmd.receipt.tool,
            target: pcCmd.receipt.target,
            endpoint: pcCmd.receipt.endpoint || getEndpointPath(pcCmd.bridgeEndpoint),
            status: pcCmd.receipt.status,
            message: pcCmd.receipt.message,
            timestamp: pcCmd.receipt.timestamp,
          };
          setAuditLog((prev) => [entry, ...prev].slice(0, 50));
        }

        const statusLine =
          pcCmd.safetyLevel === 'destructive' || pcCmd.safetyLevel === 'external' || pcCmd.confirmFirst
            ? 'Approval gate active — review the steps below before executing via your local companion bridge.'
            : pcCmd.category === 'draft_stage' || pcCmd.category === 'sheet_doc'
              ? 'Staged as a safe draft for review — nothing was sent or overwritten.'
              : resolvedTarget === 'mobile'
                ? "Mobile browsers can't control desktop OS apps directly — plan ready for your companion bridge."
                : resolvedTarget === 'web'
                  ? "Web Link mode can't control local OS apps directly — plan ready for your companion bridge."
                  : 'Action plan ready — browser preview does not modify your OS or another device.';

        const answerKind =
          pcCmd.category === 'ui_action'
            ? 'Command · UI Plan'
            : pcCmd.category === 'sheet_doc'
              ? 'Command · Sheet Draft'
              : pcCmd.category === 'draft_stage'
                ? 'Command · Draft Stage'
                : pcCmd.category === 'agent_cli'
                  ? 'Command · Agent CLI'
                  : 'PC Worker';

        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: statusLine,
          inputMode: 'command',
          answerKind,
          command: pcCmd,
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }

      // 3. Only ask sign-in for genuine authenticated write/create actions (never public searches)
      const appTask = parseAppTaskIntent(text);
      if (appTask) {
        const isSignedIn = Boolean(connectedApps[appTask.appKey]);
        if (!isSignedIn) {
          recordCommand(text, 'app', `Sign-in requested for ${appTask.appName}`);
          const replyMsg: ChatMessage = {
            id: `a_${Date.now()}`,
            role: 'assistant',
            text: `Sign in to **${appTask.appName}** to continue: "${appTask.task}".`,
            inputMode: 'command',
            answerKind: 'Command · Sign-in',
            command: {
              action: 'signin_prompt',
              title: appTask.appName,
              description: `Sign in to ${appTask.appName} first for this account action.`,
              target: appTask.appUrl,
              url: appTask.appUrl,
              appKey: appTask.appKey,
              signInUrl: appTask.loginUrl,
              pendingTask: appTask.task,
              continuePrompt: appTask.task,
            },
            createdAt: Date.now(),
            fastPath: true,
          };
          setConversations((prev) =>
            prev.map((c) =>
              c.id === convId
                ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
                : c,
            ),
          );
          return;
        }
        launchUrlImmediately(appTask.appUrl);
        recordCommand(text, 'app', `${appTask.appName}: ${appTask.task}`);
        setConversations((prev) =>
          prev.map((c) => (c.id === convId ? {...c, title: nextTitle, updatedAt: Date.now()} : c)),
        );
        await streamAssistantTurn({
          convId,
          historyForRequest: [
            ...activeConversation.messages,
            {
              ...userMsg,
              text: `${appTask.task}\n(Opened ${appTask.appName} — user is signed in.)`,
            },
          ],
        });
        return;
      }
    } else if (text) {
      const attachedCmd = parseDelegatedCommandIntent(text, {
        inputMode: 'command',
        hasAttachment: true,
        conversations,
      });
      if (attachedCmd && attachedCmd.category === 'ui_action') {
        recordCommand(text, 'app', attachedCmd.title);
        if (attachedCmd.receipt) {
          const entry: AuditLogEntry = {
            id: makeId('aud'),
            tool: attachedCmd.receipt.tool,
            target: attachedCmd.receipt.target,
            endpoint: attachedCmd.receipt.endpoint || getEndpointPath(attachedCmd.bridgeEndpoint),
            status: attachedCmd.receipt.status,
            message: attachedCmd.receipt.message,
            timestamp: attachedCmd.receipt.timestamp,
          };
          setAuditLog((prev) => [entry, ...prev].slice(0, 50));
        }
        const replyMsg: ChatMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: attachedCmd.confirmFirst
            ? 'Approval gate active — values will be staged from your attached file without submitting.'
            : 'Guided plan ready for your attached file.',
          inputMode: 'command',
          answerKind: 'Command · UI Plan',
          command: attachedCmd,
          createdAt: Date.now(),
          fastPath: true,
        };
        setConversations((prev) =>
          prev.map((c) =>
            c.id === convId
              ? {...c, title: nextTitle, updatedAt: Date.now(), messages: [...nextMessages, replyMsg]}
              : c,
          ),
        );
        return;
      }
    }

    const isSheetPrompt = /\b(sheet|spreadsheet|excel|table|csv|marks|grades|attendance|budget|ledger)\b/i.test(
      userMsg.text,
    );
    recordCommand(userMsg.text, isSheetPrompt ? 'sheet' : 'chat');

    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? {...c, title: nextTitle, updatedAt: Date.now()} : c)),
    );

    await streamAssistantTurn({
      convId,
      historyForRequest: nextMessages,
      allowTableTools: isSheetPrompt,
    });
  };

  sendMessageRef.current = sendMessage;

  const toggleVoiceInput = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      setVoiceHint(null);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      setVoiceHint('Voice input is not supported in this browser.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = voiceLang;
    rec.interimResults = true;
    rec.continuous = false;

    let finalTranscript = '';

    rec.onresult = (event) => {
      let interim = '';
      let latestFinal = '';
      for (let i = 0; i < event.results.length; i++) {
        const res = event.results[i];
        const part = res?.[0]?.transcript || '';
        if (res?.isFinal) {
          latestFinal += part;
        } else {
          interim += part;
        }
      }
      if (interim) {
        setInput(interim.trim());
      }
      if (latestFinal.trim()) {
        finalTranscript = latestFinal.trim();
        setInput(finalTranscript);
      }
    };

    rec.onerror = (event) => {
      setListening(false);
      if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
        setVoiceHint('Please allow microphone access to use voice commands.');
      } else {
        setVoiceHint(null);
      }
    };

    rec.onend = () => {
      setListening(false);
      setVoiceHint(null);
      if (finalTranscript) {
        const spoken = finalTranscript;
        finalTranscript = '';
        void sendMessageRef.current(spoken);
      }
    };

    recognitionRef.current = rec;
    setVoiceHint('Listening… speak now');
    setListening(true);
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceHint('Could not start microphone.');
    }
  };

  const retryOrRegenerate = async (targetMsgId: string, profileOverride?: ModelProfile) => {
    if (!activeConversation || isLoading) return;
    const idx = activeConversation.messages.findIndex((m) => m.id === targetMsgId);
    if (idx === -1) return;
    const historyUpToUser = activeConversation.messages.slice(0, idx);
    if (historyUpToUser.length === 0) return;

    await streamAssistantTurn({
      convId: activeConversation.id,
      historyForRequest: historyUpToUser,
      profileOverride,
    });
  };

  const askFromBlueprint = (prompt: string) => {
    setActiveTab('assistant');
    closeSidebarOnMobile();
    void sendMessage(prompt);
  };

  const handleSelectBuildMode = (mode: BuildMode) => {
    setBuildMode(mode);
    setModelProfile(mode === 'option-a' ? 'ollama' : 'auto');
  };

  const hasSpeechRecognition =
    typeof window !== 'undefined' &&
    Boolean(
      (window as unknown as {SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown})
        .SpeechRecognition ||
        (window as unknown as {webkitSpeechRecognition?: unknown}).webkitSpeechRecognition,
    );

  const headerTitle =
    activeTab === 'history'
      ? 'History'
      : activeTab === 'modes'
        ? 'Build Modes'
        : activeTab === 'commands'
          ? 'Commands'
          : activeTab === 'roadmap'
            ? 'Roadmap'
            : activeConversation?.title || 'New chat';

  const replayIntro = useCallback(() => {
    setIntroFadingOut(false);
    setShowIntroOverlay(true);
    setIntroPhase('star');
    setBgReveal(0);
    setIntroReplayKey((k) => k + 1);
  }, []);

  const maybeStartOnboarding = useCallback(() => {
    if (autoOnboardingShownRef.current) return;
    if (inviteInfo.isShared || (!onboardingDone && !memoryProfile.name)) {
      autoOnboardingShownRef.current = true;
      setOnboardingInitialStep('name');
      setOnboardingOpen(true);
    }
  }, [inviteInfo.isShared, onboardingDone, memoryProfile.name]);

  const handlePhaseChange = useCallback(
    (phase: GalaxyIntroPhase) => {
      setIntroPhase(phase);
      if (phase === 'settled') {
        setIntroFadingOut(true);
        window.setTimeout(() => {
          setShowIntroOverlay(false);
          maybeStartOnboarding();
        }, 650);
      }
    },
    [maybeStartOnboarding],
  );

  const dismissIntro = useCallback(() => {
    setBgReveal(1);
    setIntroPhase('settled');
    setIntroFadingOut(true);
    setShowIntroOverlay(false);
    maybeStartOnboarding();
  }, [maybeStartOnboarding]);

  const handleToggleApp = useCallback((appKey: string) => {
    setConnectedApps((prev) => ({...prev, [appKey]: !prev[appKey]}));
  }, []);

  const handleSetAllApps = useCallback((connected: boolean) => {
    const next: Record<string, boolean> = {};
    for (const app of CONNECTED_APPS) {
      next[app.key] = connected;
    }
    setConnectedApps(next);
  }, []);

  const handleUpdateReceipt = useCallback((messageId: string, receipt: ExecutionReceipt) => {
    setConversations((prev) =>
      prev.map((conv) => ({
        ...conv,
        messages: conv.messages.map((m) =>
          m.id === messageId && m.command
            ? {...m, command: {...m.command, receipt}}
            : m,
        ),
      })),
    );
    const entry: AuditLogEntry = {
      id: makeId('aud'),
      tool: receipt.tool,
      target: receipt.target,
      endpoint: receipt.endpoint || '/execute',
      status: receipt.status,
      message: receipt.message,
      timestamp: receipt.timestamp,
    };
    setAuditLog((prev) => [entry, ...prev].slice(0, 50));
  }, []);

  const handleRedirectCommand = useCallback((redirectedText: string) => {
    void sendMessageRef.current(redirectedText);
  }, []);

  const handleConfirmAppSignIn = useCallback(
    (appKey: string, appName: string, appUrl?: string, continuePrompt?: string) => {
      setConnectedApps((prev) => ({...prev, [appKey]: true}));
      if (appUrl) {
        launchUrlImmediately(appUrl);
      }
      if (continuePrompt) {
        void sendMessageRef.current(
          `Now that I am signed in to ${appName}, ${continuePrompt}`,
        );
      }
    },
    [],
  );

  const handleCompleteOnboarding = useCallback((newName: string) => {
    if (newName.trim()) {
      setMemoryProfile((prev) => ({...prev, name: newName.trim()}));
    }
    setOnboardingDone(true);
    setOnboardingOpen(false);
    if (typeof window !== 'undefined' && window.location.search.includes('shared=1')) {
      try {
        window.history.replaceState({}, '', window.location.pathname);
      } catch {
        // Ignore history errors
      }
    }
    if (inviteInfo.widgetMode === 'search') {
      window.setTimeout(() => textareaRef.current?.focus(), 100);
    }
  }, [inviteInfo.widgetMode]);

  const handleMarkAppConnected = useCallback((appKey: string) => {
    setConnectedApps((prev) => (prev[appKey] ? prev : {...prev, [appKey]: true}));
  }, []);

  const handleUninstallAndRestore = useCallback(() => {
    try {
      const keys = [
        STORAGE_CHATS_KEY,
        STORAGE_LEGACY_CHATS_KEY,
        STORAGE_MEMORY_PROFILE_KEY,
        STORAGE_LEGACY_MEMORY_PROFILE_KEY,
        STORAGE_HISTORY_KEY,
        STORAGE_CONNECTED_APPS_KEY,
        STORAGE_ONBOARDING_DONE_KEY,
        STORAGE_WIDGET_SETTINGS_KEY,
        STORAGE_PC_WORKER_KEY,
        STORAGE_EXEC_TARGET_KEY,
        STORAGE_AUDIT_LOG_KEY,
      ];
      for (const k of keys) localStorage.removeItem(k);
    } catch {
      // Ignore storage access errors
    }
    const fresh = createEmptyConversation();
    setConversations([fresh]);
    setActiveId(fresh.id);
    setMemoryProfile(EMPTY_PROFILE);
    setCommandHistory([]);
    setConnectedApps({});
    setOnboardingDone(false);
    setWidgetSettings(DEFAULT_WIDGET_SETTINGS);
    setPcWorkerConfig(DEFAULT_PC_WORKER_CONFIG);
    setExecutionTarget('auto');
    setAuditLog([]);
    setOnboardingOpen(false);
  }, []);

  const welcomeHeadline = memoryProfile.name
    ? `Welcome to UV, ${memoryProfile.name}`
    : 'Welcome to UV';

  return (
    <div className="relative flex h-dvh min-h-screen overflow-hidden bg-black text-slate-100">
      {/* Realistic Galaxy of Millions of Stars Background (revealed after the Solar System settles) */}
      <img
        src={galaxyBg}
        alt=""
        aria-hidden="true"
        referrerPolicy="no-referrer"
        style={{opacity: bgReveal}}
        className="animate-galaxy-drift pointer-events-none absolute inset-0 z-0 h-full w-full object-cover object-center brightness-[1.22] contrast-[1.08] transition-opacity duration-700 select-none"
      />
      <div
        aria-hidden="true"
        style={{opacity: bgReveal}}
        className="pointer-events-none absolute inset-0 z-0 bg-gradient-to-b from-black/10 via-black/5 to-black/28 transition-opacity duration-700"
      />

      {/* Small Star -> Blast -> Sun Particles -> Orbiting Solar System -> Welcome to UV */}
      {!skipIntroForWidget && (
        <GalaxyCanvas
          replayKey={introReplayKey}
          onPhaseChange={handlePhaseChange}
          onRevealBg={setBgReveal}
        />
      )}

      {/* Blocking Solar System Intro Overlay with top-right X button */}
      {showIntroOverlay && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Welcome to UV"
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-700 ${
            introFadingOut ? 'pointer-events-none opacity-0' : 'pointer-events-auto opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={dismissIntro}
            aria-label="Close welcome screen"
            title="Close"
            className="uv-btn-icon absolute right-5 top-5 z-10 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white/90 shadow-lg backdrop-blur-md hover:border-white/55 hover:bg-black/80 hover:text-white sm:right-7 sm:top-6"
          >
            <X className="h-4.5 w-4.5" />
          </button>

          {introPhase === 'welcome' && (
            <div className="pointer-events-none select-none px-4">
              <h1 className="font-royal animate-uv-welcome text-4xl font-semibold tracking-[0.08em] text-amber-50 drop-shadow-[0_4px_30px_rgba(251,191,36,0.75)] sm:text-6xl">
                {welcomeHeadline}
              </h1>
            </div>
          )}
        </div>
      )}

      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/40 backdrop-blur-[2px] lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Ultra-Transparent Crystal Glass Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-[264px] shrink-0 flex-col border-r border-white/12 bg-transparent backdrop-blur-[3px] transition-transform duration-200 lg:relative lg:z-10 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:hidden'
        }`}
      >
        <div className="flex h-14 shrink-0 items-center justify-between px-3.5">
          <button
            type="button"
            onClick={() => {
              setActiveTab('assistant');
              replayIntro();
              closeSidebarOnMobile();
            }}
            title="Replay intro"
            className="uv-btn inline-flex items-center gap-2 rounded-lg px-1.5 py-1 text-[16px] font-bold tracking-[0.06em] text-white drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)]"
          >
            <img
              src="/pwa-192x192.png"
              alt="UV logo"
              className="h-6.5 w-6.5 rounded-lg object-cover ring-1 ring-white/15"
            />
            <span>UV</span>
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Collapse sidebar"
            className="uv-btn-icon flex h-8 w-8 items-center justify-center rounded-lg text-slate-200 hover:bg-white/12 hover:text-white"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-2 px-3 pb-3">
          <button
            type="button"
            onClick={newChat}
            className="uv-btn uv-btn-glass flex h-10 w-full items-center gap-2 rounded-xl px-3 text-sm font-medium"
          >
            <Plus className="h-4 w-4" />
            <span>New Chat</span>
          </button>

          <nav aria-label="Workspace" className="space-y-0.5 pt-1">
            {WORKSPACE_NAV.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setActiveTab(item.id);
                    closeSidebarOnMobile();
                  }}
                  className={`uv-btn flex h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-[13px] font-medium ${
                    active
                      ? 'border border-sky-300/30 bg-sky-500/20 text-white'
                      : 'border border-transparent text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          <div className="relative pt-1">
            <Search className="pointer-events-none absolute left-3 top-[calc(50%+2px)] h-3.5 w-3.5 -translate-y-1/2 text-slate-200/75" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search chats…"
              aria-label="Search chats"
              className="h-9 w-full rounded-xl border border-white/12 bg-white/[0.04] pl-8 pr-3 text-xs text-white placeholder-slate-300/65 transition-colors focus:border-sky-400/60 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex-1 space-y-0.5 overflow-y-auto px-2.5">
          <div className="px-2 pb-1.5 pt-1 text-[11px] font-medium text-slate-200/80 drop-shadow">
            Chats
          </div>
          {filteredConversations.length === 0 ? (
            <p className="px-2.5 py-2 text-xs text-slate-200/75">No matching chats.</p>
          ) : (
            filteredConversations.map((conv) => {
              const isActive = activeTab === 'assistant' && conv.id === activeConversation?.id;
              return (
                <div
                  key={conv.id}
                  className={`group flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-[13px] transition-all duration-150 ${
                    isActive
                      ? 'border border-sky-300/35 bg-sky-400/20 text-white shadow-sm'
                      : 'border border-transparent text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.75)] hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveId(conv.id);
                      setActiveTab('assistant');
                      closeSidebarOnMobile();
                    }}
                    className="flex-1 truncate text-left"
                  >
                    {conv.title}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteChat(conv.id)}
                    aria-label="Delete chat"
                    className="uv-btn-icon rounded-md p-1 opacity-70 hover:bg-white/10 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="shrink-0 space-y-1.5 border-t border-white/12 p-3">
          {/* Crisp white Share App button (fresh new-user invite link only) */}
          <button
            type="button"
            onClick={() => {
              setShareOpen(true);
              closeSidebarOnMobile();
            }}
            className="uv-btn uv-btn-primary flex h-10 w-full items-center justify-center gap-2 rounded-xl px-3 text-[13px] font-semibold"
          >
            <Share2 className="h-4 w-4 shrink-0" />
            <span>Share App</span>
          </button>

          <PWAInstallButton variant="sidebar" />

          <button
            type="button"
            onClick={() => {
              setOnboardingInitialStep('permissions');
              setOnboardingOpen(true);
              closeSidebarOnMobile();
            }}
            className="uv-btn flex h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-[13px] font-medium text-slate-100 drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] hover:bg-white/10 hover:text-white"
          >
            <span className="inline-flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-300" />
              Settings
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setMemoryOpen(true);
              closeSidebarOnMobile();
            }}
            className="uv-btn flex h-9 w-full items-center justify-between gap-2 rounded-xl px-2.5 text-[13px] font-medium text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)] hover:bg-white/10"
          >
            <span className="inline-flex items-center gap-2.5">
              <BookOpen className="h-4 w-4 shrink-0 text-sky-300" />
              Memory
            </span>
            {hasSavedMemory && <span className="text-[11px] text-sky-200/90">Saved</span>}
          </button>
        </div>
      </aside>

      {/* Main Column */}
      <div className="relative z-10 flex min-w-0 flex-1 flex-col">
        <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-white/10 bg-black/15 px-3 backdrop-blur-sm sm:px-5">
          <div className="flex min-w-0 items-center gap-2.5">
            {!sidebarOpen && (
              <button
                type="button"
                onClick={() => setSidebarOpen(true)}
                aria-label="Open sidebar"
                className="uv-btn-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-100 hover:bg-white/12 hover:text-white"
              >
                <PanelLeftOpen className="h-4 w-4" />
              </button>
            )}
            <span className="truncate text-sm font-medium text-white drop-shadow">
              {headerTitle}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {activeTab === 'assistant' && activeConversation && activeConversation.messages.length > 0 && (
              <button
                type="button"
                onClick={() => setShareConversationOpen(true)}
                aria-label="Share chat"
                className="uv-btn uv-btn-glass inline-flex h-9 items-center gap-1.5 rounded-xl px-3 text-xs font-medium whitespace-nowrap shrink-0"
              >
                <Share2 className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Share chat</span>
              </button>
            )}

            <div className="relative shrink-0">
              <select
                value={executionTarget}
                onChange={(e) => setExecutionTarget(e.target.value as ExecutionTarget)}
                aria-label="Select target"
                className="uv-btn h-9 max-w-[132px] appearance-none rounded-xl border border-white/15 bg-black/35 pl-3 pr-7 text-xs font-medium text-sky-100 backdrop-blur-md hover:border-white/30 focus:border-sky-400/70 focus:outline-none sm:max-w-none"
              >
                {EXECUTION_TARGETS.map((target) => (
                  <option key={target} value={target} className="bg-[#0b0e14] text-white">
                    {target === 'auto'
                      ? `Auto · ${deviceInfo.isMobile ? 'Mobile' : 'PC'}`
                      : getTargetLabel(target)}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-300" />
            </div>
          </div>
        </header>

        <OfflineIndicator />

        {activeTab === 'assistant' ? (
          <div className="flex min-h-0 flex-1 flex-col">
            <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
              <div className="mx-auto max-w-[780px] space-y-6">
                {activeConversation && activeConversation.messages.length === 0 ? (
                  <div className="flex min-h-[54vh] flex-col items-center justify-center gap-4 text-center">
                    {!memoryProfile.name && (
                      <button
                        type="button"
                        onClick={() => setMemoryOpen(true)}
                        className="uv-btn uv-btn-glass inline-flex min-h-[36px] items-center rounded-full px-4 text-xs font-medium text-sky-100"
                      >
                        Add your name
                      </button>
                    )}
                  </div>
                ) : (
                  activeConversation?.messages.map((msg) => (
                    <MessageItem
                      key={msg.id}
                      message={msg}
                      speakingId={speakingId}
                      onSpeak={speakMessage}
                      onStopSpeak={stopSpeaking}
                      onRegenerate={
                        msg.role === 'assistant' && !msg.error && !msg.streaming && !msg.command
                          ? (id) => void retryOrRegenerate(id)
                          : undefined
                      }
                      onRetry={msg.error ? (id) => void retryOrRegenerate(id) : undefined}
                      onSwitchAuto={
                        msg.errorCode === 503
                          ? () => {
                              setModelProfile('auto');
                              setBuildMode('option-b');
                              void retryOrRegenerate(msg.id, 'auto');
                            }
                          : undefined
                      }
                      pcWorkerConfig={pcWorkerConfig}
                      onUpdateReceipt={handleUpdateReceipt}
                      onConfirmAppSignIn={handleConfirmAppSignIn}
                      onRedirectCommand={handleRedirectCommand}
                      onMarkAppConnected={handleMarkAppConnected}
                    />
                  ))
                )}
                <div ref={bottomRef} />
              </div>
            </main>

            <footer className="shrink-0 px-4 pb-5 pt-2 sm:px-6">
              <div className="mx-auto max-w-[780px] space-y-2">
                {voiceHint && (
                  <p className="text-center text-xs text-sky-200 drop-shadow">{voiceHint}</p>
                )}

                {attachment && (
                  <div className="relative inline-flex items-center gap-2.5 rounded-2xl border border-white/15 bg-black/55 p-2 pr-9 backdrop-blur-xl">
                    <img
                      src={attachment.previewUrl}
                      alt={attachment.name}
                      className="h-11 w-11 rounded-xl object-cover"
                    />
                    <span className="max-w-[180px] truncate text-xs text-slate-200">
                      {attachment.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => setAttachment(null)}
                      aria-label="Remove attachment"
                      className="absolute right-2 top-2 rounded-full p-1 text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handleImageFile(file);
                    e.target.value = '';
                  }}
                />

                <div
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    const file = e.dataTransfer?.files?.[0];
                    if (file && file.type.startsWith('image/')) {
                      e.preventDefault();
                      handleImageFile(file);
                    }
                  }}
                  className="flex items-end gap-1.5 rounded-[26px] border border-white/20 bg-white/[0.07] py-2 pl-2.5 pr-2.5 shadow-2xl backdrop-blur-lg transition-all duration-150 hover:border-white/30 focus-within:border-sky-400/70 focus-within:shadow-[0_0_24px_rgba(14,165,233,0.18)]"
                >
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    title="Attach image or screenshot"
                    aria-label="Attach image"
                    className="uv-btn-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-slate-200 hover:bg-white/12 hover:text-white"
                  >
                    <ImagePlus className="h-[18px] w-[18px]" />
                  </button>

                  <textarea
                    ref={textareaRef}
                    rows={1}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onPaste={handlePaste}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void sendMessage();
                      }
                    }}
                    placeholder={widgetSettings.placeholder || 'Message UV…'}
                    className="max-h-40 flex-1 resize-none bg-transparent py-2 text-[15px] leading-6 text-white placeholder-slate-300/65 focus:outline-none"
                  />

                  {hasSpeechRecognition && (
                    <div className="flex shrink-0 items-center gap-1">
                      <select
                        value={voiceLang}
                        onChange={(e) => setVoiceLang(e.target.value)}
                        aria-label="Voice language"
                        title="Select voice & reply language"
                        className="h-8 max-w-[66px] cursor-pointer rounded-full border border-white/15 bg-white/[0.06] px-2 text-[11px] font-medium text-slate-200 transition-colors hover:border-white/30 focus:border-sky-400/70 focus:outline-none"
                      >
                        {VOICE_LANGUAGES.map((lang) => (
                          <option
                            key={lang.code}
                            value={lang.code}
                            className="bg-[#0b101b] text-white"
                          >
                            {lang.shortLabel}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={toggleVoiceInput}
                        title={listening ? 'Stop listening' : 'Voice input'}
                        aria-label={listening ? 'Stop listening' : 'Voice input'}
                        className={`uv-btn-icon flex h-10 w-10 shrink-0 items-center justify-center rounded-full ${
                          listening
                            ? 'uv-btn-accent text-white shadow-lg shadow-sky-500/40'
                            : 'text-slate-200 hover:bg-white/12 hover:text-white'
                        }`}
                      >
                        {listening ? (
                          <MicOff className="h-[18px] w-[18px]" />
                        ) : (
                          <Mic className="h-[18px] w-[18px]" />
                        )}
                      </button>
                    </div>
                  )}

                  {isLoading ? (
                    <button
                      type="button"
                      onClick={stopGeneration}
                      title="Stop"
                      aria-label="Stop generating"
                      className="uv-btn-icon uv-btn-primary flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
                    >
                      <Square className="h-3.5 w-3.5 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void sendMessage()}
                      disabled={!input.trim() && !attachment}
                      title="Send"
                      aria-label="Send message"
                      className="uv-btn-icon uv-btn-accent flex h-10 w-10 shrink-0 items-center justify-center rounded-full disabled:bg-white/12 disabled:bg-none disabled:text-slate-400 disabled:shadow-none"
                    >
                      <ArrowUp className="h-[18px] w-[18px] stroke-[2.25]" />
                    </button>
                  )}
                </div>
              </div>
            </footer>
          </div>
        ) : (
          <main className="flex-1 overflow-y-auto bg-black/50 pb-10 backdrop-blur-md">
            {activeTab === 'history' && (
              <HistoryView
                entries={commandHistory}
                onRerun={(cmdText) => {
                  setActiveTab('assistant');
                  closeSidebarOnMobile();
                  void sendMessage(cmdText);
                }}
                onDeleteEntry={(id) =>
                  setCommandHistory((prev) => prev.filter((item) => item.id !== id))
                }
                onClearAll={() => setCommandHistory([])}
              />
            )}
            {activeTab === 'modes' && (
              <BuildModesView
                selectedMode={buildMode}
                onSelectMode={handleSelectBuildMode}
                onAskAssistant={askFromBlueprint}
              />
            )}
            {activeTab === 'commands' && <CommandsView onAskAssistant={askFromBlueprint} />}
            {activeTab === 'roadmap' && (
              <RoadmapView
                completedStepIds={completedSteps}
                onToggleStep={toggleStep}
                onAskAssistant={askFromBlueprint}
                onOpenMemory={() => setMemoryOpen(true)}
              />
            )}
          </main>
        )}
      </div>

      {memoryOpen && (
        <MemoryModal
          initialProfile={memoryProfile}
          onSave={setMemoryProfile}
          onClose={() => setMemoryOpen(false)}
        />
      )}

      {shareOpen && (
        <ShareModal
          userName={memoryProfile.name || undefined}
          onClose={() => setShareOpen(false)}
        />
      )}

      {shareConversationOpen && activeConversation && (
        <ShareConversationModal
          conversation={activeConversation}
          onClose={() => setShareConversationOpen(false)}
        />
      )}

      {onboardingOpen && (
        <OnboardingModal
          initialStep={onboardingInitialStep}
          initialName={memoryProfile.name}
          invitedBy={inviteInfo.invitedBy}
          voiceLang={voiceLang}
          connectedApps={connectedApps}
          widgetSettings={widgetSettings}
          pcWorkerConfig={pcWorkerConfig}
          auditLog={auditLog}
          onChangeVoiceLang={setVoiceLang}
          onToggleApp={handleToggleApp}
          onSetAllApps={handleSetAllApps}
          onChangeWidgetSettings={setWidgetSettings}
          onChangePcWorkerConfig={setPcWorkerConfig}
          onComplete={handleCompleteOnboarding}
          onClose={() => setOnboardingOpen(false)}
          onResetAllData={handleUninstallAndRestore}
        />
      )}
    </div>
  );
}
