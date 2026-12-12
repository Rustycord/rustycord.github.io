"use strict";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const WORDING = {
  en: {
    copied: "Copied",
    pluginsOn: (turnedOn, total) => `${turnedOn} of ${total} plugins on`,
    pluginsOff: "Plugins are off. Your choices are kept.",
    hintPoint: "Point at a square",
    hintTap: "Tap a square",
    hintText: "Each one is a real plugin. Click it, or hold the button and drag to switch on a whole streak.",
  },
  ru: {
    copied: "Готово",
    pluginsOn: (turnedOn, total) => `Включено ${turnedOn} из ${total}`,
    pluginsOff: "Плагины выключены. Ваш выбор сохранён.",
    hintPoint: "Наведите на квадрат",
    hintTap: "Нажмите на квадрат",
    hintText: "Каждый квадрат это настоящий плагин. Нажмите на него или проведите с зажатой кнопкой мыши. Описания взяты из оригиналов, поэтому они на английском.",
  },
};

const wording = WORDING[document.documentElement.lang === "ru" ? "ru" : "en"];
const EYES_HEIGHT_SHARE = 0.13;
const PUPIL_REACH = 13;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function selectCommandNextTo(button) {
  const commandText = button.parentElement.querySelector(".command-text");
  if (!commandText) return;
  const range = document.createRange();
  range.selectNodeContents(commandText);
  const selection = window.getSelection();
  selection.removeAllRanges();
  selection.addRange(range);
}

function setupCopyButtons() {
  const COPIED_LABEL_MS = 1600;
  for (const button of document.querySelectorAll("[data-copy]")) {
    const restLabel = button.textContent;
    let resetTimer = 0;
    button.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(button.dataset.copy);
      } catch {
        selectCommandNextTo(button);
        return;
      }
      button.textContent = wording.copied;
      button.classList.add("is-copied");
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        button.textContent = restLabel;
        button.classList.remove("is-copied");
      }, COPIED_LABEL_MS);
    });
  }
}

function setupHeader() {
  const header = document.getElementById("site-header");
  if (!header) return;
  const markScrolled = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
  window.addEventListener("scroll", markScrolled, { passive: true });
  markScrolled();
}

function revealWhenSeen(element, afterReveal) {
  const whenSeen = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      whenSeen.disconnect();
      element.classList.add("is-seen");
      if (afterReveal) afterReveal();
    },
    { threshold: 0.35 },
  );
  whenSeen.observe(element);
}

function setupReveals() {
  if (prefersReducedMotion) return;
  document.documentElement.classList.add("has-motion");
  for (const element of document.querySelectorAll(".rise, .facts, .peek")) {
    revealWhenSeen(element);
  }
}

function aimPupils(pupils, figureBox, pointer, isUpsideDown = false) {
  const eyesShare = isUpsideDown ? 1 - EYES_HEIGHT_SHARE : EYES_HEIGHT_SHARE;
  const offsetX = pointer.x - (figureBox.left + figureBox.width / 2);
  const offsetY = pointer.y - (figureBox.top + figureBox.height * eyesShare);
  const distance = Math.hypot(offsetX, offsetY) || 1;
  const reach = Math.min(PUPIL_REACH, distance / 14);
  const shiftX = ((offsetX / distance) * reach).toFixed(1);
  const shiftY = ((offsetY / distance) * reach * (isUpsideDown ? -1 : 1)).toFixed(1);
  for (const pupil of pupils) {
    pupil.setAttribute("transform", `translate(${shiftX} ${shiftY})`);
  }
}

function setupWatchingCrabs() {
  if (prefersReducedMotion) return;
  const watchers = [...document.querySelectorAll(".watcher")].map((watcher) => ({
    figure: watcher.querySelector(".crab-figure"),
    pupils: watcher.querySelectorAll(".crab-pupil"),
    isUpsideDown: watcher.hasAttribute("data-flipped"),
  }));
  window.addEventListener(
    "pointermove",
    (event) => {
      for (const { figure, pupils, isUpsideDown } of watchers) {
        const figureBox = figure.getBoundingClientRect();
        if (figureBox.bottom < 0 || figureBox.top > window.innerHeight) continue;
        aimPupils(pupils, figureBox, { x: event.clientX, y: event.clientY }, isUpsideDown);
      }
    },
    { passive: true },
  );
}

function setupScrollRunner() {
  const runner = document.getElementById("runner");
  const hero = document.getElementById("hero");
  if (!runner || !hero || prefersReducedMotion) return;

  const runnerCrab = runner.querySelector(".runner-crab");
  const STOP_WALKING_AFTER_MS = 140;
  let stopTimer = 0;

  function placeByScroll() {
    const start = hero.offsetHeight;
    const end = document.documentElement.scrollHeight - window.innerHeight;
    const progress = clamp((window.scrollY - start) / Math.max(1, end - start), 0, 1);
    const reach = runner.clientWidth - runnerCrab.offsetWidth;
    runnerCrab.style.transform = `translateX(${(progress * reach).toFixed(1)}px)`;
  }

  window.addEventListener(
    "scroll",
    () => {
      placeByScroll();
      runnerCrab.classList.add("is-walking");
      clearTimeout(stopTimer);
      stopTimer = setTimeout(() => runnerCrab.classList.remove("is-walking"), STOP_WALKING_AFTER_MS);
    },
    { passive: true },
  );
  window.addEventListener("resize", placeByScroll);
  new IntersectionObserver(([entry]) => runner.classList.toggle("is-out", !entry.isIntersecting)).observe(hero);
  placeByScroll();
}

function setupCrab() {
  const hero = document.getElementById("hero");
  const shore = document.getElementById("shore");
  const crab = document.getElementById("crab");
  if (!hero || !shore || !crab) return;

  const pupils = crab.querySelectorAll(".crab-pupil");
  const title = hero.querySelector(".hero-title");
  const struckWord = hero.querySelector(".struck");
  const TOP_SPEED = 780;
  const CUT_RUN_SPEED = 1500;
  const HOME_SHARE = 0.72;
  const ENTRANCE_DELAY_MS = 320;
  const AFTER_CUT_PAUSE_MS = 520;
  const CUT_DEADLINE_MS = 4000;
  const WANDER_AFTER_IDLE_MS = 8000;
  const SNAPS_FOR_PARADE = 5;
  const PARADE_SIZE = 7;

  let position = 0;
  let target = 0;
  let lastFrameAt = 0;
  let isOnScreen = false;
  let lastPointer = null;
  let lastPointerAt = -Infinity;
  let nextWanderAt = 0;
  let nextBlinkAt = 2400;
  let isGoingToCut = false;
  let snapsSinceParade = 0;

  const roamLimit = () => Math.max(0, shore.clientWidth - crab.offsetWidth);
  const homePosition = () => roamLimit() * HOME_SHARE;
  const place = () => {
    crab.style.transform = `translate3d(${position.toFixed(1)}px, 0, 0)`;
    shore.style.setProperty("--crab-centre", `${(position + crab.offsetWidth / 2).toFixed(1)}px`);
  };

  if (prefersReducedMotion) {
    const rest = () => {
      position = homePosition();
      place();
    };
    window.addEventListener("resize", rest);
    rest();
    return;
  }

  function walkTowards(clientX) {
    const shoreLeft = shore.getBoundingClientRect().left;
    target = clamp(clientX - shoreLeft - crab.offsetWidth / 2, 0, roamLimit());
  }

  function lookAt(pointer) {
    aimPupils(pupils, crab.getBoundingClientRect(), pointer);
  }

  function followPointer(event) {
    lastPointer = { x: event.clientX, y: event.clientY };
    lastPointerAt = performance.now();
    if (!isOnScreen) return;
    if (!isGoingToCut) walkTowards(event.clientX);
    lookAt(lastPointer);
  }

  function cutTheWord() {
    if (!isGoingToCut) return;
    isGoingToCut = false;
    crab.classList.add("is-snapping");
    if (title) title.classList.add("is-cut");
    setTimeout(() => {
      if (performance.now() - lastPointerAt > AFTER_CUT_PAUSE_MS) target = homePosition();
    }, AFTER_CUT_PAUSE_MS);
  }

  function startParade() {
    const figure = crab.querySelector(".crab-figure");
    for (let place = 0; place < PARADE_SIZE; place += 1) {
      const guest = document.createElement("div");
      const width = 56 + Math.random() * 64;
      guest.className = "parade-crab is-walking";
      guest.style.width = `${width.toFixed(0)}px`;
      guest.append(figure.cloneNode(true));
      shore.append(guest);
      const run = guest.animate(
        [{ transform: `translateX(${shore.clientWidth + 80}px)` }, { transform: `translateX(${(-width - 80).toFixed(0)}px)` }],
        { duration: 2200 + Math.random() * 1400, delay: place * 170, fill: "backwards", easing: "linear" },
      );
      run.finished.then(() => guest.remove());
    }
  }

  function step(now) {
    if (!isOnScreen) return;
    const elapsedSeconds = Math.min(0.05, (now - lastFrameAt) / 1000);
    lastFrameAt = now;

    const gap = target - position;
    if (Math.abs(gap) > 1) {
      const topSpeed = isGoingToCut ? CUT_RUN_SPEED : TOP_SPEED;
      position += clamp(gap * 7, -topSpeed, topSpeed) * elapsedSeconds;
      place();
      if (lastPointer) lookAt(lastPointer);
    }
    if (isGoingToCut && Math.abs(gap) < 6) cutTheWord();
    crab.classList.toggle("is-walking", Math.abs(gap) > 6);
    crab.classList.toggle("is-heading-left", gap < -28);
    crab.classList.toggle("is-heading-right", gap > 28);

    if (!isGoingToCut && now - lastPointerAt > WANDER_AFTER_IDLE_MS && now > nextWanderAt) {
      target = Math.random() * roamLimit();
      nextWanderAt = now + 3500 + Math.random() * 3500;
    }
    if (now > nextBlinkAt) {
      crab.classList.add("is-blinking");
      nextBlinkAt = now + 2600 + Math.random() * 3200;
    }
    requestAnimationFrame(step);
  }

  crab.addEventListener("click", () => {
    crab.classList.add("is-snapping");
    snapsSinceParade += 1;
    if (snapsSinceParade < SNAPS_FOR_PARADE) return;
    snapsSinceParade = 0;
    startParade();
  });
  crab.addEventListener("animationend", (event) => {
    if (event.animationName === "hop") crab.classList.remove("is-snapping");
    if (event.animationName === "blink") crab.classList.remove("is-blinking");
  });

  window.addEventListener("pointermove", followPointer, { passive: true });
  window.addEventListener("pointerdown", followPointer, { passive: true });
  window.addEventListener("resize", () => {
    target = clamp(target, 0, roamLimit());
  });

  new IntersectionObserver(([entry]) => {
    const wasOnScreen = isOnScreen;
    isOnScreen = entry.isIntersecting;
    if (isOnScreen && !wasOnScreen) {
      lastFrameAt = performance.now();
      requestAnimationFrame(step);
    }
  }).observe(hero);

  position = shore.clientWidth + 40;
  target = position;
  place();
  nextWanderAt = performance.now() + WANDER_AFTER_IDLE_MS;
  setTimeout(() => {
    if (!struckWord) {
      target = homePosition();
      return;
    }
    const wordBox = struckWord.getBoundingClientRect();
    isGoingToCut = true;
    walkTowards(wordBox.left + wordBox.width / 2);
  }, ENTRANCE_DELAY_MS);
  setTimeout(cutTheWord, CUT_DEADLINE_MS);
}

function setupMemoryFigure() {
  const figure = document.getElementById("memory-figure");
  if (!figure) return;

  const GRID_SIDE = 32;
  const TOTAL_CELLS = GRID_SIDE * GRID_SIDE;
  const FLOOR_MB = 80;
  const CEILING_MB = 230;
  const FILL_MS = 1100;

  const tokens = getComputedStyle(document.documentElement);
  const palette = {
    empty: tokens.getPropertyValue("--cell-empty").trim(),
    official: tokens.getPropertyValue("--cell-official").trim(),
    floor: tokens.getPropertyValue("--accent").trim(),
    range: tokens.getPropertyValue("--accent-pale").trim(),
  };
  const canvases = [...figure.querySelectorAll(".tank-canvas")];
  let shownCells = prefersReducedMotion ? TOTAL_CELLS : 0;

  function cellColor(tank, megabyte) {
    if (megabyte >= shownCells) return palette.empty;
    if (tank === "official") return palette.official;
    if (megabyte < FLOOR_MB) return palette.floor;
    if (megabyte < CEILING_MB) return palette.range;
    return palette.empty;
  }

  function paint(canvas) {
    const side = Math.round(canvas.clientWidth * window.devicePixelRatio);
    if (side === 0) return;
    if (canvas.width !== side) {
      canvas.width = side;
      canvas.height = side;
    }
    const pitch = Math.floor(side / GRID_SIDE);
    const cell = pitch - Math.max(1, Math.round(pitch * 0.22));
    const context = canvas.getContext("2d");
    context.clearRect(0, 0, side, side);
    for (let megabyte = 0; megabyte < TOTAL_CELLS; megabyte += 1) {
      const column = megabyte % GRID_SIDE;
      const rowFromBottom = Math.floor(megabyte / GRID_SIDE);
      context.fillStyle = cellColor(canvas.dataset.tank, megabyte);
      context.fillRect(column * pitch, side - (rowFromBottom + 1) * pitch, cell, cell);
    }
  }

  const paintAll = () => canvases.forEach(paint);

  function fill(startedAt) {
    const progress = Math.min(1, (performance.now() - startedAt) / FILL_MS);
    shownCells = Math.floor(TOTAL_CELLS * progress);
    paintAll();
    if (progress < 1) requestAnimationFrame(() => fill(startedAt));
  }

  new ResizeObserver(paintAll).observe(figure);
  paintAll();
  if (prefersReducedMotion) return;

  const whenSeen = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      whenSeen.disconnect();
      fill(performance.now());
    },
    { threshold: 0.4 },
  );
  whenSeen.observe(figure);
}

function setupPluginField() {
  const plugins = window.RUSTYCORD_PLUGINS;
  const field = document.getElementById("field");
  const masterSwitch = document.getElementById("master-switch");
  const count = document.getElementById("field-count");
  const readoutName = document.getElementById("readout-name");
  const readoutText = document.getElementById("readout-text");
  if (!plugins || !field || !masterSwitch || !count || !readoutName || !readoutText) return;

  const STARTS_ON = "MessageClickActions";
  const canHover = window.matchMedia("(hover: hover)").matches;
  const isChecked = (control) => control.getAttribute("aria-checked") === "true";

  const cells = document.createDocumentFragment();
  plugins.forEach(([name], index) => {
    const pluginSwitch = document.createElement("button");
    pluginSwitch.type = "button";
    pluginSwitch.className = "cell";
    pluginSwitch.dataset.index = index;
    pluginSwitch.setAttribute("role", "switch");
    pluginSwitch.setAttribute("aria-checked", String(name === STARTS_ON));
    pluginSwitch.setAttribute("aria-label", name);
    cells.append(pluginSwitch);
  });
  field.append(cells);

  if (!prefersReducedMotion) {
    const SWEEP_MS_PER_PX = 0.3;
    const SETTLE_AFTER_MS = 900;
    for (const cell of field.children) {
      const distance = cell.offsetLeft - field.offsetLeft + (cell.offsetTop - field.offsetTop);
      cell.style.setProperty("--sweep", `${Math.round(distance * SWEEP_MS_PER_PX)}ms`);
    }
    revealWhenSeen(field, () => setTimeout(() => field.classList.add("is-settled"), SETTLE_AFTER_MS));
  }

  function describe(pluginSwitch) {
    const [name, description] = plugins[Number(pluginSwitch.dataset.index)];
    readoutName.textContent = name;
    readoutText.textContent = description;
  }

  function refreshCount() {
    if (!isChecked(masterSwitch)) {
      count.textContent = wording.pluginsOff;
      return;
    }
    const turnedOn = field.querySelectorAll('[aria-checked="true"]').length;
    count.textContent = wording.pluginsOn(turnedOn, plugins.length);
  }

  let brushTurnsOn = null;
  let wasPaintedByMouse = false;

  function switchPlugin(pluginSwitch, turnOn) {
    if (!isChecked(masterSwitch) || isChecked(pluginSwitch) === turnOn) return;
    pluginSwitch.setAttribute("aria-checked", String(turnOn));
    refreshCount();
  }

  field.addEventListener("pointerdown", (event) => {
    const pluginSwitch = event.target.closest(".cell");
    if (!pluginSwitch || event.pointerType !== "mouse" || event.button !== 0) return;
    brushTurnsOn = !isChecked(pluginSwitch);
    wasPaintedByMouse = true;
    describe(pluginSwitch);
    switchPlugin(pluginSwitch, brushTurnsOn);
  });

  window.addEventListener("pointerup", () => {
    brushTurnsOn = null;
  });

  field.addEventListener("click", (event) => {
    const pluginSwitch = event.target.closest(".cell");
    if (!pluginSwitch) return;
    if (wasPaintedByMouse) {
      wasPaintedByMouse = false;
      return;
    }
    describe(pluginSwitch);
    switchPlugin(pluginSwitch, !isChecked(pluginSwitch));
  });

  for (const peek of ["pointerover", "focusin"]) {
    field.addEventListener(peek, (event) => {
      const pluginSwitch = event.target.closest(".cell");
      if (!pluginSwitch) return;
      describe(pluginSwitch);
      if (brushTurnsOn !== null && peek === "pointerover") switchPlugin(pluginSwitch, brushTurnsOn);
    });
  }

  masterSwitch.addEventListener("click", () => {
    const nowOn = !isChecked(masterSwitch);
    masterSwitch.setAttribute("aria-checked", String(nowOn));
    field.classList.toggle("is-off", !nowOn);
    refreshCount();
  });

  readoutName.textContent = canHover ? wording.hintPoint : wording.hintTap;
  readoutText.textContent = wording.hintText;
  refreshCount();
}

setupHeader();
setupReveals();
setupCopyButtons();
setupCrab();
setupWatchingCrabs();
setupScrollRunner();
setupMemoryFigure();
setupPluginField();
