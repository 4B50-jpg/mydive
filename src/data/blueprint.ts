import type {BuildMode} from '../types/chat';

export interface ArchitectureOption {
  id: BuildMode;
  label: string;
  title: string;
  subtitle: string;
  summary: string;
  recommended?: boolean;
  specs: Array<{key: string; value: string}>;
  highlights: string[];
  setupCommand: string;
  envSnippet: string;
}

export const ARCHITECTURE_OPTIONS: ArchitectureOption[] = [
  {
    id: 'option-b',
    label: 'Option B',
    title: 'Cloud Brain + Local Hands',
    subtitle: 'Smarter · Faster to build',
    summary:
      'Internet needed, but much more intelligent. Any normal laptop can run it because the heavy AI thinking happens in the cloud while Python executes commands on your PC.',
    recommended: true,
    specs: [
      {key: 'Brain', value: 'Gemini API / OpenAI API / Groq API (free tier available)'},
      {key: 'Voice Input', value: 'Whisper or Gemini'},
      {key: 'Voice Output', value: 'pyttsx3 / Piper TTS'},
      {key: 'Hands', value: 'Python running on your PC'},
    ],
    highlights: [
      'Best choice to start with — fast responses and smart reasoning',
      'Works smoothly on low-spec or normal laptops',
      'Same Python executor code as Option A; swap only the brain later',
    ],
    setupCommand:
      'pip install pyautogui pygetwindow psutil requests speechrecognition faster-whisper pyttsx3 pynput google-genai python-dotenv',
    envSnippet: `# .env (keep private, never commit)
GEMINI_API_KEY=your_gemini_key_here
# Optional alternatives:
# OPENAI_API_KEY=your_openai_key_here
# GROQ_API_KEY=your_groq_key_here`,
  },
  {
    id: 'option-a',
    label: 'Option A',
    title: '100% Local / Offline / Private',
    subtitle: 'Best for Personal PC',
    summary:
      'No internet, no API cost, and your data stays completely on your PC. Great once you have your executor commands working and want full offline privacy.',
    specs: [
      {key: 'Brain', value: 'Ollama + Llama 3.1 8B / Qwen 2.5 7B / Mistral'},
      {key: 'Voice Input', value: 'Whisper (faster-whisper)'},
      {key: 'Voice Output', value: 'Piper TTS / pyttsx3'},
      {key: 'Hands', value: 'Python running on your PC'},
    ],
    highlights: [
      'Zero API costs and works without internet',
      'All chats, files, and voice stay on your machine',
      'Needs stronger RAM or an NVIDIA GPU for fast replies',
    ],
    setupCommand:
      'ollama pull qwen2.5:7b && pip install pyautogui pygetwindow psutil requests speechrecognition faster-whisper pyttsx3 pynput',
    envSnippet: `# Local Ollama endpoint (no API key needed)
AI_PROVIDER=ollama
OLLAMA_URL=http://localhost:11434/api/chat
OLLAMA_MODEL=qwen2.5:7b`,
  },
];

export const SOFTWARE_REQUIREMENTS = [
  {name: 'Python 3.10+', note: 'Core runtime for commands, voice, and memory'},
  {name: 'VS Code', note: 'Code editor for building and testing functions'},
  {name: 'Ollama', note: 'Required only for Option A (100% local offline brain)'},
];

export const PYTHON_LIBRARIES = [
  {name: 'pyautogui', role: 'Mouse, keyboard, typing, and screenshots'},
  {name: 'pygetwindow', role: 'Find, focus, minimize, or close windows'},
  {name: 'psutil', role: 'System info, running apps, and process control'},
  {name: 'requests', role: 'Call Ollama or Cloud REST APIs cleanly'},
  {name: 'speechrecognition', role: 'Simple microphone listening trigger'},
  {name: 'faster-whisper', role: 'Fast offline speech-to-text transcription'},
  {name: 'pyttsx3', role: 'Instant offline voice replies'},
  {name: 'pynput', role: 'Global hotkeys and instant stop key listener'},
];

export const HARDWARE_TIERS = [
  {
    tier: 'Minimum',
    ram: '8 GB RAM',
    processor: 'i5 / Ryzen 5',
    capability: 'Can run 3B model, slow',
  },
  {
    tier: 'Good',
    ram: '16 GB RAM',
    processor: 'i7 / Ryzen 7',
    capability: 'Can run 7B–8B model smoothly',
  },
  {
    tier: 'Best',
    ram: '16 GB+ RAM',
    processor: 'NVIDIA GPU 6 GB+ VRAM',
    capability: 'Very fast local replies',
  },
];

export interface CommandItem {
  id: string;
  level: '1' | '2' | '3';
  phase: string;
  name: string;
  description: string;
  signature: string;
  confirmFirst?: boolean;
  askPrompt: string;
}

export const COMMAND_LEVELS: Array<{
  id: '1' | '2' | '3';
  title: string;
  timeline: string;
  summary: string;
}> = [
  {
    id: '1',
    title: 'Level 1 — Basic',
    timeline: 'Week 1',
    summary: 'Reliable daily commands executed through clean Python functions.',
  },
  {
    id: '2',
    title: 'Level 2 — Smart',
    timeline: 'Week 2–3',
    summary: 'Reads files, runs code, controls PC settings, and summarizes your screen text.',
  },
  {
    id: '3',
    title: 'Level 3 — Real Agent',
    timeline: 'Advanced',
    summary:
      'Sees your screen with Vision AI, clicks buttons, fills forms, and completes multi-step tasks. Level 3 is where it becomes like JARVIS.',
  },
];

export const COMMAND_CATALOG: CommandItem[] = [
  // Level 1 - Basic (Week 1)
  {
    id: 'l1-apps',
    level: '1',
    phase: 'Week 1',
    name: 'Open or close apps',
    description: 'Launch Chrome, VS Code, Notepad, or close running apps safely.',
    signature: 'open_app("chrome") / close_app("notepad")',
    askPrompt: 'Write Python functions open_app(name) and close_app(name) for Windows using subprocess and psutil.',
  },
  {
    id: 'l1-web',
    level: '1',
    phase: 'Week 1',
    name: 'Open websites & search Google or YouTube',
    description: 'Jump to any URL or run a direct Google / YouTube search.',
    signature: 'search_web("google", "python tutorials")',
    askPrompt: 'Write Python functions open_website(url), search_google(query), and search_youtube(query) using webbrowser.',
  },
  {
    id: 'l1-music',
    level: '1',
    phase: 'Week 1',
    name: 'Play music',
    description: 'Play local tracks or open your preferred YouTube / Spotify playlist.',
    signature: 'play_music("lofi beats")',
    askPrompt: 'Write a simple Python function play_music(query) that works on Windows.',
  },
  {
    id: 'l1-time',
    level: '1',
    phase: 'Week 1',
    name: 'Tell time & date',
    description: 'Return the current local time, day of week, and full date.',
    signature: 'get_time_date()',
    askPrompt: 'Write a Python function get_time_date() that returns a friendly spoken string.',
  },
  {
    id: 'l1-power',
    level: '1',
    phase: 'Week 1',
    name: 'Shutdown or restart PC',
    description: 'Always pauses to ask confirmation before running power commands.',
    signature: 'system_power("restart")',
    confirmFirst: true,
    askPrompt: 'Write a safe Windows Python function system_power(action) with mandatory user confirmation before shutdown or restart.',
  },
  {
    id: 'l1-shot',
    level: '1',
    phase: 'Week 1',
    name: 'Take screenshot',
    description: 'Save a timestamped PNG screenshot to your Pictures folder.',
    signature: 'take_screenshot()',
    askPrompt: 'Write a Python function take_screenshot() using pyautogui that saves to Pictures with a timestamp.',
  },
  {
    id: 'l1-files',
    level: '1',
    phase: 'Week 1',
    name: 'Create folder or file',
    description: 'Create organized folders and text/code files at a given path.',
    signature: 'create_file("notes.txt", "hello")',
    askPrompt: 'Write Python functions create_folder(path) and create_file(path, content) safely using pathlib.',
  },
  {
    id: 'l1-type',
    level: '1',
    phase: 'Week 1',
    name: 'Type text',
    description: 'Type dictated or generated text directly into the active window.',
    signature: 'type_text("hello world")',
    askPrompt: 'Write a Python function type_text(text) using pyautogui with a tiny safe delay.',
  },

  // Level 2 - Smart (Week 2-3)
  {
    id: 'l2-pdf',
    level: '2',
    phase: 'Week 2–3',
    name: 'Read files & PDFs and answer',
    description: 'Extract text from local PDFs, docs, or notes so the brain can answer questions.',
    signature: 'read_document("report.pdf")',
    askPrompt: 'Write a Python function read_document(path) that extracts text from TXT, MD, and PDF files for an LLM.',
  },
  {
    id: 'l2-code',
    level: '2',
    phase: 'Week 2–3',
    name: 'Write code and run it',
    description: 'Generate a script, save it inside a workspace folder, and capture output/errors.',
    signature: 'run_python_script("task.py")',
    askPrompt: 'Write a safe Python function run_python_script(path) that runs code with a timeout and captures stdout and stderr.',
  },
  {
    id: 'l2-msg',
    level: '2',
    phase: 'Week 2–3',
    name: 'Send WhatsApp or Email draft',
    description: 'Prepare drafts automatically and ask confirmation before anything is sent.',
    signature: 'draft_email(to, subject, body)',
    confirmFirst: true,
    askPrompt: 'Write Python functions draft_email() and draft_whatsapp() that prepare drafts and require confirmation before sending.',
  },
  {
    id: 'l2-vol',
    level: '2',
    phase: 'Week 2–3',
    name: 'Control volume & brightness',
    description: 'Adjust Windows system audio level or screen brightness by percentage.',
    signature: 'set_volume(40) / set_brightness(70)',
    askPrompt: 'Write Python functions to control Windows volume and screen brightness cleanly.',
  },
  {
    id: 'l2-find',
    level: '2',
    phase: 'Week 2–3',
    name: 'Find files on PC',
    description: 'Search Documents, Downloads, and project folders by filename or extension.',
    signature: 'find_files("resume")',
    askPrompt: 'Write a fast Python function find_files(query, root_folder) that skips node_modules and returns top matches.',
  },
  {
    id: 'l2-clip',
    level: '2',
    phase: 'Week 2–3',
    name: 'Summarize clipboard text',
    description: 'Read copied text from your clipboard and send it to the brain for a quick summary.',
    signature: 'read_clipboard()',
    askPrompt: 'Write a Python function read_clipboard() and show how to pass it to Gemini or Ollama for summarization.',
  },

  // Level 3 - Real Agent (Advanced)
  {
    id: 'l3-vision',
    level: '3',
    phase: 'Advanced',
    name: 'See your screen (Screenshot + Vision AI)',
    description: 'Capture the screen, resize cleanly, and ask a vision model what is visible.',
    signature: 'inspect_screen("what error is shown?")',
    askPrompt: 'Show how to capture a screenshot in Python, encode it as base64, and send it to Gemini Vision API to describe UI coordinates.',
  },
  {
    id: 'l3-click',
    level: '3',
    phase: 'Advanced',
    name: 'Click buttons by itself',
    description: 'Translate normalized vision coordinates back to your monitor and click accurately.',
    signature: 'click_at(x, y)',
    askPrompt: 'Write a Python Vision-to-PyAutoGUI coordinate mapper with a safe Esc kill-switch to stop clicking immediately.',
  },
  {
    id: 'l3-forms',
    level: '3',
    phase: 'Advanced',
    name: 'Fill forms automatically',
    description: 'Read input fields on screen, type saved profile details, and pause before submit.',
    signature: 'fill_form(fields)',
    confirmFirst: true,
    askPrompt: 'Design a safe Python loop for filling web or desktop forms while pausing for confirmation before submitting.',
  },
  {
    id: 'l3-multi',
    level: '3',
    phase: 'Advanced',
    name: 'Multi-step project tasks',
    description: 'Example: "Open my project, run it, fix errors, and open localhost."',
    signature: 'run_agent_goal(goal)',
    askPrompt: 'Write a simple multi-step Python agent loop that opens a project, runs it, reads errors, proposes a fix, and opens localhost.',
  },
];

export interface BuildStep {
  id: string;
  number: string;
  title: string;
  goal: string;
  detail: string;
  code: string;
  askPrompt: string;
}

export const BUILD_STEPS: BuildStep[] = [
  {
    id: 'step-1',
    number: '01',
    title: 'Create Executor',
    goal: 'Write 15–20 Python functions first. One function = one command.',
    detail:
      'Keep every PC action small, predictable, and testable by itself before adding any AI model.',
    code: `# executor.py
import datetime, os, subprocess, webbrowser
import pyautogui

def open_app(name: str) -> str:
    apps = {"chrome": "chrome", "notepad": "notepad", "code": "code"}
    target = apps.get(name.lower(), name)
    subprocess.Popen(target, shell=True)
    return f"Opened {name}"

def open_website(url: str) -> str:
    if not url.startswith("http"):
        url = "https://" + url
    webbrowser.open(url)
    return f"Opened {url}"

def get_time_date() -> str:
    return datetime.datetime.now().strftime("%I:%M %p, %A %d %B %Y")

def take_screenshot(path: str = "screen.png") -> str:
    pyautogui.screenshot(path)
    return f"Saved screenshot to {path}"`,
    askPrompt: 'Give me a complete executor.py with 15 clean Level 1 Windows Python functions.',
  },
  {
    id: 'step-2',
    number: '02',
    title: 'Connect Brain',
    goal: 'Give the LLM the list of functions. Teach it: "If user says open chrome, call open_app(\'chrome\')"',
    detail:
      'Start with Option B (Gemini / Groq / OpenAI) for smart tool selection. Later swap the URL to Ollama for Option A using the exact same executor.',
    code: `# brain.py (swap provider between Cloud and Local Ollama)
SYSTEM_PROMPT = """
You are Alpha, a personal Windows PC assistant.
Available functions:
- open_app(name)
- open_website(url)
- get_time_date()
- take_screenshot()

If user says "open chrome", reply ONLY with JSON:
{"function": "open_app", "args": {"name": "chrome"}}
If it is a normal question, reply with:
{"function": "chat", "args": {"reply": "your helpful answer"}}
"""`,
    askPrompt: 'Write brain.py that supports both Gemini API (Option B) and Ollama local (Option A) with the same JSON function router.',
  },
  {
    id: 'step-3',
    number: '03',
    title: 'Add Chat UI',
    goal: 'Simple terminal first, then a clean mobile-like frontend.',
    detail:
      'Verify every command reliably in a Python terminal loop before connecting a web or mobile-friendly chat screen like this app.',
    code: `# main.py (start simple in terminal)
from executor import open_app, open_website, get_time_date, take_screenshot

TOOLS = {
    "open_app": open_app,
    "open_website": open_website,
    "get_time_date": get_time_date,
    "take_screenshot": take_screenshot,
}

while True:
    user_cmd = input("You: ").strip()
    if user_cmd.lower() in {"exit", "quit"}:
        break
    # pass user_cmd to brain -> execute matching tool in TOOLS`,
    askPrompt: 'How do I connect my Python main.py assistant to a clean local mobile-friendly web UI?',
  },
  {
    id: 'step-4',
    number: '04',
    title: 'Add Voice',
    goal: 'Wake word like "Hey Alpha" → listen → execute.',
    detail:
      'Use faster-whisper for fast, accurate offline transcription and pyttsx3 or Piper TTS for instant spoken replies.',
    code: `# voice.py
import pyttsx3
from faster_whisper import WhisperModel

tts = pyttsx3.init()
stt = WhisperModel("base", device="cpu", compute_type="int8")

def speak(text: str):
    tts.say(text)
    tts.runAndWait()

def is_wake_word(transcript: str) -> bool:
    return "hey alpha" in transcript.lower()`,
    askPrompt: 'Write a complete voice.py with wake word "Hey Alpha", faster-whisper transcription, and pyttsx3 replies.',
  },
  {
    id: 'step-5',
    number: '05',
    title: 'Add Memory',
    goal: 'Store your name, project paths, and favorite apps in a JSON / SQLite file.',
    detail:
      'Pass saved memory straight into the brain prompt so you never repeat your project locations or app nicknames.',
    code: `# memory.py
import json
from pathlib import Path

MEMORY_FILE = Path("memory.json")

DEFAULT_MEMORY = {
    "name": "",
    "project_paths": {},
    "favorite_apps": ["chrome", "code"],
}

def load_memory() -> dict:
    if MEMORY_FILE.exists():
        return json.loads(MEMORY_FILE.read_text(encoding="utf-8"))
    return DEFAULT_MEMORY.copy()

def save_memory(data: dict):
    MEMORY_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")`,
    askPrompt: 'Upgrade memory.py to use SQLite to store user preferences, past commands, and project paths.',
  },
  {
    id: 'step-6',
    number: '06',
    title: 'Add Safety',
    goal: 'Before delete, shutdown, or send — ask confirmation. Very important.',
    detail:
      'Block risky commands behind a clear confirmation prompt and keep a global stop hotkey (like Esc) to halt any multi-step task.',
    code: `# safety.py
DANGEROUS_ACTIONS = {"delete_file", "system_power", "send_email", "send_whatsapp"}

def confirm_action(action: str, detail: str) -> bool:
    if action not in DANGEROUS_ACTIONS:
        return True
    answer = input(f"[CONFIRM] Run {action} ({detail})? (y/n): ").strip().lower()
    return answer in {"y", "yes"}`,
    askPrompt: 'Write a safety.py module with confirmation checks and a global Escape key emergency stop using pynput.',
  },
];

export const ASSISTANT_STARTERS = [
  'Plan Option B setup',
  'Write a Level 1 Python tool',
  'Explain voice wake word',
  'Build safety confirmation helper',
];
