# Friday

A small animated character that sits on top of the screen on Windows and macOS. Click it, type a question into its speech bubble, and get a plain-language answer from Claude.

It's one native Rust binary: no web view, no runtime.

## Status

Phase 1 of eight: a plain window, built for macOS (one universal binary for Apple Silicon and Intel) and Windows x64. The plan, its phases and its open questions are in [docs/build-plan.md](docs/build-plan.md).

## Run it

With Rust installed ([rustup.rs](https://rustup.rs)):

```bash
cargo run
```

## Targets

Measured in Phase 8 and recorded here.

| Target | Goal | Measured |
| --- | --- | --- |
| Download size | Under 10MB | Not yet |
| Memory when idle | Under 50MB | Not yet |
| CPU when idle | Close to zero | Not yet |
