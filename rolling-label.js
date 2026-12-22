function startRollingLabel(viewport, label) {
  const pixelsPerSecond = 46;
  const track = document.createElement("div");
  track.className = "rolling-track";
  track.setAttribute("aria-hidden", "true");
  const cycle = document.createElement("div");
  cycle.className = "rolling-cycle";

  if (viewport.hasAttribute("data-rolling-sample")) {
    for (const character of label) {
      const letter = document.createElement("span");
      letter.textContent = character;
      cycle.append(letter);
    }
  } else {
    cycle.textContent = label;
  }
  track.append(cycle);
  viewport.replaceChildren(track);
  viewport.setAttribute("aria-label", label);
  viewport.hidden = false;

  function fitTrack() {
    const distance = cycle.getBoundingClientRect().height;
    if (!distance) return;

    // One extra copy covers the part of the track that starts above the viewport.
    const copies = Math.max(2, Math.ceil(viewport.clientHeight / distance) + 1);
    while (track.children.length < copies) track.append(cycle.cloneNode(true));
    while (track.children.length > copies) track.lastElementChild.remove();

    track.style.setProperty("--roll-distance", distance + "px");
    track.style.setProperty("--roll-duration", distance / pixelsPerSecond + "s");
  }

  fitTrack();
  const resize = new ResizeObserver(fitTrack);
  resize.observe(viewport);
  resize.observe(cycle);

  return function stopRollingLabel() {
    resize.disconnect();
    viewport.hidden = true;
    viewport.replaceChildren();
    viewport.removeAttribute("aria-label");
  };
}

for (const sample of document.querySelectorAll("[data-rolling-sample]")) {
  startRollingLabel(sample, sample.dataset.rollingSample);
}
