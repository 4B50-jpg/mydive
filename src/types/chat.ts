export interface SourceLink {
  url: string;
  title?: string;
}

export interface AttachedImage {
  mimeType: string;
  data: string;
  previewUrl: string;
  name: string;
}

export interface CommandQuickLink {
  label: string;
  url: string;
}

export type BridgeEndpointKey = 'execute' | 'sandbox' | 'portal' | 'audit';

export type SafetyLevel = 'safe' | 'review' | 'destructive' | 'external';

export type DelegatedCategory =
  | 'ui_action'
  | 'sheet_doc'
  | 'draft_stage'
  | 'agent_cli'
  | 'filesystem'
  | 'script';

export interface DelegatedStep {
  id: string;
  label: string;
  detail?: string;
  status: 'pending' | 'running' | 'done' | 'skipped' | 'stopped';
}

export interface CommandAction {
  action:
    | 'open_url'
    | 'search_youtube'
    | 'search_google'
    | 'open_app'
    | 'open_file'
    | 'type_text'
    | 'take_screenshot'
    | 'system_power'
    | 'timer'
    | 'app_picker'
    | 'signin_prompt'
    | 'pc_task'
    | 'send_message';
  title: string;
  description: string;
  target: string;
  url?: string;
  nativeUrl?: string;
  buttonLabel?: string;
  quickLinks?: CommandQuickLink[];
  shellCommand?: string;
  cliCommand?: string;
  timerSeconds?: number;
  confirmFirst?: boolean;
  safetyLevel?: SafetyLevel;
  safetyReason?: string;
  category?: DelegatedCategory;
  bridgeEndpoint?: BridgeEndpointKey;
  steps?: DelegatedStep[];
  correctedFrom?: string;
  appKey?: string;
  signInUrl?: string;
  pendingTask?: string;
  continuePrompt?: string;
  payload?: Record<string, unknown>;
  permissionKey?: 'files' | 'apps' | 'browser';
  receipt?: ExecutionReceipt;
}

export interface ExecutionReceipt {
  tool: string;
  target: string;
  endpoint?: string;
  status: 'success' | 'error' | 'pending' | 'blocked' | 'stopped';
  message: string;
  timestamp: number;
}

export interface AuditLogEntry {
  id: string;
  tool: string;
  target: string;
  endpoint: string;
  status: ExecutionReceipt['status'];
  message: string;
  timestamp: number;
}

export type ExecutionTarget = 'auto' | 'pc' | 'mobile' | 'web';

export interface PcWorkerConfig {
  companionUrl: string;
  pairingToken: string;
  permissions: {
    files: boolean;
    apps: boolean;
    browser: boolean;
  };
}

export type InputMode = 'ask' | 'command';

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  thought?: string;
  fallbackNote?: string;
  routeLabel?: string;
  inputMode?: InputMode;
  answerKind?: string;
  studioRedirect?: 'image' | 'video';
  studioPrompt?: string;
  command?: CommandAction;
  createdAt: number;
  image?: {
    mimeType: string;
    data: string;
    name?: string;
  };
  sources?: SourceLink[];
  error?: boolean;
  errorCode?: number;
  streaming?: boolean;
  fastPath?: boolean;
  allowTableTools?: boolean;
}

export interface ImagePromptResult {
  enhancedPrompt: string;
  negativePrompt: string;
  palette: string[];
  lighting: string;
  camera: string;
  headline?: string;
}

export interface ImageStudioDraft extends ImagePromptResult {
  id: string;
  rawPrompt: string;
  style: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3';
  createdAt: number;
}

export interface VideoScene {
  index: number;
  title: string;
  startSec: number;
  endSec: number;
  narration: string;
  visualPrompt: string;
  camera: string;
}

export interface VideoPlan {
  id: string;
  prompt: string;
  title: string;
  logline: string;
  totalDurationSec: number;
  scenes: VideoScene[];
  createdAt: number;
}

export interface Conversation {
  id: string;
  title: string;
  updatedAt: number;
  messages: ChatMessage[];
}

export interface CommandLogEntry {
  id: string;
  text: string;
  category: 'app' | 'search' | 'timer' | 'sheet' | 'chat';
  detail?: string;
  timestamp: number;
}

export type AppTab = 'assistant' | 'image' | 'video' | 'history' | 'modes' | 'commands' | 'roadmap';
export type BuildMode = 'option-b' | 'option-a';
export type ModelProfile = 'auto' | 'fast' | 'web' | 'deep' | 'openai' | 'ollama';
export type CommandLevel = 'all' | '1' | '2' | '3';

export interface MemoryProfile {
  name: string;
  projectPaths: string;
  favoriteApps: string;
  notes: string;
}

export interface VoiceLanguageOption {
  code: string;
  label: string;
  shortLabel: string;
}

export interface ConnectedAppConfig {
  key: string;
  name: string;
  url: string;
  loginUrl: string;
}

export interface WidgetSettings {
  placeholder: string;
  accent: 'sky' | 'white' | 'emerald';
  defaultMode: 'ask' | 'voice';
  compact: boolean;
}

