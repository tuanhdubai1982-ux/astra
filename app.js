(() => {
  "use strict";

  const STORAGE_KEY = "unit3_teenagers_edits_v1";
  const FX_STORAGE_KEY = "unit3_teenagers_fx_lite_v1";
  const GLB_MODEL_URL = "./assets/models/teen-backpack.glb";
  const GLB_TIMEOUT_MS = 2500;

  const CHAPTERS = [
    {
      id: "hero",
      title: "Being a Teen",
      mode: "orbit",
      bg: [45, 27, 130],        // #2D1B82
      accent: [255, 212, 59],   // #FFD43B
      secondary: [167, 139, 250],
      fg: [246, 245, 240],
      accentHex: "#FFD43B",
      darkAccentText: false,
      isDark: true,
    },
    {
      id: "school",
      title: "School Life & Clubs",
      mode: "explode",
      bg: [246, 245, 240],      // #F6F5F0
      accent: [29, 78, 216],    // #1D4ED8
      secondary: [255, 212, 59],
      fg: [17, 18, 22],
      accentHex: "#1D4ED8",
      darkAccentText: true,
      isDark: false,
    },
    {
      id: "pressure",
      title: "Under Pressure",
      mode: "pulse",
      bg: [23, 17, 31],         // #17111F
      accent: [255, 107, 157],  // #FF6B9D
      secondary: [124, 58, 237],
      fg: [246, 245, 240],
      accentHex: "#FF6B9D",
      darkAccentText: false,
      isDark: true,
    },
    {
      id: "coping",
      title: "Healthy Habits",
      mode: "float",
      bg: [239, 246, 243],      // #EFF6F3
      accent: [11, 110, 86],    // #0B6E56
      secondary: [52, 211, 153],
      fg: [17, 18, 22],
      accentHex: "#0B6E56",
      darkAccentText: true,
      isDark: false,
    },
    {
      id: "wrap",
      title: "Your Turn",
      mode: "spin",
      bg: [255, 212, 59],       // #FFD43B
      accent: [45, 27, 130],    // #2D1B82
      secondary: [255, 255, 255],
      fg: [17, 18, 22],
      accentHex: "#2D1B82",
      darkAccentText: true,
      isDark: false,
    },
  ];

  // Minimal deterministic edge shapes (keeps center calm & readable)
  const STAGE_PARTICLES = [
    { x: 0.06, y: 0.18, z: 0.5, r: 24, kind: "ring", phase: 0.4 },
    { x: 0.92, y: 0.18, z: 0.8, r: 30, kind: "orb", phase: 1.2 },
    { x: 0.1, y: 0.82, z: 0.65, r: 20, kind: "pill", phase: 2.1, rot: -0.4 },
    { x: 0.9, y: 0.78, z: 0.55, r: 26, kind: "ring", phase: 2.9 },
    { x: 0.04, y: 0.52, z: 0.35, r: 14, kind: "dot", phase: 3.7 },
    { x: 0.95, y: 0.48, z: 0.7, r: 18, kind: "pill", phase: 4.5, rot: 0.5 },
    { x: 0.22, y: 0.9, z: 0.45, r: 12, kind: "dot", phase: 1.7 },
    { x: 0.78, y: 0.11, z: 0.55, r: 12, kind: "dot", phase: 3.1 },
  ];

  // Math helpers
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const damp = (curr, target, lambda, dt) => lerp(curr, target, 1 - Math.exp(-lambda * dt));
  const smoothstep = (t) => t * t * (3 - 2 * t);
  const lerpColor = (c1, c2, t) => [
    Math.round(lerp(c1[0], c2[0], t)),
    Math.round(lerp(c1[1], c2[1], t)),
    Math.round(lerp(c1[2], c2[2], t)),
  ];
  const rgbStr = (c) => `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  const rgbaStr = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${a.toFixed(3)})`;

  function safeStorageGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      window.localStorage.setItem(key, val);
    } catch (_) {
      // Storage unavailable — continue in memory
    }
  }

  function safeStorageRemove(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (_) {
      // Ignore storage failures
    }
  }

  // DOM references
  const root = document.documentElement;
  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
  const finePointerHoverQuery = window.matchMedia("(hover: hover) and (pointer: fine)");
  const mobileQuery = window.matchMedia("(max-width: 720px)");

  const slides = Array.from(document.querySelectorAll(".slide"));
  const dots = Array.from(document.querySelectorAll(".section-dots .dot"));
  const hudSegments = Array.from(document.querySelectorAll(".hud-seg"));
  const hudCounter = document.getElementById("hud-counter");
  const hudTitle = document.getElementById("hud-title");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const fsLabel = document.getElementById("fs-label");
  const btnFxToggle = document.getElementById("btn-fx-toggle");
  const fxLabel = document.getElementById("fx-label");
  const kbdHint = document.getElementById("kbd-hint");
  const jumpLinks = Array.from(document.querySelectorAll(".stage-roadmap a[data-jump]"));
  const paceSegs = Array.from(document.querySelectorAll(".pacing-bar .pace-seg"));
  const editables = Array.from(document.querySelectorAll(".editable[data-edit-id]"));
  const tiltSurfaces = Array.from(document.querySelectorAll(".tilt-surface"));
  const parallaxLayers = Array.from(document.querySelectorAll("[data-parallax-y]"));
  const editPill = document.getElementById("edit-pill");
  const btnReset = document.getElementById("btn-reset");
  const btnDone = document.getElementById("btn-done");
  const srAnnounce = document.getElementById("sr-announce");
  const canvasEl = document.getElementById("stage-canvas");
  const introSection = document.getElementById("intro-backpack");
  const glbCanvas = document.getElementById("glb-canvas");
  const glbStatus = document.getElementById("glb-status");
  const animButtons = Array.from(document.querySelectorAll(".anim-btn"));

  let abortCtrl = new AbortController();
  const observers = [];
  const timeouts = new Set();
  const activeRafs = new Set();
  const tiltCleanups = [];

  let isEditing = false;
  let currentIndex = 0;
  let navLockUntil = 0;
  let userLiteFx = safeStorageGet(FX_STORAGE_KEY) === "1";
  let stageRafId = 0;
  let canvasCtx = null;
  let canvasReady = false;
  let isDestroyed = false;
  let idleTimerId = 0;

  // Motion state (lerp-synced relative to #hero -> #wrap)
  let targetScroll = 0;
  let currentScroll = 0;
  let targetPtrX = 0.5;
  let targetPtrY = 0.5;
  let currentPtrX = 0.5;
  let currentPtrY = 0.5;
  let deckStartY = 0;
  let deckSpanY = 1;
  let slideMetrics = [];

  // Shared 3D Backpack State
  let backpackAnimMode = "orbit";
  let backpackController = null;

  function trackTimeout(fn, ms) {
    const id = window.setTimeout(() => {
      timeouts.delete(id);
      if (!isDestroyed) fn();
    }, ms);
    timeouts.add(id);
    return id;
  }

  function isEffectsReduced() {
    return userLiteFx || reducedMotionQuery.matches;
  }

  function announce(message) {
    if (!srAnnounce) return;
    srAnnounce.textContent = "";
    trackTimeout(() => {
      srAnnounce.textContent = message;
    }, 20);
  }

  function getDocTop(el) {
    return el.getBoundingClientRect().top + window.scrollY;
  }

  function isInIntroZone() {
    if (!introSection || !slides[0]) return false;
    return window.scrollY < getDocTop(slides[0]) - window.innerHeight * 0.45;
  }

  function setBackpackMode(mode, shouldAnnounce) {
    if (!mode) return;
    backpackAnimMode = mode;
    animButtons.forEach((btn) => {
      const active = btn.dataset.anim === mode;
      btn.classList.toggle("is-active", active);
      btn.setAttribute("aria-pressed", active ? "true" : "false");
    });
    if (shouldAnnounce) {
      announce(`3D mode: ${mode}`);
    }
  }

  /* ------------------------------------------------------------------------
     Idle HUD auto-dimming (keeps classroom screen distraction-free)
     ------------------------------------------------------------------------ */
  function wakeHintHud() {
    if (!kbdHint) return;
    kbdHint.classList.remove("is-idle");
    if (idleTimerId) {
      window.clearTimeout(idleTimerId);
      timeouts.delete(idleTimerId);
    }
    idleTimerId = trackTimeout(() => {
      if (!isEditing) kbdHint.classList.add("is-idle");
    }, 3500);
  }

  /* ------------------------------------------------------------------------
     Fullscreen Toggle (F shortcut + HUD button)
     ------------------------------------------------------------------------ */
  function syncFullscreenUi() {
    const fsActive = Boolean(document.fullscreenElement);
    document.body.classList.toggle("is-fullscreen", fsActive);
    if (btnFullscreen) {
      btnFullscreen.setAttribute("aria-pressed", fsActive ? "true" : "false");
    }
    if (fsLabel) {
      fsLabel.textContent = fsActive ? "Exit" : "Full";
    }
  }

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      if (typeof document.exitFullscreen === "function") {
        document.exitFullscreen().catch(() => {
          announce("Unable to exit fullscreen");
        });
      }
      return;
    }
    const target = document.documentElement;
    if (typeof target.requestFullscreen === "function") {
      target.requestFullscreen().catch(() => {
        announce("Fullscreen is unavailable in this window");
      });
    } else {
      announce("Fullscreen is not supported in this browser");
    }
  }

  /* ------------------------------------------------------------------------
     Snapshot original presentation content before loading saved edits
     ------------------------------------------------------------------------ */
  const originals = new Map();
  editables.forEach((el) => {
    const id = el.dataset.editId;
    const isHtml = el.dataset.editType === "html";
    originals.set(id, isHtml ? el.innerHTML.trim() : el.textContent.trim());
  });

  function readSavedEdits() {
    try {
      const raw = safeStorageGet(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  function sanitizeGrammarHtml(html) {
    const template = document.createElement("template");
    template.innerHTML = html;

    const clean = document.createDocumentFragment();
    function walk(node, target) {
      if (node.nodeType === Node.TEXT_NODE) {
        target.appendChild(document.createTextNode(node.nodeValue));
      } else if (node.nodeType === Node.ELEMENT_NODE) {
        if (node.tagName === "SPAN" && node.classList.contains("connector")) {
          const span = document.createElement("span");
          span.className = "connector";
          span.textContent = node.textContent;
          target.appendChild(span);
        } else {
          node.childNodes.forEach((child) => walk(child, target));
        }
      }
    }

    template.content.childNodes.forEach((child) => walk(child, clean));
    const holder = document.createElement("div");
    holder.appendChild(clean);
    return holder.innerHTML;
  }

  function applyEdits(edits) {
    editables.forEach((el) => {
      const id = el.dataset.editId;
      if (!(id in edits)) return;
      if (el.dataset.editType === "html") {
        el.innerHTML = sanitizeGrammarHtml(String(edits[id]));
      } else {
        el.textContent = String(edits[id]);
      }
    });
  }

  function saveCurrentEdits() {
    const edits = {};
    editables.forEach((el) => {
      const id = el.dataset.editId;
      if (el.dataset.editType === "html") {
        const sanitized = sanitizeGrammarHtml(el.innerHTML);
        if (sanitized !== originals.get(id)) {
          edits[id] = sanitized;
        }
      } else {
        const text = el.textContent;
        if (text !== originals.get(id)) {
          edits[id] = text;
        }
      }
    });
    safeStorageSet(STORAGE_KEY, JSON.stringify(edits));
  }

  function isTypingTarget(target) {
    if (!target || target.nodeType !== Node.ELEMENT_NODE) return false;
    const tag = target.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    return Boolean(target.isContentEditable || target.closest("[contenteditable='true']"));
  }

  applyEdits(readSavedEdits());

  /* ------------------------------------------------------------------------
     Smooth Slide Reveals
     ------------------------------------------------------------------------ */
  function setupKineticReveals() {
    document.body.classList.add("motion-ready");

    slides.forEach((slide) => {
      const maskEls = slide.querySelectorAll(
        ".slide-meta, .slide-heading-row, .wrap-thanks, .grammar-box"
      );
      maskEls.forEach((el, i) => {
        el.classList.add("reveal-mask");
        el.style.setProperty("--reveal-delay", `${Math.min(i * 45, 180)}ms`);
      });

      const cardEls = slide.querySelectorAll(".bento-panel, .card");
      cardEls.forEach((el, i) => {
        el.classList.add("reveal-card");
        el.style.setProperty("--reveal-delay", `${70 + i * 60}ms`);
      });
    });

    function revealSlide(slide) {
      if (slide.classList.contains("is-revealed")) return;
      slide.classList.add("is-revealed");
      trackTimeout(() => {
        slide.classList.add("is-settled");
      }, 650);
    }

    if (isEffectsReduced()) {
      slides.forEach((s) => s.classList.add("is-revealed", "is-settled"));
      return;
    }

    if (slides[0]) {
      window.requestAnimationFrame(() => revealSlide(slides[0]));
    }

    if ("IntersectionObserver" in window) {
      const revealObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              revealSlide(entry.target);
              revealObserver.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.1 }
      );
      slides.forEach((slide, i) => {
        if (i > 0) revealObserver.observe(slide);
      });
      observers.push(revealObserver);
    } else {
      slides.forEach(revealSlide);
    }
  }

  /* ------------------------------------------------------------------------
     Deck Progress Math & 2.5D Ambient Canvas Stage
     (Document-absolute coords so sticky/nested layout never skews colors!)
     ------------------------------------------------------------------------ */
  function measureLayout() {
    slideMetrics = slides.map((slide) => ({
      top: getDocTop(slide),
      height: Math.max(1, slide.offsetHeight),
    }));
    if (slideMetrics.length >= 2) {
      deckStartY = slideMetrics[0].top;
      deckSpanY = Math.max(1, slideMetrics[slideMetrics.length - 1].top - deckStartY);
    } else {
      deckStartY = 0;
      deckSpanY = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    }
    targetScroll = clamp((window.scrollY - deckStartY) / deckSpanY, 0, 1);
  }

  function resizeCanvas() {
    if (!canvasEl || !canvasCtx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    const tw = Math.round(w * dpr);
    const th = Math.round(h * dpr);
    if (canvasEl.width !== tw || canvasEl.height !== th) {
      canvasEl.width = tw;
      canvasEl.height = th;
    }
    canvasCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function getInterpolatedTheme(progress) {
    const count = CHAPTERS.length;
    const scaled = clamp(progress, 0, 1) * (count - 1);
    const idx = Math.min(count - 2, Math.floor(scaled));
    const localT = scaled - idx;
    const eased = smoothstep(clamp((localT - 0.16) / 0.68, 0, 1));
    const a = CHAPTERS[idx];
    const b = CHAPTERS[idx + 1];

    return {
      idx,
      scaled,
      eased,
      bg: lerpColor(a.bg, b.bg, eased),
      accent: lerpColor(a.accent, b.accent, eased),
      secondary: lerpColor(a.secondary, b.secondary, eased),
      isDarkMix: lerp(a.isDark ? 1 : 0, b.isDark ? 1 : 0, eased),
    };
  }

  function renderCanvasScene(progress, ptrX, ptrY) {
    if (!canvasEl || !canvasCtx || !canvasReady) return;

    const w = window.innerWidth;
    const h = window.innerHeight;
    const ctx = canvasCtx;
    const theme = getInterpolatedTheme(progress);
    const px = ptrX - 0.5;
    const py = ptrY - 0.5;

    ctx.fillStyle = rgbStr(theme.bg);
    ctx.fillRect(0, 0, w, h);

    // Subtle corner radial wash
    const g1x = w * (0.84 - progress * 0.2 + px * 0.06);
    const g1y = h * (0.2 + Math.sin(progress * Math.PI * 2) * 0.1 + py * 0.06);
    const g1 = ctx.createRadialGradient(g1x, g1y, 0, g1x, g1y, Math.max(w, h) * 0.48);
    g1.addColorStop(0, rgbaStr(theme.accent, lerp(0.08, 0.14, theme.isDarkMix)));
    g1.addColorStop(1, rgbaStr(theme.accent, 0));
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, w, h);

    // Subtle floating edge geometry
    ctx.save();
    for (let i = 0; i < STAGE_PARTICLES.length; i += 1) {
      const p = STAGE_PARTICLES[i];
      const depth = p.z;
      const driftY = Math.sin(progress * Math.PI * 2.2 + p.phase) * 26 * depth;
      const driftX = Math.cos(progress * Math.PI * 1.5 + p.phase) * 14 * depth;
      const x = p.x * w + driftX - px * 28 * depth;
      const y = p.y * h + driftY - py * 24 * depth;
      const alpha = lerp(0.09, 0.14, theme.isDarkMix);
      const col = i % 2 === 0 ? theme.accent : theme.secondary;

      ctx.save();
      ctx.translate(x, y);
      if (p.kind === "orb") {
        ctx.fillStyle = rgbaStr(col, alpha * 0.7);
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "ring") {
        ctx.strokeStyle = rgbaStr(col, alpha);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(0, 0, p.r, 0, Math.PI * 2);
        ctx.stroke();
      } else if (p.kind === "pill") {
        ctx.rotate((p.rot || 0) + progress * 0.45);
        const pw = p.r * 2;
        const ph = p.r * 0.8;
        ctx.strokeStyle = rgbaStr(col, alpha);
        ctx.lineWidth = 1.75;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(-pw / 2, -ph / 2, pw, ph, ph / 2);
        } else {
          ctx.rect(-pw / 2, -ph / 2, pw, ph);
        }
        ctx.stroke();
      } else {
        ctx.fillStyle = rgbaStr(col, alpha * 1.2);
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.restore();
  }

  function updateHudSegments(scrollY) {
    for (let i = 0; i < hudSegments.length; i += 1) {
      const seg = hudSegments[i];
      const metric = slideMetrics[i];
      let fill = 0;
      if (metric) {
        const start = metric.top - window.innerHeight * 0.45;
        const end = metric.top + metric.height - window.innerHeight * 0.45;
        fill = clamp((scrollY - start) / Math.max(1, end - start), 0, 1);
      }
      if (i === 0 && scrollY < deckStartY + 10) fill = Math.max(fill, 0.25);
      seg.style.setProperty("--seg-fill", fill.toFixed(4));
    }
  }

  function updateAmbientCssTokens(progress, ptrX, ptrY) {
    const theme = getInterpolatedTheme(progress);
    root.style.setProperty("--active-bg", rgbStr(theme.bg));
    root.style.setProperty("--ambient-a", rgbaStr(theme.accent, lerp(0.11, 0.19, theme.isDarkMix)));
    root.style.setProperty("--ambient-b", rgbaStr(theme.secondary, lerp(0.09, 0.17, theme.isDarkMix)));
    root.style.setProperty(
      "--scrim-tint",
      theme.isDarkMix > 0.5
        ? `rgba(15, 17, 21, ${(0.2 * theme.isDarkMix).toFixed(3)})`
        : "rgba(20, 20, 24, 0.04)"
    );
    const orbAx = 80 - progress * 20 + (ptrX - 0.5) * 10;
    const orbAy = 22 + Math.sin(progress * Math.PI * 2) * 12 + (ptrY - 0.5) * 10;
    const orbBx = 18 + progress * 20 - (ptrX - 0.5) * 9;
    const orbBy = 80 - Math.sin(progress * Math.PI * 1.4) * 14 - (ptrY - 0.5) * 9;
    root.style.setProperty("--orb-ax", `${orbAx.toFixed(2)}%`);
    root.style.setProperty("--orb-ay", `${orbAy.toFixed(2)}%`);
    root.style.setProperty("--orb-bx", `${orbBx.toFixed(2)}%`);
    root.style.setProperty("--orb-by", `${orbBy.toFixed(2)}%`);
  }

  function updateParallaxLayers(scrollY) {
    if (isEffectsReduced() || isEditing || mobileQuery.matches) {
      for (let i = 0; i < parallaxLayers.length; i += 1) {
        parallaxLayers[i].style.transform = "";
      }
      return;
    }

    const vh = window.innerHeight;
    for (let i = 0; i < parallaxLayers.length; i += 1) {
      const layer = parallaxLayers[i];
      const slide = layer.closest(".slide");
      if (!slide) continue;
      const idx = Number(slide.dataset.index) || 0;
      const metric = slideMetrics[idx];
      if (!metric) continue;

      const start = metric.top - vh;
      const end = metric.top + metric.height;
      const norm = clamp((scrollY - start) / Math.max(1, end - start), 0, 1);

      const yShift = Number(layer.dataset.parallaxY) || 60;
      const rot = Number(layer.dataset.parallaxRot) || 0;
      const y = (norm * yShift).toFixed(2);
      const r = (norm * rot).toFixed(2);
      layer.style.transform = rot !== 0
        ? `translate3d(0, ${y}px, 0) rotate(${r}deg)`
        : `translate3d(0, ${y}px, 0)`;
    }
  }

  function tickStage() {
    if (stageRafId) {
      activeRafs.delete(stageRafId);
      stageRafId = 0;
    }
    if (isDestroyed || document.hidden) return;

    const scrollY = window.scrollY;
    targetScroll = clamp((scrollY - deckStartY) / deckSpanY, 0, 1);

    if (isEffectsReduced()) {
      currentScroll = targetScroll;
      currentPtrX = 0.5;
      currentPtrY = 0.5;
      updateHudSegments(scrollY);
      updateAmbientCssTokens(currentScroll, 0.5, 0.5);
      updateParallaxLayers(scrollY);
      return;
    }

    currentScroll = lerp(currentScroll, targetScroll, 0.16);
    currentPtrX = lerp(currentPtrX, targetPtrX, 0.09);
    currentPtrY = lerp(currentPtrY, targetPtrY, 0.09);

    if (Math.abs(targetScroll - currentScroll) < 0.0005) currentScroll = targetScroll;
    if (Math.abs(targetPtrX - currentPtrX) < 0.0008) currentPtrX = targetPtrX;
    if (Math.abs(targetPtrY - currentPtrY) < 0.0008) currentPtrY = targetPtrY;

    const lerpedScrollY = deckStartY + currentScroll * deckSpanY;
    updateHudSegments(scrollY);
    updateAmbientCssTokens(currentScroll, currentPtrX, currentPtrY);
    updateParallaxLayers(lerpedScrollY);

    if (canvasReady && !isEditing) {
      renderCanvasScene(currentScroll, currentPtrX, currentPtrY);
    }

    const settled =
      Math.abs(targetScroll - currentScroll) < 0.0005 &&
      Math.abs(targetPtrX - currentPtrX) < 0.0008 &&
      Math.abs(targetPtrY - currentPtrY) < 0.0008;

    if (!settled) {
      stageRafId = window.requestAnimationFrame(tickStage);
      activeRafs.add(stageRafId);
    }
  }

  function scheduleStageFrame() {
    if (isDestroyed || stageRafId || document.hidden) return;
    stageRafId = window.requestAnimationFrame(tickStage);
    activeRafs.add(stageRafId);
  }

  function initCanvas() {
    if (!canvasEl) return;
    try {
      canvasCtx = canvasEl.getContext("2d", { alpha: false });
    } catch (_) {
      canvasCtx = null;
    }
    if (!canvasCtx) return;

    canvasReady = true;
    document.body.classList.add("has-canvas");
    resizeCanvas();

    if ("ResizeObserver" in window) {
      const ro = new ResizeObserver(() => {
        if (isDestroyed) return;
        measureLayout();
        resizeCanvas();
        scheduleStageFrame();
      });
      ro.observe(document.documentElement);
      observers.push(ro);
    }
  }

  /* ------------------------------------------------------------------------
     Restrained Card Tilt Physics (projector-safe, flat in Lite FX / Edit Mode)
     ------------------------------------------------------------------------ */
  function setupCardPhysics() {
    tiltSurfaces.forEach((surface) => {
      let rafId = 0;
      let tRx = 0, tRy = 0, tMx = 0, tMy = 0, tGx = 50, tGy = 50, tGo = 0;
      let cRx = 0, cRy = 0, cMx = 0, cMy = 0, cGx = 50, cGy = 50, cGo = 0;

      function apply() {
        surface.style.setProperty("--rx", `${cRx.toFixed(2)}deg`);
        surface.style.setProperty("--ry", `${cRy.toFixed(2)}deg`);
        surface.style.setProperty("--mag-x", `${cMx.toFixed(2)}px`);
        surface.style.setProperty("--mag-y", `${cMy.toFixed(2)}px`);
        surface.style.setProperty("--glare-x", `${cGx.toFixed(1)}%`);
        surface.style.setProperty("--glare-y", `${cGy.toFixed(1)}%`);
        surface.style.setProperty("--glare-o", cGo.toFixed(3));
      }

      function step() {
        activeRafs.delete(rafId);
        rafId = 0;
        if (isDestroyed) return;

        cRx = lerp(cRx, tRx, 0.18);
        cRy = lerp(cRy, tRy, 0.18);
        cMx = lerp(cMx, tMx, 0.18);
        cMy = lerp(cMy, tMy, 0.18);
        cGx = lerp(cGx, tGx, 0.24);
        cGy = lerp(cGy, tGy, 0.24);
        cGo = lerp(cGo, tGo, 0.2);
        apply();

        const settled =
          Math.abs(tRx - cRx) < 0.03 &&
          Math.abs(tRy - cRy) < 0.03 &&
          Math.abs(tMx - cMx) < 0.05 &&
          Math.abs(tMy - cMy) < 0.05 &&
          Math.abs(tGo - cGo) < 0.01;

        if (!settled) {
          rafId = window.requestAnimationFrame(step);
          activeRafs.add(rafId);
        } else if (tGo === 0) {
          surface.classList.remove("is-tilting");
        }
      }

      function kick() {
        if (rafId || isDestroyed) return;
        rafId = window.requestAnimationFrame(step);
        activeRafs.add(rafId);
      }

      function resetImmediate() {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          activeRafs.delete(rafId);
          rafId = 0;
        }
        tRx = tRy = tMx = tMy = tGo = 0;
        cRx = cRy = cMx = cMy = cGo = 0;
        surface.classList.remove("is-tilting");
        apply();
      }

      surface.addEventListener(
        "pointermove",
        (event) => {
          if (isEditing || isEffectsReduced() || !finePointerHoverQuery.matches || mobileQuery.matches) return;
          if (event.pointerType === "touch") return;

          const rect = surface.getBoundingClientRect();
          if (rect.width === 0 || rect.height === 0) return;

          const px = clamp((event.clientX - rect.left) / rect.width, 0, 1);
          const py = clamp((event.clientY - rect.top) / rect.height, 0, 1);

          tRx = (0.5 - py) * 5.2;
          tRy = (px - 0.5) * 5.2;
          tMx = (px - 0.5) * 6;
          tMy = (py - 0.5) * 5;
          tGx = px * 100;
          tGy = py * 100;
          tGo = 1;
          surface.classList.add("is-tilting");
          kick();
        },
        { signal: abortCtrl.signal }
      );

      surface.addEventListener(
        "pointerleave",
        () => {
          tRx = tRy = tMx = tMy = tGo = 0;
          kick();
        },
        { signal: abortCtrl.signal }
      );

      tiltCleanups.push(resetImmediate);
    });
  }

  function clearAllTilt() {
    tiltCleanups.forEach((fn) => fn());
  }

  /* ------------------------------------------------------------------------
     Interactive 3D Backpack Stage (GLB + 11-part Procedural 3D + 2D Fallback)
     - Immediately shows procedural 3D backpack so nothing hangs on "Loading…"
     - 2.5s timeout + onError fallback for missing/404/CORS teen-backpack.glb
     - Graceful animated 2D canvas fallback on file:// or blocked CDN
     - 5 motion modes: Orbit, Float, Pulse, Explode, Spin
     - Pointer drag rotation with smooth damping & dt <= 0.05s clamp
     - Software WebGL guard (afterDraw pacing) & full dispose on pagehide
     ------------------------------------------------------------------------ */
  function create2DFallbackRenderer(canvas, statusEl, reasonText, signal) {
    const ctx = canvas.getContext("2d");
    if (statusEl) statusEl.textContent = reasonText;

    let rafId = 0;
    let disposed = false;
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotY = -0.25;
    let currentRotY = -0.25;
    let targetTiltX = 0;
    let currentTiltX = 0;
    let lastNow = performance.now();
    const startNow = lastNow;

    function onDown(e) {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      try { canvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    }
    function onMove(e) {
      if (!dragging) return;
      targetRotY += (e.clientX - prevX) * 0.012;
      targetTiltX = clamp(targetTiltX + (e.clientY - prevY) * 0.008, -0.5, 0.5);
      prevX = e.clientX;
      prevY = e.clientY;
    }
    function onUp() {
      dragging = false;
    }

    canvas.addEventListener("pointerdown", onDown, { signal });
    window.addEventListener("pointermove", onMove, { signal });
    window.addEventListener("pointerup", onUp, { signal });
    window.addEventListener("pointercancel", onUp, { signal });

    function drawRoundedRect(x, y, w, h, r) {
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(x, y, w, h, r);
      } else {
        ctx.rect(x, y, w, h);
      }
    }

    function tick(now) {
      if (disposed || isDestroyed) return;
      rafId = window.requestAnimationFrame(tick);

      const dt = Math.min(0.05, Math.max(0.001, (now - lastNow) / 1000));
      const t = (now - startNow) / 1000;
      lastNow = now;
      if (!ctx || document.hidden) return;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = Math.max(1, canvas.clientWidth || 360);
      const ch = Math.max(1, canvas.clientHeight || 300);
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const reduced = isEffectsReduced();
      if (!reduced && !dragging) {
        if (backpackAnimMode === "orbit") targetRotY += dt * 0.55;
        if (backpackAnimMode === "spin") targetRotY += dt * 2.4;
      }

      currentRotY = damp(currentRotY, targetRotY, 8, dt);
      currentTiltX = damp(currentTiltX, targetTiltX, 8, dt);

      const bobY = reduced ? 0 : (backpackAnimMode === "float" ? Math.sin(t * 2.4) * 16 : Math.sin(t * 1.4) * 5);
      const pulse = (!reduced && backpackAnimMode === "pulse") ? 1 + Math.sin(t * 4.4) * 0.08 : 1;
      const explode = (!reduced && backpackAnimMode === "explode") ? (Math.sin(t * 2.1) * 0.5 + 0.5) * 18 : 0;
      const foreshorten = 0.55 + Math.abs(Math.cos(currentRotY)) * 0.45;
      const baseScale = Math.min(cw / 320, ch / 340) * pulse;

      // Ground shadow
      ctx.save();
      ctx.fillStyle = "rgba(0, 0, 0, 0.36)";
      ctx.beginPath();
      ctx.ellipse(cw / 2, ch * 0.82, 72 * baseScale, 14 * baseScale, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cw / 2, ch / 2 + bobY);
      ctx.rotate(currentTiltX * 0.25 + (backpackAnimMode === "spin" && !reduced ? Math.sin(t * 2.2) * 0.08 : 0));
      ctx.scale(baseScale * foreshorten, baseScale);

      // Shoulder straps
      ctx.fillStyle = "#0B6E56";
      ctx.strokeStyle = "#F6F5F0";
      ctx.lineWidth = 2.5;
      drawRoundedRect(-72 - explode * 0.9, -68, 22, 134, 10);
      ctx.fill(); ctx.stroke();
      drawRoundedRect(50 + explode * 0.9, -68, 22, 134, 10);
      ctx.fill(); ctx.stroke();

      // Side pockets
      ctx.fillStyle = "#1D4ED8";
      drawRoundedRect(-80 - explode, 8, 26, 62, 10);
      ctx.fill(); ctx.stroke();
      drawRoundedRect(54 + explode, 8, 26, 62, 10);
      ctx.fill(); ctx.stroke();

      // Top grab handle
      ctx.strokeStyle = "#FFD43B";
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.arc(0, -86 - explode * 0.85, 24, Math.PI, 0, false);
      ctx.stroke();

      // Main body
      ctx.fillStyle = "#2D1B82";
      ctx.strokeStyle = "#F6F5F0";
      ctx.lineWidth = 3;
      drawRoundedRect(-64, -84, 128, 168, 26);
      ctx.fill(); ctx.stroke();

      // Top flap band
      ctx.fillStyle = "#3E28A8";
      drawRoundedRect(-64, -84 - explode * 0.5, 128, 44, [26, 26, 12, 12]);
      ctx.fill(); ctx.stroke();

      // Front pocket
      ctx.fillStyle = "#FFD43B";
      ctx.strokeStyle = "#141418";
      drawRoundedRect(-48, -4 + explode * 0.55, 96, 70, 16);
      ctx.fill(); ctx.stroke();

      // Zipper line + pull tab
      ctx.fillStyle = "#141418";
      drawRoundedRect(-36, 12 + explode * 0.55, 72, 4, 2);
      ctx.fill();
      ctx.fillStyle = "#E5E7EB";
      drawRoundedRect(12, 10 + explode * 0.55, 10, 14, 3);
      ctx.fill();

      // Patch U3
      ctx.fillStyle = "#F6F5F0";
      ctx.strokeStyle = "#141418";
      ctx.lineWidth = 2;
      drawRoundedRect(-20, -54 - explode * 0.3, 40, 26, 6);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = "#141418";
      ctx.font = "800 13px 'Baloo 2', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("U3", 0, -40 - explode * 0.3);

      ctx.restore();
    }

    rafId = window.requestAnimationFrame(tick);

    return {
      dispose() {
        disposed = true;
        if (rafId) window.cancelAnimationFrame(rafId);
      },
    };
  }

  function detectSoftwareWebGL() {
    try {
      const probe = document.createElement("canvas");
      const gl = probe.getContext("webgl2") || probe.getContext("webgl");
      if (!gl) return true;
      const ext = gl.getExtension("WEBGL_debug_renderer_info");
      const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
      const gpu = String(gl.getParameter(param) || "");
      const lose = gl.getExtension("WEBGL_lose_context");
      if (lose) lose.loseContext();
      return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    } catch (_) {
      return true;
    }
  }

  function makeRoundedRectShape(THREE, width, height, radius) {
    const hw = width / 2;
    const hh = height / 2;
    const r = Math.min(radius, hw, hh);
    const s = new THREE.Shape();
    s.moveTo(-hw + r, -hh);
    s.lineTo(hw - r, -hh);
    s.quadraticCurveTo(hw, -hh, hw, -hh + r);
    s.lineTo(hw, hh - r);
    s.quadraticCurveTo(hw, hh, hw - r, hh);
    s.lineTo(-hw + r, hh);
    s.quadraticCurveTo(-hw, hh, -hw, hh - r);
    s.lineTo(-hw, -hh + r);
    s.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
    return s;
  }

  function createCanvasTexture(THREE, drawFn, w, h, maxAniso) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    const ctx = c.getContext("2d");
    if (ctx) drawFn(ctx, w, h);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(4, maxAniso || 1);
    tex.needsUpdate = true;
    return tex;
  }

  function buildProceduralBackpack(THREE, maxAniso) {
    const group = new THREE.Group();
    const textures = [];

    // Subtle woven canvas texture for body fabric
    const fabricTex = createCanvasTexture(THREE, (ctx, w, h) => {
      ctx.fillStyle = "#2D1B82";
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = "rgba(255,255,255,0.045)";
      for (let y = 0; y < h; y += 6) {
        ctx.fillRect(0, y, w, 1.5);
      }
      ctx.fillStyle = "rgba(15,10,45,0.12)";
      for (let x = 0; x < w; x += 6) {
        ctx.fillRect(x, 0, 1.5, h);
      }
    }, 128, 128, maxAniso);
    fabricTex.wrapS = THREE.RepeatWrapping;
    fabricTex.wrapT = THREE.RepeatWrapping;
    fabricTex.repeat.set(2, 2);
    textures.push(fabricTex);

    // Woven front patch badge "U3"
    const badgeTex = createCanvasTexture(THREE, (ctx, w, h) => {
      ctx.fillStyle = "#F6F5F0";
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#141418";
      ctx.lineWidth = 10;
      ctx.strokeRect(8, 8, w - 16, h - 16);
      ctx.fillStyle = "#2D1B82";
      ctx.font = "800 58px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText("U3", w / 2, h / 2 + 2);
    }, 160, 108, maxAniso);
    textures.push(badgeTex);

    // Distinct materials (roughness delta >= 0.25 between adjacent cloth & metal)
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: fabricTex,
      roughness: 0.84,
      metalness: 0.04,
    });
    const crownMat = new THREE.MeshStandardMaterial({
      color: 0x3b25a4,
      roughness: 0.78,
      metalness: 0.06,
    });
    const pocketMat = new THREE.MeshStandardMaterial({
      color: 0xffd43b,
      roughness: 0.6,
      metalness: 0.08,
    });
    const strapMat = new THREE.MeshStandardMaterial({
      color: 0x0b6e56,
      roughness: 0.82,
      metalness: 0.04,
    });
    const sidePocketMat = new THREE.MeshStandardMaterial({
      color: 0x1d4ed8,
      roughness: 0.72,
      metalness: 0.08,
    });
    const rubberMat = new THREE.MeshStandardMaterial({
      color: 0x16171d,
      roughness: 0.9,
      metalness: 0.05,
    });
    const metalMat = new THREE.MeshStandardMaterial({
      color: 0xe5e7eb,
      roughness: 0.18,
      metalness: 0.92,
    });
    const badgeMat = new THREE.MeshStandardMaterial({
      map: badgeTex,
      roughness: 0.72,
      metalness: 0.04,
    });

    // 1. Primary body shell (ExtrudeGeometry with smooth bevels)
    const bodyShape = makeRoundedRectShape(THREE, 1.18, 1.44, 0.26);
    const bodyGeo = new THREE.ExtrudeGeometry(bodyShape, {
      depth: 0.48,
      bevelEnabled: true,
      bevelThickness: 0.08,
      bevelSize: 0.07,
      bevelSegments: 4,
      curveSegments: 12,
    });
    bodyGeo.center();
    const body = new THREE.Mesh(bodyGeo, bodyMat);
    body.name = "main_body";
    body.castShadow = true;
    body.receiveShadow = true;

    // 2. Top curved crown / collar flap
    const crownShape = makeRoundedRectShape(THREE, 1.06, 0.34, 0.14);
    const crownGeo = new THREE.ExtrudeGeometry(crownShape, {
      depth: 0.5,
      bevelEnabled: true,
      bevelThickness: 0.05,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    crownGeo.center();
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.name = "top_flap";
    crown.position.set(0, 0.62, 0.02);
    crown.castShadow = true;

    // 3. Front zippered utility pocket
    const pocketShape = makeRoundedRectShape(THREE, 0.9, 0.66, 0.14);
    const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
      depth: 0.18,
      bevelEnabled: true,
      bevelThickness: 0.045,
      bevelSize: 0.04,
      bevelSegments: 3,
    });
    pocketGeo.center();
    const pocket = new THREE.Mesh(pocketGeo, pocketMat);
    pocket.name = "front_pocket";
    pocket.position.set(0, -0.26, 0.38);
    pocket.castShadow = true;
    pocket.receiveShadow = true;

    // 4. Metallic front zipper bar & pull tab
    const zipTrack = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.04, 0.03), metalMat);
    zipTrack.name = "zipper_track";
    zipTrack.position.set(0, -0.06, 0.51);

    const zipPull = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.14, 0.035), metalMat);
    zipPull.name = "zipper_pull";
    zipPull.position.set(0.18, -0.11, 0.525);

    // 5. Top grab handle (TubeGeometry arch)
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.26, 0.78, -0.04),
      new THREE.Vector3(-0.18, 1.02, -0.04),
      new THREE.Vector3(0, 1.08, -0.04),
      new THREE.Vector3(0.18, 1.02, -0.04),
      new THREE.Vector3(0.26, 0.78, -0.04),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 24, 0.055, 10, false), pocketMat);
    handle.name = "top_handle";
    handle.castShadow = true;

    // 6. Contoured shoulder straps (Left & Right)
    const makeStrap = (side) => {
      const sCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(side * 0.32, 0.58, -0.24),
        new THREE.Vector3(side * 0.38, 0.42, -0.52),
        new THREE.Vector3(side * 0.4, -0.12, -0.54),
        new THREE.Vector3(side * 0.42, -0.62, -0.34),
      ]);
      const strap = new THREE.Mesh(new THREE.TubeGeometry(sCurve, 24, 0.068, 10, false), strapMat);
      strap.scale.set(1.45, 1, 0.55);
      strap.name = side < 0 ? "strap_left" : "strap_right";
      strap.castShadow = true;
      return strap;
    };
    const strapL = makeStrap(-1);
    const strapR = makeStrap(1);

    // 7. Metallic buckle clasps on straps
    const buckleL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), metalMat);
    buckleL.name = "buckle_left";
    buckleL.position.set(-0.56, -0.26, -0.28);
    const buckleR = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 0.06), metalMat);
    buckleR.name = "buckle_right";
    buckleR.position.set(0.56, -0.26, -0.28);

    // 8. Side bottle pockets (Left & Right)
    const sideGeo = new THREE.CylinderGeometry(0.19, 0.16, 0.56, 16);
    const sideL = new THREE.Mesh(sideGeo, sidePocketMat);
    sideL.name = "side_pocket_left";
    sideL.scale.set(0.65, 1, 1.05);
    sideL.position.set(-0.69, -0.34, 0.0);
    sideL.castShadow = true;

    const sideR = new THREE.Mesh(sideGeo, sidePocketMat);
    sideR.name = "side_pocket_right";
    sideR.scale.set(0.65, 1, 1.05);
    sideR.position.set(0.69, -0.34, 0.0);
    sideR.castShadow = true;

    // 9. Stitched front U3 patch badge
    const badge = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04), badgeMat);
    badge.name = "badge_u3";
    badge.position.set(0, 0.28, 0.34);

    // 10. Reinforced rubber base pad
    const baseShape = makeRoundedRectShape(THREE, 1.2, 0.56, 0.16);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.025,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    baseGeo.center();
    baseGeo.rotateX(Math.PI / 2);
    const basePad = new THREE.Mesh(baseGeo, rubberMat);
    basePad.name = "base_pad";
    basePad.position.set(0, -0.78, 0);
    basePad.castShadow = true;

    // Add all 11+ distinct parts
    group.add(
      body,
      crown,
      pocket,
      zipTrack,
      zipPull,
      handle,
      strapL,
      strapR,
      buckleL,
      buckleR,
      sideL,
      sideR,
      badge,
      basePad
    );

    const meshList = [];
    const _bboxCenter = new THREE.Vector3();
    group.traverse((obj) => {
      if (obj.isMesh) {
        obj.userData.basePos = obj.position.clone();
        const dir = obj.position.clone();
        if (dir.lengthSq() < 0.001 && obj.geometry) {
          obj.geometry.computeBoundingBox();
          if (obj.geometry.boundingBox) {
            obj.geometry.boundingBox.getCenter(_bboxCenter);
            dir.copy(_bboxCenter).multiply(obj.scale);
          }
        }
        if (dir.lengthSq() < 0.001) dir.set(0, 0, -0.35);
        else dir.normalize();
        obj.userData.explodeDir = dir;
        meshList.push(obj);
      }
    });

    return { group, meshList, textures };
  }

  function disposeObject3D(obj) {
    if (!obj) return;
    obj.traverse((child) => {
      if (child.isMesh) {
        if (child.geometry) child.geometry.dispose();
        if (Array.isArray(child.material)) {
          child.material.forEach((m) => m && m.dispose());
        } else if (child.material) {
          child.material.dispose();
        }
      }
    });
  }

  async function initBackpack3D() {
    if (!glbCanvas) return null;
    const signal = abortCtrl.signal;

    // Guard file:// protocol cleanly — no black screen or hanging module loader
    if (window.location.protocol === "file:") {
      return create2DFallbackRenderer(
        glbCanvas,
        glbStatus,
        "2D fallback (open via localhost for GLB)",
        signal
      );
    }

    let THREE = null;
    let GLTFLoader = null;
    let RoomEnvironment = null;

    try {
      THREE = await import("three");
      ({ GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js"));
      ({ RoomEnvironment } = await import("three/addons/environments/RoomEnvironment.js"));
    } catch (_) {
      return create2DFallbackRenderer(
        glbCanvas,
        glbStatus,
        "2D fallback (3D module unavailable)",
        signal
      );
    }

    if (isDestroyed) return null;

    let renderer = null;
    const isSoftwareGl = detectSoftwareWebGL();
    try {
      renderer = new THREE.WebGLRenderer({
        canvas: glbCanvas,
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: "high-performance",
      });
    } catch (_) {
      return create2DFallbackRenderer(
        glbCanvas,
        glbStatus,
        "2D fallback (WebGL unavailable)",
        signal
      );
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const scene = new THREE.Scene();

    // Studio environment map (RoomEnvironment) so zippers/buckles gleam authentically
    let envTex = null;
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      pmrem.dispose();
    } catch (_) {
      // Safe fallback without IBL
    }

    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50);
    camera.position.set(0, 0.28, 5.4);
    camera.lookAt(0, -0.02, 0);

    // 3-Point Studio Lighting + Rim Light (warm key vs cool hemisphere fill)
    const hemi = new THREE.HemisphereLight(0xc7d2fe, 0x1e1b4b, 0.95);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4cc, 2.15);
    keyLight.position.set(3.2, 4.2, 3.8);
    if (!isSoftwareGl) {
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 0.5;
      keyLight.shadow.camera.far = 14;
      const d = 2.2;
      keyLight.shadow.camera.left = -d;
      keyLight.shadow.camera.right = d;
      keyLight.shadow.camera.top = d;
      keyLight.shadow.camera.bottom = -d;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.02;
    }
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x93c5fd, 0.9);
    fillLight.position.set(-3.4, 1.5, 2.8);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0xff6b9d, 1.65);
    rimLight.position.set(-2.5, 1.8, -3.5);
    scene.add(rimLight);

    // Soft radial contact shadow beneath the backpack
    const maxAniso = renderer.capabilities.getMaxAnisotropy ? renderer.capabilities.getMaxAnisotropy() : 1;
    const shadowTex = createCanvasTexture(THREE, (ctx, w, h) => {
      const grad = ctx.createRadialGradient(w / 2, h / 2, 6, w / 2, h / 2, w / 2);
      grad.addColorStop(0, "rgba(0, 0, 0, 0.52)");
      grad.addColorStop(0.55, "rgba(0, 0, 0, 0.2)");
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }, 128, 128, maxAniso);
    const contactPlane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.3, 2.3),
      new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false, opacity: 0.72 })
    );
    contactPlane.rotation.x = -Math.PI / 2;
    contactPlane.position.y = -1.16;
    scene.add(contactPlane);

    const modelRoot = new THREE.Group();
    scene.add(modelRoot);

    // Immediately render procedural 3D backpack so there is NEVER a blank screen or stuck Loading...
    let currentPack = buildProceduralBackpack(THREE, maxAniso);
    modelRoot.add(currentPack.group);
    let parts = currentPack.meshList;
    let proceduralTextures = currentPack.textures;
    let mixer = null;
    let glbSettled = false;

    if (glbStatus) glbStatus.textContent = "Procedural 3D active";

    function resize3D() {
      const parent = glbCanvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      const w = Math.max(1, rect.width);
      const h = Math.max(1, rect.height);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      // Fit bounding volume against BOTH vertical & horizontal FOV so side pockets never clip
      const vFov = THREE.MathUtils.degToRad(camera.fov);
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect);
      const halfW = 1.12;
      const halfH = 1.24;
      const distV = halfH / Math.tan(vFov / 2);
      const distH = halfW / Math.tan(hFov / 2);
      const dist = clamp(Math.max(distV, distH) * 1.18, 4.2, 8.6);
      camera.position.set(0, 0.28, dist);
      camera.lookAt(0, -0.02, 0);
      camera.updateProjectionMatrix();
    }

    resize3D();
    window.addEventListener("resize", resize3D, { passive: true, signal });
    if ("ResizeObserver" in window && glbCanvas.parentElement) {
      const ro3d = new ResizeObserver(() => {
        if (!isDestroyed) resize3D();
      });
      ro3d.observe(glbCanvas.parentElement);
      observers.push(ro3d);
    }

    // Attempt GLB load with 2.5s timeout + graceful onError fallback
    const glbTimeoutId = trackTimeout(() => {
      if (!glbSettled) {
        glbSettled = true;
        if (glbStatus) glbStatus.textContent = "Procedural 3D (GLB timeout)";
      }
    }, GLB_TIMEOUT_MS);

    try {
      const loader = new GLTFLoader();
      loader.load(
        GLB_MODEL_URL,
        (gltf) => {
          if (isDestroyed || glbSettled) return;
          glbSettled = true;
          window.clearTimeout(glbTimeoutId);
          timeouts.delete(glbTimeoutId);

          const model = gltf.scene;
          const box = new THREE.Box3().setFromObject(model);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(size.x, size.y, size.z, 0.001);
          const normScale = 1.95 / maxDim;
          model.position.sub(center).multiplyScalar(normScale);
          model.scale.multiplyScalar(normScale);

          // Dispose procedural geometry before swapping
          modelRoot.remove(currentPack.group);
          disposeObject3D(currentPack.group);
          proceduralTextures.forEach((t) => t.dispose());
          proceduralTextures = [];

          parts = [];
          model.traverse((obj) => {
            if (obj.isMesh) {
              obj.castShadow = !isSoftwareGl;
              obj.receiveShadow = !isSoftwareGl;
              obj.userData.basePos = obj.position.clone();
              const d = obj.position.clone();
              if (d.lengthSq() < 0.001) d.set(0, 0.2, 0.4);
              else d.normalize();
              obj.userData.explodeDir = d;
              parts.push(obj);
            }
          });
          modelRoot.add(model);
          currentPack = { group: model, meshList: parts, textures: [] };

          if (gltf.animations && gltf.animations.length > 0) {
            mixer = new THREE.AnimationMixer(model);
            mixer.clipAction(gltf.animations[0]).play();
          }
          if (glbStatus) glbStatus.textContent = "GLB loaded: teen-backpack.glb";
        },
        undefined,
        () => {
          if (isDestroyed || glbSettled) return;
          glbSettled = true;
          window.clearTimeout(glbTimeoutId);
          timeouts.delete(glbTimeoutId);
          if (glbStatus) glbStatus.textContent = "Procedural 3D active";
        }
      );
    } catch (_) {
      glbSettled = true;
      window.clearTimeout(glbTimeoutId);
      timeouts.delete(glbTimeoutId);
      if (glbStatus) glbStatus.textContent = "Procedural 3D active";
    }

    // Pointer drag rotation with smooth damping
    let dragging = false;
    let prevX = 0;
    let prevY = 0;
    let targetRotX = 0.14;
    let targetRotY = -0.38;
    let currentRotX = 0.14;
    let currentRotY = -0.38;
    let currentExplode = 0;
    let currentPulse = 1;
    let currentBobY = 0;
    let frameId = 0;
    let disposed = false;
    let lastNow = performance.now();
    const startNow = lastNow;
    const _vec = new THREE.Vector3();

    function onPointerDown(e) {
      dragging = true;
      prevX = e.clientX;
      prevY = e.clientY;
      try { glbCanvas.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
    }
    function onPointerMove(e) {
      if (!dragging) return;
      targetRotY += (e.clientX - prevX) * 0.01;
      targetRotX = clamp(targetRotX + (e.clientY - prevY) * 0.008, -0.75, 0.75);
      prevX = e.clientX;
      prevY = e.clientY;
    }
    function onPointerUp() {
      dragging = false;
    }

    glbCanvas.addEventListener("pointerdown", onPointerDown, { signal });
    window.addEventListener("pointermove", onPointerMove, { signal });
    window.addEventListener("pointerup", onPointerUp, { signal });
    window.addEventListener("pointercancel", onPointerUp, { signal });

    function afterDraw(cb) {
      const gl = renderer.getContext();
      if (!gl || typeof gl.fenceSync !== "function") {
        frameId = window.setTimeout(cb, 32);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed || isDestroyed) {
          if (sync) gl.deleteSync(sync);
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 4);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 32);
        }
      };
      frameId = window.setTimeout(poll, 4);
    }

    function tick(now) {
      if (disposed || isDestroyed) return;
      const clockNow = typeof now === "number" ? now : performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (clockNow - lastNow) / 1000));
      const t = (clockNow - startNow) / 1000;
      lastNow = clockNow;

      if (!document.hidden) {
        const reduced = isEffectsReduced();
        if (mixer && !reduced) mixer.update(dt);

        if (!reduced && !dragging) {
          if (backpackAnimMode === "orbit") targetRotY += dt * 0.45;
          if (backpackAnimMode === "spin") targetRotY += dt * 2.15;
        }

        const targetBob = reduced
          ? 0
          : backpackAnimMode === "float"
            ? Math.sin(t * 2.2) * 0.22 + 0.08
            : Math.sin(t * 1.3) * 0.05;
        const targetPulse = !reduced && backpackAnimMode === "pulse" ? 1 + Math.sin(t * 4.2) * 0.09 : 1;
        const targetExplode = !reduced && backpackAnimMode === "explode" ? 0.28 + Math.sin(t * 2.0) * 0.14 : 0;

        currentRotY = damp(currentRotY, targetRotY, 8.5, dt);
        currentRotX = damp(currentRotX, targetRotX, 8.5, dt);
        currentBobY = damp(currentBobY, targetBob, 7.5, dt);
        currentPulse = damp(currentPulse, targetPulse, 8.5, dt);
        currentExplode = damp(currentExplode, targetExplode, 6.5, dt);

        modelRoot.rotation.y = currentRotY;
        modelRoot.rotation.x = currentRotX;
        modelRoot.position.y = currentBobY;
        modelRoot.scale.setScalar(currentPulse);

        // Keep contact shadow scale responsive to elevation
        const shadowScale = clamp(1 - currentBobY * 0.55, 0.72, 1.15);
        contactPlane.scale.set(shadowScale, shadowScale, 1);

        // Smooth exploded-view offset per mesh
        for (let i = 0; i < parts.length; i += 1) {
          const mesh = parts[i];
          const base = mesh.userData.basePos;
          const dir = mesh.userData.explodeDir;
          if (!base || !dir) continue;
          _vec.copy(dir).multiplyScalar(currentExplode);
          mesh.position.copy(base).add(_vec);
        }

        renderer.render(scene, camera);
      }

      if (isSoftwareGl) {
        afterDraw(() => tick(performance.now()));
      } else {
        frameId = window.requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl && typeof renderer.compile === "function") {
      try { renderer.compile(scene, camera); } catch (_) { /* ignore */ }
    }

    frameId = window.requestAnimationFrame(tick);

    return {
      dispose() {
        disposed = true;
        window.cancelAnimationFrame(frameId);
        window.clearTimeout(frameId);
        if (mixer) {
          mixer.stopAllAction();
          mixer = null;
        }
        disposeObject3D(modelRoot);
        disposeObject3D(contactPlane);
        proceduralTextures.forEach((t) => t.dispose());
        shadowTex.dispose();
        if (envTex) envTex.dispose();
        renderer.dispose();
      },
    };
  }

  /* ------------------------------------------------------------------------
     FX Lite Mode Toggle & Reduced Motion Sync
     ------------------------------------------------------------------------ */
  function syncFxUi() {
    const reduced = isEffectsReduced();
    document.body.classList.toggle("is-fx-lite", reduced);

    if (btnFxToggle) {
      btnFxToggle.setAttribute("aria-pressed", userLiteFx || reducedMotionQuery.matches ? "true" : "false");
    }
    if (fxLabel) {
      if (reducedMotionQuery.matches) {
        fxLabel.textContent = "FX Off";
      } else {
        fxLabel.textContent = userLiteFx ? "FX Lite" : "FX On";
      }
    }

    if (reduced) {
      clearAllTilt();
      slides.forEach((s) => s.classList.add("is-revealed", "is-settled"));
      updateParallaxLayers(window.scrollY);
      updateAmbientCssTokens(clamp((window.scrollY - deckStartY) / deckSpanY, 0, 1), 0.5, 0.5);
    } else {
      scheduleStageFrame();
    }
  }

  function toggleLiteFx() {
    if (reducedMotionQuery.matches) {
      announce("System reduced motion is active");
      return;
    }
    userLiteFx = !userLiteFx;
    safeStorageSet(FX_STORAGE_KEY, userLiteFx ? "1" : "0");
    syncFxUi();
    announce(userLiteFx ? "Presentation Lite FX enabled" : "Full visual effects enabled");
  }

  /* ------------------------------------------------------------------------
     Navigation, Active Dot Sync, Chapter HUD & 3D Mode Auto-Switch
     ------------------------------------------------------------------------ */
  function setActiveChapter(index) {
    currentIndex = clamp(index, 0, slides.length - 1);
    const chapter = CHAPTERS[currentIndex] || CHAPTERS[0];

    dots.forEach((dot, i) => {
      const active = i === currentIndex;
      dot.classList.toggle("is-active", active);
      if (active) {
        dot.setAttribute("aria-current", "true");
      } else {
        dot.removeAttribute("aria-current");
      }
    });

    hudSegments.forEach((seg, i) => {
      const active = i === currentIndex;
      seg.classList.toggle("is-active", active);
      if (active) {
        seg.setAttribute("aria-current", "step");
      } else {
        seg.removeAttribute("aria-current");
      }
    });

    jumpLinks.forEach((link) => {
      const idx = Number(link.dataset.jump);
      link.classList.toggle("is-current", idx === currentIndex);
    });

    paceSegs.forEach((seg, i) => {
      seg.classList.toggle("is-current", i === currentIndex);
    });

    if (hudCounter) {
      hudCounter.textContent = `${String(currentIndex + 1).padStart(2, "0")} / ${String(slides.length).padStart(2, "0")}`;
      hudCounter.classList.toggle("is-dark-accent", chapter.darkAccentText);
    }
    if (hudTitle) {
      hudTitle.textContent = chapter.title;
    }

    root.style.setProperty("--progress-color", chapter.accentHex);

    const slideMode = (slides[currentIndex] && slides[currentIndex].dataset.mode) || chapter.mode;
    if (slideMode) {
      setBackpackMode(slideMode, false);
    }
  }

  function goToSlide(index) {
    const target = clamp(index, 0, slides.length - 1);
    setActiveChapter(target);
    navLockUntil = Date.now() + (isEffectsReduced() ? 80 : 650);
    slides[target].scrollIntoView({
      behavior: isEffectsReduced() ? "auto" : "smooth",
      block: "start",
    });
  }

  /* ------------------------------------------------------------------------
     Edit Mode
     ------------------------------------------------------------------------ */
  function setEditMode(nextState) {
    if (isEditing === nextState) return;
    isEditing = nextState;

    document.body.classList.toggle("is-editing", isEditing);
    if (editPill) editPill.hidden = !isEditing;

    if (isEditing) {
      clearAllTilt();
      wakeHintHud();
      slides.forEach((s) => s.classList.add("is-revealed", "is-settled"));
      updateParallaxLayers(window.scrollY);
    } else {
      scheduleStageFrame();
      wakeHintHud();
    }

    editables.forEach((el) => {
      if (isEditing) {
        el.setAttribute("contenteditable", "true");
        el.setAttribute("spellcheck", "true");
      } else {
        el.removeAttribute("contenteditable");
        el.removeAttribute("spellcheck");
      }
    });

    if (!isEditing) {
      saveCurrentEdits();
      if (document.activeElement && document.activeElement.classList.contains("editable")) {
        document.activeElement.blur();
      }
      announce("Edit mode off");
    } else {
      announce("Edit mode on");
    }
  }

  function resetAllText() {
    const confirmed = window.confirm("Restore all original text?");
    if (!confirmed) return;

    editables.forEach((el) => {
      const id = el.dataset.editId;
      if (el.dataset.editType === "html") {
        el.innerHTML = originals.get(id);
      } else {
        el.textContent = originals.get(id);
      }
    });
    safeStorageRemove(STORAGE_KEY);
    announce("All original text restored");
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  function bindEvents() {
    const sig = { signal: abortCtrl.signal };

    // Edit Mode input & plain-text paste
    editables.forEach((el) => {
      el.addEventListener("input", saveCurrentEdits, sig);
      el.addEventListener(
        "paste",
        (event) => {
          event.preventDefault();
          const clipboard = event.clipboardData || window.clipboardData;
          const plain = clipboard ? clipboard.getData("text/plain") : "";
          if (!plain) return;

          const selection = window.getSelection();
          if (!selection || selection.rangeCount === 0) return;

          selection.deleteFromDocument();
          if (selection.rangeCount === 0) return;
          const textNode = document.createTextNode(plain);
          const range = selection.getRangeAt(0);
          range.insertNode(textNode);
          range.setStartAfter(textNode);
          range.collapse(true);
          selection.removeAllRanges();
          selection.addRange(range);
          el.dispatchEvent(new Event("input", { bubbles: true }));
        },
        sig
      );
    });

    if (btnReset) btnReset.addEventListener("click", resetAllText, sig);
    if (btnDone) btnDone.addEventListener("click", () => setEditMode(false), sig);
    if (btnFullscreen) btnFullscreen.addEventListener("click", toggleFullscreen, sig);
    if (btnFxToggle) btnFxToggle.addEventListener("click", toggleLiteFx, sig);

    document.addEventListener("fullscreenchange", syncFullscreenUi, sig);

    // 3D animation mode buttons
    animButtons.forEach((btn) => {
      btn.addEventListener(
        "click",
        () => {
          setBackpackMode(btn.dataset.anim, true);
        },
        sig
      );
    });

    // Navigation clicks
    dots.forEach((dot, i) => {
      dot.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          goToSlide(i);
        },
        sig
      );
    });

    hudSegments.forEach((seg) => {
      seg.addEventListener(
        "click",
        () => {
          const idx = Number(seg.dataset.jump);
          if (!Number.isNaN(idx)) goToSlide(idx);
        },
        sig
      );
    });

    jumpLinks.forEach((link) => {
      link.addEventListener(
        "click",
        (event) => {
          const idx = Number(link.dataset.jump);
          if (Number.isNaN(idx)) return;
          event.preventDefault();
          goToSlide(idx);
        },
        sig
      );
    });

    const introSkip = document.querySelector(".intro-skip");
    if (introSkip) {
      introSkip.addEventListener(
        "click",
        (event) => {
          event.preventDefault();
          goToSlide(0);
        },
        sig
      );
    }

    // Scroll, Resize, Pointer Ambient Lighting, Idle Hint, Visibility
    window.addEventListener("scroll", () => {
      scheduleStageFrame();
      wakeHintHud();
    }, { passive: true, signal: abortCtrl.signal });

    window.addEventListener(
      "resize",
      () => {
        measureLayout();
        resizeCanvas();
        scheduleStageFrame();
      },
      { passive: true, signal: abortCtrl.signal }
    );

    window.addEventListener(
      "pointermove",
      (event) => {
        wakeHintHud();
        if (event.pointerType === "touch" || isEffectsReduced() || isEditing || mobileQuery.matches) return;
        targetPtrX = clamp(event.clientX / Math.max(1, window.innerWidth), 0, 1);
        targetPtrY = clamp(event.clientY / Math.max(1, window.innerHeight), 0, 1);
        scheduleStageFrame();
      },
      { passive: true, signal: abortCtrl.signal }
    );

    document.addEventListener(
      "visibilitychange",
      () => {
        if (!document.hidden) scheduleStageFrame();
      },
      sig
    );

    // Active section observer (syncs chapter HUD + dots + 3D motion mode)
    if ("IntersectionObserver" in window) {
      const visibleRatios = new Map();
      const navObserver = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            const idx = Number(entry.target.dataset.index);
            if (!Number.isNaN(idx)) {
              visibleRatios.set(idx, entry.isIntersecting ? entry.intersectionRatio : 0);
            }
          });
          if (Date.now() < navLockUntil) return;

          let bestIdx = -1;
          let bestRatio = 0;
          visibleRatios.forEach((ratio, idx) => {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestIdx = idx;
            }
          });
          if (bestIdx !== -1 && bestIdx !== currentIndex) {
            setActiveChapter(bestIdx);
          }
        },
        { threshold: [0.2, 0.4, 0.6, 0.8] }
      );
      slides.forEach((slide) => navObserver.observe(slide));
      observers.push(navObserver);
    }

    // Live reduced-motion preference updates
    const onMotionChange = () => syncFxUi();
    if (typeof reducedMotionQuery.addEventListener === "function") {
      reducedMotionQuery.addEventListener("change", onMotionChange, sig);
    } else if (typeof reducedMotionQuery.addListener === "function") {
      reducedMotionQuery.addListener(onMotionChange);
    }

    // Keyboard shortcuts: Arrows, Space, E (edit), M (FX toggle), F (fullscreen), Esc
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.isComposing || event.keyCode === 229) return;
        wakeHintHud();

        const key = event.key;
        const typing = isTypingTarget(event.target) || isTypingTarget(document.activeElement);

        if (key === "Escape") {
          if (typing && document.activeElement) {
            event.preventDefault();
            document.activeElement.blur();
            return;
          }
          if (isEditing) {
            event.preventDefault();
            setEditMode(false);
          }
          return;
        }

        if (typing) return;

        if ((key === "e" || key === "E") && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          setEditMode(!isEditing);
          return;
        }

        if ((key === "m" || key === "M") && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          toggleLiteFx();
          return;
        }

        if ((key === "f" || key === "F") && !event.ctrlKey && !event.metaKey && !event.altKey) {
          event.preventDefault();
          toggleFullscreen();
          return;
        }

        const onInteractive =
          event.target && (event.target.tagName === "BUTTON" || event.target.tagName === "A");

        if (key === "ArrowDown" || key === "ArrowRight" || key === "PageDown") {
          event.preventDefault();
          goToSlide(isInIntroZone() ? 0 : currentIndex + 1);
          return;
        }
        if (key === "ArrowUp" || key === "ArrowLeft" || key === "PageUp") {
          event.preventDefault();
          goToSlide(currentIndex - 1);
          return;
        }
        if (key === "Home") {
          event.preventDefault();
          goToSlide(0);
          return;
        }
        if (key === "End") {
          event.preventDefault();
          goToSlide(slides.length - 1);
          return;
        }
        if ((key === " " || key === "Spacebar") && !onInteractive) {
          event.preventDefault();
          if (event.shiftKey) {
            goToSlide(currentIndex - 1);
          } else {
            goToSlide(isInIntroZone() ? 0 : currentIndex + 1);
          }
        }
      },
      sig
    );

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        if (isDestroyed) return;
        measureLayout();
        scheduleStageFrame();
      });
    }
  }

  /* ------------------------------------------------------------------------
     Teardown / Cleanup
     ------------------------------------------------------------------------ */
  function cleanupAll() {
    isDestroyed = true;
    abortCtrl.abort();
    tiltCleanups.length = 0;

    if (backpackController && typeof backpackController.dispose === "function") {
      backpackController.dispose();
      backpackController = null;
    }

    observers.forEach((obs) => {
      try {
        obs.disconnect();
      } catch (_) {
        // Ignore
      }
    });
    observers.length = 0;

    activeRafs.forEach((id) => window.cancelAnimationFrame(id));
    activeRafs.clear();
    stageRafId = 0;

    timeouts.forEach((id) => window.clearTimeout(id));
    timeouts.clear();
    idleTimerId = 0;
  }

  function init() {
    isDestroyed = false;
    abortCtrl = new AbortController();

    measureLayout();
    initCanvas();
    setupKineticReveals();
    setupCardPhysics();
    bindEvents();
    setActiveChapter(0);
    syncFullscreenUi();
    syncFxUi();
    wakeHintHud();

    currentScroll = clamp((window.scrollY - deckStartY) / deckSpanY, 0, 1);
    updateHudSegments(window.scrollY);
    updateAmbientCssTokens(currentScroll, 0.5, 0.5);
    if (canvasReady && !isEffectsReduced()) {
      renderCanvasScene(currentScroll, 0.5, 0.5);
    }
    updateParallaxLayers(window.scrollY);
    initIntroBackpack();

    initBackpack3D().then((ctrl) => {
      if (isDestroyed && ctrl && typeof ctrl.dispose === "function") {
        ctrl.dispose();
      } else {
        backpackController = ctrl;
      }
    });

    window.addEventListener("pagehide", cleanupAll, { signal: abortCtrl.signal });
  }

  window.addEventListener("pageshow", (event) => {
    if (event.persisted && isDestroyed) {
      init();
    }
  });

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
function initIntroBackpack() {
  const section = document.getElementById("intro-backpack");
  const canvas = document.getElementById("tram-canvas");
  if (!section || !canvas) return;

  const ctx = canvas.getContext("2d");
  const TOTAL_FRAMES = 96;
  const images = new Array(TOTAL_FRAMES).fill(null);
  let frameIndex = 0;
  let rafId = null;

  const getSrc = (i) =>
    `./assets/tram-frames/ezgif-frame-${String(i + 1).padStart(3, "0")}.png`;

  const drawFrame = (idx) => {
    if (!ctx) return;
    let img = images[idx];
    if (!img?.complete || !img.naturalWidth) {
      for (let d = 1; d < TOTAL_FRAMES; d++) {
        const prev = images[idx - d];
        if (prev?.complete && prev.naturalWidth) { img = prev; break; }
        const next = images[idx + d];
        if (next?.complete && next.naturalWidth) { img = next; break; }
      }
    }
    if (!img?.complete || !img.naturalWidth) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    if (!w || !h) return;

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const imgRatio = img.naturalWidth / img.naturalHeight;
    const canRatio = w / h;
    const dw = imgRatio > canRatio ? w : h * imgRatio;
    const dh = imgRatio > canRatio ? w / imgRatio : h;
    ctx.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
  };

  const scheduleDraw = (idx) => {
    frameIndex = idx;
    if (rafId) cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(() => drawFrame(frameIndex));
  };

  for (let i = 0; i < TOTAL_FRAMES; i++) {
    const img = new Image();
    img.decoding = "async";
    img.src = getSrc(i);
    img.onload = () => {
      if (i === frameIndex) scheduleDraw(frameIndex);
    };
    images[i] = img;
  }

  const onScroll = () => {
    const rect = section.getBoundingClientRect();
    const scrollable = section.offsetHeight - window.innerHeight;
    if (scrollable <= 0) return;
    const progress = Math.min(1, Math.max(0, -rect.top / scrollable));
    const idx = Math.min(TOTAL_FRAMES - 1, Math.floor(progress * TOTAL_FRAMES));
    if (idx !== frameIndex) scheduleDraw(idx);
  };

  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", () => scheduleDraw(frameIndex));
  onScroll();
}