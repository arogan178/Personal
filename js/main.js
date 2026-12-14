const root = document.documentElement;
const themeButton = document.querySelector("#theme-toggle");
const preference = window.matchMedia("(prefers-color-scheme: dark)");
function applyTheme(theme) {
  root.dataset.theme = theme;
  themeButton.setAttribute("aria-pressed", String(theme === "dark"));
}
let selected = root.dataset.theme;
function syncTheme() {
  applyTheme(selected || (preference.matches ? "dark" : "light"));
}
syncTheme();
preference.addEventListener("change", syncTheme);
themeButton.hidden = false;
themeButton.addEventListener("click", () => {
  selected = root.dataset.theme === "dark" ? "light" : "dark";
  applyTheme(selected);
  try {
    localStorage.setItem("preferred-theme", selected);
  } catch {}
});

const nav = document.querySelector("nav");
const menu = document.querySelector("#menu");
root.classList.add("js");
menu.hidden = false;
function setOpen(open) {
  nav.classList.toggle("open", open);
  menu.setAttribute("aria-expanded", String(open));
}
menu.addEventListener("click", () => {
  const open = !nav.classList.contains("open");
  setOpen(open);
  if (open) nav.querySelector("a").focus({ preventScroll: true });
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) setOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && nav.classList.contains("open")) {
    setOpen(false);
    menu.focus();
  }
});
document.addEventListener("focusin", (event) => {
  if (!event.target.closest("header")) setOpen(false);
});

const sections = Array.from(nav.querySelectorAll("a"), (link) => ({
  link,
  section: document.querySelector(link.hash),
}));
function highlightSection() {
  const marker = window.innerHeight * 0.3;
  for (const { link, section } of sections) {
    const { top, bottom } = section.getBoundingClientRect();
    if (top <= marker && bottom > marker)
      link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
  }
}
window.addEventListener("scroll", highlightSection, { passive: true });
window.addEventListener("resize", highlightSection);
highlightSection();

const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const header = document.querySelector("header");
const progress = header.querySelector(".progress");
const toTop = document.querySelector(".to-top");
function scrollFeedback() {
  const distance = root.scrollHeight - innerHeight;
  progress.style.transform =
    "scaleX(" + Math.max(0, Math.min(1, scrollY / Math.max(distance, 1))) + ")";
  header.classList.toggle("scrolled", scrollY > 45);
  toTop.hidden = scrollY < 450;
}
addEventListener("scroll", scrollFeedback, { passive: true });
new ResizeObserver(scrollFeedback).observe(document.body);
scrollFeedback();

const nameHeading = document.querySelector("h1");
const words = Array.from(nameHeading.querySelectorAll("b"), (el) => ({
  el,
  text: el.textContent,
}));
let scrambleFrame;
function scramble() {
  if (reduced.matches) return;
  cancelAnimationFrame(scrambleFrame);
  const start = performance.now();
  const chars = "0123456789+/{}";
  let last = -1;
  function draw(now) {
    const step = reduced.matches ? 20 : Math.floor((now - start) / 52);
    if (last !== step) {
      words.forEach(({ el, text }, row) => {
        el.textContent = Array.from(text, (letter, i) => {
          const age = step - (row * 5 + i);
          return age >= 0 && age < 3
            ? chars[Math.floor(Math.random() * chars.length)]
            : letter;
        }).join("");
      });
      last = step;
    }
    if (step < 14) scrambleFrame = requestAnimationFrame(draw);
  }
  scrambleFrame = requestAnimationFrame(draw);
}
nameHeading.addEventListener("pointerenter", scramble);

const reveal = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.classList.add("entered");
    reveal.unobserve(target);
  }
});
document
  .querySelectorAll("main h2,.skill-group")
  .forEach((el) => reveal.observe(el));
const resume = document.querySelector(".actions [download]");
function prefetchResume() {
  if (
    document.querySelector('link[rel="prefetch"]') ||
    navigator.connection?.saveData
  )
    return;
  const hint = document.createElement("link");
  hint.rel = "prefetch";
  hint.href = resume.href;
  document.head.append(hint);
}
resume.addEventListener("pointerenter", prefetchResume, { once: true });
resume.addEventListener("focus", prefetchResume, { once: true });

// A small magnetic response inside the link's normal hit area.
for (const link of document.querySelectorAll(".actions .pill")) {
  link.addEventListener("pointermove", (event) => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const box = link.getBoundingClientRect();
    link.style.setProperty(
      "--dx",
      (event.clientX - box.left - box.width / 2) * 0.07 + "px",
    );
    link.style.setProperty(
      "--dy",
      (event.clientY - box.top - box.height / 2) * 0.14 + "px",
    );
  });
  link.addEventListener("pointerleave", () => {
    link.style.removeProperty("--dx");
    link.style.removeProperty("--dy");
  });
}
