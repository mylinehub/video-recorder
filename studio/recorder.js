/**
 * Pre-flight checks, live Mic Volume Meter, Screen+Audio MediaRecorder,
 * and automatic Python server upload + FFmpeg compression polling.
 */
class StudioRecorder {
  constructor(callbacks) {
    this.cb = callbacks; // { onMicLevel, onTimer, onStateChange, onToast, onCountdown, getAudioContext, onConnectSfx, onDisconnectSfx }
    this.mediaRecorder = null;
    this.chunks = [];
    this.displayStream = null;
    this.micStream = null;
    this.audioCtx = null;
    this._ownsAudioCtx = false;
    this.analyser = null;
    this.meterRaf = null;
    this.timerInt = null;
    this.elapsedSec = 0;
    this.isPaused = false;
    this.isRecording = false;
    this.micGain = 1.0;
    this.micGainNode = null;
    this._destAudio = null;
    this._sysAudioSrc = null;
    this._segments = [];
    this._switching = false;
  }

  setMicGain(pct) {
    this.micGain = Math.max(0, Math.min(2, pct / 100));
    if (this.micGainNode) {
      this.micGainNode.gain.value = this.micGain;
    }
  }

  async testMic(seconds = 3, onStatus) {
    try {
      if (!this.micStream || this.micStream.getAudioTracks().every((t) => t.readyState !== "live")) {
        const mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        this._startMicMeter(mic);
      }
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(this.micStream);
      const gain = ctx.createGain();
      gain.gain.value = this.micGain;
      const dest = ctx.createMediaStreamDestination();
      src.connect(gain);
      gain.connect(dest);

      const mr = new MediaRecorder(dest.stream);
      const parts = [];
      mr.ondataavailable = (e) => { if (e.data && e.data.size > 0) parts.push(e.data); };
      if (onStatus) onStatus(`Recording ${seconds}s... Speak now!`);
      mr.start();
      await new Promise((r) => setTimeout(r, seconds * 1000));
      await new Promise((resolve) => {
        mr.onstop = resolve;
        mr.stop();
      });
      ctx.close().catch(() => {});

      const blob = new Blob(parts, { type: mr.mimeType || "audio/webm" });
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      if (onStatus) onStatus("Playing back...");
      audio.onended = () => {
        URL.revokeObjectURL(url);
        if (onStatus) onStatus(null);
      };
      audio.onerror = () => {
        URL.revokeObjectURL(url);
        if (onStatus) onStatus(null);
      };
      await audio.play();
    } catch (err) {
      if (onStatus) onStatus(null);
      throw err;
    }
  }

  async runPreflightChecks() {
    const results = [];

    // 1. Browser protocol & API check
    const isHttp = location.protocol === "http:" || location.protocol === "https:";
    const hasMedia = !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia && window.MediaRecorder);
    results.push({
      name: "Browser Capture APIs",
      ok: isHttp && hasMedia,
      detail: isHttp && hasMedia
        ? "WebRTC & MediaRecorder ready"
        : "Must run via http://localhost:8000 (not file://) in Chrome/Safari",
    });

    // 2. Python Backend + FFmpeg + Folders check
    let serverOk = false;
    try {
      const resp = await fetch("/api/health", { cache: "no-store" });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = await resp.json();
      serverOk = true;

      results.push({
        name: "Python Server",
        ok: true,
        detail: `Python ${data.python} connected`,
      });
      results.push({
        name: "FFmpeg Compression",
        ok: data.ffmpeg.ok,
        detail: data.ffmpeg.detail,
      });
      results.push({
        name: "Image Deck Folders",
        ok: data.decks.ok,
        detail: data.decks.ok
          ? `${data.decks.count} deck folder(s) found`
          : "No image folders found inside ppt-training/",
      });
      results.push({
        name: "Recordings Folder",
        ok: data.recordings.ok,
        detail: data.recordings.ok
          ? `Writable: ${data.recordings.detail}`
          : `Not writable: ${data.recordings.detail}`,
      });
    } catch (err) {
      results.push({
        name: "Python Server",
        ok: false,
        detail: "Cannot reach local Python server. Run Start_Studio.command first.",
      });
    }

    // 3. Microphone access check
    try {
      const testMic = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      });
      this._startMicMeter(testMic);
      results.push({
        name: "Microphone Audio",
        ok: true,
        detail: "Microphone connected & active",
      });
    } catch (err) {
      results.push({
        name: "Microphone Audio",
        ok: false,
        detail: `Microphone blocked or missing (${err.message}). Allow mic access in browser.`,
      });
    }

    const allOk = results.every((r) => r.ok);
    return { ok: allOk, canRecord: isHttp && hasMedia && serverOk, results };
  }

  _startMicMeter(stream) {
    if (this.micStream) {
      this.micStream.getTracks().forEach((t) => t.stop());
    }
    this.micStream = stream;
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const buf = new Uint8Array(analyser.frequencyBinCount);

      const tick = () => {
        analyser.getByteFrequencyData(buf);
        let sum = 0;
        for (let i = 0; i < buf.length; i++) sum += buf[i];
        const avg = sum / buf.length;
        const pct = Math.min(100, Math.round((avg / 90) * 100));
        if (this.cb.onMicLevel) this.cb.onMicLevel(pct);
        this.meterRaf = requestAnimationFrame(tick);
      };
      if (this.meterRaf) cancelAnimationFrame(this.meterRaf);
      tick();
    } catch (_) {
      // Ignore meter error if AudioContext unavailable
    }
  }

  async _countdown(seconds = 3) {
    for (let s = seconds; s >= 1; s--) {
      if (this.cb.onCountdown) this.cb.onCountdown(s);
      await new Promise((r) => setTimeout(r, 900));
    }
    if (this.cb.onCountdown) this.cb.onCountdown(null);
  }

  async startRecording() {
    if (this.isRecording) return;

    // 1. Ensure fresh mic stream (optional — continue without mic if denied/missing)
    if (!this.micStream || this.micStream.getAudioTracks().every((t) => t.readyState !== "live")) {
      try {
        const mic = await navigator.mediaDevices.getUserMedia({
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
          video: false,
        });
        this._startMicMeter(mic);
      } catch (_) {
        this.micStream = null;
        if (this.cb.onToast) {
          this.cb.onToast("Microphone unavailable — recording screen + studio audio only");
        }
      }
    }

    // 2. Ask user to share Entire Screen, Window, or Chrome Tab (NO preferCurrentTab so all 3 options appear!)
    this.displayStream = await navigator.mediaDevices.getDisplayMedia({
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 60 },
      },
      audio: true,
    });

    // 3. 3-2-1 Countdown before recording starts
    await this._countdown(3);

    // 4. Mix mic + optional tab/system audio + studio SFX into one clean track
    const externalCtx = this.cb.getAudioContext ? this.cb.getAudioContext() : null;
    this._ownsAudioCtx = !externalCtx;
    this.audioCtx = externalCtx || new (window.AudioContext || window.webkitAudioContext)();
    if (this.audioCtx.state === "suspended") {
      await this.audioCtx.resume().catch(() => {});
    }
    const dest = this.audioCtx.createMediaStreamDestination();
    this._destAudio = dest;

    let hasAudioSource = false;
    if (this.micStream && this.micStream.getAudioTracks().length > 0) {
      const micSrc = this.audioCtx.createMediaStreamSource(this.micStream);
      this.micGainNode = this.audioCtx.createGain();
      this.micGainNode.gain.value = this.micGain;
      micSrc.connect(this.micGainNode);
      this.micGainNode.connect(dest);
      hasAudioSource = true;
    } else {
      this.micGainNode = null;
    }
    if (this.displayStream.getAudioTracks().length > 0) {
      this._sysAudioSrc = this.audioCtx.createMediaStreamSource(this.displayStream);
      this._sysAudioSrc.connect(dest);
      hasAudioSource = true;
    } else {
      this._sysAudioSrc = null;
    }
    if (this.cb.onConnectSfx) {
      this.cb.onConnectSfx(this.audioCtx, dest);
      hasAudioSource = true;
    }

    // 5. Record displayStream video track directly (zero background tab throttling!)
    this._segments = [];
    this._switching = false;
    this._startSegmentRecorder(this.displayStream, hasAudioSource);

    this.isRecording = true;
    this.isPaused = false;
    this.elapsedSec = 0;

    this.timerInt = setInterval(() => {
      if (!this.isPaused) {
        this.elapsedSec++;
        if (this.cb.onTimer) this.cb.onTimer(this.elapsedSec);
      }
    }, 1000);

    if (this.cb.onStateChange) this.cb.onStateChange("recording");
  }

  _startSegmentRecorder(stream, hasAudioSource = true) {
    const videoTrack = stream.getVideoTracks()[0];
    const audioTrack = hasAudioSource && this._destAudio ? this._destAudio.stream.getAudioTracks()[0] : null;
    const combined = new MediaStream([videoTrack, ...(audioTrack ? [audioTrack] : [])]);

    const mimeCandidates = [
      "video/webm;codecs=vp9,opus",
      "video/webm;codecs=vp8,opus",
      "video/webm",
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    this.chunks = [];
    this.mediaRecorder = new MediaRecorder(combined, {
      ...(mimeType ? { mimeType } : {}),
      videoBitsPerSecond: 7_000_000,
      audioBitsPerSecond: 192_000,
    });

    this.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) this.chunks.push(e.data);
    };

    this.mediaRecorder.onstop = () => {
      const segBlob = new Blob(this.chunks, { type: "video/webm" });
      if (segBlob.size > 0) this._segments.push(segBlob);
      if (this._switching) return;
      this._handleStop();
    };

    videoTrack.onended = () => {
      if (this.isRecording && !this._switching && this.displayStream === stream) {
        this.stopRecording();
      }
    };

    this.mediaRecorder.start(1000);
  }

  togglePause() {
    if (!this.mediaRecorder || !this.isRecording) return;
    if (this.isPaused) {
      this.mediaRecorder.resume();
      this.isPaused = false;
      if (this.cb.onStateChange) this.cb.onStateChange("recording");
    } else {
      this.mediaRecorder.pause();
      this.isPaused = true;
      if (this.cb.onStateChange) this.cb.onStateChange("paused");
    }
  }

  async switchSource() {
    if (!this.isRecording) return;
    try {
      const nextStream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          width: { ideal: 1920 },
          height: { ideal: 1080 },
          frameRate: { ideal: 60 },
        },
        audio: true,
      });

      this._switching = true;
      if (this.mediaRecorder && this.mediaRecorder.state !== "inactive") {
        await new Promise((resolve) => {
          const prevStop = this.mediaRecorder.onstop;
          this.mediaRecorder.onstop = () => {
            if (prevStop) prevStop();
            resolve();
          };
          this.mediaRecorder.stop();
        });
      }
      this._switching = false;

      const oldStream = this.displayStream;
      this.displayStream = nextStream;

      if (this._sysAudioSrc) {
        try { this._sysAudioSrc.disconnect(); } catch (_) {}
        this._sysAudioSrc = null;
      }
      if (this.audioCtx && this._destAudio && nextStream.getAudioTracks().length > 0) {
        this._sysAudioSrc = this.audioCtx.createMediaStreamSource(nextStream);
        this._sysAudioSrc.connect(this._destAudio);
      }
      if (oldStream) {
        oldStream.getTracks().forEach((t) => t.stop());
      }

      this._startSegmentRecorder(nextStream, true);
      if (this.cb.onToast) this.cb.onToast("Switched recording source!");
    } catch (err) {
      this._switching = false;
      if (this.cb.onToast) this.cb.onToast("Source switch cancelled — continuing current recording.");
    }
  }

  stopRecording() {
    if (!this.mediaRecorder || !this.isRecording) return;
    this.isRecording = false;
    this.isPaused = false;
    this._switching = false;
    clearInterval(this.timerInt);
    try {
      if (this.mediaRecorder.state !== "inactive") {
        this.mediaRecorder.stop();
      } else {
        this._handleStop();
      }
    } catch (_) {
      this._handleStop();
    }
    if (this.displayStream) {
      this.displayStream.getTracks().forEach((t) => t.stop());
    }
    if (this.cb.onDisconnectSfx) {
      this.cb.onDisconnectSfx();
    }
    if (this._ownsAudioCtx && this.audioCtx && this.audioCtx.state !== "closed") {
      this.audioCtx.close().catch(() => {});
    }
    this.audioCtx = null;
    this._ownsAudioCtx = false;
    if (this.cb.onStateChange) this.cb.onStateChange("uploading");
  }

  async _handleStop() {
    const segments = this._segments && this._segments.length > 0
      ? this._segments
      : [new Blob(this.chunks, { type: "video/webm" })];
    const totalBytes = segments.reduce((acc, b) => acc + b.size, 0);
    if (totalBytes === 0) {
      if (this.cb.onToast) this.cb.onToast("Recording was empty — please try again.");
      if (this.cb.onStateChange) this.cb.onStateChange("idle");
      return;
    }

    if (this.cb.onToast) {
      this.cb.onToast("Uploading recording & compressing with FFmpeg...");
    }

    try {
      let upData;
      if (segments.length === 1) {
        const upResp = await fetch("/api/upload", {
          method: "POST",
          body: segments[0],
        });
        upData = await upResp.json();
        if (!upResp.ok) throw new Error(upData.error || "Upload failed");
      } else {
        const files = [];
        for (let i = 0; i < segments.length; i++) {
          const r = await fetch(`/api/upload-segment?idx=${i}`, {
            method: "POST",
            body: segments[i],
          });
          const d = await r.json();
          if (!r.ok) throw new Error(d.error || "Segment upload failed");
          files.push(d.raw_file);
        }
        const mResp = await fetch("/api/merge-segments", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ files }),
        });
        upData = await mResp.json();
        if (!mResp.ok) throw new Error(upData.error || "Merge failed");
      }

      // Poll FFmpeg job
      const jobId = upData.job_id;
      const poll = async () => {
        const jResp = await fetch(`/api/job?id=${encodeURIComponent(jobId)}`, { cache: "no-store" });
        const job = await jResp.json();
        if (job.status === "converting") {
          setTimeout(poll, 1200);
          return;
        }
        if (job.status === "done") {
          if (this.cb.onToast) {
            this.cb.onToast(
              `Saved ${job.mp4_file}! (${job.raw_mb} MB → ${job.mp4_mb} MB, -${job.savings_pct}%)`
            );
          }
          if (this.cb.onRecordingDone) this.cb.onRecordingDone(job);
        } else {
          if (this.cb.onToast) {
            this.cb.onToast(`FFmpeg error: ${job.error || "Unknown error"}`);
          }
        }
        if (this.cb.onStateChange) this.cb.onStateChange("idle");
      };
      setTimeout(poll, 1000);
    } catch (err) {
      if (this.cb.onToast) this.cb.onToast(`Upload error: ${err.message}`);
      if (this.cb.onStateChange) this.cb.onStateChange("idle");
    }
  }
}

window.StudioRecorder = StudioRecorder;
