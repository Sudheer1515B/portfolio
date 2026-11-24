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
  square.dataset.listFont = params.get("rollingFont") || "Orbitron";
  intro.remove();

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
    }, 1150 + Math.random() * 1050);
  }
  enableSelectionFeedback(list, heading, square, motionPreference, background, scheduleSpin);
  scheduleSpin();
}

function enableSelectionFeedback(list, heading, panel, motionPreference, background, scheduleSpin) {
  const rows = Array.from(list.children);
  const menu = panel.closest("#portfolio");
  const backButton = menu.querySelector(".back-button");
  const skills = panel.querySelector("#skills");
  const canvas = panel.querySelector(".selection-effect");
  const label = panel.querySelector(".rolling-label");
  const context = canvas.getContext("2d");
  const styles = getComputedStyle(canvas);
  const orange = styles.getPropertyValue("--menu-accent").trim();
  const panelEasing = styles.getPropertyValue("--ease").trim();
  const exitEasing = styles.getPropertyValue("--exit-ease").trim();
  const halfBlink = 85;
  const phaseCount = 6;
  const blinkDuration = phaseCount * halfBlink;
  const menuExitDuration = 450;
  const frameDuration = 150;
  const menuAnimations = [];
  let panelArrival;
  let feedbackRun = 0;
  let activeButton;
  let selectedButton;
  let stopRolling;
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
    context.fillStyle = orange;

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
      context.fillStyle = "#fff";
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
    const row = button.closest("li");
    row.inert = true;
    selectedButton = button;

    function revealLabel() {
      row.style.visibility = "hidden";
      stopRolling = startRollingLabel(label, button.textContent.trim());
      backButton.hidden = false;
      if (skills.hasAttribute("data-opening")) {
        skills.hidden = false;
        skills.scrollTop = 0;
        skills.focus({ preventScroll: true });
      } else {
        label.focus({ preventScroll: true });
      }
    }

    if (motionPreference.matches) {
      revealLabel();
      return;
    }

    const distance = panel.getBoundingClientRect().left - row.getBoundingClientRect().left + 1;
    const slide = row.animate([{ translate: "0 0" }, { translate: `${distance}px 0` }], {
      duration: menuExitDuration,
      easing: exitEasing,
      fill: "forwards"
    });
    menuAnimations.push(slide);
    slide.finished.then(revealLabel, revealLabel);
  }

  function playSquareFeedback(frames, finish) {
    if (motionPreference.matches) {
      drawFrame(1);
      timer = setTimeout(finish, frames.length * frameDuration);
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

  function playMenuExit(selectedRow) {
    if (panelArrival) return panelArrival;
    const reduce = motionPreference.matches;
    panelArrival = expandPanel(reduce);
    background.fadeOut(menuExitDuration);

    if (reduce) {
      heading.style.visibility = "hidden";
    } else {
      menuAnimations.push(heading.animate({
        opacity: [1, 0, 1, 0],
        visibility: ["visible", "visible", "visible", "hidden"],
        easing: "steps(1, end)"
      }, { duration: 225, fill: "forwards" }));
    }

    const selectedIndex = rows.indexOf(selectedRow);
    rows.forEach((row, index) => {
      if (index === selectedIndex) return;
      row.inert = true;
      if (reduce) {
        row.style.visibility = "hidden";
      } else {
        const destination = index < selectedIndex ? "-100vw 0" : "0 100vh";
        menuAnimations.push(row.animate([{ translate: "0 0" }, { translate: destination }], {
          duration: menuExitDuration,
          easing: exitEasing,
          fill: "forwards"
        }));
      }
    });
    return panelArrival;
  }

  list.addEventListener("click", event => {
    const button = event.target.closest("button");
    if (!button || button.closest("li").inert) return;
    const run = ++feedbackRun;
    clearFeedback();
    panel.classList.remove("is-filled");
    activeButton = button;
    skills.toggleAttribute("data-opening", button.getAttribute("aria-controls") === skills.id);
    const arrival = playMenuExit(button.closest("li"));

    function finishBlink() {
      clearFeedback();
      arrival.then(() => {
        if (run !== feedbackRun) return;
        panel.classList.add("corners-faded");
        playSquareFeedback([0, 1, 2], () => finishPanel(button));
      });
    }

    if (motionPreference.matches) {
      button.dataset.feedback = "on";
      timer = setTimeout(finishBlink, blinkDuration);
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
    for (const row of rows) {
      row.inert = false;
      row.style.removeProperty("visibility");
    }
    // Flush the animation reset before replaying the original entrance.
    heading.getBoundingClientRect();
    layout.classList.remove("reset-entrance");
    panel.classList.remove("is-returning");
    skills.removeAttribute("data-opening");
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

  function ditherSkills() {
    const pixelSize = 8;
    const cellsPerSide = 40;
    const mask = document.createElement("canvas");
    mask.width = mask.height = cellsPerSide * pixelSize;
    const pixels = mask.getContext("2d");
    if (!pixels) {
      skills.hidden = true;
      return;
    }

    skills.inert = true;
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
          skills.hidden = true;
          skills.style.removeProperty("--skills-mask");
          skills.inert = false;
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
          skills.style.setProperty("--skills-mask", `url("${mask.toDataURL()}")`);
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
    panel.classList.add("is-returning");

    if (!motionPreference.matches) {
      const dither = skills.hidden ? undefined : ditherSkills();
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

    skills.hidden = true;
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
