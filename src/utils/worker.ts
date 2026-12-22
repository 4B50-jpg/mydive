import type {
  BridgeEndpointKey,
  CommandAction,
  Conversation,
  DelegatedStep,
  ExecutionReceipt,
  ExecutionTarget,
  InputMode,
  PcWorkerConfig,
} from '../types/chat';

export const DEFAULT_PC_WORKER_CONFIG: PcWorkerConfig = {
  companionUrl: 'http://127.0.0.1:47821',
  pairingToken: '',
  permissions: {
    files: true,
    apps: true,
    browser: true,
  },
};

export interface BridgeEndpointSpec {
  key: BridgeEndpointKey;
  path: string;
  label: string;
  method: 'GET' | 'POST';
  handles: string;
}

export const BRIDGE_ENDPOINTS: BridgeEndpointSpec[] = [
  {
    key: 'execute',
    path: '/execute',
    label: 'Run task',
    method: 'POST',
    handles: 'UI actions, sheet/doc drafts, file ops, script runs, and agent one-shots',
  },
  {
    key: 'sandbox',
    path: '/sandbox',
    label: 'Sandbox / preview',
    method: 'POST',
    handles: 'Isolated shell commands, agent dry-runs, tests, and safe previews',
  },
  {
    key: 'portal',
    path: '/portal',
    label: 'Portal status',
    method: 'GET',
    handles: 'Local file/localhost sharing status, pairing approval, and revocation',
  },
  {
    key: 'audit',
    path: '/audit',
    label: 'Audit log',
    method: 'GET',
    handles: 'Execution receipts with tool, target path/URL, status, and timestamp',
  },
];

export interface DeviceInfo {
  isMobile: boolean;
  isStandalone: boolean;
  label: string;
}

export function detectClientDevice(): DeviceInfo {
  if (typeof window === 'undefined') {
    return {isMobile: false, isStandalone: false, label: 'PC Desktop'};
  }
  const ua = navigator.userAgent || '';
  const coarse = Boolean(window.matchMedia?.('(pointer: coarse)').matches);
  const mobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
  const isMobile = mobileUa || (coarse && window.innerWidth < 1024);
  const isStandalone =
    Boolean(window.matchMedia?.('(display-mode: standalone)').matches) ||
    (navigator as Navigator & {standalone?: boolean}).standalone === true;

  return {
    isMobile,
    isStandalone,
    label: isMobile
      ? isStandalone
        ? 'Mobile App'
        : 'Mobile Web'
      : isStandalone
        ? 'PC App'
        : 'PC Desktop',
  };
}

export function resolveExecutionTarget(
  selected: ExecutionTarget,
  device: DeviceInfo,
): 'pc' | 'mobile' | 'web' {
  if (selected === 'pc' || selected === 'mobile' || selected === 'web') return selected;
  return device.isMobile ? 'mobile' : 'pc';
}

export function getTargetLabel(target: ExecutionTarget): string {
  switch (target) {
    case 'pc':
      return 'PC Agent';
    case 'mobile':
      return 'Mobile';
    case 'web':
      return 'Web Link';
    default:
      return 'Auto';
  }
}

export function getEndpointPath(key?: BridgeEndpointKey): string {
  const found = BRIDGE_ENDPOINTS.find((e) => e.key === key);
  return found ? found.path : '/execute';
}

function cleanBaseUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, '');
  return /^https?:\/\//i.test(trimmed) ? trimmed : DEFAULT_PC_WORKER_CONFIG.companionUrl;
}

function buildHeaders(token: string): Record<string, string> {
  const headers: Record<string, string> = {'Content-Type': 'application/json'};
  if (token.trim()) {
    headers.Authorization = `Bearer ${token.trim()}`;
  }
  return headers;
}

export async function testPcWorkerConnection(config: PcWorkerConfig): Promise<{
  ok: boolean;
  message: string;
}> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${baseUrl}/health`, {
      method: 'GET',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (res.status === 401 || res.status === 403) {
      return {ok: false, message: 'Companion responded, but the pairing token was rejected.'};
    }
    if (!res.ok) {
      return {ok: false, message: `Companion returned HTTP ${res.status}.`};
    }
    return {ok: true, message: `Connected to PC Worker at ${baseUrl}.`};
  } catch {
    window.clearTimeout(timer);
    return {
      ok: false,
      message: `No PC Worker found at ${baseUrl}. Browser preview cannot control local OS apps or another device.`,
    };
  }
}

export async function fetchBridgeEndpoint(
  endpointKey: 'portal' | 'audit',
  config: PcWorkerConfig,
): Promise<{ok: boolean; message: string; data?: unknown}> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const path = getEndpointPath(endpointKey);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1800);
  try {
    const res = await fetch(`${baseUrl}${path}`, {
      method: 'GET',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return {ok: false, message: `${path} returned HTTP ${res.status}.`};
    }
    const data = await res.json().catch(() => ({}));
    return {ok: true, message: `Loaded live ${path} response from ${baseUrl}.`, data};
  } catch {
    window.clearTimeout(timer);
    return {
      ok: false,
      message: `Bridge offline at ${baseUrl}${path} — showing local browser state only.`,
    };
  }
}

export interface DiscoveredApp {
  key: string;
  name: string;
  installed: boolean;
  allowed: boolean;
  fallback?: string;
}

export async function fetchLocalApps(config: PcWorkerConfig): Promise<{
  ok: boolean;
  os?: string;
  apps: DiscoveredApp[];
  message: string;
}> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`${baseUrl}/apps`, {
      method: 'GET',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return {ok: false, apps: [], message: `/apps returned HTTP ${res.status}.`};
    }
    const data = (await res.json().catch(() => ({}))) as {
      os?: string;
      apps?: DiscoveredApp[];
    };
    const apps = Array.isArray(data.apps) ? data.apps : [];
    const installedCount = apps.filter((a) => a.installed).length;
    return {
      ok: true,
      os: data.os,
      apps,
      message: `Found ${installedCount} installed app${installedCount === 1 ? '' : 's'} out of ${apps.length} supported.`,
    };
  } catch {
    window.clearTimeout(timer);
    return {
      ok: false,
      apps: [],
      message: 'Local companion offline — run python uv_agent.py on your PC to scan installed apps.',
    };
  }
}

export async function saveLocalAppPermissions(
  config: PcWorkerConfig,
  permissions: Record<string, boolean>,
): Promise<{ok: boolean; message: string}> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1500);
  try {
    const res = await fetch(`${baseUrl}/permissions`, {
      method: 'POST',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
      body: JSON.stringify({permissions}),
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return {ok: false, message: `Could not update permissions (HTTP ${res.status}).`};
    }
    return {ok: true, message: 'Saved app permissions to local companion.'};
  } catch {
    window.clearTimeout(timer);
    return {ok: false, message: 'Companion offline — permissions saved locally in browser only.'};
  }
}

export async function uninstallLocalAgent(config: PcWorkerConfig): Promise<{
  ok: boolean;
  message: string;
}> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 1600);
  try {
    const res = await fetch(`${baseUrl}/uninstall`, {
      method: 'POST',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
      body: JSON.stringify({confirm: true}),
    });
    window.clearTimeout(timer);
    if (!res.ok) {
      return {ok: false, message: `Agent uninstall returned HTTP ${res.status}.`};
    }
    return {
      ok: true,
      message: 'Local agent state cleared and stopped. Your PC is restored to its previous state.',
    };
  } catch {
    window.clearTimeout(timer);
    return {
      ok: false,
      message: 'Local agent was not running — cleared all UV browser data.',
    };
  }
}

export async function executePcWorkerTask(
  command: CommandAction,
  config: PcWorkerConfig,
  externalSignal?: AbortSignal,
): Promise<ExecutionReceipt> {
  const baseUrl = cleanBaseUrl(config.companionUrl);
  const endpointKey = command.bridgeEndpoint || 'execute';
  const endpointPath = getEndpointPath(endpointKey);
  const permKey = command.permissionKey || 'apps';

  if (!config.permissions[permKey]) {
    return {
      tool: command.receipt?.tool || `PC Worker (${permKey})`,
      target: command.target,
      endpoint: endpointPath,
      status: 'blocked',
      message: `Blocked — enable "${permKey === 'files' ? 'Files & spreadsheets' : permKey === 'browser' ? 'Browser actions' : 'Apps & scripts'}" in Settings > PC Worker.`,
      timestamp: Date.now(),
    };
  }

  const controller = new AbortController();
  const onExternalAbort = () => controller.abort();
  externalSignal?.addEventListener('abort', onExternalAbort, {once: true});
  const timer = window.setTimeout(() => controller.abort(), 2600);

  try {
    const isGet = endpointKey === 'portal' || endpointKey === 'audit';
    const res = await fetch(`${baseUrl}${endpointPath}`, {
      method: isGet ? 'GET' : 'POST',
      headers: buildHeaders(config.pairingToken),
      signal: controller.signal,
      ...(isGet
        ? {}
        : {
            body: JSON.stringify(
              command.payload || {
                action: command.action,
                target: command.target,
                url: command.url,
                command: command.shellCommand || command.cliCommand,
              },
            ),
          }),
    });
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    const data = (await res.json().catch(() => ({}))) as {message?: string; error?: string};
    if (!res.ok) {
      return {
        tool: command.receipt?.tool || 'PC Worker',
        target: command.target,
        endpoint: endpointPath,
        status: 'error',
        message: data.error || `${endpointPath} returned HTTP ${res.status}.`,
        timestamp: Date.now(),
      };
    }
    return {
      tool: command.receipt?.tool || 'PC Worker',
      target: command.target,
      endpoint: endpointPath,
      status: 'success',
      message: data.message || `Ran ${command.title} via ${endpointPath}.`,
      timestamp: Date.now(),
    };
  } catch {
    window.clearTimeout(timer);
    externalSignal?.removeEventListener('abort', onExternalAbort);
    if (externalSignal?.aborted) {
      return {
        tool: command.receipt?.tool || 'PC Worker',
        target: command.target,
        endpoint: endpointPath,
        status: 'stopped',
        message: 'Stopped by user before completion.',
        timestamp: Date.now(),
      };
    }
    return {
      tool: command.receipt?.tool || 'PC Worker',
      target: command.target,
      endpoint: endpointPath,
      status: 'error',
      message: `PC Worker isn't reachable at ${baseUrl}${endpointPath} right now — nothing was changed on your device.`,
      timestamp: Date.now(),
    };
  }
}

function makeSteps(items: Array<{label: string; detail?: string}>): DelegatedStep[] {
  return items.map((item, idx) => ({
    id: `step_${idx + 1}`,
    label: item.label,
    detail: item.detail,
    status: 'pending',
  }));
}

export interface DelegatedParserContext {
  inputMode?: InputMode;
  hasAttachment?: boolean;
  conversations?: Conversation[];
}

/**
 * Skydive-style delegated work command parser for UV's Command mode.
 * Handles:
 * - Screen/UI actions (dark mode, settings walkthrough, fill form from file, layer mask)
 * - Sheet/doc cleanup & chart staging (clean columns, bar chart, move legend)
 * - Browser/inbox draft staging (draft reply vs. confirm-gated send)
 * - Skydive CLI-inspired agent & workspace commands (chat/-p, agents, sandbox, portal, import, workspace, conversations/messages, keys/secrets, auth/update/completion)
 * - Local PC file/script/spreadsheet automation
 *
 * Returns null for plain math, simple URL/app launches, and normal Q&A.
 */
export function parseDelegatedCommandIntent(
  raw: string,
  context: DelegatedParserContext = {},
): CommandAction | null {
  const original = raw.trim();
  if (!original) return null;
  const lower = original.toLowerCase();

  // 1. Existing local PC filesystem / spreadsheet / script actions
  const legacyPc = parsePcAutomationIntent(original);
  if (legacyPc) return legacyPc;

  // 2. Skydive CLI-inspired agent & workspace commands (always matched explicitly)
  const cliMatch = original.match(
    /^(?:skydive|uv)\s+(chat|agents?|sandbox|portal|import|workspace|conversations?|messages?|keys?|secrets?|auth|update|completion)\b\s*(.*)$/i,
  );
  if (cliMatch?.[1]) {
    return buildCliDelegatedAction(
      cliMatch[1].toLowerCase(),
      (cliMatch[2] || '').trim(),
      original,
      context,
    );
  }

  // Natural-language equivalents for CLI-style agent workflows (primarily in Command mode)
  const isCommandMode = context.inputMode === 'command';
  if (isCommandMode) {
    const agentNl = original.match(
      /^(?:please\s+)?(?:list|inspect|create|show|switch|open|run)\s+(?:an?\s+)?(pr\s+review|debugging|debug|docs?|documentation|tests?|testing)\s+agent\b(.*)$/i,
    );
    if (agentNl?.[1]) {
      return buildCliDelegatedAction(
        'agents',
        `${agentNl[1].trim()} ${(agentNl[2] || '').trim()}`.trim(),
        original,
        context,
      );
    }

    if (/^(?:please\s+)?(?:open|start|run\s+in)\s+(?:an?\s+)?(?:isolated\s+)?sandbox\b/i.test(original)) {
      const rest = original
        .replace(/^(?:please\s+)?(?:open|start|run\s+in)\s+(?:an?\s+)?(?:isolated\s+)?sandbox\s*(?:shell|command|:)?\s*/i, '')
        .trim();
      return buildCliDelegatedAction('sandbox', rest, original, context);
    }

    if (
      /^(?:please\s+)?(?:share|expose|pair)\s+(?:my\s+)?(?:machine|computer|pc|localhost|local\s+files?|local\s+port)\b/i.test(
        original,
      )
    ) {
      return buildCliDelegatedAction('portal', original, original, context);
    }

    if (/^(?:please\s+)?(?:list|switch)\s+(?:active\s+)?workspace\b/i.test(original)) {
      return buildCliDelegatedAction('workspace', original, original, context);
    }
  }

  // 3. Screen / OS System Setting toggle (e.g., "turn on dark mode", "enable night shift")
  const settingToggle = original.match(
    /^(?:please\s+)?(turn\s+on|turn\s+off|enable|disable|toggle)\s+(dark\s+mode|light\s+mode|night\s+shift|do\s+not\s+disturb|focus\s+mode|bluetooth|wi-?fi|airplane\s+mode|screen\s+lock|battery\s+saver|auto[\s-]?brightness)\b(.*)$/i,
  );
  if (settingToggle?.[1] && settingToggle?.[2]) {
    const verb = settingToggle[1].toLowerCase();
    const settingName = settingToggle[2].trim();
    const targetLabel = `${settingToggle[1]} ${settingName}`;
    return {
      action: 'pc_task',
      category: 'ui_action',
      bridgeEndpoint: 'execute',
      safetyLevel: 'destructive',
      safetyReason: 'Modifies an OS system setting — confirm before sending to your local bridge.',
      title: targetLabel.charAt(0).toUpperCase() + targetLabel.slice(1),
      description: `System setting action mapped to your local companion bridge.`,
      target: settingName,
      permissionKey: 'apps',
      confirmFirst: true,
      buttonLabel: 'Approve Setting Change',
      steps: makeSteps([
        {label: 'Inspect active OS appearance/system state', detail: `Target: ${settingName}`},
        {label: 'Stage system preference toggle', detail: `Action: ${verb}`},
        {label: 'Apply after your approval', detail: 'Requires local PC/Mac companion bridge'},
      ]),
      payload: {
        type: 'delegated_ui_action',
        tool: 'ui_automation',
        action: 'toggle_setting',
        setting: settingName,
        mode: verb,
        requiresApproval: true,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'ui_automation',
        target: settingName,
        endpoint: '/execute',
        status: 'pending',
        message: 'Awaiting approval — browser previews cannot change OS system settings.',
        timestamp: Date.now(),
      },
    };
  }

  // 4. Guided "show me where [setting/tool] is" overlay walkthrough
  const showWhereMatch = original.match(
    /^(?:please\s+)?(?:open\s+[^,]+?\s+and\s+)?show\s+(?:me\s+)?where\s+(.+?)\s+(?:is|lives?)(?:\s+in\s+(.+))?[?.!]*$/i,
  );
  if (showWhereMatch?.[1]) {
    const targetItem = showWhereMatch[1].trim();
    const appContext = showWhereMatch[2]?.trim() || 'System Settings / Active App';
    return {
      action: 'pc_task',
      category: 'ui_action',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: 'Read-only guided highlight — no click or setting change happens automatically.',
      title: `Locate ${targetItem}`,
      description: `Guided walkthrough to find "${targetItem}" inside ${appContext}.`,
      target: `${appContext} → ${targetItem}`,
      permissionKey: 'apps',
      confirmFirst: false,
      buttonLabel: 'Start Guided Overlay',
      steps: makeSteps([
        {label: `Focus ${appContext}`},
        {label: `Locate "${targetItem}" control or menu path`},
        {label: 'Highlight on-screen without clicking automatically'},
      ]),
      payload: {
        type: 'delegated_ui_action',
        tool: 'screen_guide',
        action: 'locate_control',
        app: appContext,
        target: targetItem,
        readOnly: true,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'screen_guide',
        target: `${appContext} → ${targetItem}`,
        endpoint: '/execute',
        status: 'pending',
        message: 'Guided plan ready — run on your local companion to draw an overlay.',
        timestamp: Date.now(),
      },
    };
  }

  // 5. Fill form from attached file / PDF
  if (
    /\b(?:fill(?:\s+out)?\s+(?:this\s+|the\s+)?form)\b/i.test(original) &&
    (/\b(?:from|using|with)\b/i.test(original) || context.hasAttachment)
  ) {
    return {
      action: 'pc_task',
      category: 'ui_action',
      bridgeEndpoint: 'execute',
      safetyLevel: 'external',
      safetyReason: 'Stages form fields for your review — never submits automatically.',
      title: 'Fill form from source file',
      description: 'Extracts structured fields and pauses before clicking Submit.',
      target: context.hasAttachment ? 'Attached file → Active form' : 'Referenced PDF/file → Active form',
      permissionKey: 'browser',
      confirmFirst: true,
      buttonLabel: 'Stage Form Values',
      steps: makeSteps([
        {label: 'Read source values from attached file/PDF'},
        {label: 'Map values to visible form inputs'},
        {label: 'Pause for your review before clicking Submit'},
      ]),
      payload: {
        type: 'delegated_ui_action',
        tool: 'form_filler',
        action: 'stage_form_fill',
        hasAttachment: Boolean(context.hasAttachment),
        instruction: original,
        autoSubmit: false,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'form_filler',
        target: 'Active browser/app form',
        endpoint: '/execute',
        status: 'pending',
        message: 'Awaiting approval — values will be staged without submitting.',
        timestamp: Date.now(),
      },
    };
  }

  // 6. Creative / layer mask guided edits
  if (/\b(?:apply|add|show)\b.*\b(?:layer\s+mask|mask\s+tool|magic\s+wand|lasso\s+tool)\b/i.test(original)) {
    const isApply = /\b(?:apply|add)\b/i.test(original);
    return {
      action: 'pc_task',
      category: 'ui_action',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: isApply ? 'Stages non-destructive edit preview before confirming.' : 'Read-only guided locate.',
      title: isApply ? 'Apply layer mask (preview)' : 'Locate layer mask tool',
      description: 'Non-destructive creative step mapped to your local companion.',
      target: 'Active editor canvas',
      permissionKey: 'apps',
      confirmFirst: isApply,
      buttonLabel: isApply ? 'Approve Edit Preview' : 'Highlight Tool',
      steps: makeSteps([
        {label: 'Detect active creative editor window'},
        {label: 'Locate subject / layer mask tool in toolbar'},
        {label: isApply ? 'Preview non-destructive mask before committing' : 'Highlight tool location'},
      ]),
      payload: {
        type: 'delegated_ui_action',
        tool: 'creative_guide',
        action: isApply ? 'stage_layer_mask' : 'locate_layer_mask',
        instruction: original,
        nonDestructive: true,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'creative_guide',
        target: 'Active editor canvas',
        endpoint: '/execute',
        status: 'pending',
        message: 'Ready for local companion — no edits applied yet.',
        timestamp: Date.now(),
      },
    };
  }

  // 7. Spreadsheet & document cleanup ("clean columns", "make bar chart", "move legend")
  const isSheetCleanup =
    /\b(?:clean(?:\s+up)?\s+(?:these\s+|the\s+)?columns?|remove\s+duplicates|normalize\s+columns?|make\s+(?:it\s+)?a?\s*(?:bar|line|pie)\s+chart|move\s+(?:the\s+)?legend|pivot\s+table)\b/i.test(
      original,
    );
  if (isSheetCleanup) {
    return {
      action: 'pc_task',
      category: 'sheet_doc',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: 'Stages cleanup and chart edits in preview mode before overwriting data.',
      title: 'Clean sheet & build chart draft',
      description: 'Prepares column cleanup, chart type, and legend placement for review.',
      target: 'Active spreadsheet / CSV',
      permissionKey: 'files',
      confirmFirst: false,
      buttonLabel: 'Stage Sheet Changes',
      steps: makeSteps([
        {label: 'Inspect column headers, blanks, and duplicates'},
        {label: 'Draft normalized table preview without overwriting source'},
        {label: 'Prepare chart spec (type + legend placement) for review'},
      ]),
      payload: {
        type: 'delegated_sheet_action',
        tool: 'sheet_studio',
        action: 'stage_cleanup_and_chart',
        instruction: original,
        overwriteSource: false,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'sheet_studio',
        target: 'Active spreadsheet / CSV',
        endpoint: '/execute',
        status: 'pending',
        message: 'Draft staged — nothing in your file has been overwritten.',
        timestamp: Date.now(),
      },
    };
  }

  // 8. Browser & inbox staging ("draft reply in mail/chrome" vs external "send email/message")
  const draftMatch = original.match(
    /^(?:please\s+)?(draft|compose|prepare)\s+(?:a\s+)?(?:reply|email|mail|message|dm)(.*)$/i,
  );
  if (draftMatch?.[1]) {
    const rest = (draftMatch[2] || '').trim();
    const targetApp = /\bchrome|gmail\b/i.test(rest)
      ? 'Gmail / Chrome'
      : /\bwhatsapp\b/i.test(rest)
        ? 'WhatsApp'
        : /\bmail|outlook\b/i.test(rest)
          ? 'Mail'
          : 'Active Inbox';
    return {
      action: 'pc_task',
      category: 'draft_stage',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: 'Draft-only stage — UV will never hit Send automatically.',
      title: `Draft reply in ${targetApp}`,
      description: 'Composes your draft in the target inbox and waits for your manual Send.',
      target: targetApp,
      permissionKey: 'browser',
      confirmFirst: false,
      buttonLabel: 'Stage Draft Only',
      steps: makeSteps([
        {label: `Open or focus ${targetApp}`},
        {label: 'Insert drafted reply text into compose box'},
        {label: 'Leave draft unsent so you can review & edit first'},
      ]),
      payload: {
        type: 'delegated_draft_action',
        tool: 'inbox_stager',
        action: 'draft_reply',
        app: targetApp,
        autoSend: false,
        instruction: original,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'inbox_stager',
        target: targetApp,
        endpoint: '/execute',
        status: 'pending',
        message: 'Staged as draft only — nothing has been sent.',
        timestamp: Date.now(),
      },
    };
  }

  const sendMatch = original.match(
    /^(?:please\s+)?send\s+(?:this\s+|the\s+|a\s+|an\s+)?(email|mail|message|reply|dm|whatsapp|sms)(.*)$/i,
  );
  if (sendMatch?.[1] && isCommandMode) {
    const target = `${sendMatch[1]}${sendMatch[2] || ''}`.trim();
    return {
      action: 'pc_task',
      category: 'draft_stage',
      bridgeEndpoint: 'execute',
      safetyLevel: 'external',
      safetyReason: 'External action — confirm carefully before sending any message.',
      title: `Confirm send: ${sendMatch[1]}`,
      description: 'External messages require explicit approval or can be saved as a draft first.',
      target,
      permissionKey: 'browser',
      confirmFirst: true,
      buttonLabel: 'Review Before Sending',
      steps: makeSteps([
        {label: 'Verify recipient, subject, and message body'},
        {label: 'Hold at approval gate (external send)'},
        {label: 'Dispatch only after explicit confirmation'},
      ]),
      payload: {
        type: 'delegated_draft_action',
        tool: 'inbox_stager',
        action: 'send_message_gated',
        target,
        requiresApproval: true,
        instruction: original,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'inbox_stager',
        target,
        endpoint: '/execute',
        status: 'pending',
        message: 'Approval gate active — message has NOT been sent.',
        timestamp: Date.now(),
      },
    };
  }

  // Explicitly detect bare destructive local port/file phrases in Command mode
  if (isCommandMode && /\bexpose\s+(?:local\s+)?port\b/i.test(lower)) {
    return buildCliDelegatedAction('portal', original, original, context);
  }

  return null;
}

function buildCliDelegatedAction(
  subcommand: string,
  args: string,
  original: string,
  context: DelegatedParserContext,
): CommandAction {
  const norm = subcommand.replace(/s$/, ''); // normalize plural (agents->agent, messages->message, etc.)

  if (norm === 'chat') {
    const isOneShot = /\s-p\b|^-\s*p\b/i.test(args) || Boolean(args && !args.startsWith('--tui'));
    const promptPreview = args.replace(/^-p\s*/i, '').trim() || 'Interactive session';
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'execute',
      safetyLevel: 'safe',
      title: isOneShot ? 'One-shot agent run' : 'Interactive agent chat',
      description: isOneShot
        ? `Runs a scripted one-shot prompt via the companion bridge.`
        : 'Opens an interactive TUI agent chat on your local companion.',
      target: promptPreview.slice(0, 64),
      cliCommand: isOneShot ? `skydive chat -p "${promptPreview.replace(/"/g, '\\"')}"` : 'skydive chat',
      permissionKey: 'apps',
      confirmFirst: false,
      buttonLabel: isOneShot ? 'Run One-Shot' : 'Launch Agent Chat',
      steps: makeSteps([
        {label: isOneShot ? 'Send prompt to agent runner' : 'Initialize TUI session'},
        {label: 'Stream output back to receipt log'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_chat',
        subcommand: 'chat',
        oneShot: isOneShot,
        prompt: promptPreview,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_chat',
        target: promptPreview.slice(0, 48),
        endpoint: '/execute',
        status: 'pending',
        message: 'Queued for local companion bridge.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'agent') {
    const profile =
      /pr\s*review/i.test(args)
        ? 'PR Review'
        : /debug/i.test(args)
          ? 'Debugging'
          : /doc/i.test(args)
            ? 'Docs'
            : /test/i.test(args)
              ? 'Tests'
              : args || 'All Profiles';
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'execute',
      safetyLevel: 'safe',
      title: `Agent profile: ${profile}`,
      description: 'Inspects or launches specialized agent profiles (PR review, debugging, docs, tests).',
      target: profile,
      cliCommand: args ? `skydive agents ${args}` : 'skydive agents',
      permissionKey: 'apps',
      confirmFirst: false,
      buttonLabel: 'Inspect / Run Profile',
      steps: makeSteps([
        {label: `Load profile config: ${profile}`},
        {label: 'Verify allowed tools & workspace scope'},
        {label: 'Report agent status to execution receipt'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_agents',
        subcommand: 'agents',
        profile,
        args,
        availableProfiles: ['PR Review', 'Debugging', 'Docs', 'Tests'],
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_agents',
        target: profile,
        endpoint: '/execute',
        status: 'pending',
        message: 'Ready — browser preview shows structured profile plan only.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'sandbox') {
    const cmd = args || 'interactive shell';
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'sandbox',
      safetyLevel: 'review',
      safetyReason: 'Runs inside an isolated sandbox — host files stay untouched.',
      title: `Sandbox: ${cmd.slice(0, 36)}`,
      description: 'Routes command to the isolated companion sandbox endpoint (/sandbox).',
      target: cmd,
      cliCommand: args ? `skydive sandbox -- ${args}` : 'skydive sandbox',
      permissionKey: 'apps',
      confirmFirst: false,
      buttonLabel: 'Run in Sandbox',
      steps: makeSteps([
        {label: 'Allocate isolated sandbox environment'},
        {label: `Execute: ${cmd.slice(0, 48)}`},
        {label: 'Capture stdout/stderr and clean up ephemeral state'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_sandbox',
        subcommand: 'sandbox',
        command: cmd,
        isolated: true,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_sandbox',
        target: cmd.slice(0, 48),
        endpoint: '/sandbox',
        status: 'pending',
        message: 'Mapped to /sandbox — isolated from your host filesystem.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'portal') {
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'portal',
      safetyLevel: 'external',
      safetyReason: 'Exposes local files or localhost ports — explicit approval and revocation required.',
      title: 'Local Machine Portal',
      description: 'Checks or requests a revocable pairing tunnel for local files / localhost.',
      target: args || 'localhost / machine portal',
      cliCommand: args ? `skydive portal ${args}` : 'skydive portal status',
      permissionKey: 'apps',
      confirmFirst: true,
      buttonLabel: 'Approve Portal Check',
      steps: makeSteps([
        {label: 'Check current portal pairing & exposed ports'},
        {label: 'Hold at approval gate before sharing any local port'},
        {label: 'Provide one-step revoke option on companion'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_portal',
        subcommand: 'portal',
        target: args || 'status',
        requiresApproval: true,
        revocable: true,
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_portal',
        target: args || 'localhost',
        endpoint: '/portal',
        status: 'pending',
        message: 'Approval required — no local ports are exposed.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'import') {
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: 'Imports agent instructions/config for review before applying.',
      title: 'Import Agent Setup',
      description: 'Brings existing instructions, tool defs, and config into a UV agent profile.',
      target: args || 'current coding-agent config',
      cliCommand: args ? `skydive import ${args}` : 'skydive import',
      permissionKey: 'files',
      confirmFirst: false,
      buttonLabel: 'Preview Import',
      steps: makeSteps([
        {label: 'Locate existing agent instructions & tool manifest'},
        {label: 'Preview mapped UV config without overwriting'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_import',
        subcommand: 'import',
        source: args || 'auto-detect',
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_import',
        target: args || 'agent config',
        endpoint: '/execute',
        status: 'pending',
        message: 'Ready to preview on local companion.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'workspace') {
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'execute',
      safetyLevel: 'safe',
      title: 'Workspace Switcher',
      description: 'Lists or switches active agent workspaces.',
      target: args || 'active workspace',
      cliCommand: args ? `skydive workspace ${args}` : 'skydive workspace list',
      permissionKey: 'files',
      confirmFirst: false,
      buttonLabel: 'Query Workspaces',
      steps: makeSteps([
        {label: 'Query saved workspace registry'},
        {label: args ? `Switch active workspace to "${args}"` : 'List available workspaces'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: 'skydive_workspace',
        subcommand: 'workspace',
        target: args || 'list',
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: 'skydive_workspace',
        target: args || 'list',
        endpoint: '/execute',
        status: 'pending',
        message: 'Ready for companion bridge.',
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'conversation' || norm === 'message') {
    const convCount = context.conversations?.length ?? 0;
    const msgIdMatch = args.match(/\b([a-zA-Z0-9_-]{6,})\b/);
    let lookupNote = `Found ${convCount} saved local thread${convCount === 1 ? '' : 's'} in UV.`;
    if (norm === 'message' && msgIdMatch && context.conversations) {
      const targetId = msgIdMatch[1];
      let foundText: string | null = null;
      for (const c of context.conversations) {
        const hit = c.messages.find((m) => m.id === targetId || m.id.endsWith(targetId));
        if (hit) {
          foundText = hit.text.slice(0, 120);
          break;
        }
      }
      lookupNote = foundText
        ? `Matched message ${targetId}: "${foundText}"`
        : `No local message matched ID "${targetId}" — companion bridge can query remote threads.`;
    }
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'audit',
      safetyLevel: 'safe',
      title: norm === 'message' ? 'Message Lookup' : 'Conversation Lookup',
      description: 'Inspects saved threads or re-fetches a reply by message ID.',
      target: args || `${convCount} local threads`,
      cliCommand: args ? `skydive ${subcommand} ${args}` : `skydive ${subcommand}`,
      permissionKey: 'apps',
      confirmFirst: false,
      buttonLabel: 'Check Bridge Audit',
      steps: makeSteps([
        {label: lookupNote},
        {label: 'Optionally fetch companion audit records via /audit'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: `skydive_${norm}`,
        subcommand,
        localThreads: convCount,
        query: args || 'list',
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: `skydive_${norm}`,
        target: args || 'local threads',
        endpoint: '/audit',
        status: 'success',
        message: lookupNote,
        timestamp: Date.now(),
      },
    };
  }

  if (norm === 'key' || norm === 'secret') {
    return {
      action: 'pc_task',
      category: 'agent_cli',
      bridgeEndpoint: 'execute',
      safetyLevel: 'destructive',
      safetyReason:
        'Manage scoped secrets only in your local terminal or server environment — never paste secret values into browser chat.',
      title: 'Scoped Keys & Secrets (CLI only)',
      description: 'Emits safe CLI reference commands using variable names only (no secret values stored in UV).',
      target: args || 'agent scope',
      cliCommand: `skydive ${subcommand} list`,
      permissionKey: 'apps',
      confirmFirst: true,
      buttonLabel: 'Copy CLI Command',
      steps: makeSteps([
        {label: 'Run in your local terminal (outside browser preview)'},
        {label: 'Scope environment variable names to the target agent only'},
      ]),
      payload: {
        type: 'agent_cli_action',
        tool: `skydive_${norm}`,
        subcommand,
        scope: args || 'default-agent',
        secretValuesStored: false,
        note: 'UV never collects or stores raw API key values in client UI.',
        requestedAt: new Date().toISOString(),
      },
      receipt: {
        tool: `skydive_${norm}`,
        target: args || 'agent scope',
        endpoint: '/execute',
        status: 'blocked',
        message: 'Terminal-only for security — secret values are never entered or stored in UV chat.',
        timestamp: Date.now(),
      },
    };
  }

  // auth / update / completion
  return {
    action: 'pc_task',
    category: 'agent_cli',
    bridgeEndpoint: 'execute',
    safetyLevel: norm === 'update' ? 'review' : 'safe',
    title: `CLI ${subcommand}`,
    description:
      norm === 'auth'
        ? 'Handles sign-in flow on your local companion CLI.'
        : norm === 'update'
          ? 'Checks for in-place CLI updates on your local machine.'
          : 'Generates shell completion scripts for bash/zsh/powershell.',
    target: args || subcommand,
    cliCommand: args ? `skydive ${subcommand} ${args}` : `skydive ${subcommand}`,
    permissionKey: 'apps',
    confirmFirst: norm === 'auth',
    buttonLabel: 'Run via Companion',
    steps: makeSteps([
      {label: `Send "${original}" to local companion`},
      {label: 'Capture CLI status inside execution receipt'},
    ]),
    payload: {
      type: 'agent_cli_action',
      tool: `skydive_${norm}`,
      subcommand,
      args,
      requestedAt: new Date().toISOString(),
    },
    receipt: {
      tool: `skydive_${norm}`,
      target: args || subcommand,
      endpoint: '/execute',
      status: 'pending',
      message: 'Ready to run in your local terminal or companion bridge.',
      timestamp: Date.now(),
    },
  };
}

/**
 * Detects local PC / file / script / spreadsheet automation commands
 * so UV returns a structured JSON action payload + honest 1-line status
 * instead of pretending the browser edited a local disk.
 */
export function parsePcAutomationIntent(raw: string): CommandAction | null {
  const original = raw.trim();
  if (!original) return null;
  const lower = original.toLowerCase();

  // Only match explicit local/file/script/automation commands (never plain Q&A or public URL searches)
  const fileMatch = original.match(
    /^(?:please\s+)?(organize|sort|clean(?:\s+up)?|rename|move|copy|backup|zip|archive|delete|remove|wipe)\s+(?:my\s+|the\s+)?(.+)$/i,
  );
  if (fileMatch?.[1] && fileMatch?.[2]) {
    const verb = fileMatch[1].toLowerCase().replace(/\s+/g, '_');
    const targetPhrase = fileMatch[2].trim();
    const isFileOrDiskTarget =
      /\b(files?|folders?|downloads?|desktop|documents?|pictures?|videos?|photos?|directory|dir|disk|drive|pdf|pdfs|images?|screenshots?)\b/i.test(
        targetPhrase,
      ) || /^[a-zA-Z]:[\\/]|^~[\\/]|^\//.test(targetPhrase);

    if (isFileOrDiskTarget) {
      const destructive = /^(delete|remove|wipe)$/.test(verb);
      const payload = {
        type: 'pc_worker_action',
        tool: 'filesystem',
        action: verb,
        target: targetPhrase,
        destructive,
        requestedAt: new Date().toISOString(),
      };
      return {
        action: 'pc_task',
        category: 'filesystem',
        bridgeEndpoint: 'execute',
        safetyLevel: destructive ? 'destructive' : 'review',
        safetyReason: destructive
          ? 'Deleting local files cannot be undone — confirm before sending to PC Worker.'
          : 'Needs local PC Worker permission to organize or move files.',
        title: `${fileMatch[1]} ${targetPhrase}`,
        description: destructive
          ? 'Destructive local file action — confirm before sending to PC Worker.'
          : 'Needs the local PC Worker to touch files on your disk.',
        target: targetPhrase,
        permissionKey: 'files',
        confirmFirst: destructive,
        steps: makeSteps([
          {label: `Scan target path: ${targetPhrase}`},
          {label: destructive ? 'Hold at deletion approval gate' : `Stage ${verb.replace(/_/g, ' ')} plan`},
          {label: 'Record result in execution receipt'},
        ]),
        payload,
        buttonLabel: destructive ? 'Confirm & Send' : 'Run on PC Worker',
        receipt: {
          tool: 'filesystem',
          target: targetPhrase,
          endpoint: '/execute',
          status: 'pending',
          message: 'Ready for PC Worker — nothing changed locally yet.',
          timestamp: Date.now(),
        },
      };
    }
  }

  // Update / edit local spreadsheet or Excel file
  const sheetMatch = original.match(
    /^(?:please\s+)?(update|edit|modify|append\s+to|write\s+to)\s+(?:my\s+|the\s+)?(.*(?:\.(?:xlsx|xls|csv|ods)\b|\b(?:excel|spreadsheet|sheet)\b).*)$/i,
  );
  if (sheetMatch?.[1] && sheetMatch?.[2]) {
    const targetPhrase = sheetMatch[2].trim();
    const payload = {
      type: 'pc_worker_action',
      tool: 'spreadsheet_worker',
      action: 'update_sheet',
      target: targetPhrase,
      instruction: original,
      requestedAt: new Date().toISOString(),
    };
    return {
      action: 'pc_task',
      category: 'sheet_doc',
      bridgeEndpoint: 'execute',
      safetyLevel: 'review',
      safetyReason: 'Creates a staged edit plan before modifying your file on disk.',
      title: `Update ${targetPhrase.slice(0, 40)}`,
      description: 'Editing an existing file on disk needs the local PC Worker.',
      target: targetPhrase,
      permissionKey: 'files',
      confirmFirst: false,
      steps: makeSteps([
        {label: `Locate spreadsheet: ${targetPhrase.slice(0, 44)}`},
        {label: 'Stage requested cell/column edits'},
        {label: 'Write changes via PC Worker & record receipt'},
      ]),
      payload,
      buttonLabel: 'Run on PC Worker',
      receipt: {
        tool: 'spreadsheet_worker',
        target: targetPhrase,
        endpoint: '/execute',
        status: 'pending',
        message: 'Waiting for PC Worker — the browser cannot edit local spreadsheets directly.',
        timestamp: Date.now(),
      },
    };
  }

  // Run local script / automation command
  const scriptMatch = original.match(
    /^(?:please\s+)?(?:run|execute)\s+(?:the\s+|my\s+)?(?:local\s+)?(script|python|node|powershell|bash|bat|cmd|automation)\s*(.*)$/i,
  );
  if (scriptMatch?.[1]) {
    const runner = scriptMatch[1].toLowerCase();
    const arg = (scriptMatch[2] || '').trim() || lower;
    const destructive = /\b(rm\s+-rf|del\s+\/|format|rmdir|shutdown|reboot)\b/i.test(arg);
    const payload = {
      type: 'pc_worker_action',
      tool: 'script_runner',
      action: 'run_script',
      runner,
      target: arg,
      destructive,
      requestedAt: new Date().toISOString(),
    };
    return {
      action: 'pc_task',
      category: 'script',
      bridgeEndpoint: destructive ? 'execute' : 'sandbox',
      safetyLevel: destructive ? 'destructive' : 'review',
      safetyReason: destructive
        ? 'Potentially destructive script — confirm before sending to PC Worker.'
        : 'Runs safely via /sandbox on your local companion bridge.',
      title: `Run ${runner}: ${arg.slice(0, 32)}`,
      description: destructive
        ? 'Potentially destructive script — confirm before sending to PC Worker.'
        : 'Runs via your local PC Worker companion bridge.',
      target: arg,
      permissionKey: 'apps',
      confirmFirst: destructive,
      steps: makeSteps([
        {label: `Prepare ${runner} runtime`},
        {label: `Validate command: ${arg.slice(0, 44)}`},
        {label: destructive ? 'Hold at approval gate before running' : 'Execute inside /sandbox'},
      ]),
      payload,
      buttonLabel: destructive ? 'Confirm & Run' : 'Run in Sandbox',
      receipt: {
        tool: 'script_runner',
        target: arg,
        endpoint: destructive ? '/execute' : '/sandbox',
        status: 'pending',
        message: 'Ready for PC Worker — browser cannot run local scripts directly.',
        timestamp: Date.now(),
      },
    };
  }

  return null;
}
