function showPortfolio() {
  const list = document.querySelector(".section-list");
  const heading = document.querySelector("#portfolio-title");
  const square = document.querySelector(".corner-square");
  const corners = Array.from(square.querySelectorAll("i"));
  // Start with a random diagonal, then bring in the other two corners.
  const first = Math.floor(Math.random() * corners.length);
  const opposite = corners.length - 1 - first;
  const rest = corners.filter((_, index) => index !== first && index !== opposite);
  if (Math.random() < .5) rest.reverse();
  [corners[first], corners[opposite], ...rest].forEach((corner, index) => {
    corner.style.setProperty("--arrival-delay", (130 + index * 135 + Math.random() * 60) + "ms");
  });
  const params = new URLSearchParams(location.search);
  list.dataset.listFont = params.get("list") || "Tektur";
  square.dataset.listFont = params.get("rollingFont") || "Tektur";
  intro.remove();

  for (const mark of document.querySelectorAll("#portfolio > [data-section-logo]")) {
    document.getElementById(mark.dataset.sectionLogo).prepend(mark.cloneNode(true));
  }

  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  const background = startBackgroundPatches(document.querySelector(".background-grid"), motionPreference);
  const easing = getComputedStyle(corners[first]).getPropertyValue("--ease").trim();
  let spinTimer;
  function scheduleSpin() {
    clearTimeout(spinTimer);
    spinTimer = setTimeout(() => {
      if (square.classList.contains("is-expanded") || square.classList.contains("is-returning")) return;
      if (!document.hidden && !motionPreference.matches) {
        const corner = corners[Math.floor(Math.random() * corners.length)];
        const turn = Math.random() < .5 ? "-270deg" : "270deg";
        corner.animate([{ rotate: "0deg" }, { rotate: turn }], { duration: 1050, easing });
      }
      scheduleSpin();
    }, 650 + Math.random() * 850);
  }
  enableSelectionFeedback(list, heading, square, motionPreference, background, scheduleSpin);
  scheduleSpin();
}

function enableSelectionFeedback(list, heading, panel, motionPreference, background, scheduleSpin) {
  const rows = Array.from(list.children);
  const menu = panel.closest("#portfolio");
  const backButton = menu.querySelector(".back-button");
  const canvas = panel.querySelector(".selection-effect");
  const label = panel.querySelector(".rolling-label");
  const context = canvas.getContext("2d");
  const styles = getComputedStyle(canvas);
  const panelEasing = styles.getPropertyValue("--ease").trim();
  const exitEasing = styles.getPropertyValue("--exit-ease").trim();
  const footer = menu.querySelector(".menu-footer");
  const transfer = menu.querySelector(".transfer");
  const tick = setupSound(footer.querySelector(".sound"));
  for (const row of rows) {
    row.addEventListener("pointerenter", () => tick(710));
    row.addEventListener("focusin", () => tick(710));
  }
  const halfBlink = 60;
  const phaseCount = 6;
  const menuExitDuration = 450;
  const frameDuration = 105;
  const menuAnimations = [];
  let panelArrival;
  let activeButton;
  let selectedButton;
  let selectedContent;
  let stopRolling;
  let stopLogoMotion;
  let rippleOrigin;
  let finishRipple;
  let timer;

  function drawFrame(frame) {
    if (!context) return;
    const bounds = canvas.getBoundingClientRect();
    const pixelSize = Math.min(bounds.width, bounds.height) / 64;
    if (!pixelSize) return;
    const width = Math.round(bounds.width / pixelSize);
    const height = Math.round(bounds.height / pixelSize);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    clearSquare();
    const frameStyle = getComputedStyle(canvas);
    const accent = frameStyle.getPropertyValue("--menu-accent").trim();
    context.fillStyle = accent;

    if (frame === 0) {
      const rim = 4;
      const slope = (width - 1) / (height - 1);
      const stroke = Math.round(rim * Math.hypot(1, slope));
      const halfStroke = Math.floor(stroke / 2);
      context.fillRect(0, 0, width, height);
      context.clearRect(rim, rim, width - 2 * rim, height - 2 * rim);
      for (let row = rim; row < height - rim; row++) {
        const column = Math.round(row * slope);
        context.fillRect(column - halfStroke, row, stroke, 1);
        context.fillRect(width - 1 - column - halfStroke, row, stroke, 1);
      }
    } else if (frame === 1) {
      context.fillRect(0, 0, width, height);
      context.fillStyle = accent === frameStyle.getPropertyValue("--contact-white").trim() ? "#080808" : "#fff";
      const center = Math.floor(width / 2);
      const markTop = Math.floor((height - 43) / 2);
      context.fillRect(center - 5, markTop, 10, 18);
      context.fillRect(center - 4, markTop + 18, 8, 9);
      context.fillRect(center - 3, markTop + 27, 6, 3);
      context.fillRect(center - 4, markTop + 35, 8, 8);
    } else {
      // Offset each raster row one pixel to create left-leaning hatching.
      const spacing = 10;
      for (let row = 0; row < height; row++) {
        for (let column = row % spacing - spacing; column < width; column += spacing) {
          context.fillRect(column, row, 4, 1);
        }
      }
    }
  }

  function clearSquare() {
    context?.clearRect(0, 0, canvas.width, canvas.height);
  }

  function clearFeedback() {
    clearTimeout(timer);
    if (activeButton) delete activeButton.dataset.feedback;
    activeButton = null;
    clearSquare();
  }

  function blinkThreeTimes(showPhase, finish) {
    let phase = 0;
    function advance() {
      if (phase === phaseCount) {
        finish();
        return;
      }
      showPhase(phase % 2 === 0);
      phase++;
      timer = setTimeout(advance, halfBlink);
    }
    advance();
  }

  function finishPanel(button) {
    panel.classList.add("is-filled");
    clearFeedback();
    selectedButton = button;
    stopRolling = startRollingLabel(label, button.textContent.trim());
    backButton.hidden = false;
    selectedContent.hidden = false;
    selectedContent.scrollTop = 0;
    selectedContent.focus({ preventScroll: true });
    stopLogoMotion = startLogoMotion(menu, selectedContent, motionPreference);
    tick(460);
    if (!motionPreference.matches) {
      const blocks = selectedContent.querySelectorAll(":scope > :not(.ascii-logo)");
      blocks.forEach((block, index) => {
        block.animate([
          { clipPath: "inset(0 100% 0 0)", opacity: 0 },
          { clipPath: "inset(0 0 0 0)", opacity: 1 }
        ], { duration: 340, delay: index * 85, easing: panelEasing, fill: "backwards" });
      });
    }
  }

  function playSquareFeedback(frames, finish) {
    if (motionPreference.matches) {
      finish();
      return;
    }

    let index = 0;
    function advanceFrame() {
      drawFrame(frames[index++]);
      timer = setTimeout(index < frames.length ? advanceFrame : finish, frameDuration);
    }
    advanceFrame();
  }

  function expandPanel(reduce) {
    const start = panel.getBoundingClientRect();
    panel.classList.add("is-expanded");
    if (reduce) return Promise.resolve();

    const end = panel.getBoundingClientRect();
    const moves = Array.from(panel.querySelectorAll("i"), (corner, index) => {
      const horizontalEdge = index % 2 === 0 ? "left" : "right";
      const verticalEdge = index < 2 ? "top" : "bottom";
      const x = start[horizontalEdge] - end[horizontalEdge];
      const y = start[verticalEdge] - end[verticalEdge];
      return corner.animate([
        { translate: `calc(${x}px - 50%) calc(${y}px - 50%)` },
        { translate: "-50% -50%" }
      ], { duration: 375, easing: panelEasing, fill: "backwards" }).finished;
    });
    return Promise.allSettled(moves);
  }

  async function playMenuExit(button) {
    footer.style.visibility = "hidden";
    const reduce = motionPreference.matches;
    background.fadeOut(menuExitDuration);
    const expansion = expandPanel(reduce);
    heading.style.visibility = "hidden";
    for (const row of rows) row.inert = true;
    if (reduce) {
      panel.classList.add("corners-faded");
      for (const row of rows) row.style.visibility = "hidden";
      return;
    }

    const flights = rows.map((row, index) => row.animate([
      { translate: "0 0" },
      { translate: "105vw 0" }
    ], {
      duration: menuExitDuration,
      delay: 150 + index * 62,
      easing: exitEasing,
      fill: "forwards"
    }));
    menuAnimations.push(...flights);
    await Promise.allSettled([expansion, ...flights.map(flight => flight.finished)]);
    panel.classList.add("corners-faded");
    transfer.querySelector("span").textContent = button.textContent.trim();
    transfer.hidden = false;
    tick(960);
    const readout = transfer.getAnimations({ subtree: true });
    await Promise.allSettled(readout.map(animation => animation.finished));
    transfer.hidden = true;
  }

  list.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || panelArrival || button.closest("li").inert) return;
    tick(240);
    clearFeedback();
    panel.classList.remove("is-filled");
    activeButton = button;
    const contentId = button.getAttribute("aria-controls");
    selectedContent = contentId ? document.getElementById(contentId) : undefined;
    selectedContent?.setAttribute("data-opening", "");
    if (button.dataset.accent) {
      rippleOrigin = {
        fromRight: Math.random() < .5,
        fromBottom: Math.random() < .5
      };
      finishRipple = playAccentRipple(menu, {
        accent: button.dataset.accent,
        origin: rippleOrigin,
        targets: [button],
        corners: panel.querySelectorAll("i"),
        motionPreference
      });
    }
    panelArrival = playMenuExit(button);

    function finishBlink() {
      button.dataset.feedback = "on";
      panelArrival.then(() => {
        playSquareFeedback([0, 1, 2], () => finishPanel(button));
      });
    }

    if (motionPreference.matches) {
      button.dataset.feedback = "on";
      finishPanel(button);
      return;
    }

    blinkThreeTimes(lit => { button.dataset.feedback = lit ? "on" : "off"; }, finishBlink);
  });

  function restoreMenu() {
    clearFeedback();
    const layout = heading.parentElement;
    layout.classList.add("reset-entrance");
    for (const animation of menuAnimations.splice(0)) animation.cancel();
    heading.style.removeProperty("visibility");
    footer.style.removeProperty("visibility");
    for (const row of rows) {
      row.inert = false;
      row.style.removeProperty("visibility");
    }
    // Flush the animation reset before replaying the original entrance.
    heading.getBoundingClientRect();
    layout.classList.remove("reset-entrance");
    panel.classList.remove("is-returning");
    selectedContent?.removeAttribute("data-opening");
    selectedContent = undefined;
    panelArrival = undefined;
    background.resume();
    scheduleSpin();
    selectedButton.focus({ preventScroll: true });
    selectedButton = undefined;
  }

  async function shrinkPanel() {
    const start = panel.getBoundingClientRect();
    panel.classList.remove("is-expanded", "corners-faded");
    if (motionPreference.matches) return;

    const end = panel.getBoundingClientRect();
    panel.classList.add("is-expanded");
    const origin = menu.getBoundingClientRect();
    function measure(bounds) {
      return {
        left: bounds.left - origin.left + "px",
        top: bounds.top - origin.top + "px",
        width: bounds.width + "px",
        height: bounds.height + "px"
      };
    }
    const resize = panel.animate([measure(start), measure(end)], {
      duration: 520,
      easing: panelEasing,
      fill: "both"
    });
    await Promise.allSettled([resize.finished]);
    panel.classList.remove("is-expanded");
    resize.cancel();
  }

  function ditherContent(content) {
    const pixelSize = 8;
    const cellsPerSide = 40;
    const mask = document.createElement("canvas");
    mask.width = mask.height = cellsPerSide * pixelSize;
    const pixels = mask.getContext("2d");
    if (!pixels) {
      content.hidden = true;
      return;
    }

    content.inert = true;
    const duration = 600;
    const steps = 16;
    // Give each cell a fixed exit step so it never reappears mid-dissolve.
    const thresholds = Array.from({ length: cellsPerSide ** 2 }, () =>
      Math.floor(Math.random() * steps)
    );
    const start = performance.now();
    let previousStep = 0;

    return new Promise(resolve => {
      function advance(now) {
        const step = Math.floor((now - start) / duration * steps);
        if (step >= steps) {
          content.hidden = true;
          menu.style.removeProperty("--content-mask");
          content.inert = false;
          resolve();
          return;
        }

        if (step > previousStep) {
          pixels.clearRect(0, 0, mask.width, mask.height);
          thresholds.forEach((threshold, index) => {
            if (threshold >= step) {
              const x = index % cellsPerSide;
              const y = Math.floor(index / cellsPerSide);
              pixels.fillRect(x * pixelSize, y * pixelSize, pixelSize, pixelSize);
            }
          });
          menu.style.setProperty("--content-mask", `url("${mask.toDataURL()}")`);
          previousStep = step;
        }
        requestAnimationFrame(advance);
      }
      requestAnimationFrame(advance);
    });
  }

  backButton.addEventListener("click", async () => {
    if (backButton.hidden || backButton.disabled) return;
    backButton.disabled = true;
    tick(280);
    panel.classList.add("is-returning");
    stopLogoMotion?.();
    stopLogoMotion = undefined;
    if (rippleOrigin) {
      finishRipple?.();
      finishRipple = playAccentRipple(menu, {
        accent: "--menu-orange",
        origin: rippleOrigin,
        targets: [panel, backButton],
        motionPreference
      });
    }

    if (!motionPreference.matches) {
      const dither = selectedContent ? ditherContent(selectedContent) : undefined;
      const track = label.firstElementChild;
      const retract = track.animate([
        { translate: getComputedStyle(track).translate },
        { translate: "100% 0" }
      ], { duration: 380, easing: exitEasing, fill: "forwards" });
      const blink = backButton.animate([
        { opacity: 1, easing: "steps(1, end)" },
        { opacity: 0, easing: "steps(1, end)" },
        { opacity: 0 }
      ], { duration: 2 * halfBlink, iterations: 4, fill: "forwards" });
      await Promise.allSettled([retract.finished, blink.finished, dither]);
      blink.cancel();
    }

    finishRipple?.();
    finishRipple = undefined;
    rippleOrigin = undefined;
    if (selectedContent) selectedContent.hidden = true;
    backButton.hidden = true;
    backButton.disabled = false;
    stopRolling();
    stopRolling = undefined;
    await shrinkPanel();
    panel.classList.remove("is-filled");
    const frames = motionPreference.matches ? [2, 1, 0] : [2, 1];
    playSquareFeedback(frames, () => {
      restoreMenu();
      if (motionPreference.matches) return;
      blinkThreeTimes(lit => {
        if (lit) drawFrame(0);
        else clearSquare();
      }, clearSquare);
    });
  });
}

function playAccentRipple(menu, { accent, origin, targets, corners = [], motionPreference }) {
  const color = `var(${accent})`;

  function applyAccent() {
    if (accent === "--menu-orange") menu.style.removeProperty("--menu-accent");
    else menu.style.setProperty("--menu-accent", color);
  }

  if (motionPreference.matches) {
    applyAccent();
    return;
  }

  const duration = 310;
  const rowHeight = 14;
  const jitter = 3;
  const offsets = [];
  const padding = (jitter + 1) * rowHeight;
  const { fromRight, fromBottom } = origin;
  const clipStart = fromRight ? "100%" : "0%";
  const direction = fromRight ? -1 : 1;
  const remainingCorners = new Set(corners);
  menu.classList.add("is-rippling");
  menu.style.setProperty("--ripple-color", color);
  for (const target of targets) target.classList.add("has-ripple");

  function finish() {
    if (frame === null) return;
    cancelAnimationFrame(frame);
    frame = null;
    applyAccent();
    menu.classList.remove("is-rippling");
    menu.style.removeProperty("--ripple-color");
    menu.style.removeProperty("--ripple-clip");
    menu.style.removeProperty("--ripple-sides");
    for (const target of targets) {
      target.classList.remove("has-ripple");
      target.style.removeProperty("--ripple-clip");
    }
    for (const corner of corners) corner.style.removeProperty("--menu-accent");
  }

  function measureClip(bounds, rows) {
    if (!bounds.width || !bounds.height) return "inset(0 100% 0 0)";
    const points = [`${clipStart} 0`];
    for (const { edge, top, bottom } of rows) {
      const start = Math.max(top, bounds.top);
      const end = Math.min(bottom, bounds.bottom);
      if (start >= end) continue;
      const x = Math.max(0, Math.min(100, 100 * (edge - bounds.left) / bounds.width));
      points.push(`${x}% ${100 * (start - bounds.top) / bounds.height}%`,
        `${x}% ${100 * (end - bounds.top) / bounds.height}%`);
    }
    points.push(`${clipStart} 100%`);
    return `polygon(${points.join(", ")})`;
  }

  const started = performance.now();
  let frame = requestAnimationFrame(advance);
  function advance(now) {
    const progress = (now - started) / duration;
    if (progress >= 1 || motionPreference.matches) {
      finish();
      return;
    }

    const area = menu.getBoundingClientRect();
    const originX = fromRight ? area.right : area.left;
    const originY = fromBottom ? area.bottom : area.top;
    const radius = (Math.hypot(area.width, area.height) + 2 * padding) * progress - padding;
    const rows = Array.from({ length: Math.ceil(area.height / rowHeight) }, (_, index) => {
      // Give each row a random offset that holds for the whole sweep.
      offsets[index] ??= Math.floor(Math.random() * (2 * jitter + 1)) - jitter;
      const top = area.top + index * rowHeight;
      const bottom = Math.min(top + rowHeight, area.bottom);
      const verticalDistance = Math.abs(originY - (top + bottom) / 2);
      let distance = 0;
      if (radius > verticalDistance) {
        const columns = Math.round(Math.sqrt(radius ** 2 - verticalDistance ** 2) / rowHeight);
        distance = Math.max(0, columns + offsets[index]) * rowHeight;
      }
      return { edge: originX + direction * distance, top, bottom };
    });
    const clips = targets.map(target => measureClip(target.getBoundingClientRect(), rows));
    const reachedCorners = [...remainingCorners].filter(corner => {
      const bounds = corner.getBoundingClientRect();
      const row = rows[Math.floor((bounds.top + bounds.height / 2 - area.top) / rowHeight)];
      const centerX = bounds.left + bounds.width / 2;
      return row && row.edge !== originX && direction * (row.edge - centerX) >= 0;
    });

    // Raise each pixel's top face and connect it to its position on the surface.
    const topFaces = [];
    const sideFaces = [];
    const liftEnvelope = Math.min(1, progress * 5, (1 - progress) * 5);
    rows.forEach(({ edge, top }, index) => {
      const size = [6, 10, 8, 5][index % 4];
      const x = Math.round(edge - area.left) - (fromRight ? 0 : size);
      if (edge === originX || x + size <= 0 || x >= area.width) return;
      const y = Math.round(top - area.top + (rowHeight - size) / 2);
      const lift = Math.max(1, Math.round(size * liftEnvelope));
      const faceX = x + 2;
      const faceY = y - lift;
      topFaces.push(`M${faceX} ${faceY}h${size}v${size}h-${size}Z`);
      sideFaces.push(`M${x} ${y}L${faceX} ${faceY}v${size}h${size}L${x + size} ${y + size}H${x}Z`);
    });
    const emptyClip = "inset(0 100% 0 0)";
    menu.style.setProperty("--ripple-clip", topFaces.length ? `path("${topFaces.join(" ")}")` : emptyClip);
    menu.style.setProperty("--ripple-sides", sideFaces.length ? `path("${sideFaces.join(" ")}")` : emptyClip);
    targets.forEach((target, index) => target.style.setProperty("--ripple-clip", clips[index]));
    for (const corner of reachedCorners) {
      corner.style.setProperty("--menu-accent", color);
      remainingCorners.delete(corner);
    }
    frame = requestAnimationFrame(advance);
  }

  return finish;
}

function startBackgroundPatches(layer, motionPreference) {
  const patches = Array.from(layer.children);
  const zones = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const pick = items => items[Math.floor(Math.random() * items.length)];

  function paint(allowBlank = false) {
    layer.style.visibility = allowBlank && Math.random() < .15 ? "hidden" : "visible";
    if (layer.style.visibility === "hidden") return;

    const used = new Set();
    patches.forEach((patch, index) => {
      // Reserve an outside zone for the first patch. Each patch changes zones on the beat.
      const choices = zones.filter(zone =>
        !used.has(zone) && zone !== Number(patch.dataset.zone) && (index > 0 || zone !== 4)
      );
      const zone = pick(choices);
      used.add(zone);
      patch.dataset.zone = zone;
      const column = zone % 3;
      const row = Math.floor(zone / 3);
      patch.style.gridColumn = column + 1;
      patch.style.gridRow = row + 1;
      patch.style.opacity = (.55 + Math.random() * .44).toFixed(2);
    });
  }

  let battery;
  let timer;
  let stopped = false;
  let fadeAnimation;
  function scheduleBeat() {
    clearTimeout(timer);
    if (stopped || document.hidden || motionPreference.matches) return;

    // A larger viewport gets a quicker beat when battery data is unavailable.
    const shortEdge = Math.min(window.innerWidth, window.innerHeight);
    const delay = Number.isFinite(battery?.level)
      ? 900 - 580 * battery.level
      : Math.max(370, Math.min(600, 700 - shortEdge / 3));
    timer = setTimeout(() => {
      paint(true);
      scheduleBeat();
    }, Math.round(delay * 1.6));
  }

  function resume() {
    fadeAnimation?.cancel();
    fadeAnimation = undefined;
    stopped = false;
    paint();
    document.addEventListener("visibilitychange", scheduleBeat);
    motionPreference.addEventListener("change", scheduleBeat);
    scheduleBeat();
  }

  resume();
  if (navigator.getBattery) {
    navigator.getBattery().then(manager => {
      battery = manager;
      scheduleBeat();
    }, () => { /* Keep using the viewport-based beat when access is denied. */ });
  }

  function fadeOut(duration) {
    stopped = true;
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", scheduleBeat);
    motionPreference.removeEventListener("change", scheduleBeat);

    if (motionPreference.matches || layer.style.visibility === "hidden") {
      layer.style.visibility = "hidden";
      return;
    }

    const dimmed = 0.34;
    fadeAnimation = layer.animate([
      { opacity: 1, easing: "ease-out" },
      { opacity: dimmed, offset: 0.58, easing: "steps(1, end)" },
      { opacity: 0, offset: 2 / 3, easing: "steps(1, end)" },
      { opacity: dimmed, offset: 5 / 6, easing: "steps(1, end)" },
      { opacity: 0 }
    ], { duration, fill: "forwards" });
  }

  return { fadeOut, resume };
}

// A short, pitched pulse for navigation. Audio starts on explicit opt-in.
function setupSound(button) {
  if (!window.AudioContext) {
    button.hidden = true;
    return () => {};
  }

  let audio;
  let enabled = false;
  function tick(frequency) {
    if (!enabled) return;
    const now = audio.currentTime;
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(frequency, now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * .55, now + .055);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(.065, now + .003);
    gain.gain.exponentialRampToValueAtTime(.0001, now + .075);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(now);
    oscillator.stop(now + .08);
  }

  button.addEventListener("click", () => {
    audio ??= new AudioContext();
    enabled = !enabled;
    button.setAttribute("aria-pressed", String(enabled));
    button.querySelector("span").textContent = enabled ? "On" : "Off";
    if (enabled) audio.resume().then(() => tick(940));
  });
  return tick;
}
