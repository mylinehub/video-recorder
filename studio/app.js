/**
 * Main Presenter Controller:
 * - Dynamic deck loading (/api/decks, /api/slides)
 * - 1 / 2 / 3 Multi-Image View (Stacked Top/Bottom or Side-by-Side)
 * - Trackpad pinch/scroll zoom + drag pan
 * - Mark-on-Slide (Pen & Partial Eraser) + Whiteboard (Split L|R, Stack T/B, or Hide Board)
 * - Spotlight, Glowing Laser + Fading Trail, Shaped Webcam PiP (SVG objectBoundingBox Heart/Star)
 * - 36 Kinetic Effects + Web Audio SFX mixed into Screen+Mic Recorder
 */
(async function () {
  // DOM Refs
  const leftRail = document.getElementById("leftRail");
  const railRestoreBtn = document.getElementById("railRestoreBtn");
  const deckSelect = document.getElementById("deckSelect");
  const slideSelect = document.getElementById("slideSelect");
  const slideSelect2 = document.getElementById("slideSelect2");
  const slideSelect3 = document.getElementById("slideSelect3");
  const slideCounter = document.getElementById("slideCounter");
  const slideViewport = document.getElementById("slideViewport");
  const slideZoomLayer = document.getElementById("slideZoomLayer");
  const slideImg1 = document.getElementById("slideImg1");
  const slideImg2 = document.getElementById("slideImg2");
  const slideImg3 = document.getElementById("slideImg3");
  const progressFill = document.getElementById("progressFill");
  const stageWorkspace = document.getElementById("stageWorkspace");
  const slidePane = document.getElementById("slidePane");
  const boardPane = document.getElementById("boardPane");
  const resizer = document.getElementById("resizer");

  const slideMarkCanvas = document.getElementById("slideMarkCanvas");
  const laserTrailCanvas = document.getElementById("laserTrailCanvas");
  const boardCanvas = document.getElementById("boardCanvas");
  const boardTextInput = document.getElementById("boardTextInput");
  const spotlightOverlay = document.getElementById("spotlightOverlay");
  const laserDot = document.getElementById("laserDot");

  const webcamPip = document.getElementById("webcamPip");
  const webcamVideo = document.getElementById("webcamVideo");
  const marqueeBar = document.getElementById("marqueeBar");
  const marqueeTrack = document.getElementById("marqueeTrack");

  const effectsCanvas = document.getElementById("effectsCanvas");
  const railMainView = document.getElementById("railMainView");
  const railEffectsView = document.getElementById("railEffectsView");
  const effectsGrid = document.getElementById("effectsGrid");

  const preflightModal = document.getElementById("preflightModal");
  const preflightList = document.getElementById("preflightList");
  const qRecordBtn = document.getElementById("qRecordBtn");
  const recPill = document.getElementById("recPill");
  const recTimer = document.getElementById("recTimer");
  const pauseBtn = document.getElementById("pauseBtn");
  const stopBtn = document.getElementById("stopBtn");
  const switchSourceBtn = document.getElementById("switchSourceBtn");
  const countdownOverlay = document.getElementById("countdownOverlay");
  const toastMsg = document.getElementById("toastMsg");
  const micFill = document.getElementById("micFill");

  // Quick-bar refs
  const qPenBtn = document.getElementById("qPenBtn");
  const qEraserBtn = document.getElementById("qEraserBtn");
  const qLaserBtn = document.getElementById("qLaserBtn");
  const qHideBoardBtn = document.getElementById("qHideBoardBtn");
  const qEffectsBtn = document.getElementById("qEffectsBtn");
  const autoMatchFxBtn = document.getElementById("autoMatchFxBtn");
  const qSoundBtn = document.getElementById("qSoundBtn");

  // Drawing & Effects Engines
  const boardEngine = new DrawingCanvas(boardCanvas, boardPane, boardTextInput);
  const slideMarkEngine = new DrawingCanvas(slideMarkCanvas, slideViewport, null);
  const effectsEngine = new StudioEffects(effectsCanvas);
  let activeEngine = boardEngine;

  // State
  let currentFolder = "";
  let slides = [];
  let currentIdx = 0;
  let slideIdx2 = 1;
  let slideIdx3 = 2;
  let multiCount = 1;
  let multiStacked = true;
  let animMode = "slide";
  let currentLayout = "split";
  let markOnSlide = false;
  let laserOn = false;
  let spotlightOn = false;
  let marqueeOn = false;

  // Fading Laser Trail (adjustable 0-1200ms)
  const laserCtx = laserTrailCanvas.getContext("2d");
  const laserPoints = [];
  let laserRaf = null;
  let laserTrailMs = 450;
  const laserTrailRange = document.getElementById("laserTrailRange");
  const laserTrailLabel = document.getElementById("laserTrailLabel");
  laserTrailRange.oninput = () => {
    laserTrailMs = Number(laserTrailRange.value);
    laserTrailLabel.textContent = laserTrailMs + "ms";
  };

  function resizeLaserCanvas() {
    const r = slideViewport.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    laserTrailCanvas.width = Math.max(1, Math.floor(r.width * dpr));
    laserTrailCanvas.height = Math.max(1, Math.floor(r.height * dpr));
    laserCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resizeLaserCanvas();

  function drawLaserTrail() {
    const now = performance.now();
    const r = slideViewport.getBoundingClientRect();
    laserCtx.clearRect(0, 0, r.width, r.height);
    const maxAge = Math.max(1, laserTrailMs);
    while (laserPoints.length && (laserTrailMs === 0 || now - laserPoints[0].t > maxAge)) {
      laserPoints.shift();
    }
    if (laserTrailMs > 0 && laserPoints.length > 1) {
      laserCtx.save();
      laserCtx.lineCap = "round";
      laserCtx.lineJoin = "round";
      for (let i = 1; i < laserPoints.length; i++) {
        const p0 = laserPoints[i - 1];
        const p1 = laserPoints[i];
        const age = (now - p1.t) / maxAge;
        const alpha = Math.max(0, 1 - age);
        laserCtx.strokeStyle = `rgba(239, 68, 68, ${alpha * 0.85})`;
        laserCtx.shadowColor = "#ef4444";
        laserCtx.shadowBlur = 10;
        laserCtx.lineWidth = 4 * alpha + 1;
        laserCtx.beginPath();
        laserCtx.moveTo(p0.x, p0.y);
        laserCtx.lineTo(p1.x, p1.y);
        laserCtx.stroke();
      }
      laserCtx.restore();
    }
    if (laserPoints.length > 0 || laserOn) {
      laserRaf = requestAnimationFrame(drawLaserTrail);
    } else {
      laserRaf = null;
    }
  }

  // Zoom & Pan State
  let zoomScale = 1;
  let panX = 0;
  let panY = 0;
  let isPanning = false;
  let panStart = { x: 0, y: 0 };

  function applyZoom() {
    slideZoomLayer.style.transform = `translate(${panX}px, ${panY}px) scale(${zoomScale})`;
  }
  function resetZoom() {
    zoomScale = 1;
    panX = 0;
    panY = 0;
    applyZoom();
  }

  slideViewport.addEventListener("wheel", (e) => {
    e.preventDefault();
    const factor = e.ctrlKey ? -e.deltaY * 0.01 : -e.deltaY * 0.0025;
    zoomScale = Math.max(1, Math.min(5, zoomScale * (1 + factor)));
    if (zoomScale === 1) { panX = 0; panY = 0; }
    applyZoom();
  }, { passive: false });

  slideViewport.addEventListener("pointerdown", (e) => {
    if (markOnSlide || zoomScale <= 1) return;
    isPanning = true;
    panStart = { x: e.clientX - panX, y: e.clientY - panY };
  });
  window.addEventListener("pointermove", (e) => {
    if (isPanning) {
      panX = e.clientX - panStart.x;
      panY = e.clientY - panStart.y;
      applyZoom();
    }
    if (spotlightOn || laserOn) {
      const r = slideViewport.getBoundingClientRect();
      const x = e.clientX - r.left;
      const y = e.clientY - r.top;
      if (spotlightOn) {
        spotlightOverlay.style.setProperty("--sx", x + "px");
        spotlightOverlay.style.setProperty("--sy", y + "px");
      }
      if (laserOn) {
        laserDot.style.left = x + "px";
        laserDot.style.top = y + "px";
        if (x >= 0 && y >= 0 && x <= r.width && y <= r.height) {
          laserPoints.push({ x, y, t: performance.now() });
          if (!laserRaf) laserRaf = requestAnimationFrame(drawLaserTrail);
        }
      }
    }
  });
  window.addEventListener("pointerup", () => { isPanning = false; });
  slideViewport.addEventListener("dblclick", resetZoom);
  document.getElementById("resetZoomBtn").onclick = resetZoom;
  document.getElementById("focusZoomBtn").onclick = () => {
    zoomScale = zoomScale > 1.2 ? 1 : 1.8;
    if (zoomScale === 1) { panX = 0; panY = 0; }
    applyZoom();
  };

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    toastMsg.textContent = msg;
    toastMsg.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastMsg.classList.remove("visible"), 6000);
  }

  // Collapsible Left Menu Bar
  function toggleRail(forceCollapse = null) {
    const collapse = forceCollapse !== null ? forceCollapse : !leftRail.classList.contains("collapsed");
    leftRail.classList.toggle("collapsed", collapse);
    railRestoreBtn.classList.toggle("visible", collapse);
    setTimeout(() => {
      boardEngine.resize();
      slideMarkEngine.resize();
      resizeLaserCanvas();
    }, 240);
  }
  document.getElementById("collapseRailBtn").onclick = () => toggleRail(true);
  railRestoreBtn.onclick = () => toggleRail(false);

  // Deck & Slides Loading
  async function loadDecks() {
    try {
      const res = await fetch("/api/decks", { cache: "no-store" });
      const data = await res.json();
      deckSelect.innerHTML = "";
      data.decks.forEach((d) => {
        const opt = document.createElement("option");
        opt.value = d.name;
        opt.textContent = `📁 ${d.name} (${d.count})`;
        deckSelect.appendChild(opt);
      });
      if (data.decks.length > 0) {
        await loadSlides(data.decks[0].name);
      }
    } catch (err) {
      showToast("Could not load image decks from server.");
    }
  }

  function populateSlideSelect(sel, defaultIdx) {
    sel.innerHTML = "";
    slides.forEach((f, i) => {
      const opt = document.createElement("option");
      opt.value = i;
      opt.textContent = `${String(i + 1).padStart(3, "0")} - ` + f.replace(/\.(png|PNG|jpg|jpeg|webp|gif)$/, "").replace(/_/g, " ");
      sel.appendChild(opt);
    });
    if (slides.length) sel.value = Math.min(defaultIdx, slides.length - 1);
  }

  async function loadSlides(folder) {
    currentFolder = folder;
    const res = await fetch(`/api/slides?folder=${encodeURIComponent(folder)}`, { cache: "no-store" });
    const data = await res.json();
    slides = data.slides || [];
    populateSlideSelect(slideSelect, 0);
    populateSlideSelect(slideSelect2, 1);
    populateSlideSelect(slideSelect3, 2);
    slideIdx2 = Math.min(1, Math.max(0, slides.length - 1));
    slideIdx3 = Math.min(2, Math.max(0, slides.length - 1));
    showSlide(0, 1);
  }

  function slideUrl(idx) {
    return `/deck/${encodeURIComponent(currentFolder)}/${encodeURIComponent(slides[idx])}`;
  }

  function updateMultiViewClasses() {
    slideViewport.classList.remove("multi-2", "multi-3", "multi-stacked");
    if (multiCount === 2) slideViewport.classList.add("multi-2");
    if (multiCount === 3) slideViewport.classList.add("multi-3");
    if (multiCount > 1 && multiStacked) slideViewport.classList.add("multi-stacked");
    slideSelect2.classList.toggle("hidden", multiCount < 2);
    slideSelect3.classList.toggle("hidden", multiCount < 3);
  }

  // Auto-Save Helpers (per-slide marks + whiteboard state)
  function slideMarkKey(folder, idx) {
    if (!folder || !slides[idx]) return null;
    return `mmg_slide_marks::${folder}::${slides[idx]}`;
  }
  function saveCurrentSlideMarks() {
    const k = slideMarkKey(currentFolder, currentIdx);
    if (!k) return;
    try { localStorage.setItem(k, JSON.stringify(slideMarkEngine.exportState())); } catch (_) {}
  }
  function loadCurrentSlideMarks() {
    const k = slideMarkKey(currentFolder, currentIdx);
    if (!k) { slideMarkEngine.clear(); return; }
    try {
      const raw = localStorage.getItem(k);
      if (raw) slideMarkEngine.importState(JSON.parse(raw));
      else slideMarkEngine.clear();
    } catch (_) {
      slideMarkEngine.clear();
    }
  }
  function saveBoardState() {
    try { localStorage.setItem("mmg_board_state", JSON.stringify(boardEngine.exportState())); } catch (_) {}
  }
  function loadBoardState() {
    try {
      const raw = localStorage.getItem("mmg_board_state");
      if (raw) {
        boardEngine.importState(JSON.parse(raw));
        const info = { index: boardEngine.pageIdx + 1, total: boardEngine.pages.length };
        document.getElementById("boardPageLabel").textContent = `${info.index} / ${info.total}`;
      }
    } catch (_) {}
  }
  window.addEventListener("pointerup", () => {
    saveCurrentSlideMarks();
    saveBoardState();
  });

  function showSlide(idx, dir = 1) {
    if (!slides.length) return;
    if (idx < 0) idx = 0;
    if (idx >= slides.length) idx = slides.length - 1;
    if (currentIdx !== idx) saveCurrentSlideMarks();
    currentIdx = idx;
    resetZoom();
    loadCurrentSlideMarks();

    slideZoomLayer.classList.remove("anim-slide-next", "anim-slide-prev", "anim-fade", "anim-zoom");
    void slideZoomLayer.offsetWidth;
    if (animMode === "fade") slideZoomLayer.classList.add("anim-fade");
    else if (animMode === "zoom") slideZoomLayer.classList.add("anim-zoom");
    else if (animMode === "slide") {
      slideZoomLayer.classList.add(dir >= 0 ? "anim-slide-next" : "anim-slide-prev");
    }

    slideImg1.src = slideUrl(idx);
    if (multiCount >= 2) {
      slideImg2.src = slideUrl(slideIdx2);
      slideImg2.classList.remove("hidden");
    } else {
      slideImg2.classList.add("hidden");
    }
    if (multiCount >= 3) {
      slideImg3.src = slideUrl(slideIdx3);
      slideImg3.classList.remove("hidden");
    } else {
      slideImg3.classList.add("hidden");
    }

    slideCounter.textContent = `${String(idx + 1).padStart(3, "0")} / ${slides.length}`;
    slideSelect.value = idx;
    progressFill.style.width = `${((idx + 1) / slides.length) * 100}%`;

    const matchedFx = effectsEngine.suggestForSlide(slides[idx]);
    autoMatchFxBtn.dataset.fxId = matchedFx.id;
    autoMatchFxBtn.textContent = `✨ ${matchedFx.name.split(" ").slice(0, 2).join(" ")}`;
    autoMatchFxBtn.title = `Content-Matched Effect: ${matchedFx.icon} ${matchedFx.name} (Alt+Click anywhere to pop at cursor)`;

    if (idx + 1 < slides.length) new Image().src = slideUrl(idx + 1);
  }

  deckSelect.onchange = () => loadSlides(deckSelect.value);
  slideSelect.onchange = () => {
    const next = Number(slideSelect.value);
    showSlide(next, next >= currentIdx ? 1 : -1);
  };
  slideSelect2.onchange = () => { slideIdx2 = Number(slideSelect2.value); showSlide(currentIdx, 1); };
  slideSelect3.onchange = () => { slideIdx3 = Number(slideSelect3.value); showSlide(currentIdx, 1); };

  document.getElementById("prevBtn").onclick = () => showSlide(currentIdx - 1, -1);
  document.getElementById("nextBtn").onclick = () => showSlide(currentIdx + 1, 1);
  document.getElementById("floatPrev").onclick = () => showSlide(currentIdx - 1, -1);
  document.getElementById("floatNext").onclick = () => showSlide(currentIdx + 1, 1);
  document.getElementById("animSelect").onchange = (e) => { animMode = e.target.value; };

  // Multi-Image Controls (1, 2, 3 & Stacked vs Side-by-Side)
  document.querySelectorAll("[data-multi]").forEach((btn) => {
    btn.onclick = () => {
      multiCount = Number(btn.dataset.multi);
      document.querySelectorAll("[data-multi]").forEach((b) => b.classList.toggle("active", b === btn));
      updateMultiViewClasses();
      showSlide(currentIdx, 1);
    };
  });
  const multiDirBtn = document.getElementById("multiDirBtn");
  multiDirBtn.onclick = () => {
    multiStacked = !multiStacked;
    multiDirBtn.textContent = multiStacked ? "↕ Stacked" : "↔ Side";
    updateMultiViewClasses();
  };
  updateMultiViewClasses();

  // Mark-on-Slide (Pen & Partial Eraser) + Quick Bar Sync
  const markSlideBtn = document.getElementById("markSlideBtn");
  const eraseSlideBtn = document.getElementById("eraseSlideBtn");

  function setSlideMarkMode(enabled, toolName = null) {
    markOnSlide = enabled;
    slideMarkCanvas.classList.toggle("active", markOnSlide);
    activeEngine = markOnSlide ? slideMarkEngine : boardEngine;
    if (toolName) setTool(toolName);
    syncDrawButtons();
  }

  function syncDrawButtons() {
    const isEraser = boardEngine.tool === "eraser";
    markSlideBtn.classList.toggle("active", markOnSlide && !isEraser);
    eraseSlideBtn.classList.toggle("active", markOnSlide && isEraser);
    qPenBtn.classList.toggle("active", markOnSlide && !isEraser);
    qEraserBtn.classList.toggle("active", isEraser);
  }

  markSlideBtn.onclick = () => {
    if (markOnSlide && boardEngine.tool !== "eraser") setSlideMarkMode(false);
    else setSlideMarkMode(true, "pen");
  };
  eraseSlideBtn.onclick = () => {
    if (markOnSlide && boardEngine.tool === "eraser") setSlideMarkMode(false);
    else setSlideMarkMode(true, "eraser");
  };
  qPenBtn.onclick = () => {
    if (currentLayout === "board") {
      setSlideMarkMode(false, "pen");
    } else {
      setSlideMarkMode(!(markOnSlide && boardEngine.tool !== "eraser"), "pen");
    }
  };
  qEraserBtn.onclick = () => {
    if (currentLayout === "board") {
      setSlideMarkMode(false, "eraser");
    } else {
      setSlideMarkMode(true, "eraser");
    }
  };
  document.getElementById("clearSlideMarkBtn").onclick = () => slideMarkEngine.clear();

  // Laser & Spotlight
  const laserBtn = document.getElementById("laserBtn");
  const spotlightBtn = document.getElementById("spotlightBtn");
  function toggleLaser() {
    laserOn = !laserOn;
    laserBtn.classList.toggle("active", laserOn);
    qLaserBtn.classList.toggle("active", laserOn);
    laserDot.classList.toggle("active", laserOn);
    if (laserOn && !laserRaf) laserRaf = requestAnimationFrame(drawLaserTrail);
  }
  function toggleSpotlight() {
    spotlightOn = !spotlightOn;
    spotlightBtn.classList.toggle("active", spotlightOn);
    spotlightOverlay.classList.toggle("active", spotlightOn);
  }
  laserBtn.onclick = toggleLaser;
  qLaserBtn.onclick = toggleLaser;
  spotlightBtn.onclick = toggleSpotlight;

  // Whiteboard Tool Bindings (syncs to both engines)
  function setTool(t) {
    boardEngine.tool = t;
    slideMarkEngine.tool = t;
    document.querySelectorAll("[data-tool]").forEach((b) => b.classList.toggle("active", b.dataset.tool === t));
    syncDrawButtons();
  }
  document.querySelectorAll("[data-tool]").forEach((b) => {
    b.onclick = () => setTool(b.dataset.tool);
  });

  const penSizeRange = document.getElementById("penSizeRange");
  const penSizeLabel = document.getElementById("penSizeLabel");
  penSizeRange.oninput = () => {
    const s = Number(penSizeRange.value);
    penSizeLabel.textContent = s;
    boardEngine.size = s;
    slideMarkEngine.size = s;
  };

  document.querySelectorAll("#colorSwatches .swatch").forEach((sw) => {
    sw.onclick = () => {
      const c = sw.dataset.color;
      boardEngine.color = c;
      slideMarkEngine.color = c;
      document.querySelectorAll("#colorSwatches .swatch").forEach((s) => s.classList.toggle("active", s === sw));
      if (boardEngine.tool === "eraser") setTool("pen");
    };
  });
  document.getElementById("undoBtn").onclick = () => { activeEngine.undo(); saveCurrentSlideMarks(); saveBoardState(); };
  document.getElementById("redoBtn").onclick = () => { activeEngine.redo(); saveCurrentSlideMarks(); saveBoardState(); };
  document.getElementById("clearBoardBtn").onclick = () => { boardEngine.clear(); saveBoardState(); };
  document.querySelectorAll(".stamp-btn").forEach((btn) => {
    btn.onclick = () => {
      activeEngine.stampCenter(btn.dataset.stamp);
      saveCurrentSlideMarks();
      saveBoardState();
    };
  });

  const boardThemes = ["theme-dark", "theme-black", "theme-light"];
  let boardThemeIdx = 0;
  document.getElementById("themeBoardBtn").onclick = () => {
    boardPane.classList.remove(boardThemes[boardThemeIdx]);
    boardThemeIdx = (boardThemeIdx + 1) % boardThemes.length;
    boardPane.classList.add(boardThemes[boardThemeIdx]);
  };

  const boardPageLabel = document.getElementById("boardPageLabel");
  document.getElementById("prevBoardPageBtn").onclick = () => {
    const info = boardEngine.prevPage();
    boardPageLabel.textContent = `${info.index} / ${info.total}`;
  };
  document.getElementById("addBoardPageBtn").onclick = () => {
    const info = boardEngine.addPage();
    boardPageLabel.textContent = `${info.index} / ${info.total}`;
  };

  // Resizable Split Divider (Horizontal for L|R, Vertical for T/B)
  let resizing = false;
  resizer.addEventListener("pointerdown", (e) => {
    resizing = true;
    resizer.classList.add("dragging");
    resizer.setPointerCapture(e.pointerId);
  });
  window.addEventListener("pointermove", (e) => {
    if (!resizing) return;
    const r = stageWorkspace.getBoundingClientRect();
    if (currentLayout === "stack") {
      let pct = ((e.clientY - r.top) / r.height) * 100;
      if (pct < 1.5) pct = 0;
      else if (pct > 98.5) pct = 100;
      else pct = Math.max(0, Math.min(100, pct));
      slidePane.style.height = pct + "%";
    } else {
      let pct = ((e.clientX - r.left) / r.width) * 100;
      if (pct < 1.5) pct = 0;
      else if (pct > 98.5) pct = 100;
      else pct = Math.max(0, Math.min(100, pct));
      slidePane.style.width = pct + "%";
    }
    boardEngine.resize();
    slideMarkEngine.resize();
    resizeLaserCanvas();
  });
  window.addEventListener("pointerup", () => {
    if (resizing) {
      resizing = false;
      resizer.classList.remove("dragging");
    }
  });
  window.addEventListener("resize", () => {
    boardEngine.resize();
    slideMarkEngine.resize();
    resizeLaserCanvas();
  });

  // Scene Layouts (Split L|R, Stack T/B, Full Slide, Full Board, Cam Focus)
  async function setLayout(name) {
    currentLayout = name;
    stageWorkspace.classList.remove("layout-slide", "layout-board", "layout-cam", "layout-stack");
    if (name !== "split") stageWorkspace.classList.add("layout-" + name);
    if (name !== "stack") slidePane.style.height = "";
    document.querySelectorAll("[data-layout]").forEach((b) => b.classList.toggle("active", b.dataset.layout === name));
    qHideBoardBtn.classList.toggle("active", name === "slide");
    qHideBoardBtn.textContent = name === "slide" ? "◫ Show Board" : "◫ Hide Board";
    if (name === "cam" && !camStream) {
      await startWebcam();
    }
    setTimeout(() => {
      boardEngine.resize();
      slideMarkEngine.resize();
      resizeLaserCanvas();
    }, 30);
  }
  document.querySelectorAll("[data-layout]").forEach((b) => {
    b.onclick = () => setLayout(b.dataset.layout);
  });
  qHideBoardBtn.onclick = () => setLayout(currentLayout === "slide" ? "split" : "slide");

  // Webcam PiP + Shapes + Dragging + Resize + Brightness
  let camStream = null;
  const camToggleBtn = document.getElementById("camToggleBtn");
  const camShapeSelect = document.getElementById("camShapeSelect");
  const camBrightRange = document.getElementById("camBrightRange");
  const webcamResizeHandle = document.getElementById("webcamResizeHandle");
  const allCamShapes = ["shape-circle", "shape-square", "shape-star", "shape-heart", "shape-hexagon", "shape-diamond", "shape-oval"];

  async function startWebcam() {
    if (camStream) return true;
    try {
      camStream = await navigator.mediaDevices.getUserMedia({ video: { width: 1280, height: 720 }, audio: false });
      webcamVideo.srcObject = camStream;
      webcamPip.classList.add("visible");
      camToggleBtn.textContent = "📷 Webcam On";
      camToggleBtn.classList.add("active");
      return true;
    } catch (err) {
      showToast("Webcam access denied: " + err.message);
      return false;
    }
  }

  camToggleBtn.onclick = async () => {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
      webcamVideo.srcObject = null;
      webcamPip.classList.remove("visible");
      camToggleBtn.textContent = "📷 Webcam Off";
      camToggleBtn.classList.remove("active");
    } else {
      await startWebcam();
    }
  };

  camShapeSelect.onchange = () => {
    webcamPip.classList.remove(...allCamShapes);
    webcamPip.classList.add("shape-" + camShapeSelect.value);
  };
  camBrightRange.oninput = () => {
    webcamVideo.style.filter = `brightness(${camBrightRange.value}%)`;
  };

  let draggingCam = false;
  let resizingCam = false;
  let camOffset = { x: 0, y: 0 };
  let camSizeStart = { w: 190, x: 0 };

  webcamResizeHandle.addEventListener("pointerdown", (e) => {
    e.stopPropagation();
    resizingCam = true;
    camSizeStart = { w: webcamPip.getBoundingClientRect().width, x: e.clientX };
    webcamResizeHandle.setPointerCapture(e.pointerId);
  });

  webcamPip.addEventListener("pointerdown", (e) => {
    if (currentLayout === "cam" || resizingCam) return;
    draggingCam = true;
    const r = webcamPip.getBoundingClientRect();
    camOffset = { x: e.clientX - r.left, y: e.clientY - r.top };
    webcamPip.setPointerCapture(e.pointerId);
  });
  webcamPip.addEventListener("wheel", (e) => {
    if (currentLayout === "cam") return;
    e.preventDefault();
    const cur = webcamPip.getBoundingClientRect().width;
    const next = Math.max(110, Math.min(380, cur - e.deltaY * 0.4));
    webcamPip.style.width = next + "px";
    webcamPip.style.height = next + "px";
  }, { passive: false });

  window.addEventListener("pointermove", (e) => {
    if (resizingCam) {
      const next = Math.max(110, Math.min(380, camSizeStart.w + (e.clientX - camSizeStart.x)));
      webcamPip.style.width = next + "px";
      webcamPip.style.height = next + "px";
      return;
    }
    if (!draggingCam) return;
    const r = webcamPip.getBoundingClientRect();
    const left = Math.max(0, Math.min(window.innerWidth - r.width, e.clientX - camOffset.x));
    const top = Math.max(0, Math.min(window.innerHeight - r.height, e.clientY - camOffset.y));
    webcamPip.style.left = left + "px";
    webcamPip.style.top = top + "px";
    webcamPip.style.right = "auto";
    webcamPip.style.bottom = "auto";
  });
  window.addEventListener("pointerup", () => { draggingCam = false; resizingCam = false; });

  // Creator Tools: Lower-Third Chapter Card, Speaker Notes, Solve Timer, Snap PNG
  const lowerThirdCard = document.getElementById("lowerThirdCard");
  const lowerThirdTitle = document.getElementById("lowerThirdTitle");
  const chapterInput = document.getElementById("chapterInput");
  let ltTimer = null;
  document.getElementById("showChapterBtn").onclick = () => {
    const title = chapterInput.value.trim() || "Module: Visual Mathematics";
    lowerThirdTitle.textContent = title;
    lowerThirdCard.classList.add("visible");
    clearTimeout(ltTimer);
    ltTimer = setTimeout(() => lowerThirdCard.classList.remove("visible"), 5000);
  };

  const notesFloat = document.getElementById("notesFloat");
  const notesTextarea = document.getElementById("notesTextarea");
  try { notesTextarea.value = localStorage.getItem("mmg_speaker_notes") || ""; } catch (_) {}
  notesTextarea.oninput = () => {
    try { localStorage.setItem("mmg_speaker_notes", notesTextarea.value); } catch (_) {}
  };
  document.getElementById("notesToggleBtn").onclick = () => {
    const vis = notesFloat.classList.toggle("visible");
    document.getElementById("notesToggleBtn").classList.toggle("active", vis);
  };
  document.getElementById("closeNotesBtn").onclick = () => {
    notesFloat.classList.remove("visible");
    document.getElementById("notesToggleBtn").classList.remove("active");
  };

  const solveTimerPill = document.getElementById("solveTimerPill");
  const solveTimerText = document.getElementById("solveTimerText");
  let solveInt = null;
  function startSolveTimer(secs) {
    clearInterval(solveInt);
    let rem = secs;
    const render = () => {
      const m = String(Math.floor(rem / 60)).padStart(2, "0");
      const s = String(rem % 60).padStart(2, "0");
      solveTimerText.textContent = `${m}:${s}`;
    };
    render();
    solveTimerPill.classList.add("visible");
    solveInt = setInterval(() => {
      rem--;
      if (rem <= 0) {
        clearInterval(solveInt);
        solveTimerPill.classList.remove("visible");
        effectsEngine.trigger("solvedstamp");
        showToast("Time's up!");
      } else {
        render();
      }
    }, 1000);
  }
  document.getElementById("timer1mBtn").onclick = () => startSolveTimer(60);
  document.getElementById("timer2mBtn").onclick = () => startSolveTimer(120);
  document.getElementById("stopSolveTimerBtn").onclick = () => {
    clearInterval(solveInt);
    solveTimerPill.classList.remove("visible");
  };

  document.getElementById("snapThumbBtn").onclick = () => {
    const a = document.createElement("a");
    if (currentLayout === "board") a.href = boardCanvas.toDataURL("image/png");
    else a.href = slideImg1.src;
    a.download = `mymathguide_snap_${Date.now()}.png`;
    a.click();
    showToast("Saved PNG snapshot!");
  };

  // Subscribe + MyMathGuide Marquee
  const marqueeBtn = document.getElementById("marqueeBtn");
  const marqueeSpeedBtn = document.getElementById("marqueeSpeedBtn");
  function toggleMarquee() {
    marqueeOn = !marqueeOn;
    marqueeBtn.classList.toggle("active", marqueeOn);
    marqueeBar.classList.toggle("visible", marqueeOn);
  }
  marqueeBtn.onclick = toggleMarquee;
  marqueeSpeedBtn.onclick = () => {
    const isMed = marqueeTrack.classList.toggle("medium");
    marqueeSpeedBtn.textContent = isMed ? "Med" : "Slow";
  };

  // 42-Effect Celebration & Math Drawer (In-Rail) + Auto-Match + Alt+Click
  let activeEffectCat = "all";
  let lastEffectId = "cannons";
  function renderEffectsGrid() {
    effectsGrid.innerHTML = "";
    const list = activeEffectCat === "all"
      ? effectsEngine.getEffects()
      : effectsEngine.getEffectsByCategory(activeEffectCat);
    list.forEach((fx) => {
      const btn = document.createElement("button");
      btn.className = "btn effect-btn";
      btn.innerHTML = `<span>${fx.icon}</span><span>${fx.name}</span>`;
      btn.onclick = () => {
        lastEffectId = fx.id;
        effectsEngine.trigger(fx.id);
      };
      effectsGrid.appendChild(btn);
    });
  }
  renderEffectsGrid();

  autoMatchFxBtn.onclick = () => {
    const fxId = autoMatchFxBtn.dataset.fxId || lastEffectId;
    lastEffectId = fxId;
    effectsEngine.trigger(fxId);
  };

  stageWorkspace.addEventListener("click", (e) => {
    if (!e.altKey) return;
    const fxId = autoMatchFxBtn.dataset.fxId || lastEffectId;
    effectsEngine.trigger(fxId, e.clientX, e.clientY);
  });

  document.querySelectorAll("#effectsTabs .btn").forEach((tab) => {
    tab.onclick = () => {
      activeEffectCat = tab.dataset.cat;
      document.querySelectorAll("#effectsTabs .btn").forEach((t) => t.classList.toggle("active", t === tab));
      renderEffectsGrid();
    };
  });

  let effectsOpen = false;
  function toggleEffectsDrawer() {
    effectsOpen = !effectsOpen;
    if (effectsOpen && leftRail.classList.contains("collapsed")) {
      toggleRail(false);
    }
    railMainView.classList.toggle("hidden", effectsOpen);
    railEffectsView.classList.toggle("hidden", !effectsOpen);
    qEffectsBtn.classList.toggle("active", effectsOpen);
  }
  qEffectsBtn.onclick = toggleEffectsDrawer;
  document.getElementById("closeEffectsBtn").onclick = toggleEffectsDrawer;

  qSoundBtn.onclick = () => {
    const muted = effectsEngine.toggleMute();
    qSoundBtn.classList.toggle("active", !muted);
    qSoundBtn.textContent = muted ? "🔇 Muted" : "🔊 SFX";
  };

  // Fullscreen
  document.getElementById("fsBtn").onclick = () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  };

  // Recorder & Pre-Flight Gate (with StudioEffects AudioContext sharing)
  const recorder = new StudioRecorder({
    getAudioContext: () => effectsEngine.getAudioContext(),
    onConnectSfx: (_ctx, dest) => effectsEngine.connectSfxTo(dest),
    onMicLevel: (pct) => { micFill.style.width = pct + "%"; },
    onCountdown: (val) => {
      if (val === null) countdownOverlay.classList.remove("visible");
      else {
        countdownOverlay.textContent = String(val);
        countdownOverlay.classList.add("visible");
      }
    },
    onTimer: (sec) => {
      const m = String(Math.floor(sec / 60)).padStart(2, "0");
      const s = String(sec % 60).padStart(2, "0");
      recTimer.textContent = `${m}:${s}`;
    },
    onStateChange: (state) => {
      if (state === "recording") {
        recPill.classList.add("visible");
        pauseBtn.textContent = "⏸";
        qRecordBtn.disabled = true;
      } else if (state === "paused") {
        pauseBtn.textContent = "▶";
      } else if (state === "uploading") {
        recPill.classList.remove("visible");
      } else {
        recPill.classList.remove("visible");
        qRecordBtn.disabled = false;
      }
    },
    onToast: showToast,
    onRecordingDone: (job) => {
      const modal = document.getElementById("recPreviewModal");
      const video = document.getElementById("recPreviewVideo");
      const meta = document.getElementById("recPreviewMeta");
      const dl = document.getElementById("recDownloadLink");
      const url = `/recordings/${encodeURIComponent(job.mp4_file)}`;
      video.src = url;
      dl.href = url;
      dl.download = job.mp4_file;
      meta.textContent = `Saved to: ${job.mp4_path} (${job.mp4_mb} MB, -${job.savings_pct}%)`;
      modal.classList.add("visible");
    },
  });
  document.getElementById("closeRecPreviewBtn").onclick = () => {
    document.getElementById("recPreviewModal").classList.remove("visible");
    document.getElementById("recPreviewVideo").pause();
  };

  async function runChecks(showModalIfFail = true) {
    const res = await recorder.runPreflightChecks();
    preflightList.innerHTML = "";
    res.results.forEach((item) => {
      const row = document.createElement("div");
      row.className = "check-row";
      row.innerHTML = `
        <div>
          <div style="font-weight:600;">${item.name}</div>
          <div style="color:var(--muted);margin-top:2px;">${item.detail}</div>
        </div>
        <span class="${item.ok ? "check-ok" : "check-err"}">${item.ok ? "✓ OK" : "⚠ WARN"}</span>
      `;
      preflightList.appendChild(row);
    });
    qRecordBtn.disabled = !res.canRecord;
    if (!res.canRecord && showModalIfFail) {
      preflightModal.classList.add("visible");
    }
    return res.canRecord;
  }

  const micGainRange = document.getElementById("micGainRange");
  const micGainLabel = document.getElementById("micGainLabel");
  micGainRange.oninput = () => {
    const pct = Number(micGainRange.value);
    micGainLabel.textContent = pct + "%";
    recorder.setMicGain(pct);
  };

  const testMicBtn = document.getElementById("testMicBtn");
  testMicBtn.onclick = async () => {
    testMicBtn.disabled = true;
    try {
      await recorder.testMic(3, (status) => {
        testMicBtn.textContent = status ? `🎙 ${status}` : "🎙 Test Mic (3s)";
      });
    } catch (err) {
      testMicBtn.textContent = "🎙 Test Mic (3s)";
      showToast("Mic test failed: " + err.message);
    } finally {
      testMicBtn.disabled = false;
    }
  };

  document.getElementById("recheckBtn").onclick = () => runChecks(true);
  document.getElementById("retryChecksBtn").onclick = () => runChecks(true);
  document.getElementById("closeModalBtn").onclick = () => preflightModal.classList.remove("visible");

  async function beginRecording() {
    const canRec = await runChecks(true);
    if (!canRec) return;
    try {
      toggleRail(true);
      await recorder.startRecording();
    } catch (err) {
      toggleRail(false);
      showToast("Recording cancelled or failed: " + err.message);
    }
  }
  qRecordBtn.onclick = beginRecording;
  switchSourceBtn.onclick = () => recorder.switchSource();
  pauseBtn.onclick = () => recorder.togglePause();
  stopBtn.onclick = () => recorder.stopRecording();

  // Keyboard Shortcuts
  window.addEventListener("keydown", (e) => {
    if (document.activeElement === boardTextInput || document.activeElement.tagName === "SELECT") return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) activeEngine.redo(); else activeEngine.undo();
      return;
    }
    switch (e.key) {
      case "ArrowRight": e.preventDefault(); showSlide(currentIdx + 1, 1); break;
      case "ArrowLeft":  e.preventDefault(); showSlide(currentIdx - 1, -1); break;
      case "m": case "M": toggleRail(); break;
      case "g": case "G": toggleEffectsDrawer(); break;
      case "w": case "W": toggleLaser(); break;
      case "x": case "X": toggleSpotlight(); break;
      case "s": case "S": toggleMarquee(); break;
      case "f": case "F": document.getElementById("fsBtn").click(); break;
      case "1": setLayout("split"); break;
      case "2": setLayout("slide"); break;
      case "3": setLayout("board"); break;
      case "4": setLayout("cam"); break;
      case "5": setLayout("stack"); break;
      case "p": case "P": setTool("pen"); break;
      case "e": case "E": setTool("eraser"); break;
      case "c": case "C": boardEngine.clear(); break;
    }
  });

  // Initialize
  loadBoardState();
  await loadDecks();
  await runChecks(false);
})();
