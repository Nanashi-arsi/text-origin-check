import { invoke } from "@tauri-apps/api/core";
import "./style.css";
import { readTextFile } from "./fileImport";

type Theme = "dark" | "light";
type Lang = "en" | "ru";
type Level = "low" | "medium" | "high";

interface HeuristicFinding {
  signal: string;
  group: string;
  score: number;
  value: number;
  detail: string;
}

interface WindowReport {
  start_offset: number;
  end_offset: number;
  start_word: number;
  end_word: number;
  score: number;
  level: Level;
  findings: HeuristicFinding[];
}

interface HeuristicReport {
  language: string;
  score: number;
  level: Level;
  confidence: number;
  word_count: number;
  sentence_count: number;
  paragraph_count: number;
  findings: HeuristicFinding[];
  windows: WindowReport[];
}

const STRINGS: Record<Lang, Record<string, string>> = {
  en: {
    navCheck: "Check",
    navDatabase: "Database",
    navHistory: "History",
    navSettings: "Settings",
    localOnly: "Local only",
    toLight: "Light",
    toDark: "Dark",
    checkTitle: "Check a text",
    checkSubtitle: "Paste text or import a file. Everything runs locally.",
    inputLabel: "Text to check",
    inputPlaceholder: "Paste your text here…",
    analyze: "Analyze",
    analyzing: "Analyzing…",
    importFile: "Import file (.txt, .docx, .pdf)",
    importing: "Reading file…",
    fileLoaded: "Loaded",
    clear: "Clear",
    findingsTitle: "Findings",
    fragmentsTitle: "Flagged fragments",
    emptyInput: "Paste some text first.",
    analyzeFailed: "Analysis is unavailable here. Open the desktop app to run it.",
    importFailed: "Could not read this file.",
    unsupportedFile: "Unsupported file format. Use .txt, .docx or .pdf.",
    pdfNoText: "No readable text found in this PDF.",
    invalidDocx: "This .docx file looks damaged.",
    noFindings: "No notable findings.",
    language: "Detected language",
    confidence: "Confidence",
    words: "words",
    sentences: "sentences",
    paragraphs: "paragraphs",
    points: "pts",
    levelLow: "Low risk",
    levelMedium: "Medium risk",
    levelHigh: "High risk",
    windowLabel: "Fragment",
    windowFindings: "Findings in this fragment",
    placeholderText: "The “{section}” workspace will appear here.",
    done: "Analysis complete.",
  },
  ru: {
    navCheck: "Проверка",
    navDatabase: "База",
    navHistory: "История",
    navSettings: "Настройки",
    localOnly: "Только локально",
    toLight: "Светлая",
    toDark: "Тёмная",
    checkTitle: "Проверка текста",
    checkSubtitle: "Вставьте текст или импортируйте файл. Всё работает локально.",
    inputLabel: "Текст для проверки",
    inputPlaceholder: "Вставьте сюда текст…",
    analyze: "Проверить",
    analyzing: "Проверка…",
    importFile: "Импорт файла (.txt, .docx, .pdf)",
    importing: "Читаю файл…",
    fileLoaded: "Загружен файл",
    clear: "Очистить",
    findingsTitle: "Находки",
    fragmentsTitle: "Помеченные фрагменты",
    emptyInput: "Сначала вставьте текст.",
    analyzeFailed: "Анализ здесь недоступен. Запустите приложение на рабочем столе.",
    importFailed: "Не удалось прочитать этот файл.",
    unsupportedFile: "Неподдерживаемый формат. Нужен .txt, .docx или .pdf.",
    pdfNoText: "В этом PDF не нашлось читаемого текста.",
    invalidDocx: "Этот файл .docx выглядит повреждённым.",
    noFindings: "Заметных находок нет.",
    language: "Язык текста",
    confidence: "Уверенность",
    words: "слов",
    sentences: "предложений",
    paragraphs: "абзацев",
    points: "балла",
    levelLow: "Низкий риск",
    levelMedium: "Средний риск",
    levelHigh: "Высокий риск",
    windowLabel: "Фрагмент",
    windowFindings: "Находки в этом фрагменте",
    placeholderText: "Рабочее пространство «{section}» появится здесь.",
    done: "Проверка завершена.",
  },
};

const THEME_STORAGE_KEY = "text-origin-check-theme";
const LANG_STORAGE_KEY = "text-origin-check-lang";

function storedValue(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storeValue(key: string, value: string) {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    // Storage may be unavailable in some webview contexts.
  }
}

function initialLanguage(): Lang {
  const stored = storedValue(LANG_STORAGE_KEY);
  if (stored === "ru" || stored === "en") {
    return stored;
  }
  return window.navigator.language.toLowerCase().startsWith("ru") ? "ru" : "en";
}

let currentLang: Lang = initialLanguage();

function t(key: string): string {
  return STRINGS[currentLang][key] ?? STRINGS.en[key] ?? key;
}

function storedTheme(): Theme | null {
  const value = storedValue(THEME_STORAGE_KEY);
  return value === "light" || value === "dark" ? value : null;
}

function systemTheme(): Theme {
  return window.matchMedia("(prefers-color-scheme: light)").matches
    ? "light"
    : "dark";
}

const themeToggle = document.querySelector<HTMLButtonElement>("#theme-toggle")!;
const themeIcon = document.querySelector<HTMLElement>("#theme-icon")!;
const themeLabel = document.querySelector<HTMLElement>("#theme-label")!;

function updateThemeControls() {
  const theme = (document.documentElement.dataset.theme ?? "dark") as Theme;
  themeToggle.setAttribute("aria-pressed", String(theme === "light"));
  themeIcon.textContent = theme === "dark" ? "☀" : "☾";
  themeLabel.textContent = theme === "dark" ? t("toLight") : t("toDark");
}

function applyTheme(theme: Theme, persist: boolean) {
  document.documentElement.dataset.theme = theme;
  updateThemeControls();
  if (persist) {
    storeValue(THEME_STORAGE_KEY, theme);
  }
}

themeToggle.addEventListener("click", () => {
  const next: Theme =
    document.documentElement.dataset.theme === "light" ? "dark" : "light";
  applyTheme(next, true);
});

const sectionLabel = document.querySelector<HTMLElement>("#section-label")!;
const sectionText = document.querySelector<HTMLElement>("#section-text")!;
const viewCheck = document.querySelector<HTMLElement>("#view-check")!;
const viewPlaceholder = document.querySelector<HTMLElement>("#view-placeholder")!;
const navItems = document.querySelectorAll<HTMLButtonElement>(".nav-item");
let activeSection = "check";

function sectionTitle(section: string): string {
  const keyBySection: Record<string, string> = {
    check: "navCheck",
    database: "navDatabase",
    history: "navHistory",
    settings: "navSettings",
  };
  return t(keyBySection[section] ?? "navCheck");
}

function updatePlaceholder() {
  sectionLabel.textContent = sectionTitle(activeSection);
  sectionText.textContent = t("placeholderText").replace(
    "{section}",
    sectionTitle(activeSection),
  );
}

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    navItems.forEach((other) => other.classList.remove("is-active"));
    item.classList.add("is-active");
    activeSection = item.dataset.section ?? "check";
    const isCheck = activeSection === "check";
    viewCheck.hidden = !isCheck;
    viewPlaceholder.hidden = isCheck;
    if (!isCheck) {
      updatePlaceholder();
    }
  });
});

const textInput = document.querySelector<HTMLTextAreaElement>("#check-input")!;
const analyzeBtn = document.querySelector<HTMLButtonElement>("#analyze-btn")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear-btn")!;
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!;
const statusLine = document.querySelector<HTMLElement>("#status-line")!;
const resultPanel = document.querySelector<HTMLElement>("#result-panel")!;
const resultScore = document.querySelector<HTMLElement>("#result-score")!;
const resultLevel = document.querySelector<HTMLElement>("#result-level")!;
const resultMeta = document.querySelector<HTMLElement>("#result-meta")!;
const findingsList = document.querySelector<HTMLUListElement>("#findings-list")!;
const fragmentPreview = document.querySelector<HTMLElement>("#fragment-preview")!;
const langButtons = document.querySelectorAll<HTMLButtonElement>(".lang-btn");

let lastReport: HeuristicReport | null = null;
let lastText = "";

function setStatus(message: string, isError = false) {
  statusLine.textContent = message;
  statusLine.classList.toggle("is-error", isError);
}

function applyLanguage(lang: Lang, persist: boolean) {
  currentLang = lang;
  document.documentElement.lang = lang;
  document.querySelectorAll<HTMLElement>("[data-i18n]").forEach((element) => {
    element.textContent = t(element.dataset.i18n ?? "");
  });
  document
    .querySelectorAll<HTMLElement>("[data-i18n-ph]")
    .forEach((element) => {
      element.setAttribute("placeholder", t(element.dataset.i18nPh ?? ""));
    });
  langButtons.forEach((button) => {
    const isActive = button.dataset.lang === lang;
    button.classList.toggle("is-active", isActive);
    button.setAttribute("aria-pressed", String(isActive));
  });
  updateThemeControls();
  updatePlaceholder();
  if (lastReport) {
    renderResult(lastReport, lastText);
  }
  if (persist) {
    storeValue(LANG_STORAGE_KEY, lang);
  }
}

langButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const lang = button.dataset.lang;
    if (lang === "ru" || lang === "en") {
      applyLanguage(lang, true);
    }
  });
});

function levelText(level: Level): string {
  if (level === "high") {
    return t("levelHigh");
  }
  if (level === "medium") {
    return t("levelMedium");
  }
  return t("levelLow");
}

function findingElement(finding: HeuristicFinding): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "finding-item";
  const head = document.createElement("div");
  head.className = "finding-head";
  const name = document.createElement("span");
  name.textContent = finding.signal.replace(/_/g, " ");
  const points = document.createElement("span");
  points.className = "finding-points";
  points.textContent = `+${finding.score.toFixed(1)} ${t("points")}`;
  head.append(name, points);
  const detail = document.createElement("p");
  detail.className = "finding-detail";
  detail.textContent = finding.detail;
  item.append(head, detail);
  return item;
}

function byteOffsetMap(text: string): Map<number, number> {
  const map = new Map<number, number>();
  let bytePos = 0;
  for (let i = 0; i < text.length; ) {
    map.set(bytePos, i);
    const codePoint = text.codePointAt(i) ?? 0;
    const charLength = codePoint > 0xffff ? 2 : 1;
    bytePos += codePoint < 0x80 ? 1 : codePoint < 0x800 ? 2 : codePoint < 0x10000 ? 3 : 4;
    i += charLength;
  }
  map.set(bytePos, text.length);
  return map;
}

function renderFragments(text: string, report: HeuristicReport) {
  fragmentPreview.replaceChildren();
  if (report.windows.length === 0) {
    fragmentPreview.textContent = text;
    return;
  }
  const byteMap = byteOffsetMap(text);
  const toIndex = (byteOffset: number): number => {
    const exact = byteMap.get(byteOffset);
    if (exact !== undefined) {
      return exact;
    }
    let best = 0;
    for (const [bytePos, index] of byteMap) {
      if (bytePos <= byteOffset && index > best) {
        best = index;
      }
    }
    return best;
  };
  const ranges = report.windows
    .map((window) => ({
      start: toIndex(window.start_offset),
      end: toIndex(window.end_offset),
      score: window.score,
    }))
    .sort((a, b) => a.start - b.start);
  const breakpoints = new Set<number>([0, text.length]);
  for (const range of ranges) {
    breakpoints.add(Math.min(Math.max(range.start, 0), text.length));
    breakpoints.add(Math.min(Math.max(range.end, 0), text.length));
  }
  const points = [...breakpoints].sort((a, b) => a - b);
  for (let i = 0; i + 1 < points.length; i++) {
    const start = points[i];
    const end = points[i + 1];
    if (end <= start) {
      continue;
    }
    const mid = start + (end - start) / 2;
    let bestScore = 0;
    for (const range of ranges) {
      if (mid >= range.start && mid < range.end && range.score > bestScore) {
        bestScore = range.score;
      }
    }
    const node = document.createTextNode(text.slice(start, end));
    if (bestScore >= 62) {
      const span = document.createElement("span");
      span.className = "frag-high";
      span.append(node);
      fragmentPreview.append(span);
    } else if (bestScore >= 38) {
      const span = document.createElement("span");
      span.className = "frag-medium";
      span.append(node);
      fragmentPreview.append(span);
    } else {
      fragmentPreview.append(node);
    }
  }
}

function renderResult(report: HeuristicReport, text: string) {
  resultPanel.hidden = false;
  resultScore.textContent = String(Math.round(report.score));
  resultLevel.textContent = levelText(report.level);
  resultLevel.className = `level-badge level-${report.level}`;
  resultMeta.textContent = [
    `${t("language")}: ${report.language}`,
    `${t("confidence")}: ${report.confidence.toFixed(2)}`,
    `${report.word_count} ${t("words")}`,
    `${report.sentence_count} ${t("sentences")}`,
    `${report.paragraph_count} ${t("paragraphs")}`,
  ].join(" · ");

  findingsList.replaceChildren();
  if (report.findings.length === 0) {
    const empty = document.createElement("li");
    empty.className = "finding-item";
    empty.textContent = t("noFindings");
    findingsList.append(empty);
  } else {
    for (const finding of report.findings.slice(0, 8)) {
      findingsList.append(findingElement(finding));
    }
  }
  const worstWindows = [...report.windows]
    .filter((window) => window.score >= 38)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
  for (const window of worstWindows) {
    const item = document.createElement("li");
    item.className = "finding-item";
    const head = document.createElement("div");
    head.className = "finding-head";
    const name = document.createElement("span");
    name.textContent = `${t("windowLabel")} ${window.start_word}–${window.end_word}`;
    const points = document.createElement("span");
    points.className = "finding-points";
    points.textContent = `${Math.round(window.score)} ${t("points")}`;
    head.append(name, points);
    const details = document.createElement("details");
    details.className = "window-details";
    const summary = document.createElement("summary");
    summary.textContent = t("windowFindings");
    details.append(summary);
    if (window.findings.length === 0) {
      const note = document.createElement("p");
      note.className = "finding-detail";
      note.textContent = t("noFindings");
      details.append(note);
    } else {
      const nested = document.createElement("ul");
      nested.className = "findings-list";
      for (const finding of window.findings.slice(0, 5)) {
        nested.append(findingElement(finding));
      }
      details.append(nested);
    }
    item.append(head, details);
    findingsList.append(item);
  }
  renderFragments(text, report);
}

analyzeBtn.addEventListener("click", async () => {
  const text = textInput.value;
  if (!text.trim()) {
    setStatus(t("emptyInput"), true);
    return;
  }
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = t("analyzing");
  setStatus("");
  try {
    const report = await invoke<HeuristicReport>("analyze_text", { text });
    lastReport = report;
    lastText = text;
    renderResult(report, text);
    setStatus(
      `${t("done")} ${report.word_count} ${t("words")}, ${report.sentence_count} ${t("sentences")}.`,
    );
  } catch {
    setStatus(t("analyzeFailed"), true);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = t("analyze");
  }
});

clearBtn.addEventListener("click", () => {
  textInput.value = "";
  lastReport = null;
  lastText = "";
  resultPanel.hidden = true;
  setStatus("");
  textInput.focus();
});

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) {
    return;
  }
  setStatus(t("importing"));
  try {
    const text = await readTextFile(file);
    textInput.value = text;
    lastReport = null;
    lastText = "";
    resultPanel.hidden = true;
    setStatus(`${t("fileLoaded")}: ${file.name}`);
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    const message =
      code === "unsupported-format"
        ? t("unsupportedFile")
        : code === "pdf-no-text"
          ? t("pdfNoText")
          : code === "invalid-docx"
            ? t("invalidDocx")
            : t("importFailed");
    setStatus(message, true);
  }
});

applyTheme(storedTheme() ?? systemTheme(), false);
applyLanguage(currentLang, false);
