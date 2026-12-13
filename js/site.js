"use strict";

const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
if (!prefersReducedMotion) document.documentElement.classList.add("has-motion");

const WORDING = {
  en: { copied: "Copied" },
  ru: { copied: "Готово" },
};
const wording = WORDING[document.documentElement.lang === "ru" ? "ru" : "en"];

function setupTiltedWindow() {
  const tilt = document.getElementById("tilt");
  if (!tilt || prefersReducedMotion) return;

  const STRAIGHTEN_AFTER_PX = 460;
  const START_TILT_DEG = 40;
  const START_SCALE = 0.86;
  let isQueued = false;

  function straighten() {
    isQueued = false;
    const progress = Math.min(1, Math.max(0, window.scrollY / STRAIGHTEN_AFTER_PX));
    const eased = 1 - Math.pow(1 - progress, 3);
    tilt.style.setProperty("--tilt", `${(START_TILT_DEG * (1 - eased)).toFixed(2)}deg`);
    tilt.style.setProperty("--grow", (START_SCALE + (1 - START_SCALE) * eased).toFixed(4));
  }

  window.addEventListener(
    "scroll",
    () => {
      if (isQueued) return;
      isQueued = true;
      requestAnimationFrame(straighten);
    },
    { passive: true },
  );
  straighten();
}

function setupReveals() {
  if (prefersReducedMotion) return;
  const whenSeen = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add("is-seen");
        whenSeen.unobserve(entry.target);
      }
    },
    { threshold: 0.15 },
  );
  for (const element of document.querySelectorAll(".reveal")) whenSeen.observe(element);
}

function setupPluginList() {
  const counter = document.getElementById("plugin-count");
  const plugins = document.querySelectorAll(".plugin");
  if (!counter) return;

  const ON_FROM_THE_START = 1;
  for (const plugin of plugins) {
    plugin.addEventListener("click", () => {
      const turnOn = plugin.getAttribute("aria-checked") !== "true";
      plugin.setAttribute("aria-checked", String(turnOn));
      const turnedOnHere = document.querySelectorAll('.plugin[aria-checked="true"]').length;
      counter.textContent = ON_FROM_THE_START + turnedOnHere;
    });
  }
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
  for (const button of document.querySelectorAll(".command-copy")) {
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
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => {
        button.textContent = restLabel;
      }, COPIED_LABEL_MS);
    });
  }
}

document.addEventListener("DOMContentLoaded", () => {
  setupTiltedWindow();
  setupReveals();
  setupPluginList();
  setupCopyButtons();
});
