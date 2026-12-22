import React, {useMemo, useState} from 'react';
import {
  ArrowRight,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  Laptop,
  Mic,
  Search,
  ShieldCheck,
  Smartphone,
  X,
} from 'lucide-react';
import type {AuditLogEntry, PcWorkerConfig, WidgetSettings} from '../types/chat';
import {CONNECTED_APPS, VOICE_LANGUAGES, launchUrlImmediately} from '../utils/commands';
import {
  BRIDGE_ENDPOINTS,
  fetchBridgeEndpoint,
  fetchLocalApps,
  saveLocalAppPermissions,
  testPcWorkerConnection,
  uninstallLocalAgent,
  type DiscoveredApp,
} from '../utils/worker';
import {PWAInstallButton} from './PWAInstallButton';

export type SetupStep = 'name' | 'permissions' | 'pc' | 'widget';

interface OnboardingModalProps {
  initialStep?: SetupStep;
  initialName: string;
  invitedBy?: string | null;
  voiceLang: string;
  connectedApps: Record<string, boolean>;
  widgetSettings: WidgetSettings;
  pcWorkerConfig: PcWorkerConfig;
  auditLog?: AuditLogEntry[];
  onChangeVoiceLang: (code: string) => void;
  onToggleApp: (appKey: string) => void;
  onSetAllApps: (connected: boolean) => void;
  onChangeWidgetSettings: (next: WidgetSettings) => void;
  onChangePcWorkerConfig: (next: PcWorkerConfig) => void;
  onComplete: (name: string) => void;
  onClose?: () => void;
  onResetAllData?: () => void;
}

const ACCENT_STYLES: Record<
  WidgetSettings['accent'],
  {label: string; ring: string; btn: string; dot: string}
> = {
  sky: {
    label: 'Sky',
    ring: 'border-sky-400/50 shadow-[0_0_24px_rgba(14,165,233,0.18)]',
    btn: 'bg-sky-500 text-white',
    dot: 'bg-sky-400',
  },
  white: {
    label: 'Ice',
    ring: 'border-white/40 shadow-[0_0_20px_rgba(255,255,255,0.14)]',
    btn: 'bg-white text-slate-950',
    dot: 'bg-white',
  },
  emerald: {
    label: 'Mint',
    ring: 'border-emerald-400/50 shadow-[0_0_24px_rgba(52,211,153,0.18)]',
    btn: 'bg-emerald-400 text-slate-950',
    dot: 'bg-emerald-400',
  },
};

export const OnboardingModal: React.FC<OnboardingModalProps> = ({
  initialStep = 'name',
  initialName,
  invitedBy,
  voiceLang,
  connectedApps,
  widgetSettings,
  pcWorkerConfig,
  auditLog = [],
  onChangeVoiceLang,
  onToggleApp,
  onSetAllApps,
  onChangeWidgetSettings,
  onChangePcWorkerConfig,
  onComplete,
  onClose,
  onResetAllData,
}) => {
  const [step, setStep] = useState<SetupStep>(initialStep);
  const [name, setName] = useState(initialName);
  const [micState, setMicState] = useState<'idle' | 'granted' | 'denied' | 'unsupported'>('idle');
  const [copiedWidgetUrl, setCopiedWidgetUrl] = useState(false);
  const [testingPc, setTestingPc] = useState(false);
  const [pcTestResult, setPcTestResult] = useState<{ok: boolean; message: string} | null>(null);
  const [checkingEndpoint, setCheckingEndpoint] = useState<'portal' | 'audit' | null>(null);
  const [endpointNote, setEndpointNote] = useState<string | null>(null);
  const [scanningApps, setScanningApps] = useState(false);
  const [discoveredApps, setDiscoveredApps] = useState<DiscoveredApp[]>([]);
  const [appsNote, setAppsNote] = useState<string | null>(null);
  const [uninstallArmed, setUninstallArmed] = useState(false);
  const [uninstalling, setUninstalling] = useState(false);
  const [uninstallNote, setUninstallNote] = useState<string | null>(null);

  const selectedAppsCount = useMemo(
    () => CONNECTED_APPS.filter((a) => Boolean(connectedApps[a.key])).length,
    [connectedApps],
  );
  const allAppsSelected = selectedAppsCount === CONNECTED_APPS.length;

  const allPcPermsSelected =
    pcWorkerConfig.permissions.files &&
    pcWorkerConfig.permissions.apps &&
    pcWorkerConfig.permissions.browser;

  const widgetUrl = useMemo(() => {
    if (typeof window === 'undefined') return '';
    const url = new URL(window.location.origin + window.location.pathname);
    url.searchParams.set('widget', widgetSettings.defaultMode === 'voice' ? 'voice' : 'search');
    return url.toString();
  }, [widgetSettings.defaultMode]);

  const requestMicrophone = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setMicState('unsupported');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({audio: true});
      stream.getTracks().forEach((t) => t.stop());
      setMicState('granted');
    } catch {
      setMicState('denied');
    }
  };

  const handleCopyWidgetUrl = async () => {
    if (!widgetUrl) return;
    try {
      await navigator.clipboard.writeText(widgetUrl);
      setCopiedWidgetUrl(true);
      setTimeout(() => setCopiedWidgetUrl(false), 1800);
    } catch {
      setCopiedWidgetUrl(false);
    }
  };

  const handleTestPcWorker = async () => {
    setTestingPc(true);
    setPcTestResult(null);
    const res = await testPcWorkerConnection(pcWorkerConfig);
    setPcTestResult(res);
    setTestingPc(false);
  };

  const handleCheckEndpoint = async (key: 'portal' | 'audit') => {
    setCheckingEndpoint(key);
    setEndpointNote(null);
    const res = await fetchBridgeEndpoint(key, pcWorkerConfig);
    setEndpointNote(res.message);
    setCheckingEndpoint(null);
  };

  const handleScanApps = async () => {
    setScanningApps(true);
    setAppsNote(null);
    const res = await fetchLocalApps(pcWorkerConfig);
    setDiscoveredApps(res.apps);
    setAppsNote(res.message);
    setScanningApps(false);
  };

  const handleToggleDiscoveredApp = async (key: string) => {
    const updated = discoveredApps.map((a) =>
      a.key === key ? {...a, allowed: !a.allowed} : a,
    );
    setDiscoveredApps(updated);
    const map: Record<string, boolean> = {};
    for (const app of updated) map[app.key] = app.allowed;
    const res = await saveLocalAppPermissions(pcWorkerConfig, map);
    setAppsNote(res.message);
  };

  const handleSetAllDiscoveredApps = async (allowed: boolean) => {
    const updated = discoveredApps.map((a) => ({...a, allowed}));
    setDiscoveredApps(updated);
    const map: Record<string, boolean> = {};
    for (const app of updated) map[app.key] = allowed;
    const res = await saveLocalAppPermissions(pcWorkerConfig, map);
    setAppsNote(res.message);
  };

  const handleUninstallRestore = async () => {
    if (!uninstallArmed) {
      setUninstallArmed(true);
      return;
    }
    setUninstalling(true);
    const res = await uninstallLocalAgent(pcWorkerConfig);
    setUninstallNote(res.message);
    setUninstalling(false);
    setUninstallArmed(false);
    if (onResetAllData) {
      window.setTimeout(() => onResetAllData(), 500);
    }
  };

  const accentStyle = ACCENT_STYLES[widgetSettings.accent];

  const handleNameNext = (e: React.FormEvent) => {
    e.preventDefault();
    setStep('permissions');
  };

  const handleDismiss = () => {
    if (onClose) {
      onClose();
      return;
    }
    onComplete(name.trim());
  };

  return (
    <div
      className="animate-uv-fade fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-label="Welcome to UV"
    >
      <div className="animate-uv-modal max-h-[90vh] w-full max-w-lg space-y-5 overflow-y-auto rounded-3xl border border-white/15 bg-[#0b101b]/95 p-6 text-slate-100 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            {invitedBy && step === 'name' && (
              <p className="text-xs font-medium text-sky-300">Invited by {invitedBy}</p>
            )}
            <h2 className="text-xl font-semibold tracking-tight text-white">
              {step === 'name'
                ? 'Welcome to UV'
                : step === 'permissions'
                  ? 'Permissions & Sign-In'
                  : step === 'pc'
                    ? 'PC Worker'
                    : 'App & Search Widget'}
            </h2>
          </div>

          <button
            type="button"
            onClick={handleDismiss}
            aria-label="Close"
            className="uv-btn-icon flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/12 bg-white/[0.05] text-slate-300 hover:border-white/30 hover:bg-white/15 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean segmented step switcher */}
        <div className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/10 bg-white/[0.04] p-1">
          {(
            [
              {id: 'name', label: 'Profile'},
              {id: 'permissions', label: 'Permissions'},
              {id: 'pc', label: 'PC Worker'},
              {id: 'widget', label: 'Widget'},
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStep(tab.id)}
              className={`uv-btn flex-1 rounded-lg px-2.5 py-2 text-xs font-medium whitespace-nowrap ${
                step === tab.id
                  ? 'bg-white text-slate-950 shadow-sm'
                  : 'text-slate-300 hover:bg-white/[0.08] hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {step === 'name' && (
          <form onSubmit={handleNameNext} className="space-y-4">
            <div className="space-y-1.5">
              <label htmlFor="uv-onboard-name" className="block text-xs font-medium text-slate-300">
                Your Name
              </label>
              <input
                id="uv-onboard-name"
                type="text"
                autoFocus
                maxLength={32}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
                className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-4 text-sm text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="uv-onboard-lang"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-300"
              >
                <Globe className="h-3.5 w-3.5 text-sky-300" />
                Language
              </label>
              <select
                id="uv-onboard-lang"
                value={voiceLang}
                onChange={(e) => onChangeVoiceLang(e.target.value)}
                className="h-11 w-full rounded-xl border border-white/15 bg-white/[0.05] px-3.5 text-sm text-white transition-colors focus:border-sky-400/70 focus:outline-none"
              >
                {VOICE_LANGUAGES.map((lang) => (
                  <option key={lang.code} value={lang.code} className="bg-[#0b101b] text-white">
                    {lang.label}
                  </option>
                ))}
              </select>
            </div>

            <button
              type="submit"
              className="uv-btn uv-btn-primary inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
            >
              Continue
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        )}

        {step === 'permissions' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-sky-500/20 text-sky-300">
                  <Mic className="h-4 w-4" />
                </div>
                <div className="text-sm font-medium text-white">Microphone Access</div>
              </div>
              <button
                type="button"
                onClick={() => void requestMicrophone()}
                className={`uv-btn inline-flex min-h-[38px] shrink-0 items-center gap-1.5 rounded-xl px-4 text-xs font-semibold ${
                  micState === 'granted'
                    ? 'border border-emerald-400/40 bg-emerald-500/20 text-emerald-200'
                    : 'uv-btn-accent'
                }`}
              >
                {micState === 'granted' ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    Allowed
                  </>
                ) : micState === 'denied' ? (
                  'Try Again'
                ) : (
                  'Allow Mic'
                )}
              </button>
            </div>
            {micState === 'denied' && (
              <p className="-mt-2 px-1 text-[11px] text-amber-300">
                Enable microphone in browser site settings.
              </p>
            )}

            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-sky-300" />
                  <span className="text-xs font-semibold text-white">Sign-In Apps</span>
                  <span className="text-xs text-slate-400 tabular-nums">
                    {selectedAppsCount} / {CONNECTED_APPS.length}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => onSetAllApps(!allAppsSelected)}
                  className={`uv-btn inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-3 text-xs font-semibold ${
                    allAppsSelected
                      ? 'border-white/25 bg-white/10 text-white hover:bg-white/20'
                      : 'border-sky-400/40 bg-sky-500/20 text-sky-100 hover:bg-sky-500/35'
                  }`}
                >
                  <Check className="h-3.5 w-3.5" />
                  {allAppsSelected ? 'Clear All' : 'Select All'}
                </button>
              </div>

              <div className="grid max-h-[220px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {CONNECTED_APPS.map((app) => {
                  const isConnected = Boolean(connectedApps[app.key]);
                  return (
                    <div
                      key={app.key}
                      className={`uv-btn flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-xs ${
                        isConnected
                          ? 'border-sky-400/50 bg-sky-500/18 text-white shadow-[0_0_0_1px_rgba(56,189,248,0.18)]'
                          : 'border-white/12 bg-white/[0.03] text-slate-200 hover:border-white/25 hover:bg-white/[0.07]'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onToggleApp(app.key)}
                        className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                      >
                        <span
                          className={`flex h-4 w-4 shrink-0 items-center justify-center rounded border transition-colors ${
                            isConnected
                              ? 'border-sky-300 bg-sky-400 text-slate-950'
                              : 'border-white/30 bg-transparent'
                          }`}
                        >
                          {isConnected && <Check className="h-3 w-3 stroke-[3]" />}
                        </span>
                        <span className="truncate font-medium">{app.name}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => launchUrlImmediately(app.loginUrl)}
                        title={`Sign in to ${app.name}`}
                        aria-label={`Open ${app.name} sign-in`}
                        className="uv-btn-icon shrink-0 rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep('name')}
                className="uv-btn uv-btn-glass min-h-[44px] rounded-xl px-4 text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep('pc')}
                className="uv-btn uv-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 'pc' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Laptop className="h-4 w-4 text-sky-300" />
                Local Companion
              </div>

              <div className="space-y-1.5">
                <label htmlFor="uv-pc-url" className="block text-xs text-slate-400">
                  Bridge URL
                </label>
                <input
                  id="uv-pc-url"
                  type="url"
                  value={pcWorkerConfig.companionUrl}
                  onChange={(e) => {
                    setPcTestResult(null);
                    onChangePcWorkerConfig({...pcWorkerConfig, companionUrl: e.target.value});
                  }}
                  placeholder="http://127.0.0.1:47821"
                  className="h-10 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 font-mono text-xs text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="uv-pc-token" className="block text-xs text-slate-400">
                  Pairing Token
                </label>
                <input
                  id="uv-pc-token"
                  type="password"
                  value={pcWorkerConfig.pairingToken}
                  onChange={(e) => {
                    setPcTestResult(null);
                    onChangePcWorkerConfig({...pcWorkerConfig, pairingToken: e.target.value});
                  }}
                  placeholder="Optional token"
                  className="h-10 w-full rounded-xl border border-white/12 bg-black/45 px-3.5 font-mono text-xs text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTestPcWorker()}
                  disabled={testingPc}
                  className="uv-btn uv-btn-glass inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl border-sky-400/35 bg-sky-500/15 px-4 text-xs font-semibold text-sky-100 disabled:opacity-60"
                >
                  {testingPc ? 'Checking…' : 'Test Connection'}
                </button>
                <a
                  href="/api/agent/download"
                  download="uv_agent.py"
                  className="uv-btn uv-btn-primary inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-xl px-3.5 text-xs font-semibold"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download uv_agent.py
                </a>
              </div>

              <p className="text-[11px] leading-relaxed text-slate-400">
                Run locally: <code className="font-mono text-sky-200">python uv_agent.py</code> (listens on{' '}
                <code className="font-mono text-sky-200">127.0.0.1:47821</code>, strict app allowlist, 420 ms fallback to web).
              </p>

              {pcTestResult && (
                <p
                  className={`text-xs leading-relaxed ${
                    pcTestResult.ok ? 'text-emerald-300' : 'text-amber-200'
                  }`}
                >
                  {pcTestResult.message}
                </p>
              )}
            </div>

            <div className="space-y-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Action Permissions</div>
                <button
                  type="button"
                  onClick={() =>
                    onChangePcWorkerConfig({
                      ...pcWorkerConfig,
                      permissions: {
                        files: !allPcPermsSelected,
                        apps: !allPcPermsSelected,
                        browser: !allPcPermsSelected,
                      },
                    })
                  }
                  className="uv-btn rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:bg-white/15"
                >
                  {allPcPermsSelected ? 'Clear All' : 'Select All'}
                </button>
              </div>
              {(
                [
                  {key: 'files', label: 'Files & spreadsheets'},
                  {key: 'apps', label: 'Apps & scripts'},
                  {key: 'browser', label: 'Browser actions'},
                ] as const
              ).map((item) => {
                const enabled = pcWorkerConfig.permissions[item.key];
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() =>
                      onChangePcWorkerConfig({
                        ...pcWorkerConfig,
                        permissions: {
                          ...pcWorkerConfig.permissions,
                          [item.key]: !enabled,
                        },
                      })
                    }
                    className="uv-btn flex w-full items-center justify-between gap-3 rounded-xl border border-white/10 bg-black/30 px-3.5 py-2.5 text-left hover:border-white/25 hover:bg-white/[0.06]"
                  >
                    <span className="text-xs font-medium text-white">{item.label}</span>
                    <span
                      className={`flex h-5 w-9 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                        enabled ? 'bg-sky-500 justify-end' : 'bg-white/20 justify-start'
                      }`}
                    >
                      <span className="h-4 w-4 rounded-full bg-white shadow transition-transform" />
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Companion Bridge Mapping */}
            <div className="space-y-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Companion Bridge Mapping</div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={checkingEndpoint !== null}
                    onClick={() => void handleCheckEndpoint('portal')}
                    className="uv-btn rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-white/15 disabled:opacity-50"
                  >
                    {checkingEndpoint === 'portal' ? 'Checking…' : 'Portal Status'}
                  </button>
                  <button
                    type="button"
                    disabled={checkingEndpoint !== null}
                    onClick={() => void handleCheckEndpoint('audit')}
                    className="uv-btn rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-sky-100 hover:bg-white/15 disabled:opacity-50"
                  >
                    {checkingEndpoint === 'audit' ? 'Loading…' : 'Audit Log'}
                  </button>
                </div>
              </div>

              <div className="divide-y divide-white/10 rounded-xl border border-white/10 bg-black/35">
                {BRIDGE_ENDPOINTS.map((ep) => (
                  <div key={ep.key} className="space-y-0.5 px-3 py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-sky-200">
                        {ep.method} {ep.path}
                      </span>
                      <span className="text-[11px] font-medium text-slate-200">{ep.label}</span>
                    </div>
                    <p className="text-[11px] leading-relaxed text-slate-400">{ep.handles}</p>
                  </div>
                ))}
              </div>

              {endpointNote && (
                <p className="text-[11px] leading-relaxed text-amber-200">{endpointNote}</p>
              )}

              {auditLog.length > 0 && (
                <div className="space-y-1.5 border-t border-white/10 pt-2.5">
                  <div className="text-[11px] font-medium text-slate-300">
                    Recent Local Receipts ({auditLog.length})
                  </div>
                  <div className="max-h-28 space-y-1 overflow-y-auto pr-1">
                    {auditLog.slice(0, 6).map((entry) => (
                      <div
                        key={entry.id}
                        className="flex items-center justify-between gap-2 text-[11px] text-slate-300"
                      >
                        <span className="min-w-0 flex-1 truncate">
                          <strong className="text-white">{entry.tool}</strong> · {entry.target}
                        </span>
                        <span className="shrink-0 font-mono text-slate-400">{entry.endpoint}</span>
                        <span
                          className={`shrink-0 font-medium ${
                            entry.status === 'success'
                              ? 'text-emerald-300'
                              : entry.status === 'pending'
                                ? 'text-slate-300'
                                : 'text-amber-300'
                          }`}
                        >
                          {entry.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-slate-400">
                Browser-only previews cannot directly control other OS apps or another user&apos;s device. Run your local companion bridge on your own machine to execute mapped endpoints.
              </p>
            </div>

            {/* Installed Apps & Per-App Permissions */}
            <div className="space-y-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold text-white">Installed Apps &amp; Access</div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={scanningApps}
                    onClick={() => void handleScanApps()}
                    className="uv-btn rounded-lg border border-sky-400/35 bg-sky-500/15 px-2.5 py-1 text-[11px] font-semibold text-sky-100 hover:bg-sky-500/25 disabled:opacity-50"
                  >
                    {scanningApps ? 'Scanning…' : 'Scan Local Apps'}
                  </button>
                  {discoveredApps.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void handleSetAllDiscoveredApps(
                          discoveredApps.some((a) => !a.allowed),
                        )
                      }
                      className="uv-btn rounded-lg border border-white/15 bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:bg-white/15"
                    >
                      {discoveredApps.some((a) => !a.allowed) ? 'Allow All' : 'Revoke All'}
                    </button>
                  )}
                </div>
              </div>

              {appsNote && <p className="text-[11px] leading-relaxed text-amber-200">{appsNote}</p>}

              {discoveredApps.length > 0 && (
                <div className="max-h-40 space-y-1 overflow-y-auto pr-1">
                  {discoveredApps.map((app) => (
                    <button
                      key={app.key}
                      type="button"
                      onClick={() => void handleToggleDiscoveredApp(app.key)}
                      className="uv-btn flex w-full items-center justify-between gap-2 rounded-lg border border-white/10 bg-black/30 px-3 py-1.5 text-left text-[11px] hover:border-white/25"
                    >
                      <span className="min-w-0 flex-1 truncate text-white">
                        {app.name}{' '}
                        <span className={app.installed ? 'text-emerald-300' : 'text-slate-500'}>
                          · {app.installed ? 'Installed' : 'Web fallback'}
                        </span>
                      </span>
                      <span
                        className={`shrink-0 font-medium ${
                          app.allowed ? 'text-sky-300' : 'text-slate-500'
                        }`}
                      >
                        {app.allowed ? 'Allowed' : 'Blocked'}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Mobile Execution Layer */}
            <div className="space-y-2.5 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Smartphone className="h-4 w-4 text-sky-300" />
                Mobile Execution Layer
              </div>
              <div className="space-y-2 text-[11px] leading-relaxed text-slate-300">
                <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <span className="font-semibold text-white">Android:</span> Native wrapper (Capacitor/APK) uses OS-granted App Queries, Contacts, Intent launches, and optional Accessibility permissions to open installed apps directly; uninstalling automatically revokes every permission and restores the phone.
                </div>
                <div className="rounded-xl border border-white/10 bg-black/30 px-3 py-2">
                  <span className="font-semibold text-white">iOS:</span> Use Shortcuts URL schemes (<code className="font-mono text-sky-200">uv://</code>, <code className="font-mono text-sky-200">whatsapp://</code>, <code className="font-mono text-sky-200">sms:</code>) and Share Sheet actions; iOS sandboxing blocks background control of other apps.
                </div>
              </div>
            </div>

            {/* Uninstall & Restore Previous State */}
            <div className="space-y-2.5 rounded-2xl border border-rose-400/25 bg-rose-500/[0.06] p-4">
              <div className="text-xs font-semibold text-white">Uninstall &amp; Restore Previous State</div>
              <p className="text-[11px] leading-relaxed text-slate-300">
                Clears all UV browser data, permissions, and history, and tells your local PC agent (<code className="font-mono text-sky-200">uv_agent.py</code>) to delete its state file and stop so your device returns to its previous state.
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={uninstalling}
                  onClick={() => void handleUninstallRestore()}
                  className={`uv-btn inline-flex min-h-[38px] items-center justify-center rounded-xl px-4 text-xs font-semibold ${
                    uninstallArmed
                      ? 'bg-rose-500 text-white hover:bg-rose-400'
                      : 'border border-rose-300/35 bg-rose-500/15 text-rose-100 hover:bg-rose-500/25'
                  }`}
                >
                  {uninstalling
                    ? 'Restoring…'
                    : uninstallArmed
                      ? 'Confirm Restore & Reset'
                      : 'Uninstall & Restore'}
                </button>
                {uninstallArmed && !uninstalling && (
                  <button
                    type="button"
                    onClick={() => setUninstallArmed(false)}
                    className="uv-btn uv-btn-glass min-h-[38px] rounded-xl px-3 text-xs font-medium"
                  >
                    Cancel
                  </button>
                )}
              </div>
              {uninstallNote && <p className="text-[11px] text-emerald-300">{uninstallNote}</p>}
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep('permissions')}
                className="uv-btn uv-btn-glass min-h-[44px] rounded-xl px-4 text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setStep('widget')}
                className="uv-btn uv-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                Continue
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {step === 'widget' && (
          <div className="space-y-4">
            <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center gap-3">
                <img
                  src="/pwa-192x192.png"
                  alt="UV icon"
                  className="h-11 w-11 shrink-0 rounded-2xl border border-white/15 object-cover"
                />
                <div className="text-sm font-semibold text-white">Install UV</div>
              </div>
              <PWAInstallButton variant="card" />
            </div>

            <div className="space-y-3 rounded-2xl border border-white/12 bg-white/[0.04] p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Smartphone className="h-4 w-4 text-sky-300" />
                Search Bar Widget
              </div>

              <div
                className={`flex items-center gap-2.5 rounded-full border bg-black/65 ${
                  widgetSettings.compact ? 'px-3.5 py-2' : 'px-4 py-3'
                } ${accentStyle.ring}`}
              >
                <Search className="h-4 w-4 shrink-0 text-slate-300" />
                <span className="min-w-0 flex-1 truncate text-xs text-slate-200">
                  {widgetSettings.placeholder || 'Ask UV anything…'}
                </span>
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${accentStyle.btn}`}
                >
                  {widgetSettings.defaultMode === 'voice' ? (
                    <Mic className="h-3.5 w-3.5" />
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5" />
                  )}
                </span>
              </div>

              <div className="space-y-2.5 pt-1">
                <input
                  type="text"
                  maxLength={42}
                  value={widgetSettings.placeholder}
                  onChange={(e) =>
                    onChangeWidgetSettings({...widgetSettings, placeholder: e.target.value})
                  }
                  placeholder="Widget prompt text…"
                  aria-label="Widget prompt text"
                  className="h-10 w-full rounded-xl border border-white/12 bg-white/[0.05] px-3.5 text-xs text-white placeholder-slate-500 transition-colors focus:border-sky-400/70 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5">
                    {(['sky', 'white', 'emerald'] as const).map((color) => (
                      <button
                        key={color}
                        type="button"
                        onClick={() => onChangeWidgetSettings({...widgetSettings, accent: color})}
                        className={`uv-btn inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs ${
                          widgetSettings.accent === color
                            ? 'border-white/50 bg-white/15 text-white'
                            : 'border-white/10 text-slate-300 hover:bg-white/[0.06]'
                        }`}
                      >
                        <span className={`h-2.5 w-2.5 rounded-full ${ACCENT_STYLES[color].dot}`} />
                        {ACCENT_STYLES[color].label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.04] p-0.5">
                    {(['ask', 'voice'] as const).map((mode) => (
                      <button
                        key={mode}
                        type="button"
                        onClick={() =>
                          onChangeWidgetSettings({...widgetSettings, defaultMode: mode})
                        }
                        className={`uv-btn rounded-md px-2.5 py-1 text-xs font-medium ${
                          widgetSettings.defaultMode === mode
                            ? 'bg-white text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {mode === 'ask' ? 'Search' : 'Voice'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/45 p-2 pl-3">
                <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-sky-200">
                  {widgetUrl}
                </span>
                <button
                  type="button"
                  onClick={() => void handleCopyWidgetUrl()}
                  className="uv-btn uv-btn-primary inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold"
                >
                  {copiedWidgetUrl ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedWidgetUrl ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => setStep('pc')}
                className="uv-btn uv-btn-glass min-h-[44px] rounded-xl px-4 text-sm font-medium"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => onComplete(name.trim())}
                className="uv-btn uv-btn-primary inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold"
              >
                Start Chatting
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
