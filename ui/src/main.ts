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

interface DocumentSummary {
  id: string;
  title: string;
  source_name: string;
  language: string;
  word_count: number;
  created_at: string;
}

interface DocumentRecord extends DocumentSummary {
  content: string;
}

interface CheckSummary {
  id: string;
  document_id: string | null;
  source_title: string;
  source_name: string;
  language: string;
  score: number;
  level: Level;
  confidence: number;
  word_count: number;
  sentence_count: number;
  created_at: string;
}

interface CheckRecord extends CheckSummary {
  text: string;
  report_json: string;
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
    saveToDatabase: "Save to database",
    savedToDatabase: "Saved to database",
    saveFailed: "Could not save to the database.",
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
    historySaveFailed: "The result could not be saved to history.",
    databaseTitle: "Document database",
    databaseSubtitle: "Documents are stored only on this device.",
    docTitlePlaceholder: "Document title (optional)",
    addFromFile: "Add from file",
    documentsTitle: "Documents",
    noDocuments: "The database is empty. Add a document from a file or save the checked text.",
    untitled: "Untitled",
    open: "Open",
    delete: "Delete",
    checkThis: "Check this document",
    loadFailed: "Could not load data from the database.",
    deleteFailed: "Could not delete this item.",
    historyTitle: "Check history",
    historySubtitle: "Past checks stored only on this device.",
    refresh: "Refresh",
    noHistory: "No checks yet. Run a check and it will appear here.",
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
    saveToDatabase: "Сохранить в базу",
    savedToDatabase: "Сохранено в базу",
    saveFailed: "Не удалось сохранить в базу.",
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
    historySaveFailed: "Результат не удалось сохранить в историю.",
    databaseTitle: "База документов",
    databaseSubtitle: "Документы хранятся только на этом устройстве.",
    docTitlePlaceholder: "Название документа (необязательно)",
    addFromFile: "Добавить из файла",
    documentsTitle: "Документы",
    noDocuments: "База пуста. Добавьте документ из файла или сохраните проверенный текст.",
    untitled: "Без названия",
    open: "Открыть",
    delete: "Удалить",
    checkThis: "Проверить этот документ",
    loadFailed: "Не удалось загрузить данные из базы.",
    deleteFailed: "Не удалось удалить этот элемент.",
    historyTitle: "История проверок",
    historySubtitle: "Прошлые проверки хранятся только на этом устройстве.",
    refresh: "Обновить",
    noHistory: "Проверок ещё нет. Запустите проверку, и она появится здесь.",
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
const viewDatabase = document.querySelector<HTMLElement>("#view-database")!;
const viewHistory = document.querySelector<HTMLElement>("#view-history")!;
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

function showSection(section: string) {
  activeSection = section;
  navItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.section === section);
  });
  viewCheck.hidden = section !== "check";
  viewDatabase.hidden = section !== "database";
  viewHistory.hidden = section !== "history";
  viewPlaceholder.hidden = section !== "settings";
  if (section === "settings") {
    updatePlaceholder();
  } else if (section === "database") {
    void loadDocuments();
  } else if (section === "history") {
    void loadChecks();
  }
}

navItems.forEach((item) => {
  item.addEventListener("click", () => {
    showSection(item.dataset.section ?? "check");
  });
});

const textInput = document.querySelector<HTMLTextAreaElement>("#check-input")!;
const analyzeBtn = document.querySelector<HTMLButtonElement>("#analyze-btn")!;
const clearBtn = document.querySelector<HTMLButtonElement>("#clear-btn")!;
const saveDocBtn = document.querySelector<HTMLButtonElement>("#save-doc-btn")!;
const fileInput = document.querySelector<HTMLInputElement>("#file-input")!;
const statusLine = document.querySelector<HTMLElement>("#status-line")!;
const resultPanel = document.querySelector<HTMLElement>("#result-panel")!;
const resultScore = document.querySelector<HTMLElement>("#result-score")!;
const resultLevel = document.querySelector<HTMLElement>("#result-level")!;
const resultMeta = document.querySelector<HTMLElement>("#result-meta")!;
const findingsList = document.querySelector<HTMLUListElement>("#findings-list")!;
const fragmentPreview = document.querySelector<HTMLElement>("#fragment-preview")!;
const langButtons = document.querySelectorAll<HTMLButtonElement>(".lang-btn");

const dbTitleInput = document.querySelector<HTMLInputElement>("#db-title-input")!;
const dbFileInput = document.querySelector<HTMLInputElement>("#db-file-input")!;
const dbStatus = document.querySelector<HTMLElement>("#db-status")!;
const documentsList = document.querySelector<HTMLUListElement>("#documents-list")!;
const documentDetail = document.querySelector<HTMLElement>("#document-detail")!;
const documentDetailTitle = document.querySelector<HTMLElement>("#document-detail-title")!;
const documentDetailMeta = document.querySelector<HTMLElement>("#document-detail-meta")!;
const documentDetailContent = document.querySelector<HTMLElement>(
  "#document-detail-content",
)!;
const checkDocBtn = document.querySelector<HTMLButtonElement>("#check-doc-btn")!;
const deleteDocBtn = document.querySelector<HTMLButtonElement>("#delete-doc-btn")!;

const historyRefreshBtn = document.querySelector<HTMLButtonElement>("#history-refresh")!;
const historyStatus = document.querySelector<HTMLElement>("#history-status")!;
const checksList = document.querySelector<HTMLUListElement>("#checks-list")!;
const checkDetail = document.querySelector<HTMLElement>("#check-detail")!;
const histScore = document.querySelector<HTMLElement>("#hist-score")!;
const histLevel = document.querySelector<HTMLElement>("#hist-level")!;
const histMeta = document.querySelector<HTMLElement>("#hist-meta")!;
const histFindings = document.querySelector<HTMLUListElement>("#hist-findings")!;
const histFragmentPreview = document.querySelector<HTMLElement>(
  "#hist-fragment-preview",
)!;
const deleteCheckBtn = document.querySelector<HTMLButtonElement>("#delete-check-btn")!;

let lastReport: HeuristicReport | null = null;
let lastText = "";
let currentSourceName = "";
let lastDocuments: DocumentSummary[] = [];
let lastChecks: CheckSummary[] = [];
let selectedDocument: DocumentRecord | null = null;
let selectedCheckId: string | null = null;

function setStatus(element: HTMLElement, message: string, isError = false) {
  element.textContent = message;
  element.classList.toggle("is-error", isError);
}

function formatDate(value: string): string {
  return value.slice(0, 16).replace("T", " ");
}

function currentTitle(text: string): string {
  if (currentSourceName) {
    return currentSourceName;
  }
  const firstLine = text
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length > 0);
  return firstLine ? firstLine.slice(0, 80) : t("untitled");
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
  renderDocuments();
  renderChecks();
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

function renderFragments(
  text: string,
  report: HeuristicReport,
  container: HTMLElement,
) {
  container.replaceChildren();
  if (report.windows.length === 0) {
    container.textContent = text;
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
      container.append(span);
    } else if (bestScore >= 38) {
      const span = document.createElement("span");
      span.className = "frag-medium";
      span.append(node);
      container.append(span);
    } else {
      container.append(node);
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
  renderFragments(text, report, fragmentPreview);
}

textInput.addEventListener("input", () => {
  saveDocBtn.disabled = !textInput.value.trim();
});

analyzeBtn.addEventListener("click", async () => {
  const text = textInput.value;
  if (!text.trim()) {
    setStatus(statusLine, t("emptyInput"), true);
    return;
  }
  analyzeBtn.disabled = true;
  analyzeBtn.textContent = t("analyzing");
  setStatus(statusLine, "");
  try {
    const report = await invoke<HeuristicReport>("analyze_text", { text });
    lastReport = report;
    lastText = text;
    renderResult(report, text);
    const doneMessage = `${t("done")} ${report.word_count} ${t("words")}, ${report.sentence_count} ${t("sentences")}.`;
    try {
      await invoke<CheckSummary>("record_check", {
        title: currentTitle(text),
        sourceName: currentSourceName,
        documentId: null,
        text,
        report,
      });
      setStatus(statusLine, doneMessage);
    } catch {
      setStatus(statusLine, `${doneMessage} ${t("historySaveFailed")}`);
    }
  } catch {
    setStatus(statusLine, t("analyzeFailed"), true);
  } finally {
    analyzeBtn.disabled = false;
    analyzeBtn.textContent = t("analyze");
  }
});

clearBtn.addEventListener("click", () => {
  textInput.value = "";
  currentSourceName = "";
  saveDocBtn.disabled = true;
  lastReport = null;
  lastText = "";
  resultPanel.hidden = true;
  setStatus(statusLine, "");
  textInput.focus();
});

saveDocBtn.addEventListener("click", async () => {
  const content = textInput.value;
  if (!content.trim()) {
    return;
  }
  saveDocBtn.disabled = true;
  try {
    await invoke<DocumentSummary>("save_document", {
      title: currentTitle(content),
      sourceName: currentSourceName,
      content,
    });
    setStatus(statusLine, `${t("savedToDatabase")}.`);
  } catch {
    setStatus(statusLine, t("saveFailed"), true);
  } finally {
    saveDocBtn.disabled = !textInput.value.trim();
  }
});

function importErrorMessage(error: unknown): string {
  const code = error instanceof Error ? error.message : "";
  if (code === "unsupported-format") {
    return t("unsupportedFile");
  }
  if (code === "pdf-no-text") {
    return t("pdfNoText");
  }
  if (code === "invalid-docx") {
    return t("invalidDocx");
  }
  return t("importFailed");
}

fileInput.addEventListener("change", async () => {
  const file = fileInput.files?.[0];
  fileInput.value = "";
  if (!file) {
    return;
  }
  setStatus(statusLine, t("importing"));
  try {
    const text = await readTextFile(file);
    textInput.value = text;
    currentSourceName = file.name;
    saveDocBtn.disabled = !text.trim();
    lastReport = null;
    lastText = "";
    resultPanel.hidden = true;
    setStatus(statusLine, `${t("fileLoaded")}: ${file.name}`);
  } catch (error) {
    setStatus(statusLine, importErrorMessage(error), true);
  }
});

function smallButton(label: string, onClick: () => void): HTMLButtonElement {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "button button-ghost";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderDocuments() {
  documentsList.replaceChildren();
  if (lastDocuments.length === 0) {
    const empty = document.createElement("li");
    empty.className = "item-row";
    const main = document.createElement("div");
    main.className = "item-main";
    main.textContent = t("noDocuments");
    empty.append(main);
    documentsList.append(empty);
    return;
  }
  for (const doc of lastDocuments) {
    const row = document.createElement("li");
    row.className = "item-row";
    const main = document.createElement("div");
    main.className = "item-main";
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = doc.title || t("untitled");
    const meta = document.createElement("span");
    meta.className = "item-meta";
    meta.textContent = `${formatDate(doc.created_at)} · ${doc.language} · ${doc.word_count} ${t("words")}`;
    main.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "item-actions";
    actions.append(
      smallButton(t("open"), () => void openDocument(doc.id)),
      smallButton(t("delete"), () => void deleteDocument(doc.id)),
    );
    row.append(main, actions);
    documentsList.append(row);
  }
}

async function loadDocuments() {
  try {
    lastDocuments = await invoke<DocumentSummary[]>("list_documents");
    renderDocuments();
    if (selectedDocument) {
      await openDocument(selectedDocument.id, true);
    }
  } catch {
    setStatus(dbStatus, t("loadFailed"), true);
  }
}

async function openDocument(id: string, keepStatus = false) {
  try {
    const record = await invoke<DocumentRecord | null>("get_document", { id });
    if (!record) {
      setStatus(dbStatus, t("loadFailed"), true);
      return;
    }
    selectedDocument = record;
    documentDetail.hidden = false;
    documentDetailTitle.textContent = record.title || t("untitled");
    documentDetailMeta.textContent = [
      formatDate(record.created_at),
      record.language,
      `${record.content.split(/\s+/).filter(Boolean).length} ${t("words")}`,
    ].join(" · ");
    documentDetailContent.textContent = record.content;
    if (!keepStatus) {
      setStatus(dbStatus, `${t("fileLoaded")}: ${record.title || t("untitled")}`);
    }
  } catch {
    setStatus(dbStatus, t("loadFailed"), true);
  }
}

async function deleteDocument(id: string) {
  try {
    await invoke<boolean>("delete_document", { id });
    if (selectedDocument?.id === id) {
      selectedDocument = null;
      documentDetail.hidden = true;
    }
    await loadDocuments();
  } catch {
    setStatus(dbStatus, t("deleteFailed"), true);
  }
}

dbFileInput.addEventListener("change", async () => {
  const file = dbFileInput.files?.[0];
  dbFileInput.value = "";
  if (!file) {
    return;
  }
  setStatus(dbStatus, t("importing"));
  try {
    const content = await readTextFile(file);
    const title = dbTitleInput.value.trim() || file.name;
    await invoke<DocumentSummary>("save_document", {
      title,
      sourceName: file.name,
      content,
    });
    dbTitleInput.value = "";
    setStatus(dbStatus, `${t("savedToDatabase")}: ${title}`);
    await loadDocuments();
  } catch (error) {
    setStatus(dbStatus, importErrorMessage(error), true);
  }
});

checkDocBtn.addEventListener("click", () => {
  if (!selectedDocument) {
    return;
  }
  textInput.value = selectedDocument.content;
  currentSourceName = selectedDocument.source_name || selectedDocument.title;
  saveDocBtn.disabled = !selectedDocument.content.trim();
  lastReport = null;
  lastText = "";
  resultPanel.hidden = true;
  showSection("check");
  setStatus(statusLine, `${t("fileLoaded")}: ${selectedDocument.title || t("untitled")}`);
});

deleteDocBtn.addEventListener("click", () => {
  if (selectedDocument) {
    void deleteDocument(selectedDocument.id);
  }
});

function renderChecks() {
  checksList.replaceChildren();
  if (lastChecks.length === 0) {
    const empty = document.createElement("li");
    empty.className = "item-row";
    const main = document.createElement("div");
    main.className = "item-main";
    main.textContent = t("noHistory");
    empty.append(main);
    checksList.append(empty);
    return;
  }
  for (const check of lastChecks) {
    const row = document.createElement("li");
    row.className = "item-row";
    const main = document.createElement("div");
    main.className = "item-main";
    const title = document.createElement("span");
    title.className = "item-title";
    title.textContent = check.source_title || t("untitled");
    const meta = document.createElement("span");
    meta.className = "item-meta";
    meta.textContent = `${formatDate(check.created_at)} · ${check.language} · ${check.word_count} ${t("words")}`;
    main.append(title, meta);
    const actions = document.createElement("div");
    actions.className = "item-actions";
    const score = document.createElement("span");
    score.className = "item-score";
    score.textContent = String(Math.round(check.score));
    const badge = document.createElement("span");
    badge.className = `level-badge level-${check.level}`;
    badge.textContent = levelText(check.level);
    actions.append(
      score,
      badge,
      smallButton(t("open"), () => void openCheck(check.id)),
      smallButton(t("delete"), () => void deleteCheck(check.id)),
    );
    row.append(main, actions);
    checksList.append(row);
  }
}

async function loadChecks() {
  try {
    lastChecks = await invoke<CheckSummary[]>("list_checks", { limit: 100 });
    renderChecks();
  } catch {
    setStatus(historyStatus, t("loadFailed"), true);
  }
}

async function openCheck(id: string) {
  try {
    const record = await invoke<CheckRecord | null>("get_check", { id });
    if (!record) {
      setStatus(historyStatus, t("loadFailed"), true);
      return;
    }
    const report = JSON.parse(record.report_json) as HeuristicReport;
    selectedCheckId = record.id;
    checkDetail.hidden = false;
    histScore.textContent = String(Math.round(record.score));
    histLevel.textContent = levelText(record.level);
    histLevel.className = `level-badge level-${record.level}`;
    histMeta.textContent = [
      formatDate(record.created_at),
      `${t("language")}: ${record.language}`,
      `${t("confidence")}: ${record.confidence.toFixed(2)}`,
      `${record.word_count} ${t("words")}`,
      `${record.sentence_count} ${t("sentences")}`,
    ].join(" · ");
    histFindings.replaceChildren();
    if (report.findings.length === 0) {
      const empty = document.createElement("li");
      empty.className = "finding-item";
      empty.textContent = t("noFindings");
      histFindings.append(empty);
    } else {
      for (const finding of report.findings.slice(0, 8)) {
        histFindings.append(findingElement(finding));
      }
    }
    renderFragments(record.text, report, histFragmentPreview);
    setStatus(historyStatus, "");
  } catch {
    setStatus(historyStatus, t("loadFailed"), true);
  }
}

async function deleteCheck(id: string) {
  try {
    await invoke<boolean>("delete_check", { id });
    if (selectedCheckId === id) {
      selectedCheckId = null;
      checkDetail.hidden = true;
    }
    await loadChecks();
  } catch {
    setStatus(historyStatus, t("deleteFailed"), true);
  }
}

historyRefreshBtn.addEventListener("click", () => void loadChecks());

deleteCheckBtn.addEventListener("click", () => {
  if (selectedCheckId) {
    void deleteCheck(selectedCheckId);
  }
});

applyTheme(storedTheme() ?? systemTheme(), false);
applyLanguage(currentLang, false);
saveDocBtn.disabled = true;
