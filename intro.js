const intro = document.querySelector("#intro");
intro.dataset.font = new URLSearchParams(location.search).get("font") || "";
const assembly = intro.querySelector(".assembly");
const log = intro.querySelector(".log");
const title = intro.querySelector("h1");
const spinner = intro.querySelector("canvas");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)").matches;
const introPlaybackRate = 1.1;
const introStyles = getComputedStyle(intro);
const movementEasing = introStyles.getPropertyValue("--ease").trim();
const exitEasing = introStyles.getPropertyValue("--exit-ease").trim();
const introStarted = performance.now();
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const pageLoaded = document.readyState === "complete" ? Promise.resolve()
  : new Promise(resolve => window.addEventListener("load", resolve, { once: true }));

function animateIntro(element, keyframes, timing) {
  const animation = element.animate(keyframes, timing);
  animation.playbackRate = introPlaybackRate;
  return animation;
}

function report(message) {
  const line = document.createElement("li");
  const timestamp = document.createElement("span");
  timestamp.className = "log-time";
  timestamp.textContent = ((performance.now() - introStarted) / 1000).toFixed(2) + "s ";
  line.append(timestamp, message);
  log.append(line);
  while (log.children.length > 1 && log.scrollHeight > log.clientHeight) {
    log.firstElementChild.remove();
  }
}

function rotateLine(frame) {
  const ctx = spinner.getContext("2d");
  ctx.clearRect(0, 0, 15, 15);
  ctx.fillStyle = introStyles.color;
  const angle = frame * Math.PI / 8;
  for (let i = -6; i <= 6; i++) {
    ctx.fillRect(7 + Math.round(i * Math.cos(angle)), 7 + Math.round(i * Math.sin(angle)), 1, 1);
  }
}

async function playIntro() {
  const letters = Array.from(title.textContent, char => {
    const span = document.createElement("span");
    span.textContent = char;
    return span;
  });
  title.replaceChildren(...letters);
  intro.hidden = false;
  if (reducedMotion) return;
  await wait(180 / introPlaybackRate);
  report("BOOT / Portfolder online");
  report(`DISPLAY / Viewport ${intro.clientWidth} × ${intro.clientHeight}`);

  const bars = Array.from(intro.querySelectorAll(".bar"));
  report(`MARK / Positioning ${bars.length} bars`);
  const middleFirst = Math.random() < .5;
  const arrivals = bars.map((bar, index) => {
    const timing = { duration: reducedMotion ? 1 : 820, delay: index * 35, fill: "both" };
    if (!reducedMotion) {
      // Blink after clearing the bottom edge, while the rise is still visible.
      const early = (index === 1) === middleFirst;
      const delay = (early ? 165 : 275) + Math.random() * 35;
      animateIntro(bar, [{ opacity: 0 }, { opacity: 0 }], { delay, duration: 80 });
    }
    return animateIntro(bar, [
      { transform: reducedMotion ? "none" : "translateY(110vh)" }, { transform: "translateY(0)" }
    ], { ...timing, easing: movementEasing }).finished.then(() => {
      report(`MARK / ${["Left", "Center", "Right"][index]} bar in position`);
    });
  });
  await Promise.all(arrivals);
  report("MARK / Emblem centered");
  const lift = intro.querySelector(".caption").offsetHeight / 2;
  const alignment = animateIntro(assembly, [{ translate: "0 0" }, { translate: '0 -' + lift + 'px' }],
    { duration: reducedMotion ? 1 : 410, easing: movementEasing, fill: "forwards" });
  report(`TITLE / Revealing ${letters.length} characters`);
  const reveals = letters.map((span, index) => {
    // Keep the endpoints on beat. Interior letters can trade places with a neighbor.
    const interior = index > 0 && index < letters.length - 1;
    const jitter = interior ? (Math.random() - .5) * 54 : 0;
    return animateIntro(span,
      { opacity: reducedMotion ? [1, 1] : [0, .75, .18, 1], easing: "steps(1, end)" },
      { duration: reducedMotion ? 1 : 240, delay: reducedMotion ? 0 : index * 33 + jitter,
        fill: "forwards" }
    ).finished;
  });

  let frame = 0;
  rotateLine(frame);
  report("LOAD / Indicator drawn");
  report("LOAD / 2 s display hold");
  const timer = reducedMotion ? null : setInterval(() => rotateLine(++frame), 85 / introPlaybackRate);
  try {
    await Promise.all([
      wait(2000).then(() => report("LOAD / Display hold complete")),
      wait(1000).then(() => {
        const sections = document.querySelectorAll("#portfolio .section-list li");
        const patches = document.querySelectorAll("#portfolio .background-grid span");
        report(`MENU / ${sections.length} entries ready`);
        report(`GRID / ${patches.length} patches ready`);
        report(reducedMotion ? "GRID / Static background ready" : "GRID / Adaptive timing queued");
      }),
      pageLoaded.then(() => {
        const stylesheets = document.querySelectorAll('link[rel="stylesheet"]');
        const loaded = Array.from(stylesheets).filter(link => link.sheet).length;
        report("PAGE / Document load complete");
        report(`CSS / ${loaded}/${stylesheets.length} stylesheets available`);
      }),
      document.fonts.ready.then(() => report("TYPE / Font layout complete")),
      alignment.finished.then(() => report("MARK / Title spacing set")),
      Promise.all(reveals).then(() => report(`TITLE / ${title.textContent} visible`))
    ]);
    report("READY / Opening portfolio menu");
    // The final disappearance lands on the same beat as the two blinks.
    const brightness = getComputedStyle(log).opacity;
    const visibleMs = 148;
    const beatMs = visibleMs + 105;
    await log.animate([
      { opacity: brightness, easing: "step-end" },
      { opacity: 0, offset: visibleMs / beatMs, easing: "step-end" },
      { opacity: brightness }
    ], { duration: beatMs, iterations: 2, endDelay: visibleMs }).finished;
    log.hidden = true;
    spinner.hidden = true;
    spinner.style.visibility = "hidden";
    await animateIntro(assembly, reducedMotion ? [{ opacity: 1 }, { opacity: 0 }] : [
      { transform: "translateX(0)" },
      { transform: "translateX(65vw)" }
    ], {
      duration: reducedMotion ? 330 : 560,
      easing: reducedMotion ? movementEasing : exitEasing,
      fill: "forwards"
    }).finished;
  } finally {
    clearInterval(timer);
  }
}
playIntro().finally(showPortfolio);
