import "./install-events.js";

const observer = new IntersectionObserver(
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) {
      observer.disconnect();
      import("./landing.jsx");
    }
  },
  { rootMargin: "400px" },
);
const sample = document.getElementById("sample");
if (sample) observer.observe(sample);
observer.observe(document.getElementById("install"));
const menu = document.getElementById("menu");
document.addEventListener("click", (e) => {
  if (!menu.contains(e.target) || e.target.closest("a")) menu.open = false;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && menu.open) {
    menu.open = false;
    menu.querySelector("summary").focus();
  }
});
fetch("/api/session")
  .then((r) => r.json())
  .then(({ signedIn }) => {
    if (signedIn) {
      document
        .querySelectorAll('header [href="/login"]')
        .forEach((a) => a.remove());
      const button = document.querySelector("header .btn");
      button.href = "/dashboard";
      button.textContent = "Open dashboard";
    }
  })
  .catch(() => {});

// Older offline pages and bookmarks link directly to the React demo.
function openLegacyDemo() {
  if (location.hash === "#demo") sample?.scrollIntoView();
}
openLegacyDemo();
window.addEventListener("hashchange", openLegacyDemo);
