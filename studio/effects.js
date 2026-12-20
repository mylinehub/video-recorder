/**
 * StudioEffects — 60fps HTML5 Canvas + Web Audio API Effects Engine
 *
 * Provides 42 kinetic visual effects (bursts, shockwaves, orbital rings,
 * fireworks, kinetic popups, glowing paths, AI/math visualizations — zero boring rain) paired with
 * synthesized Web Audio API sound effects routed through `this.sfxBus`.
 *
 * Exposes `window.StudioEffects`.
 */
(function (global) {
  'use strict';

  const EFFECTS_CATALOG = [
    // 1. Bursts (8)
    { id: 'cannons', name: 'Dual Party Cannons', icon: '🎉', category: 'bursts' },
    { id: 'supernova', name: 'Confetti Supernova', icon: '💥', category: 'bursts' },
    { id: 'fireworks', name: 'Golden Fireworks', icon: '🎆', category: 'bursts' },
    { id: 'shockwave', name: 'Neon Shockwave', icon: '💫', category: 'bursts' },
    { id: 'starburst', name: 'Starburst Rays', icon: '🌟', category: 'bursts' },
    { id: 'galaxy', name: 'Spiral Galaxy', icon: '🌀', category: 'bursts' },
    { id: 'lasergrid', name: 'Laser Grid Sweep', icon: '⚡', category: 'bursts' },
    { id: 'sonicboom', name: 'Sonic Boom', icon: '🔊', category: 'bursts' },

    // 2. Reactions (8)
    { id: 'shootingstars', name: 'Shooting Stars', icon: '🌠', category: 'reactions' },
    { id: 'starorbit', name: 'Star Ring Orbit', icon: '✨', category: 'reactions' },
    { id: 'heartfountain', name: 'Heart Fountain', icon: '❤️', category: 'reactions' },
    { id: 'bouncingemojis', name: 'Bouncing Emojis', icon: '🥳', category: 'reactions' },
    { id: 'applause', name: 'Applause Burst', icon: '👏', category: 'reactions' },
    { id: 'thumbsup', name: 'Thumbs-Up Surge', icon: '👍', category: 'reactions' },
    { id: 'mindblown', name: 'Mind-Blown', icon: '🤯', category: 'reactions' },
    { id: 'trophy', name: 'Crown & Trophy', icon: '🏆', category: 'reactions' },

    // 3. Math & Learning (16)
    { id: 'ahahalo', name: 'Lightbulb Aha Halo', icon: '💡', category: 'math' },
    { id: 'piorbit', name: 'Pi Orbital Ring', icon: 'π', category: 'math' },
    { id: 'sigmaburst', name: 'Sigma & Integral Burst', icon: '∑', category: 'math' },
    { id: 'infinity8', name: 'Infinity Figure-8', icon: '∞', category: 'math' },
    { id: 'greekvortex', name: 'Greek Symbols Vortex', icon: 'Ω', category: 'math' },
    { id: 'geomorph', name: 'Geometric Morph', icon: '🔷', category: 'math' },
    { id: 'goldenspiral', name: 'Golden Spiral', icon: '🐚', category: 'math' },
    { id: 'solvedstamp', name: 'Solved Stamp', icon: '✅', category: 'math' },
    { id: 'score100', name: '100% Score Stamp', icon: '💯', category: 'math' },
    { id: 'brainspark', name: 'Brain Spark', icon: '🧠', category: 'math' },
    { id: 'vectorfield', name: 'Vector & Matrix Grid', icon: '📐', category: 'math' },
    { id: 'bellcurve', name: 'Gaussian Bell Curve', icon: '🔔', category: 'math' },
    { id: 'attentionweb', name: 'Attention Neural Web', icon: '🕸️', category: 'math' },
    { id: 'gradientdescent', name: 'Gradient Descent', icon: '📉', category: 'math' },
    { id: 'harmonicwave', name: 'Harmonic Wave Sweep', icon: '〰️', category: 'math' },
    { id: 'greekconstellation', name: 'Greek Constellation', icon: '🌌', category: 'math' },

    // 4. Energy (6)
    { id: 'rocket', name: 'Rocket Launch', icon: '🚀', category: 'energy' },
    { id: 'lightning', name: 'Lightning Strike', icon: '⚡', category: 'energy' },
    { id: 'magicwand', name: 'Magic Wand Trail', icon: '🪄', category: 'energy' },
    { id: 'flame', name: 'Flame Boost Ring', icon: '🔥', category: 'energy' },
    { id: 'rainbow', name: 'Prism Rainbow Arc', icon: '🌈', category: 'energy' },
    { id: 'drumroll', name: 'Drumroll & Cymbal', icon: '🥁', category: 'energy' },

    // 5. Callouts (4)
    { id: 'keyidea', name: 'KEY IDEA! Banner', icon: '📌', category: 'callouts' },
    { id: 'examtip', name: 'EXAM TIP! Badge', icon: '📝', category: 'callouts' },
    { id: 'ahamoment', name: 'AHA MOMENT! Flash', icon: '💡', category: 'callouts' },
    { id: 'question', name: 'QUESTION? Pulse', icon: '❓', category: 'callouts' }
  ];

  const PALETTES = {
    party: ['#FF3366', '#FFCC00', '#00E5FF', '#7C4DFF', '#00E676', '#FF6D00'],
    gold: ['#FFF59D', '#FFD54F', '#FFB300', '#FF8F00', '#FFFFFF'],
    neon: ['#00F5FF', '#FF00E5', '#7B2CBF', '#39FF14', '#FFE600'],
    fire: ['#FFFFFF', '#FFF176', '#FFB300', '#FF5722', '#D50000'],
    math: ['#38BDF8', '#818CF8', '#C084FC', '#34D399', '#FBBF24'],
    rainbow: ['#FF1744', '#FF9100', '#FFEA00', '#00E676', '#00B0FF', '#651FFF', '#D500F9']
  };

  function rand(min, max) {
    return Math.random() * (max - min) + min;
  }

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }

  function clamp(v, min, max) {
    return Math.max(min, Math.min(max, v));
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  class StudioEffects {
    /**
     * @param {HTMLCanvasElement} canvasEl
     */
    constructor(canvasEl) {
      this.canvas = canvasEl || null;
      this.ctx = this.canvas ? this.canvas.getContext('2d') : null;
      this.width = 1280;
      this.height = 720;
      this.dpr = 1;

      this.soundEnabled = true;
      this.audioCtx = null;
      this.sfxBus = null;
      this._noiseBuffer = null;

      this.effects = EFFECTS_CATALOG.slice();
      this._particles = [];
      this._drawables = [];
      this._rafId = null;
      this._lastTime = 0;

      this._onResize = this.resize.bind(this);

      if (this.canvas) {
        this.canvas.style.pointerEvents = 'none';
        this.resize();
        if (typeof global.addEventListener === 'function') {
          global.addEventListener('resize', this._onResize);
        }
      }

      this._initAudio();
    }

    get muted() {
      return !this.soundEnabled;
    }

    set muted(value) {
      this.setMuted(Boolean(value));
    }

    setMuted(muted) {
      this.soundEnabled = !muted;
      if (this.sfxBus && this.audioCtx) {
        this.sfxBus.gain.setTargetAtTime(
          this.soundEnabled ? 0.85 : 0,
          this.audioCtx.currentTime,
          0.015
        );
      }
      return this.muted;
    }

    toggleMute() {
      return this.setMuted(this.soundEnabled);
    }

    setSoundEnabled(enabled) {
      return this.setMuted(!enabled);
    }

    _initAudio() {
      if (this.audioCtx) return this.audioCtx;
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return null;

      try {
        this.audioCtx = new AudioCtx();
        this.sfxBus = this.audioCtx.createGain();
        this.sfxBus.gain.value = this.soundEnabled ? 0.85 : 0;
        this.sfxBus.connect(this.audioCtx.destination);
      } catch (_) {
        this.audioCtx = null;
        this.sfxBus = null;
      }
      return this.audioCtx;
    }

    getAudioContext() {
      return this._initAudio();
    }

    connectSfxTo(node) {
      this._initAudio();
      if (this.sfxBus && node) {
        this.sfxBus.connect(node);
        return true;
      }
      return false;
    }

    resize() {
      if (!this.canvas) return;
      const w = global.innerWidth || this.canvas.clientWidth || 1280;
      const h = global.innerHeight || this.canvas.clientHeight || 720;
      this.dpr = Math.min(global.devicePixelRatio || 1, 2);
      this.width = w;
      this.height = h;
      this.canvas.width = Math.floor(w * this.dpr);
      this.canvas.height = Math.floor(h * this.dpr);
      this.canvas.style.width = w + 'px';
      this.canvas.style.height = h + 'px';
    }

    getEffects() {
      return this.effects;
    }

    getEffectsByCategory(category) {
      return this.effects.filter((e) => e.category === category);
    }

    /**
     * Suggest the best-matching effect for a given slide name.
     * @param {string} slideName
     * @returns {{ id: string, name: string, icon: string }}
     */
    suggestForSlide(slideName) {
      const text = String(slideName || '').toLowerCase();
      const rules = [
        { id: 'vectorfield', pattern: /vector|matrix|eigen|\bsvd\b|basis/ },
        { id: 'bellcurve', pattern: /normal|distrib|prob|gauss|bell/ },
        { id: 'attentionweb', pattern: /head|\bdim\b|sequen|atten|token/ },
        { id: 'gradientdescent', pattern: /\balpha\b|\beta\b|overfit|regular|\bloss\b|update|gradient|descent/ },
        { id: 'harmonicwave', pattern: /func|linear|nonlinear|power|\broot\b|wave|harmonic/ },
        { id: 'greekconstellation', pattern: /greek|theta|lambda|sigma|\bpi\b|\bphi\b|\bbeta\b|gamma/ }
      ];

      let matchedId = 'ahahalo';
      for (const rule of rules) {
        if (rule.pattern.test(text)) {
          matchedId = rule.id;
          break;
        }
      }

      const def = this.effects.find((e) => e.id === matchedId) || this.effects[0];
      return { id: def.id, name: def.name, icon: def.icon };
    }

    clear() {
      this._particles.length = 0;
      this._drawables.length = 0;
      if (this.ctx && this.canvas) {
        this.ctx.setTransform(1, 0, 0, 1, 0, 0);
        this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      }
    }

    destroy() {
      if (this._rafId && typeof global.cancelAnimationFrame === 'function') {
        global.cancelAnimationFrame(this._rafId);
        this._rafId = null;
      }
      if (typeof global.removeEventListener === 'function') {
        global.removeEventListener('resize', this._onResize);
      }
      this.clear();
      if (this.audioCtx && typeof this.audioCtx.close === 'function') {
        this.audioCtx.close().catch(() => {});
      }
    }

    /**
     * Trigger a visual + audio effect by id.
     * @param {string} id
     * @param {number} [originX]
     * @param {number} [originY]
     * @returns {boolean}
     */
    trigger(id, originX, originY) {
      const def = this.effects.find((e) => e.id === id);
      if (!def) return false;

      const hasX = typeof originX === 'number' && !Number.isNaN(originX);
      const hasY = typeof originY === 'number' && !Number.isNaN(originY);
      const hasOrigin = hasX || hasY;
      const x = hasX ? originX : this.width * 0.5;
      const y = hasY ? originY : this.height * 0.5;

      this._spawnVisual(id, x, y, hasOrigin);
      if (this.soundEnabled) {
        this._playSfx(id);
      }
      this._ensureLoop();
      return true;
    }

    // -------------------------------------------------------------------------
    // Animation Loop
    // -------------------------------------------------------------------------

    _ensureLoop() {
      if (this._rafId || !this.ctx) return;
      this._lastTime = performance.now();
      const tick = (now) => {
        const dt = Math.min((now - this._lastTime) / 1000, 0.05);
        this._lastTime = now;
        this._updateAndRender(dt, now / 1000);

        if (this._particles.length > 0 || this._drawables.length > 0) {
          this._rafId = global.requestAnimationFrame(tick);
        } else {
          this._rafId = null;
          this.ctx.setTransform(1, 0, 0, 1, 0, 0);
          this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
      };
      this._rafId = global.requestAnimationFrame(tick);
    }

    _updateAndRender(dt, nowSec) {
      const ctx = this.ctx;
      if (!ctx) return;

      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

      // Update & draw custom procedural drawables
      for (let i = this._drawables.length - 1; i >= 0; i--) {
        const d = this._drawables[i];
        d.elapsed += dt;
        const progress = clamp(d.elapsed / d.duration, 0, 1);
        d.render(ctx, progress, dt, nowSec);
        if (d.elapsed >= d.duration) {
          this._drawables.splice(i, 1);
        }
      }

      // Update & draw particles
      for (let i = this._particles.length - 1; i >= 0; i--) {
        const p = this._particles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          this._particles.splice(i, 1);
          continue;
        }
        if (p.delay > 0) {
          p.delay -= dt;
          p.life -= dt;
          continue;
        }

        const t = p.life / p.maxLife;
        p.vx = (p.vx + p.ax * dt) * Math.pow(p.drag, dt * 60);
        p.vy = (p.vy + p.ay * dt) * Math.pow(p.drag, dt * 60);
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;

        const alpha = p.alpha * (t < 0.12 ? t / 0.12 : 1 - Math.pow((t - 0.12) / 0.88, 1.6));
        if (alpha <= 0.005) continue;

        ctx.save();
        ctx.globalAlpha = clamp(alpha, 0, 1);
        if (p.glow) {
          ctx.shadowColor = p.color;
          ctx.shadowBlur = p.glow;
        }
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        const s = p.scale * (p.shrink ? 1 - t * 0.55 : 1);
        ctx.scale(s, s);
        this._drawParticleShape(ctx, p);
        ctx.restore();
      }
    }

    _drawParticleShape(ctx, p) {
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;

      switch (p.shape) {
        case 'circle': {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
          break;
        }
        case 'ring': {
          ctx.lineWidth = p.lineWidth || 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'rect': {
          ctx.fillRect(-p.size, -p.size * 0.55, p.size * 2, p.size * 1.1);
          break;
        }
        case 'ribbon': {
          ctx.beginPath();
          ctx.moveTo(-p.size, -p.size * 0.4);
          ctx.quadraticCurveTo(0, p.size * 0.6, p.size, -p.size * 0.4);
          ctx.lineTo(p.size, p.size * 0.25);
          ctx.quadraticCurveTo(0, p.size * 1.1, -p.size, p.size * 0.25);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'star': {
          this._pathStar(ctx, 0, 0, 5, p.size, p.size * 0.45);
          ctx.fill();
          break;
        }
        case 'spark': {
          ctx.beginPath();
          ctx.moveTo(-p.size * 1.8, 0);
          ctx.lineTo(0, -p.size * 0.35);
          ctx.lineTo(p.size * 1.8, 0);
          ctx.lineTo(0, p.size * 0.35);
          ctx.closePath();
          ctx.fill();
          break;
        }
        case 'heart': {
          const r = p.size;
          ctx.beginPath();
          ctx.moveTo(0, r * 0.35);
          ctx.bezierCurveTo(-r * 1.1, -r * 0.35, -r * 0.55, -r * 1.25, 0, -r * 0.5);
          ctx.bezierCurveTo(r * 0.55, -r * 1.25, r * 1.1, -r * 0.35, 0, r * 0.35);
          ctx.fill();
          break;
        }
        case 'text': {
          ctx.font = `${p.bold ? '700 ' : ''}${p.size}px system-ui, -apple-system, "Segoe UI Emoji", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(p.text || '★', 0, 0);
          break;
        }
        default: {
          ctx.beginPath();
          ctx.arc(0, 0, p.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    _pathStar(ctx, cx, cy, spikes, outerR, innerR) {
      let rot = -Math.PI / 2;
      const step = Math.PI / spikes;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      for (let i = 0; i < spikes; i++) {
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
        rot += step;
        ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
      }
      ctx.closePath();
    }

    _addParticle(opts) {
      this._particles.push({
        x: opts.x || 0,
        y: opts.y || 0,
        vx: opts.vx || 0,
        vy: opts.vy || 0,
        ax: opts.ax || 0,
        ay: opts.ay || 0,
        drag: opts.drag !== undefined ? opts.drag : 0.97,
        rot: opts.rot || 0,
        vrot: opts.vrot || 0,
        scale: opts.scale !== undefined ? opts.scale : 1,
        shrink: Boolean(opts.shrink),
        alpha: opts.alpha !== undefined ? opts.alpha : 1,
        life: 0,
        maxLife: opts.maxLife || 1.2,
        delay: opts.delay || 0,
        size: opts.size || 6,
        lineWidth: opts.lineWidth || 2.5,
        color: opts.color || '#FFFFFF',
        shape: opts.shape || 'circle',
        text: opts.text || '',
        bold: Boolean(opts.bold),
        glow: opts.glow || 0
      });
    }

    _addDrawable(duration, render) {
      this._drawables.push({ elapsed: 0, duration, render });
    }

    _addShockwave(x, y, maxR, color, duration = 0.75, lineWidth = 5) {
      this._addDrawable(duration, (ctx, t) => {
        const e = easeOutCubic(t);
        const r = 10 + maxR * e;
        const alpha = (1 - t) * 0.9;
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = Math.max(1, lineWidth * (1 - t * 0.7));
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      });
    }

    // -------------------------------------------------------------------------
    // Visual Effect Spawners (42 unique, non-rain effects)
    // -------------------------------------------------------------------------

    _getSpreadPoints(x, y, hasOrigin, count = 5, minYFrac = 0.18, maxYFrac = 0.82) {
      if (hasOrigin) return [{ x, y }];
      const W = this.width;
      const H = this.height;
      const midY = (minYFrac + maxYFrac) * 0.5;
      const anchors = [
        { x: W * 0.5, y: H * midY },
        { x: W * 0.18, y: H * minYFrac },
        { x: W * 0.82, y: H * minYFrac },
        { x: W * 0.20, y: H * maxYFrac },
        { x: W * 0.80, y: H * maxYFrac },
        { x: W * 0.50, y: H * minYFrac }
      ];
      return anchors.slice(0, count).map((pt) => ({
        x: clamp(pt.x + rand(-W * 0.03, W * 0.03), W * 0.15, W * 0.85),
        y: clamp(pt.y + rand(-H * 0.03, H * 0.03), H * minYFrac, H * maxYFrac)
      }));
    }

    _spawnVisual(id, x, y, hasOrigin = false) {
      const W = this.width;
      const H = this.height;
      const diag = Math.hypot(W, H) * 0.65;

      switch (id) {
        // --- 1. BURSTS ---
        case 'cannons': {
          const fireCannon = (cx, cy, baseAngle) => {
            this._addShockwave(cx, cy, 90, '#FFD54F', 0.45, 4);
            for (let i = 0; i < 48; i++) {
              const ang = baseAngle + rand(-0.48, 0.48);
              const spd = rand(420, 980);
              this._addParticle({
                x: cx,
                y: cy,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                ay: 520,
                drag: 0.965,
                rot: rand(0, Math.PI * 2),
                vrot: rand(-12, 12),
                size: rand(5, 10),
                color: pick(PALETTES.party),
                shape: pick(['rect', 'ribbon', 'star']),
                maxLife: rand(1.1, 1.8),
                glow: 6
              });
            }
          };
          fireCannon(40, H - 40, -Math.PI / 3.4);
          fireCannon(W - 40, H - 40, -Math.PI + Math.PI / 3.4);
          break;
        }

        case 'supernova': {
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 95 : 28;
          pts.forEach((pt, idx) => {
            const ringR1 = hasOrigin ? Math.min(W, H) * 0.45 : diag * 0.55;
            const ringR2 = hasOrigin ? Math.min(W, H) * 0.32 : diag * 0.38;
            this._addShockwave(pt.x, pt.y, ringR1, '#FF00E5', 0.85, 7);
            this._addShockwave(pt.x, pt.y, ringR2, '#00F5FF', 0.68, 4);
            for (let i = 0; i < perPoint; i++) {
              const ang = rand(0, Math.PI * 2);
              const spd = rand(220, hasOrigin ? 760 : 880);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.945,
                delay: idx * 0.04,
                rot: ang,
                vrot: rand(-8, 8),
                size: rand(4, 9),
                color: pick(PALETTES.party),
                shape: pick(['spark', 'star', 'ribbon', 'circle']),
                maxLife: rand(0.95, 1.65),
                glow: 10
              });
            }
          });
          break;
        }

        case 'fireworks': {
          const bursts = hasOrigin
            ? [
                { bx: x, by: y, delay: 0 },
                { bx: clamp(x - W * 0.18, 120, W - 120), by: clamp(y - H * 0.1, 100, H - 140), delay: 0.18 },
                { bx: clamp(x + W * 0.18, 120, W - 120), by: clamp(y - H * 0.12, 100, H - 140), delay: 0.36 }
              ]
            : this._getSpreadPoints(x, y, false, 6).map((pt, idx) => ({
                bx: pt.x,
                by: pt.y,
                delay: idx * 0.14
              }));
          bursts.forEach((b) => {
            this._addDrawable(1.2 + b.delay, (ctx, _t, _dt) => {
              // subtle flash at detonation
              const local = (_t * (1.2 + b.delay) - b.delay);
              if (local > 0 && local < 0.25) {
                ctx.save();
                ctx.globalAlpha = (1 - local / 0.25) * 0.55;
                ctx.fillStyle = '#FFF59D';
                ctx.beginPath();
                ctx.arc(b.bx, b.by, 42 * (local / 0.25), 0, Math.PI * 2);
                ctx.fill();
                ctx.restore();
              }
            });
            const count = hasOrigin ? 52 : 40;
            for (let i = 0; i < count; i++) {
              const ang = (i / count) * Math.PI * 2 + rand(-0.08, 0.08);
              const spd = rand(180, 520);
              this._addParticle({
                x: b.bx,
                y: b.by,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                ay: 180,
                drag: 0.955,
                delay: b.delay,
                size: rand(3, 6),
                color: pick(PALETTES.gold),
                shape: pick(['spark', 'star', 'circle']),
                maxLife: rand(1.0, 1.55),
                shrink: true,
                glow: 12
              });
            }
          });
          break;
        }

        case 'shockwave': {
          const colors = ['#00F5FF', '#FF00E5', '#FFE600'];
          const maxR = hasOrigin ? Math.max(W, H) * 0.42 : diag;
          colors.forEach((c, idx) => {
            this._addDrawable(0.95, (ctx, t) => {
              const delay = idx * 0.12;
              const lt = clamp((t - delay) / (1 - delay), 0, 1);
              if (lt <= 0) return;
              const r = easeOutCubic(lt) * maxR;
              ctx.save();
              ctx.globalAlpha = (1 - lt) * 0.9;
              ctx.strokeStyle = c;
              ctx.shadowColor = c;
              ctx.shadowBlur = 22;
              ctx.lineWidth = 7 * (1 - lt * 0.65);
              ctx.beginPath();
              ctx.arc(x, y, r, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
          });
          break;
        }

        case 'starburst': {
          const rayCount = 16;
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          pts.forEach((pt, idx) => {
            this._addDrawable(0.95 + idx * 0.06, (ctx, t) => {
              const e = easeOutCubic(t);
              const alpha = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.rotate(t * 0.6 + idx * 0.4);
              ctx.globalAlpha = clamp(alpha, 0, 1);
              for (let i = 0; i < rayCount; i++) {
                const ang = (i / rayCount) * Math.PI * 2;
                const baseLen = hasOrigin ? 110 + (i % 2) * 140 : 140 + (i % 2) * 170;
                const len = baseLen * e;
                ctx.save();
                ctx.rotate(ang);
                const grad = ctx.createLinearGradient(0, 0, len, 0);
                grad.addColorStop(0, '#FFFFFF');
                grad.addColorStop(0.4, '#FFD54F');
                grad.addColorStop(1, 'rgba(255, 213, 79, 0)');
                ctx.fillStyle = grad;
                ctx.beginPath();
                ctx.moveTo(0, -5);
                ctx.lineTo(len, 0);
                ctx.lineTo(0, 5);
                ctx.closePath();
                ctx.fill();
                ctx.restore();
              }
              ctx.restore();
            });
            const pCount = hasOrigin ? 24 : 12;
            for (let i = 0; i < pCount; i++) {
              const ang = rand(0, Math.PI * 2);
              const spd = rand(180, 460);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.95,
                delay: idx * 0.04,
                size: rand(5, 10),
                color: pick(PALETTES.gold),
                shape: 'star',
                maxLife: 0.95,
                glow: 10
              });
            }
          });
          break;
        }

        case 'galaxy': {
          const arms = 4;
          const total = 84;
          this._addDrawable(1.7, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - Math.pow((t - 0.15) / 0.85, 1.4);
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);
            for (let i = 0; i < total; i++) {
              const arm = i % arms;
              const frac = i / total;
              const radius = frac * 240 * easeOutCubic(Math.min(t * 1.4, 1));
              const angle = arm * ((Math.PI * 2) / arms) + frac * 4.5 + t * 5.2;
              const px = Math.cos(angle) * radius;
              const py = Math.sin(angle) * radius * 0.72;
              const c = PALETTES.neon[i % PALETTES.neon.length];
              ctx.fillStyle = c;
              ctx.shadowColor = c;
              ctx.shadowBlur = 10;
              ctx.beginPath();
              ctx.arc(px, py, 2.2 + (1 - frac) * 4, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          });
          break;
        }

        case 'lasergrid': {
          this._addShockwave(x, y, diag, '#00F5FF', 0.95, 4);
          this._addDrawable(1.1, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const sweepX = W * easeInOutQuad(t);
            const sweepY = H * easeInOutQuad(t);
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1) * 0.85;
            ctx.strokeStyle = '#00F5FF';
            ctx.shadowColor = '#00F5FF';
            ctx.shadowBlur = 14;
            ctx.lineWidth = 2;

            // Horizontal perspective beams
            for (let r = 1; r <= 7; r++) {
              const ry = (H / 8) * r;
              ctx.beginPath();
              ctx.moveTo(0, ry);
              ctx.lineTo(sweepX, ry);
              ctx.stroke();
            }
            // Vertical grid beams
            for (let c = 1; c <= 9; c++) {
              const cx = (W / 10) * c;
              ctx.beginPath();
              ctx.moveTo(cx, 0);
              ctx.lineTo(cx, sweepY);
              ctx.stroke();
            }
            // Vertical scanner bar
            ctx.strokeStyle = '#FF00E5';
            ctx.shadowColor = '#FF00E5';
            ctx.lineWidth = 5;
            ctx.beginPath();
            ctx.moveTo(sweepX, 0);
            ctx.lineTo(sweepX, H);
            ctx.stroke();
            ctx.restore();
          });
          break;
        }

        case 'sonicboom': {
          const maxRx = hasOrigin ? 320 : diag;
          const maxRy = hasOrigin ? 190 : diag * 0.62;
          for (let k = 0; k < 4; k++) {
            this._addDrawable(0.85, (ctx, t) => {
              const lt = clamp((t - k * 0.08) / (1 - k * 0.08), 0, 1);
              if (lt <= 0) return;
              const rx = 25 + easeOutCubic(lt) * maxRx;
              const ry = 14 + easeOutCubic(lt) * maxRy;
              ctx.save();
              ctx.translate(x, y);
              ctx.globalAlpha = (1 - lt) * 0.9;
              ctx.strokeStyle = k % 2 === 0 ? '#38BDF8' : '#FFFFFF';
              ctx.shadowColor = '#38BDF8';
              ctx.shadowBlur = 16;
              ctx.lineWidth = 6 * (1 - lt * 0.7);
              ctx.beginPath();
              ctx.ellipse(0, 0, rx, ry, -0.25, 0, Math.PI * 2);
              ctx.stroke();
              ctx.restore();
            });
          }
          break;
        }

        // --- 2. REACTIONS ---
        case 'shootingstars': {
          const count = hasOrigin ? 6 : 8;
          for (let i = 0; i < count; i++) {
            const sx = hasOrigin ? clamp(x - rand(160, 320), 0, W) : -40;
            const sy = hasOrigin ? clamp(y - rand(80, 180), 0, H) : rand(-20, H * 0.72);
            const ex = hasOrigin ? sx + rand(280, 520) : W + 40;
            const ey = hasOrigin ? sy + rand(120, 260) : clamp(sy + rand(H * 0.18, H * 0.55), H * 0.15, H + 40);
            const delay = i * 0.09;
            this._addDrawable(1.1 + delay, (ctx, t) => {
              const lt = clamp((t * (1.1 + delay) - delay) / 1.1, 0, 1);
              if (lt <= 0) return;
              const headX = sx + (ex - sx) * easeOutCubic(lt);
              const headY = sy + (ey - sy) * easeOutCubic(lt);
              const tailT = Math.max(0, lt - 0.25);
              const tailX = sx + (ex - sx) * easeOutCubic(tailT);
              const tailY = sy + (ey - sy) * easeOutCubic(tailT);
              ctx.save();
              ctx.globalAlpha = 1 - Math.pow(lt, 2);
              const grad = ctx.createLinearGradient(tailX, tailY, headX, headY);
              grad.addColorStop(0, 'rgba(255,255,255,0)');
              grad.addColorStop(1, '#FFF59D');
              ctx.strokeStyle = grad;
              ctx.lineWidth = 4;
              ctx.lineCap = 'round';
              ctx.beginPath();
              ctx.moveTo(tailX, tailY);
              ctx.lineTo(headX, headY);
              ctx.stroke();

              ctx.fillStyle = '#FFFFFF';
              ctx.shadowColor = '#FFD54F';
              ctx.shadowBlur = 14;
              this._pathStar(ctx, headX, headY, 5, 10, 4.5);
              ctx.fill();
              ctx.restore();
            });
          }
          break;
        }

        case 'starorbit': {
          const count = 10;
          this._addDrawable(1.6, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const r = 110 * easeOutBack(Math.min(t * 2, 1));
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.strokeStyle = 'rgba(255, 213, 79, 0.45)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            for (let i = 0; i < count; i++) {
              const ang = (i / count) * Math.PI * 2 + t * 4.2;
              const px = Math.cos(ang) * r;
              const py = Math.sin(ang) * r;
              ctx.fillStyle = PALETTES.gold[i % PALETTES.gold.length];
              ctx.shadowColor = '#FFD54F';
              ctx.shadowBlur = 12;
              this._pathStar(ctx, px, py, 5, 11, 5);
              ctx.fill();
            }
            ctx.restore();
          });
          break;
        }

        case 'heartfountain': {
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5, 0.38, 0.82);
          const perPoint = hasOrigin ? 36 : 12;
          pts.forEach((pt, idx) => {
            for (let i = 0; i < perPoint; i++) {
              const ang = -Math.PI / 2 + rand(-0.65, 0.65);
              const spd = rand(280, 680);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                ay: 380,
                drag: 0.97,
                delay: idx * 0.05 + rand(0, 0.2),
                size: rand(10, 18),
                color: pick(['#FF1744', '#FF4081', '#F50057', '#FF80AB']),
                shape: 'heart',
                maxLife: rand(1.1, 1.7),
                glow: 8
              });
            }
          });
          break;
        }

        case 'bouncingemojis': {
          const emojis = ['🥳', '🎉', '✨', '🤩', '🙌', '🔥'];
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5, 0.25, 0.80);
          const perPoint = hasOrigin ? 18 : 6;
          pts.forEach((pt, idx) => {
            for (let i = 0; i < perPoint; i++) {
              const ang = -Math.PI / 2 + rand(-1.2, 1.2);
              const spd = rand(260, 620);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                ay: 650,
                drag: 0.98,
                delay: idx * 0.05,
                vrot: rand(-4, 4),
                size: rand(26, 38),
                shape: 'text',
                text: pick(emojis),
                maxLife: rand(1.2, 1.8)
              });
            }
          });
          break;
        }

        case 'applause': {
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 16 : 6;
          pts.forEach((pt, idx) => {
            this._addShockwave(pt.x, pt.y, hasOrigin ? 130 : 180, '#FFB300', 0.65, 4);
            for (let i = 0; i < perPoint; i++) {
              const ang = (i / perPoint) * Math.PI * 2 + rand(-0.2, 0.2);
              const spd = rand(180, 480);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 80,
                ay: 240,
                drag: 0.95,
                delay: idx * 0.05,
                size: rand(24, 34),
                shape: 'text',
                text: i % 3 === 0 ? '✨' : '👏',
                maxLife: rand(0.9, 1.45)
              });
            }
          });
          break;
        }

        case 'thumbsup': {
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 16 : 6;
          pts.forEach((pt, idx) => {
            this._addShockwave(pt.x, pt.y, hasOrigin ? 110 : 165, '#38BDF8', 0.6, 4);
            for (let i = 0; i < perPoint; i++) {
              const ang = -Math.PI / 2 + rand(-1.0, 1.0);
              const spd = rand(220, 560);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                ay: 260,
                drag: 0.96,
                delay: idx * 0.05,
                size: rand(26, 38),
                shape: 'text',
                text: i % 4 === 0 ? '⭐' : '👍',
                maxLife: rand(1.0, 1.5)
              });
            }
          });
          break;
        }

        case 'mindblown': {
          const icons = ['🤯', '⚡', '💥', '✨', '🌟'];
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 28 : 10;
          pts.forEach((pt, idx) => {
            this._addShockwave(pt.x, pt.y, hasOrigin ? 220 : 280, '#FF1744', 0.8, 6);
            this._addShockwave(pt.x, pt.y, hasOrigin ? 160 : 200, '#FFEA00', 0.65, 4);
            for (let i = 0; i < perPoint; i++) {
              const ang = rand(0, Math.PI * 2);
              const spd = rand(220, 680);
              const isEmoji = hasOrigin ? i < 10 : i < 4;
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.94,
                delay: idx * 0.04,
                size: isEmoji ? rand(26, 36) : rand(5, 9),
                color: pick(PALETTES.neon),
                shape: isEmoji ? 'text' : 'star',
                text: pick(icons),
                maxLife: rand(1.0, 1.55),
                glow: 10
              });
            }
          });
          break;
        }

        case 'trophy': {
          this._spawnKineticPopup(x, y, '🏆', 'CHAMPION!', '#FFD54F', '#1E1B4B', 1.6);
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 28 : 10;
          pts.forEach((pt, idx) => {
            for (let i = 0; i < perPoint; i++) {
              const ang = rand(0, Math.PI * 2);
              const spd = rand(180, 540);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.95,
                delay: idx * 0.05,
                size: i % 4 === 0 ? 26 : rand(5, 9),
                color: pick(PALETTES.gold),
                shape: i % 4 === 0 ? 'text' : 'star',
                text: '👑',
                maxLife: rand(1.1, 1.65),
                glow: 10
              });
            }
          });
          break;
        }

        // --- 3. MATH & LEARNING ---
        case 'ahahalo': {
          this._addDrawable(1.4, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const pulse = 1 + Math.sin(t * Math.PI * 4) * 0.08;
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);

            const grad = ctx.createRadialGradient(0, 0, 10, 0, 0, 130 * pulse);
            grad.addColorStop(0, 'rgba(255, 241, 118, 0.75)');
            grad.addColorStop(0.5, 'rgba(255, 213, 79, 0.25)');
            grad.addColorStop(1, 'rgba(255, 213, 79, 0)');
            ctx.fillStyle = grad;
            ctx.beginPath();
            ctx.arc(0, 0, 130 * pulse, 0, Math.PI * 2);
            ctx.fill();

            ctx.strokeStyle = '#FFE082';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(0, 0, 68 * easeOutBack(Math.min(t * 2.2, 1)), 0, Math.PI * 2);
            ctx.stroke();

            ctx.font = '56px system-ui, "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('💡', 0, 2);
            ctx.restore();
          });
          break;
        }

        case 'piorbit': {
          const digits = ['3', '.', '1', '4', '1', '5', '9', '2', '6'];
          this._addDrawable(1.8, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const r = 115 * easeOutCubic(Math.min(t * 2, 1));
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.strokeStyle = '#38BDF8';
            ctx.shadowColor = '#38BDF8';
            ctx.shadowBlur = 14;
            ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.arc(0, 0, r, 0, Math.PI * 2);
            ctx.stroke();

            ctx.fillStyle = '#FFFFFF';
            ctx.font = '700 44px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('π', 0, 0);

            ctx.font = '700 20px ui-monospace, monospace';
            digits.forEach((d, idx) => {
              const ang = (idx / digits.length) * Math.PI * 2 + t * 2.8;
              ctx.fillStyle = PALETTES.math[idx % PALETTES.math.length];
              ctx.fillText(d, Math.cos(ang) * r, Math.sin(ang) * r);
            });
            ctx.restore();
          });
          break;
        }

        case 'sigmaburst': {
          const syms = ['∑', '∫', '∂', '∇', 'Δ', '∏', '√', '≈', '≠'];
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 24 : 9;
          pts.forEach((pt, idx) => {
            this._addShockwave(pt.x, pt.y, hasOrigin ? 140 : 190, '#818CF8', 0.7, 4);
            for (let i = 0; i < perPoint; i++) {
              const ang = (i / perPoint) * Math.PI * 2 + rand(-0.15, 0.15);
              const spd = rand(180, 520);
              this._addParticle({
                x: pt.x,
                y: pt.y,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd,
                drag: 0.95,
                delay: idx * 0.05,
                vrot: rand(-2, 2),
                size: rand(22, 34),
                color: pick(PALETTES.math),
                shape: 'text',
                text: pick(syms),
                bold: true,
                maxLife: rand(1.0, 1.65),
                glow: 10
              });
            }
          });
          break;
        }

        case 'infinity8': {
          this._addDrawable(1.9, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - Math.pow((t - 0.12) / 0.88, 1.5);
            const scale = 125;
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);

            // Lemniscate of Bernoulli path
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let i = 0; i <= 100; i++) {
              const a = (i / 100) * Math.PI * 2;
              const denom = 1 + Math.sin(a) * Math.sin(a);
              const px = (scale * Math.cos(a)) / denom;
              const py = (scale * Math.sin(a) * Math.cos(a)) / denom;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Glowing orb tracing the figure-8
            const headA = t * Math.PI * 4;
            for (let trail = 0; trail < 14; trail++) {
              const a = headA - trail * 0.12;
              const denom = 1 + Math.sin(a) * Math.sin(a);
              const px = (scale * Math.cos(a)) / denom;
              const py = (scale * Math.sin(a) * Math.cos(a)) / denom;
              ctx.fillStyle = trail === 0 ? '#FFFFFF' : '#00F5FF';
              ctx.shadowColor = '#00F5FF';
              ctx.shadowBlur = 14;
              ctx.globalAlpha = clamp(alpha, 0, 1) * (1 - trail / 14);
              ctx.beginPath();
              ctx.arc(px, py, 9 - trail * 0.5, 0, Math.PI * 2);
              ctx.fill();
            }
            ctx.restore();
          });
          break;
        }

        case 'greekvortex': {
          const greek = ['α', 'β', 'γ', 'θ', 'λ', 'μ', 'σ', 'φ', 'ψ', 'Ω'];
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          pts.forEach((pt, pIdx) => {
            this._addDrawable(1.75, (ctx, t) => {
              const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
              ctx.save();
              ctx.translate(pt.x, pt.y);
              ctx.globalAlpha = clamp(alpha, 0, 1);
              ctx.font = '700 26px Georgia, serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              const count = hasOrigin ? 20 : 12;
              const maxR = hasOrigin ? 170 : 210;
              for (let i = 0; i < count; i++) {
                const frac = i / count;
                const r = (35 + frac * maxR) * easeOutCubic(Math.min(t * 1.6, 1));
                const ang = frac * Math.PI * 3.5 + t * 5.0 + pIdx * 0.7;
                const c = PALETTES.math[(i + pIdx) % PALETTES.math.length];
                ctx.fillStyle = c;
                ctx.shadowColor = c;
                ctx.shadowBlur = 10;
                ctx.fillText(greek[(i + pIdx) % greek.length], Math.cos(ang) * r, Math.sin(ang) * r);
              }
              ctx.restore();
            });
          });
          break;
        }

        case 'geomorph': {
          const sidesList = [3, 4, 5, 6, 8];
          this._addDrawable(1.6, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            const stage = Math.min(Math.floor(t * sidesList.length), sidesList.length - 1);
            const sides = sidesList[stage];
            const r = 95 * (0.75 + 0.35 * Math.sin(t * Math.PI));
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(t * Math.PI * 2);
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.strokeStyle = '#38BDF8';
            ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
            ctx.shadowColor = '#818CF8';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 4;
            ctx.beginPath();
            for (let i = 0; i < sides; i++) {
              const a = (i / sides) * Math.PI * 2 - Math.PI / 2;
              const px = Math.cos(a) * r;
              const py = Math.sin(a) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.closePath();
            ctx.fill();
            ctx.stroke();
            ctx.restore();
          });
          break;
        }

        case 'goldenspiral': {
          this._addDrawable(1.8, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            const maxTheta = Math.PI * 5 * easeOutCubic(Math.min(t * 1.25, 1));
            ctx.save();
            ctx.translate(x, y);
            ctx.globalAlpha = clamp(alpha, 0, 1);
            ctx.strokeStyle = '#FFD54F';
            ctx.shadowColor = '#FFB300';
            ctx.shadowBlur = 14;
            ctx.lineWidth = 3.5;
            ctx.beginPath();
            const steps = 140;
            for (let i = 0; i <= steps; i++) {
              const theta = (i / steps) * maxTheta;
              const r = 4 * Math.exp(0.18 * theta);
              const px = Math.cos(theta) * r;
              const py = Math.sin(theta) * r;
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();
            ctx.restore();
          });
          break;
        }

        case 'solvedstamp': {
          this._spawnStamp(x, y, 'SOLVED ✓', '#00E676', -0.14);
          break;
        }

        case 'score100': {
          this._spawnStamp(x, y, '100% 💯', '#FF1744', -0.1);
          for (let i = 0; i < 24; i++) {
            const ang = rand(0, Math.PI * 2);
            const spd = rand(180, 440);
            this._addParticle({
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              drag: 0.95,
              size: rand(5, 9),
              color: pick(PALETTES.gold),
              shape: 'star',
              maxLife: 1.0,
              glow: 8
            });
          }
          break;
        }

        case 'brainspark': {
          this._addShockwave(x, y, 135, '#C084FC', 0.7, 4);
          this._spawnKineticPopup(x, y, '🧠', 'SYNAPSE FIRED!', '#E879F9', '#2E1065', 1.3);
          for (let i = 0; i < 22; i++) {
            const ang = rand(0, Math.PI * 2);
            const spd = rand(160, 420);
            this._addParticle({
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              drag: 0.94,
              size: rand(4, 8),
              color: pick(['#E879F9', '#38BDF8', '#FFFFFF']),
              shape: 'spark',
              maxLife: 0.95,
              glow: 12
            });
          }
          break;
        }

        case 'vectorfield': {
          const cols = 10;
          const rows = 6;
          this._addDrawable(2.1, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);

            // Coordinate grid across full screen
            ctx.strokeStyle = 'rgba(56, 189, 248, 0.22)';
            ctx.lineWidth = 1;
            for (let c = 1; c < cols; c++) {
              const gx = (W / cols) * c;
              ctx.beginPath();
              ctx.moveTo(gx, 0);
              ctx.lineTo(gx, H);
              ctx.stroke();
            }
            for (let r = 1; r < rows; r++) {
              const gy = (H / rows) * r;
              ctx.beginPath();
              ctx.moveTo(0, gy);
              ctx.lineTo(W, gy);
              ctx.stroke();
            }

            // Principal axes
            ctx.strokeStyle = 'rgba(129, 140, 248, 0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(W, y);
            ctx.moveTo(x, 0);
            ctx.lineTo(x, H);
            ctx.stroke();

            // Glowing vector arrows across full screen
            const cellW = W / (cols + 1);
            const cellH = H / (rows + 1);
            const grow = easeOutCubic(Math.min(t * 2.2, 1));
            for (let r = 1; r <= rows; r++) {
              for (let c = 1; c <= cols; c++) {
                const vx = c * cellW;
                const vy = r * cellH;
                const angle = Math.atan2(vy - y, vx - x) + Math.sin(t * 3 + c * 0.4 + r * 0.5) * 0.9 + t * 1.4;
                const len = (24 + 14 * Math.sin(t * 4 + c + r)) * grow;
                const ex = vx + Math.cos(angle) * len;
                const ey = vy + Math.sin(angle) * len;
                const color = PALETTES.math[(c + r) % PALETTES.math.length];

                ctx.strokeStyle = color;
                ctx.fillStyle = color;
                ctx.shadowColor = color;
                ctx.shadowBlur = 12;
                ctx.lineWidth = 2.5;
                ctx.beginPath();
                ctx.moveTo(vx, vy);
                ctx.lineTo(ex, ey);
                ctx.stroke();

                const head = 7;
                ctx.beginPath();
                ctx.moveTo(ex, ey);
                ctx.lineTo(ex - head * Math.cos(angle - 0.5), ey - head * Math.sin(angle - 0.5));
                ctx.lineTo(ex - head * Math.cos(angle + 0.5), ey - head * Math.sin(angle + 0.5));
                ctx.closePath();
                ctx.fill();
              }
            }
            ctx.restore();
          });
          break;
        }

        case 'bellcurve': {
          this._addDrawable(2.2, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            const drawFrac = easeOutCubic(Math.min(t * 1.5, 1));
            const left = W * 0.06;
            const right = W * 0.94;
            const span = right - left;
            const baseY = H * 0.78;
            const amp = H * 0.54;
            const meanX = hasOrigin ? clamp(x, W * 0.25, W * 0.75) : W * 0.5;
            const sigmaPx = span / 6.4;

            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);

            // Baseline
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(left, baseY);
            ctx.lineTo(right, baseY);
            ctx.stroke();

            // Bell curve path
            const steps = 140;
            const maxStep = Math.max(2, Math.floor(steps * drawFrac));
            ctx.beginPath();
            for (let i = 0; i <= maxStep; i++) {
              const px = left + (i / steps) * span;
              const z = (px - meanX) / sigmaPx;
              const py = baseY - amp * Math.exp(-0.5 * z * z);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }

            ctx.strokeStyle = '#38BDF8';
            ctx.shadowColor = '#38BDF8';
            ctx.shadowBlur = 18;
            ctx.lineWidth = 4.5;
            ctx.stroke();

            // Shaded fill under curve
            const endPx = left + (maxStep / steps) * span;
            ctx.lineTo(endPx, baseY);
            ctx.lineTo(left, baseY);
            ctx.closePath();
            const grad = ctx.createLinearGradient(0, baseY - amp, 0, baseY);
            grad.addColorStop(0, 'rgba(56, 189, 248, 0.35)');
            grad.addColorStop(1, 'rgba(129, 140, 248, 0.04)');
            ctx.shadowBlur = 0;
            ctx.fillStyle = grad;
            ctx.fill();

            // μ, ±σ, ±2σ markers
            const markers = [
              { z: 0, label: 'μ', color: '#FBBF24' },
              { z: -1, label: '-σ', color: '#34D399' },
              { z: 1, label: '+σ', color: '#34D399' },
              { z: -2, label: '-2σ', color: '#C084FC' },
              { z: 2, label: '+2σ', color: '#C084FC' }
            ];
            ctx.font = '700 20px Georgia, serif';
            ctx.textAlign = 'center';
            markers.forEach((m) => {
              const mx = meanX + m.z * sigmaPx;
              if (mx > endPx) return;
              const my = baseY - amp * Math.exp(-0.5 * m.z * m.z);
              ctx.save();
              ctx.setLineDash([6, 6]);
              ctx.strokeStyle = m.color;
              ctx.lineWidth = 2;
              ctx.beginPath();
              ctx.moveTo(mx, baseY);
              ctx.lineTo(mx, my);
              ctx.stroke();
              ctx.restore();

              ctx.fillStyle = m.color;
              ctx.shadowColor = m.color;
              ctx.shadowBlur = 10;
              ctx.fillText(m.label, mx, baseY + 28);
            });

            ctx.restore();
          });
          break;
        }

        case 'attentionweb': {
          const nodes = [
            { x: W * 0.14, y: H * 0.24 },
            { x: W * 0.32, y: H * 0.18 },
            { x: W * 0.50, y: H * 0.22 },
            { x: W * 0.68, y: H * 0.18 },
            { x: W * 0.86, y: H * 0.25 },
            { x: W * 0.20, y: H * 0.50 },
            { x: hasOrigin ? x : W * 0.44, y: hasOrigin ? y : H * 0.48 },
            { x: W * 0.60, y: H * 0.52 },
            { x: W * 0.82, y: H * 0.50 },
            { x: W * 0.15, y: H * 0.78 },
            { x: W * 0.35, y: H * 0.82 },
            { x: W * 0.55, y: H * 0.78 },
            { x: W * 0.74, y: H * 0.82 },
            { x: W * 0.88, y: H * 0.75 }
          ];
          const edges = [];
          for (let i = 0; i < nodes.length; i++) {
            for (let j = i + 1; j < nodes.length; j++) {
              const d = Math.hypot(nodes[i].x - nodes[j].x, nodes[i].y - nodes[j].y);
              if (d < Math.max(W, H) * 0.34) {
                edges.push({ a: nodes[i], b: nodes[j], weight: 0.35 + ((i + j) % 4) * 0.2, color: PALETTES.math[(i + j) % PALETTES.math.length] });
              }
            }
          }

          this._addDrawable(2.1, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);

            edges.forEach((e, idx) => {
              const pulse = (t * 2.2 + idx * 0.11) % 1;
              ctx.strokeStyle = e.color;
              ctx.shadowColor = e.color;
              ctx.shadowBlur = 10;
              ctx.lineWidth = 1.5 + e.weight * 2.5;
              ctx.globalAlpha = clamp(alpha, 0, 1) * (0.28 + 0.4 * Math.sin(t * 6 + idx));
              ctx.beginPath();
              ctx.moveTo(e.a.x, e.a.y);
              ctx.lineTo(e.b.x, e.b.y);
              ctx.stroke();

              // Firing attention pulse dot
              const px = e.a.x + (e.b.x - e.a.x) * pulse;
              const py = e.a.y + (e.b.y - e.a.y) * pulse;
              ctx.globalAlpha = clamp(alpha, 0, 1);
              ctx.fillStyle = '#FFFFFF';
              ctx.beginPath();
              ctx.arc(px, py, 3.2, 0, Math.PI * 2);
              ctx.fill();
            });

            nodes.forEach((n, idx) => {
              const c = PALETTES.math[idx % PALETTES.math.length];
              const r = 8 + Math.sin(t * 8 + idx) * 2.5;
              ctx.globalAlpha = clamp(alpha, 0, 1);
              ctx.fillStyle = c;
              ctx.shadowColor = c;
              ctx.shadowBlur = 18;
              ctx.beginPath();
              ctx.arc(n.x, n.y, r, 0, Math.PI * 2);
              ctx.fill();
            });

            ctx.restore();
          });
          break;
        }

        case 'gradientdescent': {
          const left = W * 0.08;
          const right = W * 0.92;
          const minX = hasOrigin ? clamp(x, W * 0.3, W * 0.7) : W * 0.5;
          const minY = H * 0.80;
          const topAmp = H * 0.54;
          const curveY = (px) => {
            const norm = (px - minX) / ((right - left) * 0.5);
            return minY - Math.min(1.15, norm * norm) * topAmp;
          };

          let convergedSparked = false;
          this._addDrawable(2.3, (ctx, t) => {
            const alpha = t < 0.1 ? t / 0.1 : t > 0.85 ? (1 - t) / 0.15 : 1;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);

            // Valley curve across screen
            ctx.strokeStyle = '#38BDF8';
            ctx.shadowColor = '#38BDF8';
            ctx.shadowBlur = 16;
            ctx.lineWidth = 4;
            ctx.beginPath();
            const steps = 100;
            for (let i = 0; i <= steps; i++) {
              const px = left + (i / steps) * (right - left);
              const py = curveY(px);
              if (i === 0) ctx.moveTo(px, py);
              else ctx.lineTo(px, py);
            }
            ctx.stroke();

            // Damped oscillating ball settling at minimum
            const settle = Math.min(t / 0.72, 1);
            const damp = Math.pow(1 - settle, 2.1);
            const ballX = minX + (left - minX) * 0.85 * damp * Math.cos(settle * Math.PI * 4.5);
            const bounce = Math.abs(Math.sin(settle * Math.PI * 4.5)) * 22 * damp;
            const ballY = curveY(ballX) - 12 - bounce;

            ctx.fillStyle = '#FBBF24';
            ctx.shadowColor = '#FBBF24';
            ctx.shadowBlur = 20;
            ctx.beginPath();
            ctx.arc(ballX, ballY, 13, 0, Math.PI * 2);
            ctx.fill();

            if (t >= 0.7) {
              if (!convergedSparked) {
                convergedSparked = true;
                for (let i = 0; i < 24; i++) {
                  const ang = rand(0, Math.PI * 2);
                  const spd = rand(140, 380);
                  this._addParticle({
                    x: minX,
                    y: minY - 12,
                    vx: Math.cos(ang) * spd,
                    vy: Math.sin(ang) * spd - 60,
                    drag: 0.94,
                    size: rand(5, 9),
                    color: pick(PALETTES.gold),
                    shape: 'star',
                    maxLife: 0.85,
                    glow: 10
                  });
                }
              }
              const popScale = easeOutBack(Math.min((t - 0.7) / 0.15, 1));
              ctx.save();
              ctx.translate(minX, minY - 68);
              ctx.scale(popScale, popScale);
              ctx.font = '800 30px system-ui, -apple-system, sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillStyle = '#34D399';
              ctx.shadowColor = '#34D399';
              ctx.shadowBlur = 16;
              ctx.fillText('Converged! ✨', 0, 0);
              ctx.restore();
            }

            ctx.restore();
          });
          break;
        }

        case 'harmonicwave': {
          const waves = [
            { freq: 2.0, amp: H * 0.22, speed: 3.5, color: '#38BDF8', phase: 0 },
            { freq: 3.2, amp: H * 0.16, speed: -4.2, color: '#C084FC', phase: 1.1 },
            { freq: 4.5, amp: H * 0.11, speed: 5.0, color: '#34D399', phase: 2.3 },
            { freq: 1.4, amp: H * 0.28, speed: 2.4, color: '#FBBF24', phase: 0.6 }
          ];
          const centerY = hasOrigin ? y : H * 0.5;
          this._addDrawable(2.0, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);
            waves.forEach((w) => {
              ctx.strokeStyle = w.color;
              ctx.shadowColor = w.color;
              ctx.shadowBlur = 14;
              ctx.lineWidth = 3.5;
              ctx.beginPath();
              const steps = 120;
              for (let i = 0; i <= steps; i++) {
                const u = i / steps;
                const px = u * W;
                const env = Math.sin(u * Math.PI);
                const py = centerY + Math.sin(u * Math.PI * 2 * w.freq + t * w.speed + w.phase) * w.amp * (0.4 + 0.6 * env);
                if (i === 0) ctx.moveTo(px, py);
                else ctx.lineTo(px, py);
              }
              ctx.stroke();
            });
            ctx.restore();
          });
          break;
        }

        case 'greekconstellation': {
          const stars = [
            { sym: 'θ', x: W * 0.14, y: H * 0.26 },
            { sym: 'λ', x: W * 0.30, y: H * 0.18 },
            { sym: 'α', x: W * 0.48, y: H * 0.28 },
            { sym: 'η', x: W * 0.66, y: H * 0.19 },
            { sym: 'μ', x: W * 0.84, y: H * 0.30 },
            { sym: 'σ', x: W * 0.72, y: H * 0.74 },
            { sym: 'π', x: W * 0.46, y: H * 0.78 },
            { sym: 'φ', x: W * 0.20, y: H * 0.68 }
          ];
          const links = [
            [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 0], [2, 6], [1, 7]
          ];
          this._addDrawable(2.2, (ctx, t) => {
            const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
            const reveal = easeOutCubic(Math.min(t * 1.6, 1));
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1);

            const visibleLinks = Math.floor(links.length * reveal);
            for (let i = 0; i < visibleLinks; i++) {
              const [aIdx, bIdx] = links[i];
              const a = stars[aIdx];
              const b = stars[bIdx];
              ctx.strokeStyle = 'rgba(129, 140, 248, 0.75)';
              ctx.shadowColor = '#38BDF8';
              ctx.shadowBlur = 12;
              ctx.lineWidth = 2.5;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }

            ctx.font = '700 34px Georgia, serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            stars.forEach((s, idx) => {
              const color = PALETTES.math[idx % PALETTES.math.length];
              ctx.fillStyle = color;
              ctx.shadowColor = color;
              ctx.shadowBlur = 16;
              ctx.beginPath();
              ctx.arc(s.x, s.y, 7 + Math.sin(t * 6 + idx) * 2, 0, Math.PI * 2);
              ctx.fill();

              ctx.fillStyle = '#FFFFFF';
              ctx.fillText(s.sym, s.x, s.y - 26);
            });

            ctx.restore();
          });
          break;
        }

        // --- 4. ENERGY ---
        case 'rocket': {
          const startX = hasOrigin ? x : -40;
          const endX = hasOrigin ? x : W + 40;
          const startY = hasOrigin ? Math.max(y + 180, H * 0.78) : H + 40;
          const endY = hasOrigin ? -120 : -40;
          const rotAngle = hasOrigin ? -Math.PI / 4 : Math.atan2(endY - startY, endX - startX) + Math.PI / 4;
          this._addDrawable(1.45, (ctx, t) => {
            const e = easeInOutQuad(t);
            const rx = startX + (endX - startX) * e + (hasOrigin ? Math.sin(t * 22) * 3 : Math.sin(t * 18) * 5);
            const ry = startY + (endY - startY) * e;
            if (t < 0.88) {
              for (let k = 0; k < 2; k++) {
                this._addParticle({
                  x: rx + rand(-8, 8),
                  y: ry + 20,
                  vx: hasOrigin ? rand(-45, 45) : rand(-140, -40),
                  vy: rand(100, 240),
                  drag: 0.95,
                  size: rand(6, 13),
                  color: pick(PALETTES.fire),
                  shape: 'circle',
                  maxLife: 0.45,
                  shrink: true,
                  glow: 10
                });
              }
            }
            ctx.save();
            ctx.translate(rx, ry);
            ctx.rotate(rotAngle);
            ctx.font = '54px system-ui, "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🚀', 0, 0);
            ctx.restore();
          });
          break;
        }

        case 'lightning': {
          const bolts = hasOrigin
            ? [{ sx: clamp(x + rand(-90, 90), 60, W - 60), sy: 0, ex: x, ey: y, delay: 0 }]
            : [
                { sx: W * 0.15, sy: 0, ex: W * 0.35, ey: H, delay: 0 },
                { sx: W * 0.52, sy: 0, ex: W * 0.48, ey: H, delay: 0.08 },
                { sx: W * 0.85, sy: 0, ex: W * 0.65, ey: H, delay: 0.14 }
              ];
          bolts.forEach((b) => {
            const pts = [{ x: b.sx, y: b.sy }];
            const segs = 12;
            for (let i = 1; i < segs; i++) {
              const frac = i / segs;
              pts.push({
                x: b.sx + (b.ex - b.sx) * frac + rand(-52, 52),
                y: b.sy + (b.ey - b.sy) * frac
              });
            }
            pts.push({ x: b.ex, y: b.ey });
            this._addShockwave(b.ex, hasOrigin ? b.ey : H * 0.5, hasOrigin ? 110 : diag * 0.55, '#38BDF8', 0.5, 5);
            this._addDrawable(0.65 + b.delay, (ctx, t) => {
              const lt = clamp((t * (0.65 + b.delay) - b.delay) / 0.65, 0, 1);
              if (lt <= 0) return;
              const alpha = lt < 0.15 ? 1 : 1 - (lt - 0.15) / 0.85;
              ctx.save();
              ctx.globalAlpha = clamp(alpha, 0, 1);
              ctx.strokeStyle = '#E0F7FA';
              ctx.shadowColor = '#00E5FF';
              ctx.shadowBlur = 24;
              ctx.lineWidth = 5;
              ctx.lineJoin = 'round';
              ctx.beginPath();
              pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
              ctx.stroke();
              ctx.restore();
            });
          });
          break;
        }

        case 'magicwand': {
          this._addDrawable(1.4, (ctx, t) => {
            let px;
            let py;
            if (hasOrigin) {
              const a = t * Math.PI * 3.5;
              px = x + Math.cos(a) * (130 * (1 - t * 0.5));
              py = y + Math.sin(a * 1.4) * 75;
            } else {
              px = -40 + (W + 80) * easeInOutQuad(t);
              py = H * 0.5 + Math.sin(t * Math.PI * 3.5) * (H * 0.38);
            }
            for (let k = 0; k < 2; k++) {
              this._addParticle({
                x: px + rand(-10, 10),
                y: py + rand(-10, 10),
                vx: rand(-55, 55),
                vy: rand(-55, 55),
                drag: 0.94,
                size: rand(5, 11),
                color: pick(PALETTES.neon),
                shape: 'star',
                maxLife: 0.8,
                glow: 12
              });
            }
            ctx.save();
            ctx.globalAlpha = t < 0.85 ? 1 : (1 - t) / 0.15;
            ctx.font = '38px system-ui, "Segoe UI Emoji", sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('🪄', px, py);
            ctx.restore();
          });
          break;
        }

        case 'flame': {
          this._addShockwave(x, y, hasOrigin ? 160 : diag, '#FF5722', 0.8, 6);
          const pts = this._getSpreadPoints(x, y, hasOrigin, 5);
          const perPoint = hasOrigin ? 48 : 16;
          pts.forEach((pt) => {
            for (let i = 0; i < perPoint; i++) {
              const ang = (i / perPoint) * Math.PI * 2;
              const spd = rand(hasOrigin ? 180 : 240, hasOrigin ? 380 : 640);
              this._addParticle({
                x: pt.x + Math.cos(ang) * 28,
                y: pt.y + Math.sin(ang) * 28,
                vx: Math.cos(ang) * spd,
                vy: Math.sin(ang) * spd - 60,
                ay: -140,
                drag: 0.95,
                size: rand(8, 16),
                color: pick(PALETTES.fire),
                shape: 'circle',
                maxLife: rand(0.65, 1.05),
                shrink: true,
                glow: 14
              });
            }
          });
          break;
        }

        case 'rainbow': {
          const cx = hasOrigin ? x : W * 0.5;
          const cy = hasOrigin ? y + 70 : H * 0.92;
          const maxR = hasOrigin ? Math.min(W * 0.36, H * 0.48, 340) : Math.max(W * 0.52, H * 0.82);
          this._addDrawable(1.7, (ctx, t) => {
            const alpha = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
            const endAng = Math.PI + Math.PI * easeOutCubic(Math.min(t * 1.4, 1));
            ctx.save();
            ctx.globalAlpha = clamp(alpha, 0, 1) * 0.9;
            ctx.lineCap = 'round';
            PALETTES.rainbow.forEach((col, idx) => {
              const r = maxR - idx * (hasOrigin ? 11 : 15);
              if (r <= 10) return;
              ctx.strokeStyle = col;
              ctx.shadowColor = col;
              ctx.shadowBlur = 10;
              ctx.lineWidth = hasOrigin ? 9 : 13;
              ctx.beginPath();
              ctx.arc(cx, cy, r, Math.PI, endAng);
              ctx.stroke();
            });
            ctx.restore();
          });
          break;
        }

        case 'drumroll': {
          this._addDrawable(1.4, (ctx, t) => {
            if (t < 0.72) {
              const beat = Math.sin(t * 75) * 6;
              ctx.save();
              ctx.translate(x + beat, y);
              ctx.font = '60px system-ui, "Segoe UI Emoji", sans-serif';
              ctx.textAlign = 'center';
              ctx.textBaseline = 'middle';
              ctx.fillText('🥁', 0, 0);
              ctx.restore();
            } else if (!this._drumBurstDone) {
              // handled below via delayed particles
            }
          });
          this._addShockwave(x, y, 210, '#FFD54F', 0.75, 6);
          for (let i = 0; i < 40; i++) {
            const ang = rand(0, Math.PI * 2);
            const spd = rand(240, 620);
            this._addParticle({
              x,
              y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              drag: 0.95,
              delay: 0.98,
              size: rand(5, 10),
              color: pick(PALETTES.gold),
              shape: 'star',
              maxLife: 0.85,
              glow: 12
            });
          }
          break;
        }

        // --- 5. CALLOUTS ---
        case 'keyidea': {
          this._spawnKineticPopup(x, y, '📌', 'KEY IDEA!', '#FBBF24', '#1E293B', 1.75);
          break;
        }

        case 'examtip': {
          this._spawnKineticPopup(x, y, '📝', 'EXAM TIP!', '#34D399', '#064E3B', 1.75);
          break;
        }

        case 'ahamoment': {
          this._addShockwave(x, y, 220, '#FFF176', 0.75, 6);
          this._spawnKineticPopup(x, y, '💡', 'AHA MOMENT!', '#FFF176', '#312E81', 1.75);
          break;
        }

        case 'question': {
          this._addShockwave(x, y, 160, '#38BDF8', 0.85, 5);
          this._spawnKineticPopup(x, y, '❓', 'QUESTION?', '#38BDF8', '#0F172A', 1.75);
          break;
        }

        default:
          break;
      }
    }

    _spawnStamp(x, y, label, color, angle) {
      this._addShockwave(x, y, 145, color, 0.55, 5);
      this._addDrawable(1.6, (ctx, t) => {
        const enter = Math.min(t / 0.18, 1);
        const exit = t > 0.75 ? 1 - (t - 0.75) / 0.25 : 1;
        const scale = enter < 1 ? 2.2 - 1.2 * easeOutBack(enter) : 1;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(angle);
        ctx.scale(scale, scale);
        ctx.globalAlpha = clamp(exit, 0, 1);

        ctx.font = '800 34px system-ui, -apple-system, sans-serif';
        const metrics = ctx.measureText(label);
        const bw = metrics.width + 44;
        const bh = 64;

        ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = 18;
        ctx.lineWidth = 4;
        this._roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 12);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = color;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(label, 0, 2);
        ctx.restore();
      });
    }

    _spawnKineticPopup(x, y, icon, text, accentColor, bgColor, duration) {
      this._addDrawable(duration, (ctx, t) => {
        const enter = Math.min(t / 0.2, 1);
        const exit = t > 0.78 ? 1 - (t - 0.78) / 0.22 : 1;
        const scale = easeOutBack(enter);
        const floatY = -18 * t;

        ctx.save();
        ctx.translate(x, y + floatY);
        ctx.scale(scale, scale);
        ctx.globalAlpha = clamp(exit, 0, 1);

        ctx.font = '800 28px system-ui, -apple-system, sans-serif';
        const fullText = `${icon}  ${text}`;
        const tw = ctx.measureText(fullText).width;
        const bw = tw + 48;
        const bh = 62;

        ctx.fillStyle = bgColor;
        ctx.strokeStyle = accentColor;
        ctx.shadowColor = accentColor;
        ctx.shadowBlur = 20;
        ctx.lineWidth = 3.5;
        this._roundRect(ctx, -bw / 2, -bh / 2, bw, bh, 999);
        ctx.fill();
        ctx.stroke();

        ctx.shadowBlur = 0;
        ctx.fillStyle = '#FFFFFF';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(fullText, 0, 1);
        ctx.restore();
      });
    }

    _roundRect(ctx, x, y, w, h, r) {
      const radius = Math.min(r, w / 2, h / 2);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.arcTo(x + w, y, x + w, y + h, radius);
      ctx.arcTo(x + w, y + h, x, y + h, radius);
      ctx.arcTo(x, y + h, x, y, radius);
      ctx.arcTo(x, y, x + w, y, radius);
      ctx.closePath();
    }

    // -------------------------------------------------------------------------
    // Web Audio API Synthesizer (routed through this.sfxBus)
    // -------------------------------------------------------------------------

    _ensureReadyAudio() {
      const ctx = this._initAudio();
      if (!ctx || !this.sfxBus) return null;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    _getNoiseBuffer(ctx) {
      if (this._noiseBuffer && this._noiseBuffer.sampleRate === ctx.sampleRate) {
        return this._noiseBuffer;
      }
      const len = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this._noiseBuffer = buf;
      return buf;
    }

    _tone(freq, endFreq, duration, type = 'sine', gain = 0.25, delay = 0) {
      const ctx = this._ensureReadyAudio();
      if (!ctx) return;

      const t0 = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freq), t0);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t0 + duration);
      }

      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + Math.min(0.015, duration * 0.2));
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      osc.connect(g);
      g.connect(this.sfxBus);
      osc.start(t0);
      osc.stop(t0 + duration + 0.02);
    }

    _noise(duration, filterType = 'bandpass', filterFreq = 1200, filterQ = 1, gain = 0.25, delay = 0) {
      const ctx = this._ensureReadyAudio();
      if (!ctx) return;

      const t0 = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = this._getNoiseBuffer(ctx);

      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, t0);
      filter.Q.setValueAtTime(filterQ, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(gain, t0 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

      src.connect(filter);
      filter.connect(g);
      g.connect(this.sfxBus);
      src.start(t0);
      src.stop(t0 + duration + 0.02);
    }

    _chord(freqs, duration = 0.45, type = 'triangle', gain = 0.16, stagger = 0.04, delay = 0) {
      freqs.forEach((f, idx) => {
        this._tone(f, f, duration, type, gain, delay + idx * stagger);
      });
    }

    _playSfx(id) {
      if (!this._ensureReadyAudio()) return;

      switch (id) {
        // Bursts
        case 'cannons':
          this._tone(160, 45, 0.22, 'sine', 0.35, 0);
          this._noise(0.14, 'highpass', 1600, 1, 0.28, 0.01);
          this._tone(180, 50, 0.22, 'sine', 0.32, 0.08);
          this._chord([523.25, 659.25, 783.99, 1046.5], 0.35, 'triangle', 0.14, 0.04, 0.1);
          break;

        case 'supernova':
          this._tone(120, 32, 0.55, 'sawtooth', 0.22, 0);
          this._noise(0.45, 'bandpass', 1800, 0.8, 0.25, 0.02);
          this._chord([523.25, 783.99, 1046.5, 1318.5], 0.65, 'sine', 0.14, 0.05, 0.06);
          break;

        case 'fireworks':
          this._tone(380, 920, 0.22, 'sine', 0.14, 0);
          [0.16, 0.34, 0.52].forEach((d) => {
            this._noise(0.22, 'bandpass', 2200, 1.2, 0.24, d);
            this._tone(140, 48, 0.18, 'sine', 0.24, d);
          });
          break;

        case 'shockwave':
          this._tone(220, 36, 0.5, 'sine', 0.36, 0);
          this._noise(0.42, 'lowpass', 900, 2, 0.22, 0);
          break;

        case 'starburst':
          this._chord([659.25, 830.61, 987.77, 1318.5], 0.55, 'sine', 0.15, 0.03, 0);
          break;

        case 'galaxy':
          this._tone(180, 440, 0.85, 'sine', 0.18, 0);
          this._tone(270, 660, 0.85, 'triangle', 0.14, 0.05);
          break;

        case 'lasergrid':
          this._tone(1100, 240, 0.35, 'sawtooth', 0.16, 0);
          this._tone(1600, 480, 0.35, 'square', 0.1, 0.12);
          break;

        case 'sonicboom':
          this._noise(0.32, 'bandpass', 700, 1.5, 0.3, 0);
          this._tone(190, 35, 0.42, 'sine', 0.4, 0.04);
          break;

        // Reactions
        case 'shootingstars':
          this._chord([1046.5, 1318.5, 1567.98, 2093.0], 0.4, 'sine', 0.14, 0.07, 0);
          break;

        case 'starorbit':
          this._chord([783.99, 987.77, 1174.66, 1567.98, 1975.53], 0.45, 'sine', 0.12, 0.06, 0);
          break;

        case 'heartfountain':
          this._chord([523.25, 659.25, 783.99, 987.77], 0.5, 'sine', 0.15, 0.06, 0);
          break;

        case 'bouncingemojis':
          [340, 480, 620, 760].forEach((f, i) => {
            this._tone(f * 0.7, f, 0.14, 'sine', 0.2, i * 0.07);
          });
          break;

        case 'applause':
          for (let i = 0; i < 8; i++) {
            this._noise(0.08, 'bandpass', 1500 + (i % 3) * 350, 1.4, 0.18, i * 0.07);
          }
          break;

        case 'thumbsup':
          this._tone(587.33, 587.33, 0.12, 'triangle', 0.22, 0);
          this._tone(880, 880, 0.26, 'triangle', 0.24, 0.09);
          break;

        case 'mindblown':
          this._tone(180, 720, 0.28, 'sawtooth', 0.16, 0);
          this._tone(110, 28, 0.55, 'sine', 0.38, 0.24);
          this._noise(0.5, 'bandpass', 1400, 0.7, 0.26, 0.24);
          break;

        case 'trophy':
          this._chord([523.25, 659.25, 783.99, 1046.5], 0.5, 'triangle', 0.18, 0.09, 0);
          this._tone(1046.5, 1046.5, 0.55, 'sine', 0.2, 0.36);
          break;

        // Math & Learning
        case 'ahahalo':
          this._tone(880, 880, 0.45, 'sine', 0.22, 0);
          this._tone(1318.5, 1318.5, 0.55, 'sine', 0.16, 0.06);
          break;

        case 'piorbit':
          this._chord([523.25, 587.33, 783.99, 659.25, 880], 0.4, 'sine', 0.14, 0.07, 0);
          break;

        case 'sigmaburst':
          this._chord([440, 554.37, 659.25, 880, 1108.73], 0.4, 'triangle', 0.13, 0.045, 0);
          break;

        case 'infinity8':
          this._tone(330, 660, 0.45, 'sine', 0.18, 0);
          this._tone(660, 330, 0.45, 'sine', 0.18, 0.45);
          break;

        case 'greekvortex':
          this._tone(240, 720, 0.65, 'triangle', 0.18, 0);
          this._tone(360, 540, 0.65, 'sine', 0.16, 0.05);
          break;

        case 'geomorph':
          this._chord([440, 659.25, 987.77], 0.5, 'sine', 0.16, 0.08, 0);
          break;

        case 'goldenspiral':
          this._chord([392, 634, 1026, 1660], 0.55, 'sine', 0.14, 0.08, 0);
          break;

        case 'solvedstamp':
          this._tone(140, 55, 0.14, 'sine', 0.3, 0);
          this._tone(659.25, 659.25, 0.12, 'triangle', 0.2, 0.08);
          this._tone(987.77, 987.77, 0.3, 'triangle', 0.22, 0.16);
          break;

        case 'score100':
          this._tone(150, 55, 0.14, 'sine', 0.3, 0);
          this._chord([523.25, 659.25, 783.99, 1046.5], 0.5, 'triangle', 0.18, 0.06, 0.08);
          break;

        case 'brainspark':
          this._tone(920, 1480, 0.16, 'sine', 0.18, 0);
          this._tone(1240, 1860, 0.24, 'triangle', 0.15, 0.08);
          break;

        case 'vectorfield':
          this._chord([261.63, 329.63, 392.0, 493.88, 587.33], 0.65, 'triangle', 0.14, 0.04, 0);
          break;

        case 'bellcurve':
          this._chord([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.6, 'sine', 0.14, 0.06, 0);
          break;

        case 'attentionweb':
          this._tone(220, 880, 0.28, 'sine', 0.18, 0);
          this._tone(440, 1320, 0.32, 'triangle', 0.12, 0.12);
          this._chord([587.33, 880, 1174.66], 0.45, 'sine', 0.1, 0.05, 0.22);
          break;

        case 'gradientdescent':
          [523.25, 440, 392, 349.23].forEach((f, i) => {
            this._tone(f, f * 0.9, 0.12, 'triangle', 0.16, i * 0.14);
          });
          this._tone(1046.5, 1046.5, 0.45, 'sine', 0.22, 0.65);
          this._tone(1567.98, 1567.98, 0.5, 'triangle', 0.16, 0.72);
          break;

        case 'harmonicwave':
          this._tone(220, 660, 0.65, 'sine', 0.16, 0);
          this._tone(330, 990, 0.65, 'triangle', 0.12, 0.08);
          this._chord([440, 659.25, 880], 0.5, 'sine', 0.1, 0.06, 0.2);
          break;

        case 'greekconstellation':
          this._chord([523.25, 659.25, 783.99, 987.77, 1174.66, 1318.5, 1567.98, 1975.53], 0.55, 'sine', 0.11, 0.055, 0);
          break;

        // Energy
        case 'rocket':
          this._noise(0.85, 'lowpass', 650, 1.2, 0.28, 0);
          this._tone(110, 480, 0.85, 'sawtooth', 0.14, 0);
          break;

        case 'lightning':
          this._noise(0.14, 'highpass', 2200, 1, 0.34, 0);
          this._noise(0.65, 'lowpass', 280, 1.5, 0.32, 0.06);
          break;

        case 'magicwand':
          this._chord([1046.5, 1174.66, 1318.5, 1567.98, 1760, 2093], 0.4, 'sine', 0.12, 0.045, 0);
          break;

        case 'flame':
          this._noise(0.55, 'bandpass', 520, 1.1, 0.3, 0);
          this._tone(140, 75, 0.35, 'sawtooth', 0.14, 0);
          break;

        case 'rainbow':
          this._chord([523.25, 587.33, 659.25, 739.99, 880, 987.77, 1046.5], 0.55, 'sine', 0.12, 0.05, 0);
          break;

        case 'drumroll':
          for (let i = 0; i < 12; i++) {
            this._noise(0.05, 'bandpass', 1400, 1.8, 0.12 + i * 0.012, i * 0.075);
          }
          this._noise(0.65, 'highpass', 3200, 0.8, 0.32, 0.96);
          this._tone(130, 42, 0.3, 'sine', 0.32, 0.96);
          break;

        // Callouts
        case 'keyidea':
          this._tone(783.99, 783.99, 0.14, 'triangle', 0.2, 0);
          this._tone(1046.5, 1046.5, 0.34, 'triangle', 0.22, 0.09);
          break;

        case 'examtip':
          this._tone(880, 880, 0.12, 'sine', 0.2, 0);
          this._tone(1174.66, 1174.66, 0.3, 'sine', 0.22, 0.1);
          break;

        case 'ahamoment':
          this._chord([659.25, 830.61, 987.77, 1318.5], 0.5, 'sine', 0.16, 0.04, 0);
          break;

        case 'question':
          this._tone(440, 660, 0.22, 'sine', 0.2, 0);
          this._tone(660, 880, 0.25, 'triangle', 0.18, 0.12);
          break;

        default:
          break;
      }
    }
  }

  if (typeof global !== 'undefined') {
    global.StudioEffects = StudioEffects;
  }
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = StudioEffects;
  }
})(typeof window !== 'undefined' ? window : globalThis);
