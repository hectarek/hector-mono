# AGENTS.md — clippy-friday

> Read the root [AGENTS.md](../../AGENTS.md) first. This file only covers app-specific context

## Overview

Friday is a small animated character that sits on top of the screen on Windows and macOS: the user clicks it, types a question into a speech bubble, and gets a plain-language answer from Claude. A native Rust binary with no web view, built for a non-technical adult, so nothing technical ever reaches the screen.

[docs/build-plan.md](docs/build-plan.md) is the plan of record: the spec, eight phases with an acceptance check each, the open questions, and the verified details each phase reads before starting. Its Status block says where the build is. Hector's private tracker has one task that links to it.

## Privacy

- The repo is public. Code, prompts, tests, docs, commit messages and PR text say "the user" and name no one: no family details, no names, no machine names.

## The one Rust app

- The folder and its `package.json` are `clippy-friday`, so the monorepo says what the app is. The app is Friday: its window title, its crate and its binary are `friday`.
- Build with `cargo`, not `bun`. The `package.json` exists only so Vercel treats the folder as a workspace package and skips pushes that change it (a folder without one counts as a root change and deploys every app: [monorepo guide](../../docs/monorepo-guide.md#building-only-the-apps-that-changed)). It has no scripts, so Turbo, Biome and Fallow leave the app alone; don't add any.
- `.github/workflows/clippy-friday.yml` checks and builds it on macOS (a universal binary) and Windows when the app or the workflow changes. The root `ci.yml` doesn't run it.
- Rust requires `Cargo.toml`, `Cargo.lock` and snake_case module files; those are the exceptions to the repo's kebab-case rule. Prefer one-word module names.
- Never loosen a check: no `#[allow(...)]` or `#[expect(...)]` to quiet clippy, no lint levels lowered in `Cargo.toml`. Fix the code, or stop and raise it (root AGENTS.md, **Never**).

## Stack

- Rust stable (1.100 at the scaffold), edition 2024, one binary crate
- eframe 0.37 with the glow renderer: default features off, then `accesskit`, `clipboard`, `default_fonts` and `glow`. The default renderer is wgpu, which adds size the app doesn't need
- eframe 0.37's `App` trait draws in `fn ui(&mut self, ui: &mut egui::Ui, frame)`, not the older `update(ctx, frame)`, and panels take the `Ui` (`CentralPanel::default().show(ui, …)`). `App::logic` also runs while the window is hidden. Read the installed source under `~/.cargo/registry/src/` rather than trusting examples written for older eframe

## Commands

Run from `apps/clippy-friday`:

```bash
cargo fmt --check                                # format
cargo clippy --all-targets -- -D warnings        # lint; CI fails on any warning
cargo test                                       # tests
cargo run                                        # run it
cargo clippy --target x86_64-pc-windows-msvc --all-targets -- -D warnings   # check the Windows build from a Mac (no linking)
```

The universal macOS binary, as CI builds it:

```bash
MACOSX_DEPLOYMENT_TARGET=12.0 cargo build --release --target aarch64-apple-darwin
MACOSX_DEPLOYMENT_TARGET=12.0 cargo build --release --target x86_64-apple-darwin
lipo -create -output target/friday target/aarch64-apple-darwin/release/friday target/x86_64-apple-darwin/release/friday
```

## After Changes

Run the four `cargo` checks above (fmt, clippy, test, and the Windows clippy) before finishing. The root **After Changes** list applies only to what you touched outside this folder.

## Gotchas

- The lint hook reports "Could not resolve @repo/biome-config" for this folder's `package.json`, as it does for root files ([lint-and-dead-code.md](../../docs/lint-and-dead-code.md)): the package doesn't depend on the shared config. It isn't a finding in the file. To check the file, run Biome from an app that resolves the config: `cd apps/stash && ../../node_modules/.bin/biome check --error-on-warnings ../clippy-friday/package.json`.
- In Claude Code's sandbox (2026-11-22), cargo can't write its download cache in `~/.cargo`, and xcrun can't write its cache, so builds print `couldn't create cache file` warnings. Set `CARGO_HOME` to a writable folder (the session's scratchpad) for builds there; the xcrun warnings are harmless. A GUI launch inside the sandbox logs `Connection invalid` for `com.apple.hiservices-xpcservice`, which is the sandbox too.
