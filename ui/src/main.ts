import "./style.css";

type Theme = "dark" | "light";

const THEME_STORAGE_KEY = "text-origin-check-theme";

function storedTheme(): Theme | null {
  try {
    const value = window.localStorage.getItem(THEME_STORAGE_KEY);
    return value === "light" || value === "dark" ? value : null;
  } catch {
    return null;
  }
}

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

const themeToggle = document.querySelector<HTMLButtonElement>("#theme-toggle");
const themeIcon = document.querySelector<HTMLElement>("#theme-icon");
const themeLabel = document.querySelector<HTMLElement>("#theme-label");

function applyTheme(theme: Theme, persist: boolean) {
  document.documentElement.dataset.theme = theme;
  if (themeToggle) {
    themeToggle.setAttribute("aria-pressed", String(theme === "light"));
  }
  if (themeIcon) {
    themeIcon.textContent = theme === "dark" ? "☀" : "☾";
  }
  if (themeLabel) {
    themeLabel.textContent = theme === "dark" ? "Light" : "Dark";
  }
  if (persist) {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Storage can be unavailable in some webview contexts; theme still applies for the session.
    }
  }
}

applyTheme(storedTheme() ?? systemTheme(), false);

themeToggle?.addEventListener("click", () => {
  const next: Theme =
    document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next, true);
});

const sectionLabel = document.querySelector<HTMLElement>("#section-label");
const sectionText = document.querySelector<HTMLElement>("#section-text");
const navItems = document.querySelectorAll<HTMLButtonElement>(".nav-item");

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((other) => other.classList.remove("is-active"));
    item.classList.add("is-active");

    const section = item.dataset.section ?? "Check";
    if (sectionLabel) {
      sectionLabel.textContent = section;
    }
    if (sectionText) {
      sectionText.textContent = `The ${section} workspace will appear here.`;
    }
  });
});
