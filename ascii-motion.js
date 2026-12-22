// Keep whitespace and color spans in place so the original text controls layout.
function splitLogoGlyphs(logo) {
  if (logo.querySelector(".ascii-glyph")) return;
  const walker = document.createTreeWalker(logo, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) nodes.push(walker.currentNode);

  for (const node of nodes) {
    if (!node.data.trim()) continue;
    const fragment = document.createDocumentFragment();
    for (const token of node.data.match(/\s+|\S/g)) {
      if (!token.trim()) {
        fragment.append(token);
        continue;
      }
      const glyph = document.createElement("b");
      glyph.className = "ascii-glyph";
      glyph.textContent = token;
      fragment.append(glyph);
    }
    node.replaceWith(fragment);
  }
}

function startLogoMotion(menu, content, motionPreference) {
  const logos = menu.querySelectorAll(`[data-section-logo="${content.id}"]`);
  const listeners = new AbortController();
  const options = { signal: listeners.signal, passive: true };
  let particles = [];
  let pointer;
  let frame;
  let lastTime;
  let radius;

  function reset() {
    cancelAnimationFrame(frame);
    frame = undefined;
    pointer = undefined;
    for (const { glyph } of particles) glyph.style.removeProperty("transform");
    particles = [];
  }

  function schedule() {
    if (frame !== undefined) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }

  function release() {
    pointer = undefined;
    if (particles.length) schedule();
  }

  function move(event) {
    if (motionPreference.matches || !event.isPrimary) return;
    const logo = Array.from(logos).find(mark => mark.getClientRects().length);
    if (!logo) return;
    const bounds = logo.getBoundingClientRect();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    radius = Math.min(110, parseFloat(getComputedStyle(logo).fontSize) * 7);
    if (x < -radius || x > bounds.width + radius || y < -radius || y > bounds.height + radius) {
      if (pointer) release();
      return;
    }

    if (!particles.length) {
      splitLogoGlyphs(logo);
      const origin = logo.getBoundingClientRect();
      particles = Array.from(logo.querySelectorAll(".ascii-glyph"), glyph => {
        const rect = glyph.getBoundingClientRect();
        return {
          glyph,
          homeX: rect.left - origin.left + rect.width / 2,
          homeY: rect.top - origin.top + rect.height / 2,
          x: 0, y: 0, vx: 0, vy: 0
        };
      });
    }
    pointer = { x, y };
    schedule();
  }

  function animate(now) {
    // Short integration steps keep the spring stable after slow frames.
    const elapsed = Math.min(.05, Math.max(.001, (now - lastTime) / 1000));
    lastTime = now;
    const steps = Math.ceil(elapsed * 120);
    const dt = elapsed / steps;
    let moving = false;
    for (const p of particles) {
      const dx = pointer ? p.homeX - pointer.x : radius;
      const dy = pointer ? p.homeY - pointer.y : 0;
      const atRest = p.x === 0 && p.y === 0 && p.vx === 0 && p.vy === 0;
      if (atRest && dx * dx + dy * dy >= radius * radius) continue;

      let ax, ay;
      for (let step = 0; step < steps; step++) {
        ax = -280 * p.x - 15 * p.vx;
        ay = -280 * p.y - 15 * p.vy;
        if (pointer) {
          const rx = dx + p.x;
          const ry = dy + p.y;
          const distance = Math.hypot(rx, ry);
          if (distance < radius) {
            const push = 390 * radius * (1 - distance / radius) ** 2;
            ax += distance ? push * rx / distance : push;
            ay += distance ? push * ry / distance : 0;
          }
        }
        p.vx += ax * dt;
        p.vy += ay * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      if (Math.hypot(p.vx, p.vy) < .4 && Math.hypot(ax, ay) < 6) {
        p.vx = p.vy = 0;
        if (Math.hypot(p.x, p.y) < .05) {
          p.x = p.y = 0;
          p.glyph.style.removeProperty("transform");
          continue;
        }
      } else {
        moving = true;
      }
      p.glyph.style.transform = `translate(${p.x}px, ${p.y}px)`;
    }
    frame = moving ? requestAnimationFrame(animate) : undefined;
  }

  window.addEventListener("pointermove", move, options);
  window.addEventListener("pointerdown", move, options);
  window.addEventListener("pointerup", event => {
    if (event.pointerType !== "mouse") release();
  }, options);
  window.addEventListener("pointercancel", release, options);
  document.documentElement.addEventListener("pointerleave", release, options);
  window.addEventListener("blur", release, options);
  window.addEventListener("resize", reset, options);
  content.addEventListener("scroll", release, options);
  motionPreference.addEventListener("change", reset, options);
  return () => {
    listeners.abort();
    reset();
  };
}
