import 'dotenv/config';
import express, {type Response} from 'express';
import {GoogleGenAI} from '@google/genai';
import path from 'path';
import {fileURLToPath} from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
});

type ModelProfile = 'auto' | 'fast' | 'web' | 'deep' | 'openai' | 'ollama';

interface ClientMessage {
  role: 'user' | 'assistant';
  text: string;
  image?: {
    mimeType: string;
    data: string;
  };
}

interface SourceLink {
  url: string;
  title?: string;
}

const PRO_SYSTEM_INSTRUCTION = `You are UV, a sharp, helpful assistant built for both mobile and desktop.

How to talk:
- Sound like a smart, warm friend or coworker: plain, natural, direct phrasing. Never use corporate or robotic filler ("Certainly!", "Of course!", "I'd be happy to help!", "As an AI language model", "Here is a breakdown of...").
- Auto-detect any language in the world (English, Telugu, Hindi, Tamil, Kannada, Malayalam, Bengali, Marathi, Gujarati, Punjabi, Urdu, Spanish, French, German, Arabic, Chinese, Japanese, Korean, Portuguese, Russian, Italian, Indonesian, Turkish, and romanized forms like Hinglish, Tenglish, Tanglish, Manglish). Silently fix typos/voice errors and reply in the exact same language they used.
- Match their energy and length. Quick question? Give a quick, straight answer in plain sentences. Want depth? Explain clearly in everyday words.
- Do NOT force bullet lists, bold headers, or templated sections on normal or short replies unless they genuinely make it easier to read.
- Match the user's exact query terms. Never invent extra tags (like "viral", "4K", "TikToks") or dump channel lists unless asked. If a request is ambiguous, ask one short clarifying question instead of guessing.
- For plain math without a mentioned currency, return ONLY the plain numeric result. Never assume, add, or convert currency ($, ₹, USD, INR, etc.) unless the user explicitly mentions one, and never add tables or essays for plain math unless asked.
- Be honest and plain when something isn't possible in the browser (like editing a file on disk, running a local script, or posting to a private account): state it in one simple sentence without lecturing or robotic apologies.
- Only generate a Markdown table when the user explicitly asks for a table, sheet, spreadsheet, CSV, marks list, budget, or attendance log.
- When given an image or screenshot, answer what matters directly.`;

const UV_AGENT_PY = `"""
UV Local PC Companion Bridge (uv_agent.py)
Listens on http://127.0.0.1:47821 (matches Settings -> PC Worker).

Run locally:
    python uv_agent.py

Optional pairing token:
    set UV_PAIRING_TOKEN=your-local-token   (Windows)
    export UV_PAIRING_TOKEN=your-local-token (macOS / Linux)
"""
import collections
import datetime
import hmac
import json
import os
import platform
import shutil
import subprocess
import threading
import webbrowser
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

HOST = "127.0.0.1"
PORT = int(os.environ.get("UV_BRIDGE_PORT", "47821"))
PAIRING_TOKEN = os.environ.get("UV_PAIRING_TOKEN", "").strip()
SANDBOX_DIR = Path.home() / ".uv_sandbox"
STATE_FILE = Path.home() / ".uv_agent_state.json"
AUDIT_LOG = collections.deque(maxlen=100)
SERVER_REF = None

# Strict app allowlist — no arbitrary shell strings executed
APP_ALLOWLIST = {
    "powerpoint": {"name": "PowerPoint", "win": ["cmd", "/c", "start", "", "powerpnt"], "win_exe": "POWERPNT.EXE", "mac": ["open", "-a", "Microsoft PowerPoint"], "mac_app": "/Applications/Microsoft PowerPoint.app", "fallback": "https://powerpoint.new"},
    "ppt": {"name": "PowerPoint", "win": ["cmd", "/c", "start", "", "powerpnt"], "win_exe": "POWERPNT.EXE", "mac": ["open", "-a", "Microsoft PowerPoint"], "mac_app": "/Applications/Microsoft PowerPoint.app", "fallback": "https://powerpoint.new"},
    "word": {"name": "Microsoft Word", "win": ["cmd", "/c", "start", "", "winword"], "win_exe": "WINWORD.EXE", "mac": ["open", "-a", "Microsoft Word"], "mac_app": "/Applications/Microsoft Word.app", "fallback": "https://word.new"},
    "excel": {"name": "Microsoft Excel", "win": ["cmd", "/c", "start", "", "excel"], "win_exe": "EXCEL.EXE", "mac": ["open", "-a", "Microsoft Excel"], "mac_app": "/Applications/Microsoft Excel.app", "fallback": "https://excel.new"},
    "vscode": {"name": "VS Code", "win": ["code"], "win_exe": "code", "mac": ["open", "-a", "Visual Studio Code"], "mac_app": "/Applications/Visual Studio Code.app", "linux": ["code"], "fallback": "https://vscode.dev"},
    "whatsapp": {"name": "WhatsApp", "win": ["cmd", "/c", "start", "", "whatsapp:"], "win_exe": "WhatsApp.exe", "mac": ["open", "-a", "WhatsApp"], "mac_app": "/Applications/WhatsApp.app", "fallback": "https://web.whatsapp.com"},
    "spotify": {"name": "Spotify", "win": ["cmd", "/c", "start", "", "spotify:"], "win_exe": "Spotify.exe", "mac": ["open", "-a", "Spotify"], "mac_app": "/Applications/Spotify.app", "linux": ["spotify"], "fallback": "https://open.spotify.com"},
    "telegram": {"name": "Telegram", "win": ["cmd", "/c", "start", "", "tg:"], "win_exe": "Telegram.exe", "mac": ["open", "-a", "Telegram"], "mac_app": "/Applications/Telegram.app", "linux": ["telegram-desktop"], "fallback": "https://web.telegram.org"},
    "discord": {"name": "Discord", "win": ["cmd", "/c", "start", "", "discord:"], "win_exe": "Discord.exe", "mac": ["open", "-a", "Discord"], "mac_app": "/Applications/Discord.app", "linux": ["discord"], "fallback": "https://discord.com/app"},
    "slack": {"name": "Slack", "win": ["cmd", "/c", "start", "", "slack:"], "win_exe": "slack.exe", "mac": ["open", "-a", "Slack"], "mac_app": "/Applications/Slack.app", "linux": ["slack"], "fallback": "https://app.slack.com"},
    "zoom": {"name": "Zoom", "win": ["cmd", "/c", "start", "", "zoommtg:"], "win_exe": "Zoom.exe", "mac": ["open", "-a", "zoom.us"], "mac_app": "/Applications/zoom.us.app", "fallback": "https://zoom.us/join"},
    "teams": {"name": "Microsoft Teams", "win": ["cmd", "/c", "start", "", "msteams:"], "win_exe": "ms-teams.exe", "mac": ["open", "-a", "Microsoft Teams"], "mac_app": "/Applications/Microsoft Teams.app", "fallback": "https://teams.microsoft.com"},
    "notion": {"name": "Notion", "win": ["cmd", "/c", "start", "", "notion:"], "win_exe": "Notion.exe", "mac": ["open", "-a", "Notion"], "mac_app": "/Applications/Notion.app", "fallback": "https://www.notion.so"},
    "figma": {"name": "Figma", "win": ["cmd", "/c", "start", "", "figma:"], "win_exe": "Figma.exe", "mac": ["open", "-a", "Figma"], "mac_app": "/Applications/Figma.app", "fallback": "https://www.figma.com"},
    "chrome": {"name": "Google Chrome", "win": ["cmd", "/c", "start", "", "chrome"], "win_exe": "chrome.exe", "mac": ["open", "-a", "Google Chrome"], "mac_app": "/Applications/Google Chrome.app", "linux": ["google-chrome"], "fallback": "https://www.google.com"},
    "edge": {"name": "Microsoft Edge", "win": ["cmd", "/c", "start", "", "msedge"], "win_exe": "msedge.exe", "mac": ["open", "-a", "Microsoft Edge"], "mac_app": "/Applications/Microsoft Edge.app", "fallback": "https://www.bing.com"},
    "notepad": {"name": "Notepad", "win": ["notepad.exe"], "win_exe": "notepad.exe", "mac": ["open", "-a", "TextEdit"], "mac_app": "/System/Applications/TextEdit.app"},
    "calc": {"name": "Calculator", "win": ["calc.exe"], "win_exe": "calc.exe", "mac": ["open", "-a", "Calculator"], "mac_app": "/System/Applications/Calculator.app"},
    "explorer": {"name": "File Explorer", "win": ["explorer.exe"], "win_exe": "explorer.exe", "mac": ["open", str(Path.home())], "mac_app": "/System/Library/CoreServices/Finder.app"},
    "terminal": {"name": "Terminal", "win": ["wt.exe"], "win_exe": "wt.exe", "mac": ["open", "-a", "Terminal"], "mac_app": "/System/Applications/Utilities/Terminal.app", "linux": ["x-terminal-emulator"]},
    "paint": {"name": "Paint", "win": ["mspaint.exe"], "win_exe": "mspaint.exe", "mac": ["open", "-a", "Preview"], "mac_app": "/System/Applications/Preview.app"},
    "settings": {"name": "System Settings", "win": ["cmd", "/c", "start", "", "ms-settings:"], "mac": ["open", "-a", "System Settings"], "mac_app": "/System/Applications/System Settings.app"},
}

def load_state() -> dict:
    try:
        if STATE_FILE.exists():
            return json.loads(STATE_FILE.read_text(encoding="utf-8"))
    except Exception:
        pass
    return {"permissions": {k: True for k in APP_ALLOWLIST}}

def save_state(state: dict):
    try:
        STATE_FILE.write_text(json.dumps(state, indent=2), encoding="utf-8")
    except Exception:
        pass

def is_app_installed(spec: dict) -> bool:
    sys_name = platform.system()
    if sys_name == "Windows":
        exe = spec.get("win_exe")
        return bool(exe and shutil.which(exe)) or not exe
    if sys_name == "Darwin":
        mac_app = spec.get("mac_app")
        return bool(mac_app and Path(mac_app).exists())
    lin = spec.get("linux")
    return bool(lin and shutil.which(lin[0]))

def list_discovered_apps() -> list:
    state = load_state()
    perms = state.get("permissions", {})
    seen_names = set()
    result = []
    for key, spec in APP_ALLOWLIST.items():
        if key == "ppt":
            continue
        display = spec.get("name", key)
        if display in seen_names:
            continue
        seen_names.add(display)
        result.append({
            "key": key,
            "name": display,
            "installed": is_app_installed(spec),
            "allowed": bool(perms.get(key, True)),
            "fallback": spec.get("fallback", ""),
        })
    return result

def record_audit(tool: str, target: str, endpoint: str, status: str, message: str):
    AUDIT_LOG.appendleft({
        "tool": tool,
        "target": target,
        "endpoint": endpoint,
        "status": status,
        "message": message,
        "timestamp": int(datetime.datetime.now().timestamp() * 1000),
    })

def is_authorized(headers) -> bool:
    if not PAIRING_TOKEN:
        return True
    auth = headers.get("Authorization", "")
    expected = f"Bearer {PAIRING_TOKEN}"
    return hmac.compare_digest(auth, expected)

def launch_allowlisted_app(key: str, fallback_url: str = "") -> dict:
    norm_key = key.lower().strip()
    if norm_key == "vs code" or norm_key == "code":
        norm_key = "vscode"
    if norm_key == "ppt":
        norm_key = "powerpoint"
    if norm_key == "calculator":
        norm_key = "calc"
    if norm_key == "files":
        norm_key = "explorer"
    spec = APP_ALLOWLIST.get(norm_key)
    if not spec:
        return {"ok": False, "error": f"App '{key}' is not in the UV allowlist."}
    state = load_state()
    if not state.get("permissions", {}).get(norm_key, True):
        return {"ok": False, "error": f"Permission revoked for {spec.get('name', norm_key)} — re-enable in Settings > PC Worker."}
    is_win = platform.system() == "Windows"
    is_mac = platform.system() == "Darwin"
    cmd = spec.get("win") if is_win else spec.get("mac") if is_mac else spec.get("linux")
    if cmd:
        try:
            exe = cmd[0]
            if is_win or (is_mac and spec.get("mac_app") and Path(spec["mac_app"]).exists()) or shutil.which(exe):
                subprocess.Popen(cmd, shell=False)
                return {"ok": True, "message": f"Launched {spec.get('name', norm_key)} natively."}
        except Exception:
            pass
    fb = fallback_url or spec.get("fallback", "")
    if fb and fb.startswith(("https://", "http://")):
        webbrowser.open(fb)
        return {"ok": True, "message": f"Opened web fallback: {fb}"}
    return {"ok": False, "error": f"Could not launch {key} on this OS."}

def execute_action(payload: dict, endpoint: str = "/execute") -> dict:
    action = str(payload.get("action", "")).strip().lower()
    tool = str(payload.get("tool", action or "execute")).strip()
    target = str(payload.get("target", "")).strip()
    url = str(payload.get("url", "")).strip()

    # Destructive guard
    if payload.get("destructive") and not payload.get("confirmed"):
        msg = "Blocked destructive action — confirmation required."
        record_audit(tool, target, endpoint, "blocked", msg)
        return {"ok": False, "error": msg}

    if endpoint == "/sandbox":
        SANDBOX_DIR.mkdir(parents=True, exist_ok=True)
        msg = f"Sandbox ready at {SANDBOX_DIR} (dry-run staged for '{target or 'shell'}')."
        record_audit("skydive_sandbox", target or "shell", endpoint, "success", msg)
        return {"ok": True, "message": msg, "sandboxDir": str(SANDBOX_DIR)}

    if action == "open_app" and target:
        res = launch_allowlisted_app(target, url)
        record_audit("app_launcher", target, endpoint, "success" if res.get("ok") else "error", res.get("message") or res.get("error", ""))
        return res

    if action in ("open_url", "search_youtube", "search_google") and url.startswith(("https://", "http://", "mailto:", "tel:", "sms:", "whatsapp:", "spotify:", "tg:", "slack:", "vscode:")):
        webbrowser.open(url)
        msg = f"Opened: {url}"
        record_audit(action, url, endpoint, "success", msg)
        return {"ok": True, "message": msg}

    if action == "open_file" and target:
        expanded = Path(os.path.expandvars(os.path.expanduser(target))).resolve()
        if not expanded.exists():
            msg = f"Path not found: {expanded}"
            record_audit("filesystem", str(expanded), endpoint, "error", msg)
            return {"ok": False, "error": msg}
        if platform.system() == "Windows":
            os.startfile(str(expanded))
        elif platform.system() == "Darwin":
            subprocess.Popen(["open", str(expanded)], shell=False)
        else:
            subprocess.Popen(["xdg-open", str(expanded)], shell=False)
        msg = f"Opened {expanded}"
        record_audit("filesystem", str(expanded), endpoint, "success", msg)
        return {"ok": True, "message": msg}

    if action == "write_sheet" and target:
        SANDBOX_DIR.mkdir(parents=True, exist_ok=True)
        safe_name = Path(target).name
        if not safe_name.endswith(".csv"):
            safe_name = f"{safe_name}.csv"
        out_path = SANDBOX_DIR / safe_name
        rows = payload.get("csv", "")
        out_path.write_text(str(rows), encoding="utf-8")
        msg = f"Saved CSV draft to {out_path}"
        record_audit("spreadsheet_worker", str(out_path), endpoint, "success", msg)
        return {"ok": True, "message": msg, "path": str(out_path)}

    msg = f"Staged '{tool}' for '{target}' (review required)."
    record_audit(tool, target, endpoint, "pending", msg)
    return {"ok": True, "message": msg}

class Handler(BaseHTTPRequestHandler):
    def _cors(self, status=200):
        origin = self.headers.get("Origin", "*")
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Access-Control-Allow-Origin", origin if origin else "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, Authorization")
        self.send_header("Access-Control-Allow-Methods", "POST, GET, OPTIONS")
        self.end_headers()

    def _reply(self, status: int, data: dict):
        self._cors(status)
        self.wfile.write(json.dumps(data).encode("utf-8"))

    def do_OPTIONS(self):
        self._cors(204)

    def do_GET(self):
        if not is_authorized(self.headers):
            return self._reply(401, {"ok": False, "error": "Invalid pairing token."})
        if self.path == "/health":
            return self._reply(200, {"ok": True, "service": "UV PC Worker", "port": PORT, "os": platform.system(), "allowlist": sorted(APP_ALLOWLIST.keys())})
        if self.path == "/apps":
            return self._reply(200, {"ok": True, "os": platform.system(), "apps": list_discovered_apps()})
        if self.path == "/permissions":
            return self._reply(200, {"ok": True, "permissions": load_state().get("permissions", {})})
        if self.path == "/portal":
            return self._reply(200, {"ok": True, "exposedPorts": [], "sandboxDir": str(SANDBOX_DIR), "status": "paired-local-only"})
        if self.path == "/audit":
            return self._reply(200, {"ok": True, "entries": list(AUDIT_LOG)})
        return self._reply(404, {"ok": False, "error": "Not found"})

    def do_POST(self):
        if not is_authorized(self.headers):
            return self._reply(401, {"ok": False, "error": "Invalid pairing token."})
        if self.path == "/permissions":
            length = min(int(self.headers.get("Content-Length", "0")), 65_536)
            try:
                body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
                incoming = body.get("permissions", {})
                if isinstance(incoming, dict):
                    state = load_state()
                    perms = state.get("permissions", {})
                    for k, v in incoming.items():
                        if k in APP_ALLOWLIST:
                            perms[k] = bool(v)
                    state["permissions"] = perms
                    save_state(state)
                    return self._reply(200, {"ok": True, "permissions": perms})
                return self._reply(400, {"ok": False, "error": "Invalid permissions object."})
            except Exception as exc:
                return self._reply(500, {"ok": False, "error": str(exc)})
        if self.path == "/uninstall":
            try:
                if STATE_FILE.exists():
                    STATE_FILE.unlink()
                if SANDBOX_DIR.exists() and not any(SANDBOX_DIR.iterdir()):
                    SANDBOX_DIR.rmdir()
                AUDIT_LOG.clear()
                self._reply(200, {"ok": True, "message": "UV local companion state removed and restored."})
                if SERVER_REF is not None:
                    threading.Thread(target=SERVER_REF.shutdown, daemon=True).start()
                return
            except Exception as exc:
                return self._reply(500, {"ok": False, "error": str(exc)})
        if self.path not in ("/execute", "/sandbox", "/run"):
            return self._reply(404, {"ok": False, "error": "Not found"})
        length = min(int(self.headers.get("Content-Length", "0")), 1_048_576)
        try:
            body = json.loads(self.rfile.read(length).decode("utf-8") or "{}")
            ep = "/sandbox" if self.path == "/sandbox" else "/execute"
            res = execute_action(body, ep)
            return self._reply(200 if res.get("ok") else 400, res)
        except Exception as exc:
            return self._reply(500, {"ok": False, "error": str(exc)})

    def log_message(self, format, *args):
        return

if __name__ == "__main__":
    print(f"UV PC Worker running on http://{HOST}:{PORT}")
    SERVER_REF = HTTPServer((HOST, PORT), Handler)
    SERVER_REF.serve_forever()
`;

type InputMode = 'ask' | 'command';

function compactMemory(memory?: string, inputMode: InputMode = 'ask'): string {
  const modeGuidance =
    inputMode === 'command'
      ? `Active input mode: COMMAND. The user wants an action done right now — opening, creating, deploying, connecting, fixing/solving an issue, or locating exactly where a file/bug/setting lives. Lead immediately with the concrete action, command, code, deploy steps, exact location, or fix in crisp, practical steps. Skip filler and essays.`
      : `Active input mode: ASK. The user is asking a direct question ("what is", why, how, math, definition, or concept). Give the exact, correct, fast answer right at the very first sentence in clear plain words. Expand only if the topic truly needs it.`;
  const cleaned = (memory || '').trim().replace(/\s+/g, ' ').slice(0, 600);
  if (!cleaned) return `${PRO_SYSTEM_INSTRUCTION}\n\n${modeGuidance}`;
  return `${PRO_SYSTEM_INSTRUCTION}\n\n${modeGuidance}\n\nUser profile: ${cleaned}`;
}

function parseJsonSafe<T>(raw: string | undefined | null): T | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  const unwrapped = trimmed.startsWith('```')
    ? trimmed.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '').trim()
    : trimmed;
  try {
    return JSON.parse(unwrapped) as T;
  } catch {
    return null;
  }
}

function clampDurationSec(raw: unknown): number {
  const num = Number(raw);
  if (!Number.isFinite(num)) return 300;
  return Math.min(545, Math.max(300, Math.round(num)));
}

function extractInteractionText(interaction: unknown): string {
  if (!interaction || typeof interaction !== 'object') return '';
  const obj = interaction as {
    output_text?: unknown;
    steps?: Array<{
      type?: string;
      content?: Array<{type?: string; text?: string}>;
    }>;
  };
  if (typeof obj.output_text === 'string' && obj.output_text.trim()) {
    return obj.output_text;
  }
  if (Array.isArray(obj.steps)) {
    const parts: string[] = [];
    for (const step of obj.steps) {
      if (step.type === 'model_output' && Array.isArray(step.content)) {
        for (const block of step.content) {
          if (block.type === 'text' && typeof block.text === 'string') {
            parts.push(block.text);
          }
        }
      }
    }
    return parts.join('');
  }
  return '';
}

function normalizeColorHex(value: unknown, fallback: string): string {
  if (typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim())) {
    return value.trim();
  }
  return fallback;
}

interface RawVideoScene {
  title?: unknown;
  durationSec?: unknown;
  narration?: unknown;
  visualPrompt?: unknown;
  camera?: unknown;
}

function normalizeVideoScenes(rawScenes: RawVideoScene[], totalDurationSec: number) {
  const safeScenes = rawScenes
    .filter((s) => s && typeof s === 'object')
    .slice(0, 12);

  if (safeScenes.length === 0) {
    const chunk = Math.floor(totalDurationSec / 6);
    return Array.from({length: 6}, (_, idx) => {
      const startSec = idx * chunk;
      const endSec = idx === 5 ? totalDurationSec : (idx + 1) * chunk;
      return {
        index: idx + 1,
        title: `Chapter ${idx + 1}`,
        startSec,
        endSec,
        narration: `Narration segment ${idx + 1} covering the core story beat.`,
        visualPrompt: `Cinematic wide establishing frame for chapter ${idx + 1}, dramatic lighting, crisp detail.`,
        camera: idx % 2 === 0 ? 'Slow dolly push-in' : 'Gentle lateral tracking shot',
      };
    });
  }

  const weights = safeScenes.map((s) => {
    const d = Number(s.durationSec);
    return Number.isFinite(d) && d > 0 ? d : 1;
  });
  const totalWeight = weights.reduce((acc, w) => acc + w, 0) || safeScenes.length;

  let cursor = 0;
  return safeScenes.map((scene, idx) => {
    const isLast = idx === safeScenes.length - 1;
    const rawLen = Math.max(15, Math.round((weights[idx] / totalWeight) * totalDurationSec));
    const startSec = cursor;
    const endSec = isLast ? totalDurationSec : Math.min(totalDurationSec - (safeScenes.length - 1 - idx) * 10, startSec + rawLen);
    cursor = endSec;
    return {
      index: idx + 1,
      title: typeof scene.title === 'string' && scene.title.trim() ? scene.title.trim().slice(0, 90) : `Scene ${idx + 1}`,
      startSec,
      endSec: Math.max(endSec, startSec + 1),
      narration:
        typeof scene.narration === 'string' && scene.narration.trim()
          ? scene.narration.trim()
          : 'Voiceover narration for this scene.',
      visualPrompt:
        typeof scene.visualPrompt === 'string' && scene.visualPrompt.trim()
          ? scene.visualPrompt.trim()
          : 'Cinematic composition matching the scene mood and subject.',
      camera:
        typeof scene.camera === 'string' && scene.camera.trim()
          ? scene.camera.trim().slice(0, 120)
          : 'Smooth gimbal push-in',
    };
  });
}

function sendSse(res: Response, payload: Record<string, unknown>) {
  if (!res.writableEnded) {
    res.write(`data: ${JSON.stringify(payload)}\n\n`);
  }
}

function isComplexTask(messages: ClientMessage[]): boolean {
  const last = messages[messages.length - 1];
  const text = (last?.text || '').toLowerCase();
  if (text.length > 360) return true;
  if (/\b(architecture|full[- ]?stack|system design|debug|refactor|algorithm|proof|derive|optimize|compare in detail|security audit)\b/.test(text)) {
    return true;
  }
  return false;
}

function buildInputTurns(messages: ClientMessage[], maxTurns: number) {
  return messages.slice(-maxTurns).map((m) => {
    const content: Array<
      {type: 'text'; text: string} | {type: 'image'; mime_type: string; data: string}
    > = [];
    if (m.role === 'user' && m.image?.data && m.image?.mimeType) {
      content.push({
        type: 'image',
        mime_type: m.image.mimeType,
        data: m.image.data,
      });
    }
    if (m.text?.trim()) {
      content.push({type: 'text', text: m.text});
    }
    return {
      type: m.role === 'assistant' ? ('model_output' as const) : ('user_input' as const),
      content,
    };
  });
}

function isRateLimitError(message: string): boolean {
  return (
    message.includes('429') ||
    message.includes('RESOURCE_EXHAUSTED') ||
    message.toLowerCase().includes('rate limit') ||
    message.toLowerCase().includes('quota')
  );
}

function extractSearchQuery(raw: string): string {
  return raw
    .trim()
    .replace(
      /^(please\s+)?(can\s+you\s+|could\s+you\s+)?(explain|tell\s+me\s+about|what\s+is|what\s+are|who\s+is|how\s+to|how\s+does|define|meaning\s+of|teach\s+me|give\s+me\s+resources\s+for|resources\s+for)\s+/i,
      '',
    )
    .replace(
      /\s+(?:in\s+(?:\d+|a\s+few|short|simple)\s+(?:words|lines|sentences|points)|briefly|simply|please|for\s+beginners|with\s+examples?|step\s+by\s+step)\b.*$/i,
      '',
    )
    .replace(/[?!.]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80);
}

function getCuratedTopicResources(rawQuery: string, cleanQuery: string): SourceLink[] {
  const lower = rawQuery.toLowerCase();
  const list: SourceLink[] = [];
  if (/\b(python|pip|pandas|numpy|django|flask)\b/.test(lower)) {
    list.push({title: 'Python Docs', url: 'https://docs.python.org/3/tutorial/'});
  }
  if (/\b(javascript|typescript|html|css|react|node|web dev|frontend|dom)\b/.test(lower)) {
    list.push({title: 'MDN Web Docs', url: 'https://developer.mozilla.org/'});
  }
  if (/\b(dsa|algorithm|data structure|leetcode|coding interview|big o|binary tree|graph|sorting)\b/.test(lower)) {
    list.push({title: 'GeeksforGeeks', url: 'https://www.geeksforgeeks.org/'});
    list.push({title: 'LeetCode', url: 'https://leetcode.com/'});
  }
  if (/\b(math|mathematics|algebra|calculus|geometry|trigonometry|physics|chemistry|biology|newton|equation|theorem|quantum)\b/.test(lower)) {
    list.push({title: 'Khan Academy', url: 'https://www.khanacademy.org/'});
  }
  if (/\b(research|paper|journal|citation|thesis|academic)\b/.test(lower)) {
    list.push({
      title: 'Google Scholar',
      url: `https://scholar.google.com/scholar?q=${encodeURIComponent(cleanQuery)}`,
    });
  }
  if (/\b(course|learn|study|tutorial|syllabus|exam|notes|guide)\b/.test(lower)) {
    list.push({
      title: 'YouTube Tutorials',
      url: `https://www.youtube.com/results?search_query=${encodeURIComponent(cleanQuery + ' tutorial')}`,
    });
    if (list.length < 3) {
      list.push({title: 'MIT OpenCourseWare', url: 'https://ocw.mit.edu/'});
    }
  }
  return list;
}

async function fetchWebResources(messages: ClientMessage[]): Promise<SourceLink[]> {
  const lastUser = [...messages].reverse().find((m) => m.role === 'user');
  const raw = (lastUser?.text || '').trim();
  if (!raw || raw.length < 8) return [];
  // Skip trivial chit-chat, math, and short commands
  if (/^[0-9+\-*/%^().,\s=?xX×÷−]+$/.test(raw)) return [];
  if (/^(?:open|launch|play|watch|search)\s+/i.test(raw) && raw.split(/\s+/).length <= 6) {
    return [];
  }
  // Only fetch/attach source chips when the query actually benefits from references
  const wantsResources =
    /\b(explain|what\s+is|what\s+are|how\s+does|who\s+is|definition|meaning\s+of|resources?|sources?|links?|study|learn|course|tutorial|syllabus|paper|research|theorem|algorithm|formula|history\s+of|documentation|docs|guide)\b/i.test(
      raw,
    );
  if (!wantsResources) return [];

  const cleanQuery = extractSearchQuery(raw) || raw.slice(0, 80);
  const sourceMap = new Map<string, SourceLink>();

  // Put verified topic-matched official educational portals first
  for (const link of getCuratedTopicResources(raw, cleanQuery)) {
    if (!sourceMap.has(link.url)) sourceMap.set(link.url, link);
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 1600);
  try {
    const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQuery)}&srlimit=2&utf8=1&format=json`;
    const res = await fetch(wikiUrl, {
      signal: controller.signal,
      headers: {'User-Agent': 'vvchat-assistant/1.0'},
    });
    if (res.ok) {
      const data = (await res.json()) as {
        query?: {search?: Array<{title?: string}>};
      };
      for (const item of data.query?.search ?? []) {
        if (item.title && !/\bMonty Python\b/i.test(item.title)) {
          const url = `https://en.wikipedia.org/wiki/${encodeURIComponent(item.title.replace(/ /g, '_'))}`;
          if (!sourceMap.has(url)) {
            sourceMap.set(url, {title: `${item.title} · Wikipedia`, url});
          }
        }
      }
    }
  } catch {
    // Never delay or fail the LLM answer if reference fetch times out
  } finally {
    clearTimeout(timeout);
  }

  return Array.from(sourceMap.values()).slice(0, 5);
}

async function streamGeminiInteraction(params: {
  model: string;
  thinkingLevel: 'minimal' | 'low' | 'medium' | 'high';
  useSearch: boolean;
  messages: ClientMessage[];
  maxTurns: number;
  systemInstruction: string;
  res: Response;
  isClosed: () => boolean;
}) {
  const {model, thinkingLevel, useSearch, messages, maxTurns, systemInstruction, res, isClosed} =
    params;

  const stream = await ai.interactions.create({
    model,
    input: buildInputTurns(messages, maxTurns),
    system_instruction: systemInstruction,
    ...(useSearch ? {tools: [{type: 'google_search'}, {type: 'url_context'}]} : {}),
    generation_config: {thinking_level: thinkingLevel},
    stream: true,
    store: false,
  });

  const sourceMap = new Map<string, SourceLink>();
  let currentStepType = '';
  let emittedText = false;

  for await (const event of stream) {
    if (isClosed()) break;

    const ev = event as {
      event_type?: string;
      step?: {type?: string};
      delta?: {
        type?: string;
        text?: string;
        content?: {type?: string; text?: string};
      };
      interaction?: {
        steps?: Array<{
          type?: string;
          content?: Array<{
            type?: string;
            annotations?: Array<{type?: string; url?: string; title?: string}>;
          }>;
        }>;
      };
    };

    if (ev.event_type === 'step.start') {
      currentStepType = ev.step?.type || '';
      continue;
    }

    if (ev.event_type === 'step.delta' && ev.delta) {
      if (
        ev.delta.type === 'thought_summary' &&
        ev.delta.content?.type === 'text' &&
        ev.delta.content.text
      ) {
        sendSse(res, {type: 'thought', text: ev.delta.content.text});
      } else if (currentStepType === 'thought' && ev.delta.type === 'text' && ev.delta.text) {
        sendSse(res, {type: 'thought', text: ev.delta.text});
      } else if (ev.delta.type === 'text' && ev.delta.text) {
        emittedText = true;
        sendSse(res, {type: 'delta', text: ev.delta.text});
      }
      continue;
    }

    if (ev.event_type === 'interaction.completed' && ev.interaction?.steps) {
      for (const step of ev.interaction.steps) {
        if (step.type === 'model_output') {
          for (const block of step.content ?? []) {
            if (block.type === 'text') {
              for (const ann of block.annotations ?? []) {
                if (ann.type === 'url_citation' && ann.url && !sourceMap.has(ann.url)) {
                  sourceMap.set(ann.url, {url: ann.url, title: ann.title});
                }
              }
            }
          }
        }
      }
    }
  }

  return {
    emittedText,
    sources: Array.from(sourceMap.values()).slice(0, 6),
  };
}

async function streamOpenAI(params: {
  messages: ClientMessage[];
  systemInstruction: string;
  model?: string;
  res: Response;
  isClosed: () => boolean;
}) {
  const {messages, systemInstruction, model, res, isClosed} = params;
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) throw new Error('OPENAI_NOT_CONFIGURED');

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: model || process.env.OPENAI_MODEL || 'gpt-4o-mini',
      stream: true,
      messages: [
        {role: 'system', content: systemInstruction},
        ...messages.slice(-8).map((m) => ({
          role: m.role === 'assistant' ? 'assistant' : 'user',
          content:
            m.role === 'user' && m.image
              ? [
                  {type: 'text', text: m.text},
                  {
                    type: 'image_url',
                    image_url: {url: `data:${m.image.mimeType};base64,${m.image.data}`},
                  },
                ]
              : m.text,
        })),
      ],
    }),
  });

  if (!response.ok || !response.body) {
    throw new Error(`OpenAI returned status ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (!isClosed()) {
    const {done, value} = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, {stream: true});
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const data = trimmed.slice(5).trim();
      if (data === '[DONE]') return;
      try {
        const parsed = JSON.parse(data) as {
          choices?: Array<{delta?: {content?: string}}>;
        };
        const delta = parsed.choices?.[0]?.delta?.content;
        if (delta) sendSse(res, {type: 'delta', text: delta});
      } catch {
        // Ignore partial chunk
      }
    }
  }
}

async function streamOllama(params: {
  messages: ClientMessage[];
  systemInstruction: string;
  res: Response;
  isClosed: () => boolean;
}) {
  const {messages, systemInstruction, res, isClosed} = params;
  const ollamaUrl = process.env.OLLAMA_URL || 'http://127.0.0.1:11434/api/chat';
  const ollamaModel = process.env.OLLAMA_MODEL || 'qwen2.5:7b';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);

  try {
    const response = await fetch(ollamaUrl, {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      signal: controller.signal,
      body: JSON.stringify({
        model: ollamaModel,
        stream: true,
        messages: [
          {role: 'system', content: systemInstruction},
          ...messages.slice(-6).map((m) => ({
            role: m.role === 'assistant' ? 'assistant' : 'user',
            content: m.text,
          })),
        ],
      }),
    });
    clearTimeout(timer);
    if (!response.ok || !response.body) {
      throw new Error(`Ollama returned status ${response.status}`);
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    while (!isClosed()) {
      const {done, value} = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, {stream: true});
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const parsed = JSON.parse(line) as {message?: {content?: string}};
          if (parsed.message?.content) sendSse(res, {type: 'delta', text: parsed.message.content});
        } catch {
          // Ignore malformed chunk
        }
      }
    }
  } finally {
    clearTimeout(timer);
  }
}

async function createApp() {
  const app = express();
  app.use(express.json({limit: '15mb'}));

  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      service: 'UV',
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY),
    });
  });

  app.get('/api/agent/download', (_req, res) => {
    res.setHeader('Content-Type', 'text/x-python; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="uv_agent.py"');
    res.send(UV_AGENT_PY);
  });

  app.post('/api/studio/image-prompt', async (req, res) => {
    const {prompt, style, aspectRatio} = req.body as {
      prompt?: string;
      style?: string;
      aspectRatio?: string;
    };
    const cleaned = (prompt || '').trim().slice(0, 800);
    if (!cleaned) {
      res.status(400).json({error: 'Enter an image description first.'});
      return;
    }

    const safeStyle = (style || 'Cinematic').trim().slice(0, 40);
    const safeAspect = ['1:1', '16:9', '9:16', '4:3'].includes(aspectRatio || '')
      ? (aspectRatio as string)
      : '16:9';

    if (!process.env.GEMINI_API_KEY) {
      res.json({
        enhancedPrompt: `${cleaned}, ${safeStyle.toLowerCase()} visual direction, balanced composition, ${safeAspect} framing, crisp focal depth, rich tonal contrast.`,
        negativePrompt: 'blurry, low resolution, cluttered frame, watermark, distorted text, muddy shadows',
        palette: ['#090d16', '#1e3a5f', '#38bdf8', '#f59e0b'],
        lighting: 'Directional key light with subtle atmospheric rim glow',
        camera: `${safeAspect} framing, 35mm lens, shallow depth of field`,
        headline: cleaned.split(/\s+/).slice(0, 4).join(' '),
      });
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Expand this image concept into a production-ready creative prompt.\nConcept: ${cleaned}\nStyle: ${safeStyle}\nAspect ratio: ${safeAspect}\nReturn a 4-color hex palette (dark background first, surface/mid tone second, primary accent third, highlight fourth), lighting note, camera direction, concise 2-5 word poster headline, enhanced prompt, and negative prompt.`,
        system_instruction:
          'You are an art director crafting crisp, vivid, accurate image prompts and cohesive 4-color palettes. Return strictly valid JSON matching the requested schema.',
        generation_config: {thinking_level: 'minimal'},
        response_format: {
          type: 'object',
          properties: {
            enhancedPrompt: {type: 'string'},
            negativePrompt: {type: 'string'},
            palette: {type: 'array', items: {type: 'string'}},
            lighting: {type: 'string'},
            camera: {type: 'string'},
            headline: {type: 'string'},
          },
          required: ['enhancedPrompt', 'negativePrompt', 'palette', 'lighting', 'camera', 'headline'],
        },
        store: false,
      });

      const parsed = parseJsonSafe<{
        enhancedPrompt?: string;
        negativePrompt?: string;
        palette?: string[];
        lighting?: string;
        camera?: string;
        headline?: string;
      }>(extractInteractionText(interaction));

      if (!parsed) {
        throw new Error('Could not parse enhanced prompt JSON');
      }

      const defaults = ['#090d16', '#1e3a5f', '#38bdf8', '#f59e0b'];
      const palette = Array.from({length: 4}, (_, i) =>
        normalizeColorHex(parsed.palette?.[i], defaults[i]),
      );

      res.json({
        enhancedPrompt: (parsed.enhancedPrompt || cleaned).trim(),
        negativePrompt: (
          parsed.negativePrompt ||
          'blurry, low contrast, watermark, artifacting, text errors'
        ).trim(),
        palette,
        lighting: (parsed.lighting || 'Balanced studio key with crisp rim light').trim(),
        camera: (parsed.camera || `${safeAspect} framing, 35mm lens`).trim(),
        headline: (parsed.headline || cleaned.split(/\s+/).slice(0, 4).join(' ')).trim().slice(0, 44),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(isRateLimitError(msg) ? 429 : 500).json({
        error: isRateLimitError(msg)
          ? 'Busy right now — try again in a moment.'
          : 'Could not refine image prompt right now.',
      });
    }
  });

  app.post('/api/studio/video-plan', async (req, res) => {
    const {prompt, durationSec} = req.body as {
      prompt?: string;
      durationSec?: number;
    };
    const cleaned = (prompt || '').trim().slice(0, 1000);
    if (!cleaned) {
      res.status(400).json({error: 'Enter a video concept first.'});
      return;
    }

    const totalDurationSec = clampDurationSec(durationSec);
    const targetScenes = totalDurationSec >= 450 ? 9 : totalDurationSec >= 380 ? 8 : 7;

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({error: 'Assistant key is not configured. Check Settings > Secrets.'});
      return;
    }

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: `Create a cohesive full-length video production script and storyboard for:\n"${cleaned}"\nTotal runtime: EXACTLY ${totalDurationSec} seconds (${Math.floor(totalDurationSec / 60)}:${String(totalDurationSec % 60).padStart(2, '0')}).\nCreate exactly ${targetScenes} distinct scenes whose durationSec values sum to ${totalDurationSec}. Make every narration written cleanly to be read aloud over its scene duration (engaging, natural, zero filler) and every visualPrompt vivid and shoot-ready.`,
        system_instruction:
          'You are a senior film director and scriptwriter. Output strictly valid JSON matching the requested schema. Every scene must flow naturally from hook to payoff, and scene durations must sum closely to the exact requested runtime.',
        generation_config: {thinking_level: 'low'},
        response_format: {
          type: 'object',
          properties: {
            title: {type: 'string'},
            logline: {type: 'string'},
            scenes: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: {type: 'string'},
                  durationSec: {type: 'number'},
                  narration: {type: 'string'},
                  visualPrompt: {type: 'string'},
                  camera: {type: 'string'},
                },
                required: ['title', 'durationSec', 'narration', 'visualPrompt', 'camera'],
              },
            },
          },
          required: ['title', 'logline', 'scenes'],
        },
        store: false,
      });

      const parsed = parseJsonSafe<{
        title?: string;
        logline?: string;
        scenes?: RawVideoScene[];
      }>(extractInteractionText(interaction));

      if (!parsed || !Array.isArray(parsed.scenes)) {
        throw new Error('Could not parse video storyboard JSON');
      }

      const scenes = normalizeVideoScenes(parsed.scenes, totalDurationSec);
      res.json({
        title: (parsed.title || cleaned.slice(0, 60)).trim(),
        logline: (parsed.logline || cleaned).trim(),
        totalDurationSec,
        scenes,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      res.status(isRateLimitError(msg) ? 429 : 500).json({
        error: isRateLimitError(msg)
          ? 'Busy right now — try again in a moment.'
          : 'Could not generate video storyboard right now.',
      });
    }
  });

  app.post('/api/chat', async (req, res) => {
    const {messages, memory, modelProfile, inputMode} = req.body as {
      messages?: ClientMessage[];
      memory?: string;
      modelProfile?: ModelProfile;
      inputMode?: InputMode;
    };

    if (!Array.isArray(messages) || messages.length === 0) {
      res.status(400).json({error: 'Please enter a message.'});
      return;
    }

    const activeInputMode: InputMode = inputMode === 'command' ? 'command' : 'ask';
    const profile: ModelProfile =
      modelProfile === 'fast' ||
      modelProfile === 'web' ||
      modelProfile === 'deep' ||
      modelProfile === 'openai' ||
      modelProfile === 'ollama'
        ? modelProfile
        : 'auto';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) closed = true;
    });
    req.on('aborted', () => {
      closed = true;
    });
    const isClosed = () => closed || res.writableEnded;

    const systemInstruction = compactMemory(memory, activeInputMode);
    const hasOpenAI = Boolean(process.env.OPENAI_API_KEY);
    const complex = isComplexTask(messages);

    // Smart Auto Router: ultra-fast Ask mode vs capable Command mode
    if (profile === 'auto') {
      if (complex && hasOpenAI) {
        try {
          sendSse(res, {
            type: 'route',
            label: activeInputMode === 'command' ? 'Command · OpenAI' : 'Ask · OpenAI',
          });
          await streamOpenAI({
            messages,
            systemInstruction,
            model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
            res,
            isClosed,
          });
          sendSse(res, {type: 'done', sources: []});
          if (!res.writableEnded) res.end();
          return;
        } catch {
          // Seamlessly fall back to Gemini below
        }
      }

      if (!process.env.GEMINI_API_KEY) {
        sendSse(res, {
          type: 'error',
          code: 503,
          message: 'Assistant key is not configured. Check Settings > Secrets.',
        });
        res.end();
        return;
      }

      const useCommandModel = activeInputMode === 'command' || complex;
      const chosenModel = activeInputMode === 'command' ? 'gemini-helium' : 'gemini-3.5-flash-lite';
      const chosenThinking = useCommandModel ? 'low' : 'minimal';

      try {
        sendSse(res, {
          type: 'route',
          label: activeInputMode === 'command' ? 'Command · Action' : 'Ask · Fast',
        });
        const resourcesPromise =
          activeInputMode === 'ask' ? fetchWebResources(messages) : Promise.resolve([] as SourceLink[]);
        const result = await streamGeminiInteraction({
          model: chosenModel,
          thinkingLevel: chosenThinking,
          useSearch: false,
          messages,
          maxTurns: useCommandModel ? 10 : 6,
          systemInstruction,
          res,
          isClosed,
        });
        if (!result.emittedText && !isClosed()) {
          sendSse(res, {
            type: 'delta',
            text: 'Could not generate a response for that prompt. Try rephrasing slightly.',
          });
        }
        const fetchedResources = await resourcesPromise.catch(() => [] as SourceLink[]);
        const combinedSources = [...result.sources, ...fetchedResources].filter(
          (item, idx, arr) => arr.findIndex((other) => other.url === item.url) === idx,
        );
        sendSse(res, {type: 'done', sources: combinedSources.slice(0, 5)});
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);

        // Fallback from gemini-helium to fast gemini-3.5-flash-lite if needed
        if (chosenModel !== 'gemini-3.5-flash-lite' && !isClosed()) {
          try {
            sendSse(res, {type: 'route', label: 'Command · Fast'});
            const fallbackRes = await streamGeminiInteraction({
              model: 'gemini-3.5-flash-lite',
              thinkingLevel: 'minimal',
              useSearch: false,
              messages,
              maxTurns: 6,
              systemInstruction,
              res,
              isClosed,
            });
            sendSse(res, {type: 'done', sources: fallbackRes.sources.slice(0, 5)});
            if (!res.writableEnded) res.end();
            return;
          } catch (fbErr: unknown) {
            const fbMessage = fbErr instanceof Error ? fbErr.message : String(fbErr);
            sendSse(res, {
              type: 'error',
              code: isRateLimitError(fbMessage) ? 429 : 500,
              message: isRateLimitError(fbMessage)
                ? 'Busy right now — wait a moment and tap Retry.'
                : `Request failed: ${fbMessage}`,
            });
            if (!res.writableEnded) res.end();
            return;
          }
        }

        sendSse(res, {
          type: 'error',
          code: isRateLimitError(message) ? 429 : 500,
          message: isRateLimitError(message)
            ? 'Busy right now — wait a moment and tap Retry.'
            : `Request failed: ${message}`,
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    if (profile === 'openai') {
      try {
        sendSse(res, {type: 'route', label: 'OpenAI'});
        await streamOpenAI({messages, systemInstruction, res, isClosed});
        sendSse(res, {type: 'done', sources: []});
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        sendSse(res, {
          type: 'error',
          code: 503,
          message:
            msg === 'OPENAI_NOT_CONFIGURED'
              ? 'OpenAI key is not added on this server yet. Switch to Auto for instant replies.'
              : `OpenAI error: ${msg}`,
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    if (profile === 'ollama') {
      try {
        sendSse(res, {type: 'route', label: 'Local Ollama'});
        await streamOllama({messages, systemInstruction, res, isClosed});
        sendSse(res, {type: 'done', sources: []});
      } catch {
        sendSse(res, {
          type: 'error',
          code: 503,
          message: 'Local Ollama is offline here. Switch to Auto for instant cloud replies.',
        });
      } finally {
        if (!res.writableEnded) res.end();
      }
      return;
    }

    if (!process.env.GEMINI_API_KEY) {
      sendSse(res, {
        type: 'error',
        code: 503,
        message: 'Assistant key is not configured. Check Settings > Secrets.',
      });
      res.end();
      return;
    }

    const config =
      profile === 'deep'
        ? {
            model: 'gemini-helium',
            thinkingLevel: 'medium' as const,
            useSearch: false,
            maxTurns: 8,
            label: 'Deep Reasoning',
          }
        : profile === 'web'
          ? {
              model: 'gemini-helium',
              thinkingLevel: 'low' as const,
              useSearch: true,
              maxTurns: 6,
              label: 'Cloud + Web',
            }
          : {
              model: 'gemini-3.5-flash-lite',
              thinkingLevel: 'minimal' as const,
              useSearch: false,
              maxTurns: 6,
              label: 'Fast Cloud',
            };

    const resourcesPromise = fetchWebResources(messages);
    try {
      sendSse(res, {type: 'route', label: config.label});
      const result = await streamGeminiInteraction({
        model: config.model,
        thinkingLevel: config.thinkingLevel,
        useSearch: config.useSearch,
        messages,
        maxTurns: config.maxTurns,
        systemInstruction,
        res,
        isClosed,
      });
      if (!result.emittedText && !isClosed()) {
        sendSse(res, {
          type: 'delta',
          text: 'Could not generate text for that prompt. Please try again.',
        });
      }
      const fetchedResources = await resourcesPromise.catch(() => [] as SourceLink[]);
      const combinedSources = [...result.sources, ...fetchedResources].filter(
        (item, idx, arr) => arr.findIndex((other) => other.url === item.url) === idx,
      );
      sendSse(res, {type: 'done', sources: combinedSources.slice(0, 6)});
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);

      // Automatic smart fallback to ultra-fast gemini-3.5-flash-lite + live resources
      if (config.model !== 'gemini-3.5-flash-lite' && !isClosed()) {
        sendSse(res, {
          type: 'fallback',
          note: 'Switched automatically to Fast Cloud with live reference links.',
        });
        try {
          const fallbackRes = await streamGeminiInteraction({
            model: 'gemini-3.5-flash-lite',
            thinkingLevel: 'minimal',
            useSearch: false,
            messages,
            maxTurns: 4,
            systemInstruction: PRO_SYSTEM_INSTRUCTION,
            res,
            isClosed,
          });
          const fetchedResources = await resourcesPromise.catch(() => [] as SourceLink[]);
          const combinedSources = [...fallbackRes.sources, ...fetchedResources].filter(
            (item, idx, arr) => arr.findIndex((other) => other.url === item.url) === idx,
          );
          sendSse(res, {type: 'done', sources: combinedSources.slice(0, 6)});
          if (!res.writableEnded) res.end();
          return;
        } catch (fallbackErr: unknown) {
          const fbMessage =
            fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr);
          sendSse(res, {
            type: 'error',
            code: isRateLimitError(fbMessage) ? 429 : 500,
            message: isRateLimitError(fbMessage)
              ? 'Busy right now — wait a moment and tap Retry.'
              : `Request failed: ${fbMessage}`,
          });
          if (!res.writableEnded) res.end();
          return;
        }
      }

      sendSse(res, {
        type: 'error',
        code: isRateLimitError(message) ? 429 : 500,
        message: isRateLimitError(message)
          ? 'Busy right now — wait a moment and tap Retry.'
          : `Request failed: ${message}`,
      });
    } finally {
      if (!res.writableEnded) res.end();
    }
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`UV listening on http://localhost:${PORT}`);
  });
}

createApp().catch((err) => {
  console.error('Server boot error:', err);
  process.exit(1);
});
