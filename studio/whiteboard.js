/**
 * Reusable high-DPI vector-stroke drawing engine for both
 * the Right-Side Teaching Whiteboard and the Mark-on-Slide Overlay.
 */
class DrawingCanvas {
  constructor(canvas, container, textInput = null) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.container = container;
    this.textInput = textInput;

    this.tool = "pen";
    this.color = "#f8fafc";
    this.size = 4;

    this.pages = [{ strokes: [], redo: [] }];
    this.pageIdx = 0;

    this.drawing = false;
    this.activeStroke = null;

    this._bindEvents();
    this.resize();
  }

  currentPage() {
    return this.pages[this.pageIdx];
  }

  resize() {
    const rect = this.container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.redraw();
  }

  _getPos(e) {
    const r = this.canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  }

  _bindEvents() {
    this.canvas.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 && e.pointerType === "mouse") return;
      const pos = this._getPos(e);

      if (this.tool === "text" && this.textInput) {
        e.preventDefault();
        this.textInput.style.display = "block";
        this.textInput.style.left = pos.x + "px";
        this.textInput.style.top = (pos.y - 12) + "px";
        this.textInput.style.color = this.color;
        this.textInput.style.fontSize = Math.max(16, this.size * 4.5) + "px";
        this.textInput.value = "";
        this.textInput.dataset.x = pos.x;
        this.textInput.dataset.y = pos.y + 8;
        setTimeout(() => this.textInput.focus(), 10);
        return;
      }

      this.drawing = true;
      this.canvas.setPointerCapture(e.pointerId);
      if (this.tool === "pen" || this.tool === "highlighter" || this.tool === "eraser") {
        this.activeStroke = { tool: this.tool, color: this.color, size: this.size, points: [pos] };
      } else {
        this.activeStroke = {
          tool: this.tool,
          color: this.color,
          size: this.size,
          x1: pos.x,
          y1: pos.y,
          x2: pos.x,
          y2: pos.y,
        };
      }
      this.redraw(this.activeStroke);
    });

    this.canvas.addEventListener("pointermove", (e) => {
      if (!this.drawing || !this.activeStroke) return;
      const pos = this._getPos(e);
      if (this.activeStroke.points) {
        this.activeStroke.points.push(pos);
      } else {
        this.activeStroke.x2 = pos.x;
        this.activeStroke.y2 = pos.y;
      }
      this.redraw(this.activeStroke);
    });

    const finish = () => {
      if (!this.drawing || !this.activeStroke) return;
      this.drawing = false;
      this.currentPage().strokes.push(this.activeStroke);
      this.currentPage().redo = [];
      this.activeStroke = null;
      this.redraw();
    };

    this.canvas.addEventListener("pointerup", finish);
    this.canvas.addEventListener("pointercancel", finish);

    if (this.textInput) {
      const commitText = () => {
        const val = this.textInput.value.trim();
        if (val) {
          this.currentPage().strokes.push({
            tool: "text",
            color: this.color,
            size: this.size,
            text: val,
            x1: Number(this.textInput.dataset.x),
            y1: Number(this.textInput.dataset.y),
          });
          this.currentPage().redo = [];
          this.redraw();
        }
        this.textInput.style.display = "none";
        this.textInput.value = "";
      };

      this.textInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          e.preventDefault();
          commitText();
        } else if (e.key === "Escape") {
          this.textInput.style.display = "none";
          this.textInput.value = "";
        }
      });
      this.textInput.addEventListener("blur", commitText);
    }
  }

  _drawStroke(s) {
    const ctx = this.ctx;
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    if (s.tool === "eraser") {
      ctx.globalCompositeOperation = "destination-out";
      ctx.strokeStyle = "rgba(0,0,0,1)";
      ctx.lineWidth = s.size * 3.5;
    } else if (s.tool === "highlighter") {
      ctx.globalAlpha = 0.36;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.size * 3.2;
    } else {
      ctx.strokeStyle = s.color;
      ctx.fillStyle = s.color;
      ctx.lineWidth = s.size;
    }

    if (s.tool === "pen" || s.tool === "highlighter" || s.tool === "eraser") {
      const pts = s.points;
      if (pts.length === 1) {
        ctx.beginPath();
        ctx.arc(pts[0].x, pts[0].y, ctx.lineWidth / 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (pts.length > 1) {
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (let i = 1; i < pts.length - 1; i++) {
          const midX = (pts[i].x + pts[i + 1].x) / 2;
          const midY = (pts[i].y + pts[i + 1].y) / 2;
          ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
        }
        const last = pts[pts.length - 1];
        ctx.lineTo(last.x, last.y);
        ctx.stroke();
      }
    } else if (s.tool === "line") {
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
    } else if (s.tool === "arrow") {
      const dx = s.x2 - s.x1;
      const dy = s.y2 - s.y1;
      const angle = Math.atan2(dy, dx);
      const head = Math.max(10, s.size * 3.2);
      ctx.beginPath();
      ctx.moveTo(s.x1, s.y1);
      ctx.lineTo(s.x2, s.y2);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(s.x2, s.y2);
      ctx.lineTo(s.x2 - head * Math.cos(angle - Math.PI / 6), s.y2 - head * Math.sin(angle - Math.PI / 6));
      ctx.lineTo(s.x2 - head * Math.cos(angle + Math.PI / 6), s.y2 - head * Math.sin(angle + Math.PI / 6));
      ctx.closePath();
      ctx.fill();
    } else if (s.tool === "rect") {
      ctx.strokeRect(s.x1, s.y1, s.x2 - s.x1, s.y2 - s.y1);
    } else if (s.tool === "circle") {
      const rx = Math.abs(s.x2 - s.x1) / 2;
      const ry = Math.abs(s.y2 - s.y1) / 2;
      const cx = (s.x1 + s.x2) / 2;
      const cy = (s.y1 + s.y2) / 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (s.tool === "text") {
      ctx.font = `600 ${Math.max(16, s.size * 4.5)}px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif`;
      ctx.fillText(s.text, s.x1, s.y1);
    } else if (s.tool === "stamp") {
      const fontSize = Math.max(16, (s.size || 4) * 4);
      ctx.font = `700 ${fontSize}px -apple-system, BlinkMacSystemFont, "SF Pro Text", sans-serif`;
      const metrics = ctx.measureText(s.text);
      const padX = 14;
      const padY = 8;
      const w = Math.max(36, metrics.width + padX * 2);
      const h = fontSize + padY * 2;
      const x = s.x1 - w / 2;
      const y = s.y1 - h / 2;
      const r = Math.min(10, h / 2);

      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();

      ctx.fillStyle = "rgba(15, 23, 42, 0.88)";
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = s.color;
      ctx.stroke();

      ctx.fillStyle = s.color;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(s.text, s.x1, s.y1 + 1);
    }

    ctx.restore();
  }

  redraw(preview = null) {
    const rect = this.container.getBoundingClientRect();
    this.ctx.clearRect(0, 0, rect.width, rect.height);
    for (const s of this.currentPage().strokes) {
      this._drawStroke(s);
    }
    if (preview) {
      this._drawStroke(preview);
    }
  }

  undo() {
    const p = this.currentPage();
    if (p.strokes.length) {
      p.redo.push(p.strokes.pop());
      this.redraw();
    }
  }

  redo() {
    const p = this.currentPage();
    if (p.redo.length) {
      p.strokes.push(p.redo.pop());
      this.redraw();
    }
  }

  clear() {
    const p = this.currentPage();
    p.strokes = [];
    p.redo = [];
    this.redraw();
  }

  addPage() {
    this.pages.push({ strokes: [], redo: [] });
    this.pageIdx = this.pages.length - 1;
    this.redraw();
    return { index: this.pageIdx + 1, total: this.pages.length };
  }

  prevPage() {
    if (this.pageIdx > 0) {
      this.pageIdx--;
      this.redraw();
    }
    return { index: this.pageIdx + 1, total: this.pages.length };
  }

  nextPage() {
    if (this.pageIdx < this.pages.length - 1) {
      this.pageIdx++;
      this.redraw();
    }
    return { index: this.pageIdx + 1, total: this.pages.length };
  }

  addStamp(text, x, y) {
    const label = String(text || "").trim();
    if (!label) return;
    this.currentPage().strokes.push({
      tool: "stamp",
      color: this.color,
      size: this.size,
      text: label,
      x1: x,
      y1: y,
    });
    this.currentPage().redo = [];
    this.redraw();
  }

  stampCenter(text) {
    const rect = this.container.getBoundingClientRect();
    this.addStamp(text, rect.width / 2, rect.height / 2);
  }

  exportState() {
    return {
      pageIdx: this.pageIdx,
      pages: this.pages.map((p) => ({
        strokes: p.strokes.map((s) => JSON.parse(JSON.stringify(s))),
      })),
    };
  }

  importState(data) {
    if (!data || !Array.isArray(data.pages) || data.pages.length === 0) {
      this.pages = [{ strokes: [], redo: [] }];
      this.pageIdx = 0;
      this.redraw();
      return { index: 1, total: 1 };
    }
    this.pages = data.pages.map((p) => ({
      strokes: Array.isArray(p.strokes) ? p.strokes.map((s) => JSON.parse(JSON.stringify(s))) : [],
      redo: [],
    }));
    const rawIdx = typeof data.pageIdx === "number" ? data.pageIdx : (typeof data.pageIndex === "number" ? data.pageIndex : 0);
    this.pageIdx = Math.max(0, Math.min(rawIdx, this.pages.length - 1));
    this.redraw();
    return { index: this.pageIdx + 1, total: this.pages.length };
  }
}

window.DrawingCanvas = DrawingCanvas;
