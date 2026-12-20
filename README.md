# MyMathGuide — YouTube Presenter Studio (`video-recorder`)

A local browser-based presenter, whiteboard, effects, and screen+audio recording studio built for creating visual AI/ML & Mathematics tutorials.

## Features
- **Slide & Multi-Image Presenter:** Load any image deck folder (e.g. `symbols/`), view 1, 2, or 3 images stacked or side-by-side, pinch/focus zoom, spotlight, and glowing laser with adjustable trail.
- **On-Slide & Whiteboard Annotation:** Pen, highlighter, shapes, text, stamps (`✔`, `✘`, `★`, `S1–S3`), partial eraser, multi-page board, and `localStorage` auto-save per slide.
- **Layouts & Shaped Webcam PiP:** `Split (L|R)`, `Stack (T/B)`, `Slide`, `Board`, and full-screen `Cam` mode, plus draggable/resizable webcam PiP (`Circle`, `Square`, `Star`, `Heart`, `Hex`, `Diamond`, `Oval`).
- **42 Full-Screen Effects + Web Audio SFX:** Bursts, fireworks, kinetic callouts, and AI/Math animations (`Vector & Matrix Grid`, `Gaussian Bell Curve`, `Attention Neural Web`, `Gradient Descent`, `Harmonic Wave`, `Greek Constellation`) with slide auto-matching.
- **Screen + Mic + SFX Recording & FFmpeg Compression:** Record Entire Screen, Window, or Tab (with mid-recording source switching), Mic Gain & 3s Voice Test, and automatic background FFmpeg `.mp4` compression into `recordings/`.

## Quick Start
Requirements: **Python 3** and **FFmpeg** installed on your system.

- **macOS Finder:** Double-click `Start_Studio.command`
- **Terminal:**
  ```bash
  python3 studio/server.py
  ```
Then open `http://localhost:8000` in Chrome.
