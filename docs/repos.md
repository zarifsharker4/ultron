# Repos studied for Ultron

Research date: 19 December 2026. Each repo was read from its public GitHub page and README
(description and first part of README were fetched; no repo was copied into this project and
no full clone was kept). Every entry says what is great about the repo and which feature was
taken into Ultron.

## Chat apps and assistant front ends

| # | Repo | Link | What is great about it | Taken into Ultron |
|---|------|------|------------------------|-------------------|
| 1 | open-webui/open-webui | https://github.com/open-webui/open-webui | Friendly chat UI that works with Ollama and many OpenAI-style APIs. Strong model picker and clean empty states. | Model/brain chip in the chat toolbar, quick model switch, clean empty-chat screen with suggestion chips. |
| 2 | danny-avila/LibreChat | https://github.com/danny-avila/LibreChat | One chat window for OpenAI, Claude, Gemini, DeepSeek and local models. Good multi-provider settings and key presets. | Several keys from different providers side by side, each with its own model, one active key for chat. |
| 3 | lobehub/lobe-chat | https://github.com/lobehub/lobe-chat | Very polished dark theme, strong mobile layout, assistant "persona" naming. | Assistant name as a first-class setting, dark red/black theme, phone-first layout. |
| 4 | Mintplex-Labs/anything-llm | https://github.com/Mintplex-Labs/anything-llm | Local-first "own your data" message and one place for models, keys and settings. | "Everything on this device" promise, Local Brain screen as the single place for models. |
| 5 | janhq/jan | https://github.com/janhq/jan | Offline desktop assistant with a simple model downloader that shows size and fit. | In-app model download with progress bar, size, RAM fit badges and delete button. |
| 6 | CherryHQ/cherry-studio | https://github.com/CherryHQ/cherry-studio | Model list per provider, quick key testing, desktop sidebar layout. | Desktop sidebar with numbered shortcuts, provider model lists per key, one-click key test. |
| 7 | SillyTavern/SillyTavern | https://github.com/SillyTavern/SillyTavern | Power-user chat settings, character cards, prompt control, local storage. | Long chat history, per-chat titles, clear/delete chat, local history list. |
| 8 | chatboxai/chatbox | https://github.com/chatboxai/chatbox | Simple cross-platform AI client (Windows, Linux, Android, iOS) with local key storage. | One code base for web, Android, iOS, Windows and Linux; keys stored only on the device. |
| 9 | nbonamy/witsy | https://github.com/nbonamy/witsy | Native-feeling desktop assistant with keyboard shortcuts and a minimal layout. | Desktop keyboard shortcuts (Ctrl/Alt+1..6, Ctrl+K, Ctrl+/, Esc). |
| 10 | Vali-98/ChatterUI | https://github.com/Vali-98/ChatterUI | Mobile front end that runs local models and also connects to API providers. | One chat that can use either a local model or a cloud key. |
| 11 | huggingface/chat-ui | https://github.com/huggingface/chat-ui | Clean, fast chat UI; model selector; settings panel. | Compact chat bubbles, settings panel grouped in cards. |
| 12 | vercel/ai-chatbot | https://github.com/vercel/ai-chatbot | Great streaming chat UX, chat history sidebar, clear send/stop button states. | Send button turns into a stop button while the assistant is working; history sidebar. |
| 13 | assistant-ui/assistant-ui | https://github.com/assistant-ui/assistant-ui | React chat primitives: message parts, avatars, typing indicator, composer. | Assistant avatar slot, "thinking" bubble with spinner, tidy composer. |
| 14 | nomic-ai/gpt4all | https://github.com/nomic-ai/gpt4all | Local LLM app with a simple model catalog, install and chat flow. | Built-in catalog with download from Hugging Face, install, run, remove. |
| 15 | oobabooga/text-generation-webui | https://github.com/oobabooga/text-generation-webui | Many inference backends in one desktop tool; clear local/private focus. | Engine abstraction: native llama.cpp on Android, llama.cpp WebAssembly on web/desktop. |
| 16 | KoboldAI/KoboldAI-Client | https://github.com/KoboldAI/KoboldAI-Client | Lightweight GGUF/CPU-friendly local stories and chat; points to KoboldCpp for single-file CPU use. | Small Q4 models picked for weak phones (0.5B-1.5B) and bigger 7B models for PCs. |

## Local model engines and phone/edge runners

| # | Repo | Link | What is great about it | Taken into Ultron |
|---|------|------|------------------------|-------------------|
| 17 | ggml-org/llama.cpp | https://github.com/ggml-org/llama.cpp | The reference C/C++ GGUF engine for CPU inference, with an Android build path. | Real GGUF runner: native JNI library (tag b4568, baseline armv8-a + armeabi-v7a) on Android and WebAssembly (wllama 4.1) on web/Electron. |
| 18 | ollama/ollama | https://github.com/ollama/ollama | Simple model pull/run experience and great model naming. | One-click "Download" then "Load and use" model flow; readable model names and sizes. |
| 19 | mudler/LocalAI | https://github.com/mudler/LocalAI | OpenAI-compatible local engine with clear errors and broad model support. | OpenAI-compatible request shape, readable error boxes when a model fails. |
| 20 | Mozilla-Ocho/llamafile | https://github.com/mozilla-ai/llamafile | Single-file local LLM distribution; runs anywhere. | Idea of a self-contained, no-account binary; kept as reference for a future single executable. |
| 21 | mlc-ai/mlc-llm | https://github.com/mlc-ai/mlc-llm | Compiles LLMs for phones, browsers and GPUs (MLC / WebLLM). | Considered for phone GPU use; WebGPU support check noted as a future upgrade. |
| 22 | google/gemma.cpp | https://github.com/google/gemma.cpp | Small dependency-free C++ inference for Gemma models. | Gemma 2 2B added to the catalog as an alternative small model. |
| 23 | tinygrad/tinygrad | https://github.com/tinygrad/tinygrad | Tiny deep-learning framework, shows how little code inference really needs. | Kept the app core tiny: one store, no backend, no framework bloat. |
| 24 | alichherawalla/pocketpal-ai | https://github.com/alichherawalla/pocketpal-ai | "Language models directly to your phone": on-device GGUF downloads with progress and memory tips. | Phone-first model screen: RAM check, fit badges, progress with MB/GB and percent, cancel. |
| 25 | shubham0204/SmolChat-Android | https://github.com/shubham0204/SmolChat-Android | Runs any GGUF SLM/LLM fully on-device in Android; also has a PocketPal fork. | Android native llama.cpp bridge (JNI) and small-model-first catalog for 4 GB phones. |
| 26 | HatsyRei/maid-native | https://github.com/HatsyRei/maid-native | Lightweight native Android app for OpenAI-compatible endpoints. | Lightweight Android shell; no heavy SDKs, small APK, fast start. |
| 27 | judejulius/jarvis | https://github.com/judejulius/jarvis | Android voice assistant that controls apps; supports Claude, OpenAI and local models. | Chat history, tools and settings structure inspiration (via Vecna). |
| 28 | zarifsharker4/vecna | https://github.com/zarifsharker4/vecna | Zarif's Kotlin Android assistant fork of Jarvis: home, models, settings, downloads screens, dark look. **Read only, not modified.** | Kept Vecna's useful ideas: chat with history, tools, local model screen, settings, dark theme; rebuilt as a cross-platform web core. |

## Agents, tools, automation and search

| # | Repo | Link | What is great about it | Taken into Ultron |
|---|------|------|------------------------|-------------------|
| 29 | All-Hands-AI/OpenHands | https://github.com/OpenHands/OpenHands | Open agent platform with sandboxed tools and clear task/step display. | Local tools (time, calculator, rename) that run without any model call. |
| 30 | langgenius/dify | https://github.com/langgenius/dify | Visual agent workflows and tool catalog; strong model abstraction. | Provider registry: one table describing API style, base URL and model list per provider. |
| 31 | khoj-ai/khoj | https://github.com/khoj-ai/khoj | Personal AI "second brain", chat with docs, local or online models. | Noted for a future offline notes memory; memory kept out of v1 to stay small. |
| 32 | continuedev/continue | https://github.com/continuedev/continue | Open coding agent with clean model/provider config and context providers. | Slash-command style input ("/help", "/calc", "/rename") in the chat composer. |
| 33 | FlowiseAI/Flowise | https://github.com/FlowiseAI/Flowise | Drag-and-drop agent flows with many model connectors. | Provider table designed so new providers are one small record. |
| 34 | n8n-io/n8n | https://github.com/n8n-io/n8n | Workflow automation with 400+ integrations; strong retry/error handling. | Readable, retry-friendly error messages for every network and model failure. |
| 35 | openinterpreter/open-interpreter | https://github.com/open-interpreter/open-interpreter | Natural language to local code execution. | Not included in v1 (no code execution on device for safety); listed as future work. |
| 36 | KoljaB/RealtimeVoiceChat | https://github.com/KoljaB/RealtimeVoiceChat | Natural low-latency spoken conversation with AI. | Voice input/output listed as a follow-up; no microphone permission is requested in v1. |
| 37 | SWE-agent/SWE-agent | https://github.com/SWE-agent/SWE-agent | Agent-computer interface that turns a GitHub issue into a fix. | "Rename Ultron" natural-language command that changes the app itself. |
| 38 | cline/cline | https://github.com/cline/cline | IDE coding agent with explicit approval steps. | Every destructive action (remove key, delete model, wipe data) needs an explicit confirm. |
| 39 | block/goose | https://github.com/block/goose | Extensible open agent for install, execute, edit and test. | Tools screen concept: small built-in tools always available offline. |
| 40 | dyad-sh/dyad | https://github.com/dyad-sh/dyad | Local open-source AI app builder for power users. | Local app with no account and no cloud dependency. |
| 41 | huggingface/smolagents | https://github.com/huggingface/smolagents | Barebones library for agents that think in code; small and clear. | Keep it small: no agent framework, plain TypeScript functions. |
| 42 | microsoft/autogen | https://github.com/microsoft/autogen | Multi-agent framework with strong abstractions. | Not included in v1; single assistant only. |
| 43 | crewAIInc/crewAI | https://github.com/crewAIInc/crewAI | Role-based multi-agent orchestration. | Not included in v1; listed in roadmap. |
| 44 | Significant-Gravitas/AutoGPT | https://github.com/Significant-Gravitas/AutoGPT | Early autonomous agent with long-term memory ideas. | Roadmap only. |
| 45 | run-llama/llama_index | https://github.com/run-llama/llama_index | Document ingestion, indexes and RAG queries. | Roadmap: chat with local documents on device. |
| 46 | mem0ai/mem0 | https://github.com/mem0ai/mem0 | Memory layer for agents with add/search/update. | Roadmap: on-device memory store (kept out of v1 for privacy and size). |
| 47 | ItzCrazyKns/Perplexica | https://github.com/ItzCrazyKns/Perplexica | AI answer engine with cited web sources. | Roadmap: optional web-search tool. |
| 48 | searxng/searxng | https://github.com/searxng/searxng | Private metasearch with no user tracking. | Privacy stance copied: no analytics, no tracking, no telemetry. |

## "Ultron" and "Jarvis" projects

| # | Repo | Link | What is great about it | Taken into Ultron |
|---|------|------|------------------------|-------------------|
| 49 | codeWithNitish01/OpenUltron | https://github.com/codeWithNitish01/OpenUltron | Popular open-source voice "Ultron" for PC; speaker lock; works for $0; HUD-style look. | The Ultron name and HUD feel: dark red/black, round spinning orb, "Hello. I am Ultron." start screen. |
| 50 | ProjectJarvisTech/ULTRON-main | https://github.com/ProjectJarvisTech/ULTRON-main | Personal AI assistant project with a simple command style. | Chat command style ("/time", "/calc", "rename Ultron to ..."). |
| 51 | Priler/jarvis | https://github.com/Priler/jarvis | Offline, privacy-respecting voice assistant in Rust. | Privacy-first rule: no account, no sign-in, no telemetry. |

## Summary

- 51 repos studied in total (48 upstream projects + 3 Ultron/Jarvis projects + Vecna).
- Strongest ideas merged into Ultron: multi-provider key center (LibreChat, Cherry Studio),
  in-app GGUF download and phone-friendly fit checks (PocketPal, SmolChat, Jan, GPT4All),
  real llama.cpp on-device engine (llama.cpp, SmolChat-Android), one chat for local and cloud
  models (ChatterUI, open-webui), dark mobile-first UI (Lobe Chat, Vecna), and strict privacy
  with no account (AnythingLLM, Jan, OpenUltron, Priler/jarvis).
- Weaker repos still gave useful ideas: simple command lists (ULTRON-main), single-file
  distribution (llamafile), and plain "download then run" flows (GPT4All, KoboldAI).
