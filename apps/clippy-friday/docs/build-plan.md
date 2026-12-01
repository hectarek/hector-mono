---
title: Friday - Spec and build plan
type: feat
date: 2026-11-22
execution: code
---

# Friday - Spec and build plan

The spec for building `apps/clippy-friday`, as Hector wrote it on 2026-11-22, with one change: the repo is public, so it says "the user" (a non-technical adult) and names no one. [Verified details](#verified-details-2026-11-22) below adds what checking the stack against current docs found; each phase reads its part before starting. A path that starts with `src/` or `docs/` is inside `apps/clippy-friday/`.

---

## Status

|                   |                                                                                                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Phase             | Phase 1 (scaffold) is built: the crate, a plain eframe window, and `.github/workflows/clippy-friday.yml`. On macOS it passes fmt, clippy and tests, builds the universal binary, and opens its window. The Windows target passes clippy from a Mac |
| Next              | Phase 1's acceptance check on GitHub: the workflow's first run, which builds and uploads both binaries. Then Phase 2                                                                                                  |
| Waiting on Hector | The open questions below; signing (Phase 5 and 7), hosting (Phase 7) and the key and spend cap (Phase 5) are needed first                                                                                             |
| Updated           | 2026-11-22                                                                                                                                                                                                            |

---

## Summary

A small animated desktop character that sits on top of the screen on Windows and macOS. The user clicks it, types a question into a speech bubble, and gets a plain-language answer from an LLM. It is a single Rust codebase, a native binary with no web view and no runtime. Targets: under 10MB download, under 50MB RAM when idle, and close to zero CPU when idle.

## Goals and non-goals

### Goals

- Always-on-top, borderless, transparent character that can be dragged anywhere on screen.
- Click the character → bubble with a text box → streamed answer in the bubble.
- Runs on Windows 10/11 (x64) and macOS 12+ (Apple Silicon and Intel, universal binary).
- Installs once; updates itself silently.
- Nothing technical is exposed to the user: no settings screens they have to touch, no API keys, no terminal.

### Non-goals (v1)

- Reading the screen, controlling other apps, or voice.
- Linux, mobile, or app-store distribution.
- Accounts, telemetry, or multi-user support.

## Features (v1)

| Feature | Behaviour |
| --- | --- |
| Character | Animated sprite sheet: idle, blink, "thinking", talking, wave. Transparent background. Drag to move; position persists. |
| Bubble | Opens above or beside the character, flipping to stay on screen. Large readable font (≥16px), multiline input, Enter sends, Shift+Enter adds a new line. |
| Answers | Streamed token by token. A "thinking" animation plays while waiting. Plain text with simple formatting (paragraphs, numbered steps). |
| Conversation | Keeps the last ~20 turns in memory for follow-ups. A "New question" button clears it. History is not saved to disk in v1. |
| Idle tips | Optional: every N hours the character offers a short tip. Off by default. |
| Tray / menu bar icon | Show/Hide, Start at login (on by default), Quit. |
| Hotkey | Global shortcut (e.g. Ctrl+Shift+Space / Cmd+Shift+Space) shows the character and focuses the input. |
| Errors | Friendly messages ("I can't reach the internet right now"), with a retry. Never raw error text. |

## Tech stack

| Concern | Choice |
| --- | --- |
| Language | Rust (stable), single crate to start |
| Window + UI | eframe / egui (glow backend) with ViewportBuilder: `with_transparent(true)`, `with_decorations(false)`, `with_always_on_top()`, `with_taskbar(false)`, `with_resizable(false)` |
| Sprite rendering | Sprite sheet PNG loaded once as an egui texture; frame index advanced on a timer |
| HTTP / streaming | reqwest (rustls) + tokio on a background thread; SSE parsing for the streamed response; results sent to the UI thread over a channel, with `ctx.request_repaint()` |
| LLM | Anthropic Messages API, model configurable in code (default `claude-haiku-5-5` for speed and cost), short system prompt tuned for a non-technical older user |
| Secrets | API key stored in the OS keychain through the keyring crate (macOS Keychain / Windows Credential Manager), never in plain files |
| Config | serde + TOML in the OS config dir (directories crate): window position, hotkey, tips on/off |
| Tray | tray-icon |
| Hotkey | global-hotkey |
| Autostart | auto-launch |
| Packaging | cargo-packager: .dmg (macOS), NSIS .exe installer (Windows) |
| Updates | cargo-packager-updater against a static JSON manifest (e.g. on Cloudflare R2 or GitHub Releases) |

## Architecture

1. UI thread (eframe app) owns all state: the animation state machine, the bubble's open or closed state, the input text, the conversation, and the streamed answer buffer.
2. Worker thread (tokio runtime) receives `Request { messages }` over an mpsc channel, calls the API, and sends back `Event::Token(String) | Event::Done | Event::Error(kind)`.
3. Animation state machine: Idle → (click) Listening → (send) Thinking → (first token) Talking → (done) Idle; Error shows a sad frame and a retry button.
4. Window sizing instead of click-through: the window shrinks to the character's size when the bubble is closed and grows to fit the bubble when it is open. Desktop clicks outside that small rectangle are unaffected, so per-pixel click-through isn't needed in v1. If it is needed later, use `ViewportCommand::MousePassthrough` and toggle it based on the cursor's position over the sprite's alpha.
5. Repaint policy: only request repaints at the animation frame rate (~12fps) while animating, and not at all when fully idle, to keep CPU near zero.

## Platform specifics

### macOS

- Set `LSUIElement = true` in Info.plist (through the cargo-packager config) so there is no Dock icon.
- The window must not steal focus when idle; it takes focus only when the bubble opens.
- Universal binary: build `aarch64-apple-darwin` and `x86_64-apple-darwin`, then lipo them together.
- Signing: Developer ID Application cert + notarytool if the Apple Developer account is paid for; otherwise install by hand and approve in System Settings → Privacy & Security.
- The global hotkey may need Accessibility/Input Monitoring permission depending on the implementation; check this and document the one-time approval.

### Windows

- Build the `x86_64-pc-windows-msvc` target, with the `windows_subsystem = "windows"` attribute so no console window appears.
- Hide from the taskbar (`with_taskbar(false)`); the tray icon is the only handle.
- Per-monitor DPI awareness so the sprite is sharp on scaled displays.
- Signing: optional (Azure Trusted Signing or similar). Without it, expect a one-time SmartScreen "More info → Run anyway".

## Build plan

Work in order. Each phase ends with its acceptance check passing on both macOS and Windows before moving on.

1. **Scaffold.** Cargo project, eframe app, CI (GitHub Actions) building macOS (universal) and Windows on every push. Accept: CI produces runnable binaries for both systems.
2. **Floating window.** Transparent, borderless, always-on-top, hidden from the taskbar/Dock, draggable; position saved and restored. Accept: drawing a semi-transparent shape shows the desktop through it; dragging works; position survives a restart.
3. **Character.** Placeholder sprite sheet (original art, not Microsoft's), animation state machine, idle and blink loops. Accept: smooth animation; CPU under 1% while idle.
4. **Bubble UI.** Click opens the bubble; input, send, scrollable answer area, New question; flips to stay on screen near edges; window resizes as described in Architecture. Accept: works at every screen edge and on a second monitor.
5. **LLM integration.** Worker thread, streaming, conversation memory, system prompt, friendly errors, key read from the keychain (with a dev-only CLI flag or env var to set it). Accept: streamed answer appears token by token; pulling the network shows the friendly error and retry works.
6. **Tray, hotkey, autostart.** Accept: the hotkey summons and focuses; Start at login survives a reboot; Quit exits cleanly.
7. **Packaging and updates.** cargo-packager configs, the updater wired to a manifest URL, version bump script. Accept: installing v0.1.0, publishing v0.1.1, then relaunching updates the app without user action.
8. **Hardening.** Size and RAM check against the targets, DPI and dark-mode check, crash-free 24h soak. Accept: every target in the Summary is met; results recorded in the README.

## Open questions

- What should it actually help with? (General Q&A is assumed; a narrower purpose, like computer help or reminders, would change the system prompt and features.)
- Character art: who draws it, and how many animation states?
- Paid Apple Developer account and Windows signing: yes or no?
- Where are update manifests and binaries hosted?
- API key and cost ceiling: whose key is used, and is there a monthly spend cap?

---

## Verified details (2026-11-22)

What checking the stack against current crates, docs and source found. Each line says whether it was read in docs or source (verified) or inferred.

### Phase 1: scaffold

- eframe is at 0.37.0, and its default renderer is now wgpu. The crate turns default features off and takes `accesskit`, `clipboard`, `default_fonts` and `glow`, which drops wgpu and the Linux backends ([Cargo.toml](https://github.com/emilk/egui/blob/0.37.0/crates/eframe/Cargo.toml)). Verified.
- eframe 0.37 renamed the draw method: `App::ui(&mut self, ui: &mut egui::Ui, frame)` replaced `update(ctx, frame)`, and `CentralPanel::show` takes the `Ui`. The given `Ui` has no margin or background, which suits a transparent window. `App::logic` runs before each `ui` call and also while the window is hidden, when `ui` doesn't run. Verified in the 0.37.0 source (`eframe/src/epi.rs`).
- CI runs when a pull request or a push to `main` changes `apps/clippy-friday/` or the workflow, not on every push: the rest of the monorepo doesn't affect the app.
- `macos-latest` is an Apple Silicon runner (macOS 26) and cross-builds the Intel slice ([runner images](https://github.com/actions/runner-images)). Rust's default floors are macOS 10.12 (Intel) and 11.0 (Apple Silicon), so the workflow sets `MACOSX_DEPLOYMENT_TARGET=12.0` ([rustc](https://doc.rust-lang.org/rustc/platform-support/apple-darwin.html)). Verified.
- lipo keeps each slice's linker signature ([Apple forum](https://developer.apple.com/forums/thread/708552)); `codesign -dv` on the merged binary shows an ad-hoc, linker-signed universal file. Verified.
- upload-artifact drops the executable bit, so the macOS binary is uploaded as a tarball, unzipped (`archive: false`) ([README](https://github.com/actions/upload-artifact/blob/v7.0.2/README.md#permission-loss)). Verified.

### Phase 2: floating window

- `ViewportBuilder` has every method the stack lists; `with_always_on_top()` is a shortcut for `with_window_level(WindowLevel::AlwaysOnTop)` ([viewport.rs](https://github.com/emilk/egui/blob/0.37.0/crates/egui/src/viewport.rs#L372-L680)). Verified.
- `with_taskbar` works on Windows only ([egui-winit](https://github.com/emilk/egui/blob/0.37.0/crates/egui-winit/src/lib.rs#L2441-L2449)). On macOS an unbundled run hides the Dock icon through `NativeOptions::event_loop_builder` and winit's `with_activation_policy(ActivationPolicy::Accessory)` ([winit](https://github.com/rust-windowing/winit/blob/v0.30.13/src/platform/macos.rs#L383-L407)); the bundled app gets `LSUIElement` in Phase 7. Verified.
- Known transparency issues to test early: on Windows the window can show black instead of see-through, depending on the GPU driver, with glow and `multisampling: 1` reported as the fix ([#4451](https://github.com/emilk/egui/issues/4451)); since 0.35 an undecorated transparent window on Windows can show the DWM frame through it ([#8750](https://github.com/emilk/egui/issues/8750)); on macOS, ghosting needs `with_has_shadow(false)` ([#2915](https://github.com/emilk/egui/issues/2915)). Verified as open issues; whether they hit this app is untested.

### Phase 3: character

- egui repaints only on input or when asked, and `request_repaint_after` sets a deadline ([context.rs](https://github.com/emilk/egui/blob/0.37.0/crates/egui/src/context.rs#L2150-L2179)), so CPU should be near zero between blinks. Inferred: a continuous idle loop at 12fps will cost more than "near zero"; measure both.

### Phase 5: LLM integration

- There is no official Anthropic SDK for Rust, so the worker calls the Messages API over raw HTTP (reqwest) and parses its SSE events. Read the claude-api skill's cURL and streaming references before writing it.
- `claude-haiku-5-5` runs adaptive thinking by default at `medium` effort, and sending `temperature` returns a 400 on API version `2026-10-21`. For quick plain answers, measure `low` effort against the default.
- keyring is at 4.2.0, now a compatibility wrapper; its maintainers recommend `keyring-core` with `apple-native-keyring-store` and `windows-native-keyring-store` ([README](https://github.com/open-source-cooperative/keyring-rs)). Verified.
- On macOS, an ad-hoc-signed build gets a new code identity every build, so after a self-update Keychain asks the user to allow access to the key again ([keyring #272](https://github.com/open-source-cooperative/keyring-rs/issues/272), [TN3127](https://developer.apple.com/documentation/technotes/tn3127-inside-code-signing-requirements)). Verified for the mechanism, inferred for this app. Judgment: without a Developer ID signature, every update shows the user a Keychain prompt, which breaks "nothing technical exposed", so the signing question decides more than install friction.
- The Console sets monthly spend limits per organization and per workspace, not per key; a limit on the default workspace may not stop all usage, so the app's key belongs in a workspace of its own ([docs](https://platform.claude.com/docs/en/api/rate-limits#spend-limits)). Verified.

### Phase 6: tray, hotkey, autostart

- tray-icon 0.26.1 and global-hotkey 0.10.0: on macOS both are created on the main thread with its event loop running; the tray's egui example creates it in the app-creator closure ([egui example](https://github.com/tauri-apps/tray-icon/blob/dev/examples/egui.rs)). Their event handlers can call `ctx.request_repaint()` to wake an idle app; once a handler is set, `receiver()` gets nothing ([lib.rs](https://github.com/tauri-apps/global-hotkey/blob/global-hotkey-v0.10.0/src/lib.rs#L107)). Verified; the two together are untested.
- global-hotkey uses Carbon `RegisterEventHotKey` for normal keys on macOS ([source](https://github.com/tauri-apps/global-hotkey/blob/global-hotkey-v0.10.0/src/platform_impl/macos/mod.rs#L118)), and only media keys use an event tap that needs Accessibility. That normal keys need no permission is inferred from secondhand sources. macOS 15.0 rejected Option-only and Option+Shift shortcuts ([Apple forum](https://developer.apple.com/forums/thread/763878)), so the default shortcut uses Cmd or Ctrl.
- Hiding the window with `ViewportCommand::Visible(false)` has an open report of the window never coming back on Windows 10 ([#3655](https://github.com/emilk/egui/issues/3655)); test Show/Hide on Windows first. Verified as an open issue.
- auto-launch is at 0.6.0: a LaunchAgent on macOS by default (an AppleScript login item or SMAppService are options), the `Run` registry key on Windows ([docs.rs](https://docs.rs/auto-launch/0.6.0/auto_launch/enum.MacOSLaunchMode.html)). Its fixes since January are unreleased. Verified.

### Phase 7: packaging and updates

- cargo-packager 0.11.8 builds a .dmg, an .app and an NSIS .exe. `macos.background_app = true` sets `LSUIElement`, and it takes the `universal-apple-darwin` triple but doesn't run lipo, so the workflow's universal binary feeds it ([source](https://github.com/crabnebula-dev/cargo-packager/blob/cargo-packager-v0.11.8/crates/packager/src/package/app/mod.rs#L322-L356)). Verified, except the lipo point, which is inferred.
- cargo-packager-updater 0.2.3 always checks a minisign signature, from a key pair separate from OS code signing; the private key goes in CI as `CARGO_PACKAGER_SIGN_PRIVATE_KEY` ([updater lib.rs](https://github.com/crabnebula-dev/cargo-packager/blob/cargo-packager-updater-v0.2.3/crates/updater/src/lib.rs#L759)). Its README's manifest example uses `darwin-x86_64`, but the code looks up `macos-aarch64` and `macos-x86_64` (L443-448), so a universal build lists both keys. Verified.
- Both crates' last releases are a year or more old. Verified.
- hector-mono is public, so its GitHub Releases can host the manifest and files with no token. A private host would need a token shipped in every copy of the app.
