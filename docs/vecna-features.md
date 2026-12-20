# Vecna features in Ultron 2

Vecna v0.8.5 (`https://github.com/zarifsharker4/vecna`) is the base for Ultron 2.
Every Vecna feature is listed here. None is deleted. Features that need Android
native code are kept behind a platform note and a fallback on web and desktop.

| # | Feature | What it does | Vecna location | Ultron 2 location | Status |
|---|---------|--------------|----------------|-------------------|--------|
| 1 | Wake word | Offline "Hey Vecna" keyword spotting. | `app/.../voice/*`, `assets/wake-pieces.txt` | `src/screens/Chat.tsx` voice input where the browser allows; documented native limit | platform-limited |
| 2 | Natural conversation | Talk over Vecna and interrupt it. | `app/.../voice/*` | Chat streaming with Stop button | improved |
| 3 | One-breath commands | Short commands run without a prompt. | `app/.../router/FastCommandRouter.kt` | Slash commands in `src/lib/store.tsx` | ported |
| 4 | Offline speech recognition | Streaming Zipformer on device. | `app/.../voice/*` | Web Speech API where available | platform-limited |
| 5 | Voice choice | Kokoro or cloud voices. | `app/.../voice/*` | Browser speech synthesis fallback | platform-limited |
| 6 | Echo handling | Tells its own voice apart from yours. | `app/.../voice/*` | Browser audio stack | platform-limited |
| 7 | Phone control | Taps, types, scrolls, swipes, keys, opens apps. | `app/.../accessibility/VecnaAccessibilityService.kt`, `agent/PhoneAgent.kt` | Documented as Android-only; no web control | platform-limited |
| 8 | Screen screenshots | Takes screenshots for vision models. | `agent/*` | `src/lib/screen.ts` capture with consent where the browser allows | platform-limited |
| 9 | Ask user | Spoken question when needed. | `agent/*` (`ask_user`) | Chat text replies | ported |
| 10 | Wake and unlock | Wakes screen and asks for unlock. | `service/*` | Documented native-only | platform-limited |
| 11 | Show me how | Guides through Android settings. | `accessibility/GuideOverlay.kt`, `SettingsGuide.kt` | Documented native-only | platform-limited |
| 12 | Share to Vecna | Share text into the assistant. | `share/SharedText.kt` | Paste and import in chat | ported |
| 13 | Message to plan | Turn a message into a calendar event. | `share/MessagePlan.kt`, `ui/PlanDialog.kt` | Documented; chat can draft text plans | platform-limited |
| 14 | Personal routines | Study time and custom routines. | `routines/Routines.kt` | Documented as future work | platform-limited |
| 15 | Floating bubble | Small orb at screen edge. | `ui/FloatingBubble.kt` | Documented native-only | platform-limited |
| 16 | Dynamic Island | Pill showing task progress. | `ui/IslandViews.kt` | Documented native-only | platform-limited |
| 17 | Foreground service | Runs as a service and at boot. | `service/VecnaService.kt`, `BootReceiver.kt` | Web app runs in the browser; documented | platform-limited |
| 18 | Setup walkthrough | First-run permission flow. | `ui/OnboardingActivity.kt` | Start screen and `docs/testing.md` flow | ported |
| 19 | About you notes | Remembers facts about the user. | `memory/MemoryCore.kt` | Chat history on device; memory noted as future work | platform-limited |
| 20 | App tips | Tips for app layouts. | `agent/AppTips.kt` | Documented native-only | platform-limited |
| 21 | Crash reports | Offers a report after a crash. | `CrashReporter.kt` | `src/components/ErrorBoundary` and boot error screen | improved |
| 22 | Many models with backups | Primary plus backup models. | `brain/BrainModels.kt`, `ai/AiRouter.kt` | Multiple keys and active selection in `src/lib/store.tsx` | improved |
| 23 | Test connection | Test a model connection. | `agent/Llm.kt` | `testKey` in `src/lib/llm.ts` | ported |
| 24 | AI modes | Auto, online, offline. | `ai/AiMode.kt`, `AiRouter.kt` | Local toggle plus active key in `src/lib/store.tsx` | improved |
| 25 | Memory | Remember and forget facts. | `memory/*` | Chat history and IndexedDB; full memory noted as future work | platform-limited |
| 26 | On-phone model | Offline model runtime. | `runtime/*`, `brain/OfflineModel.kt` | `src/lib/llama.ts` with WASM and native bridge | ported |
| 27 | Instant commands | Fast offline commands. | `router/Commands.kt`, `FastCommandRouter.kt` | Slash commands in `src/lib/store.tsx` | ported |
| 28 | Hinglish and Hindi | Hindi command support. | `router/Lexicon.kt`, `PhraseCorrector.kt` | Documented as future work | platform-limited |
| 29 | Multi-step tasks | Multi-step phone tasks. | `router/MultiStep.kt` | Web tool loop for search and reading | improved |
| 30 | Task board and history | Task history. | `tasks/TaskBoard.kt`, `TaskHistory.kt` | Chat history in `src/lib/db.ts` | ported |
| 31 | Contact resolver | Match contacts. | `contacts/*` | Documented native-only | platform-limited |
| 32 | App router | Match apps and route tasks. | `router/AppMatcher.kt`, `TaskRouting.kt` | Documented native-only | platform-limited |
| 33 | Persona | Persona and reply language. | `persona/Persona.kt`, `ReplyLanguage.kt` | `src/lib/strings.ts` and rename flow | improved |
| 34 | Attachments | Attach content to chat. | `brain/Attachment.kt` | Text chat; file import noted as future work | platform-limited |
| 35 | Sensitive actions | Guard dangerous actions. | `agent/SensitiveActions.kt` | Confirm dialogs for delete, wipe and remove | ported |
| 36 | Sensitive filter | Filter sensitive data. | `memory/SensitiveFilter.kt` | Encrypted keys and no telemetry | ported |
| 37 | Model gate | Check if a model can run. | `ai/ModelGate.kt` | Fit badges in `src/lib/models.ts` | ported |
| 38 | Server health | Check local server health. | `ai/ServerHealth.kt`, `LocalServerManager.kt` | `src/lib/llama.ts` load checks | ported |
| 39 | Connectivity | Network state checks. | `ai/Connectivity.kt` | Network error handling in `src/lib/llm.ts` | ported |
| 40 | Endpoints | Provider endpoints. | `ai/Endpoints.kt` | Provider table in `src/lib/providers.ts` | ported |
| 41 | Gemini models | Gemini model list. | `ai/GeminiModels.kt` | Provider models in `src/lib/providers.ts` | ported |
| 42 | Route policy | Choose route for a task. | `ai/RoutePolicy.kt` | Active key or local model in `src/lib/store.tsx` | ported |
| 43 | Embedded runtime | Run a model on device. | `runtime/EmbeddedRuntime.kt` | `src/lib/llama.ts` | ported |
| 44 | GGUF downloader | Download GGUF models. | `runtime/GgufDownloader.kt` | `downloadModel` in `src/lib/store.tsx` | ported |
| 45 | Runtime config | Runtime settings. | `runtime/RuntimeConfig.kt`, `RuntimePolicy.kt` | `src/lib/models.ts` and `src/lib/llama.ts` | ported |
| 46 | Local warmup | Warm up the local model. | `ai/LocalWarmup.kt` | Model load flow in `src/lib/store.tsx` | ported |
| 47 | Brain core | Chat, keys, providers, secrets. | `brain/*` | `src/lib/llm.ts`, `providers.ts`, `crypto.ts` | ported |
| 48 | Offline model | Offline model handling. | `brain/OfflineModel.kt` | Local Brain screen and catalog | ported |
| 49 | Settings | App settings. | `Settings.kt` | `src/screens/Settings.tsx` | ported |
| 50 | Arc reactor view | Spinning orb view. | `ui/ArcReactorView.kt` | `src/components/Avatar.tsx` | ported |
| 51 | Assistant section | Assistant UI section. | `ui/AssistantSection.kt` | `src/screens/Start.tsx` | ported |
| 52 | Brain fragment | Brain UI. | `ui/BrainFragment.kt` | `src/screens/Models.tsx` | ported |
| 53 | Chat fragment | Chat UI. | `ui/ChatFragment.kt` | `src/screens/Chat.tsx` | ported |
| 54 | Crop activity | Crop a profile picture. | `ui/CropActivity.kt` | Avatar picker in settings | ported |
| 55 | Home fragment | Home screen. | `ui/HomeFragment.kt` | `src/screens/Start.tsx` | ported |
| 56 | Insets | Safe area handling. | `ui/Insets.kt` | Responsive CSS in `src/styles.css` | ported |
| 57 | Island views | Dynamic Island views. | `ui/IslandViews.kt` | Documented native-only | platform-limited |
| 58 | Main activity | Main app entry. | `ui/MainActivity.kt` | `src/App.tsx` | ported |
| 59 | Model edit and guide | Edit and guide for models. | `ui/ModelEditActivity.kt`, `ModelGuideActivity.kt` | `src/screens/Models.tsx` | ported |
| 60 | Models fragment | Models UI. | `ui/ModelsFragment.kt` | `src/screens/Models.tsx` | ported |
| 61 | Onboarding | First-run setup. | `ui/OnboardingActivity.kt` | Start screen and testing docs | ported |
| 62 | Plan dialog | Plan review dialog. | `ui/PlanDialog.kt` | Chat reply flow | platform-limited |
| 63 | Profile picture | Profile image. | `ui/ProfilePicture.kt` | Avatar setting | ported |
| 64 | Crash reporter | Crash reporting. | `CrashReporter.kt` | Error boundary and boot guard | improved |
| 65 | Boot receiver | Start at boot. | `service/BootReceiver.kt` | Documented native-only | platform-limited |
| 66 | Vecna service | Foreground service. | `service/VecnaService.kt` | Documented native-only | platform-limited |
| 67 | Share message plan | Plan from shared text. | `share/MessagePlan.kt` | Chat import and export | improved |
| 68 | Shared text | Shared text handling. | `share/SharedText.kt` | Paste into chat | ported |
| 69 | Task board | Task list. | `tasks/TaskBoard.kt`, `TaskHistory.kt` | Chat history | ported |
| 70 | Routines | Personal routines. | `routines/Routines.kt` | Documented as future work | platform-limited |
| 71 | Contacts | Contact matching. | `contacts/*` | Documented native-only | platform-limited |
| 72 | App actions | Open and control apps. | `apps/AppActions.kt` | Documented native-only | platform-limited |
| 73 | Guide overlay | On-screen guide. | `accessibility/GuideOverlay.kt`, `SettingsGuide.kt` | Documented native-only | platform-limited |
| 74 | Screen reader | Read visible UI tree. | `accessibility/ScreenReader.kt` | `src/lib/screen.ts` web capture with consent | platform-limited |
| 75 | Accessibility service | Read and control screen. | `accessibility/VecnaAccessibilityService.kt` | Documented native-only | platform-limited |
| 76 | Memory store | Local memory database. | `memory/*`, `VecnaDatabaseHelper.kt` | IndexedDB chats in `src/lib/db.ts` | improved |
| 77 | Persona and language | Persona and reply language. | `persona/*` | Strings and rename | improved |
| 78 | Router | Commands and task routing. | `router/*` | Slash commands and tool loop | improved |
| 79 | Runtime | Model runtime. | `runtime/*` | `src/lib/llama.ts` | ported |
| 80 | Voice | Voice input and output. | `voice/*` | Optional Web Speech and synthesis | platform-limited |
| 81 | Tests | Unit and UI tests. | `app/src/test/*` | Typecheck, build and attack suite | ported |

No Vecna feature is deleted. Native-only features keep their code path notes and
web fallbacks.
