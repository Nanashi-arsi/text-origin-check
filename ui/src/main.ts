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

interface AppStatus {
  name: string;
  version: string;
  database_ready: boolean;
}

interface AppSettings {
  autosave: boolean;
  highlight: boolean;
  windowSize: number;
  levelMedium: number;
  levelHigh: number;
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
    of100: "of 100",
    verdictLow: "No strong signs of machine-generated text were found.",
    verdictMedium:
      "Some stylistic signs are present. The text may be partly generated or heavily edited.",
    verdictHigh:
      "Strong stylistic signs typical of machine-generated text were found.",
    groupScoresTitle: "Scores by feature group",
    windowsTitle: "Fragments",
    groupRhythm: "Rhythm",
    groupLexical: "Lexical",
    groupTemplates: "Templates",
    groupStructure: "Structure",
    groupPunctuation: "Punctuation",
    tableSignal: "Signal",
    tableGroup: "Group",
    tableValue: "Value",
    tablePoints: "Points",
    tableExplanation: "Explanation",
    sig_sentence_length_cv: "Sentence rhythm",
    sig_short_sentence_ratio: "Short sentences",
    sig_word_length_cv: "Word length variety",
    sig_moving_type_token_ratio: "Vocabulary richness",
    sig_hapax_ratio: "One-off words",
    sig_repeated_trigram_ratio: "Repeated phrases",
    sig_repeated_sentence_start_ratio: "Repeated sentence starts",
    sig_adjacent_sentence_similarity: "Similar neighbors",
    sig_template_phrase_density: "Template phrases",
    sig_connector_density: "Connectors",
    sig_paragraph_length_cv: "Paragraph rhythm",
    sig_question_exclamation_ratio: "Questions and exclamations",
    sig_comma_variation: "Comma rhythm",
    sig_list_line_ratio: "List lines",
    sig_dash_paren_density: "Dashes and parentheses",
    settingsTitle: "Settings",
    settingsSubtitle: "Preferences are stored only on this device.",
    appearanceTitle: "Appearance",
    themeLabel: "Theme",
    themeLight: "Light",
    themeDark: "Dark",
    languageLabel: "Interface language",
    analysisTitle: "Analysis",
    autosaveLabel: "Save checks to history automatically",
    autosaveHint: "When on, every analysis is added to the History screen.",
    highlightLabel: "Highlight flagged fragments",
    highlightHint: "Marks suspicious windows inside the text preview.",
    windowSizeLabel: "Analysis window size",
    windowSizeHint:
      "Longer texts are checked in overlapping fragments of this many words.",
    thresholdsTitle: "Risk level thresholds",
    thresholdsHint:
      "A score at or above the first value is medium risk; at or above the second is high risk.",
    levelMediumLabel: "Medium from",
    levelHighLabel: "High from",
    thresholdsError:
      "Enter two different numbers from 5 to 95; the first must be lower than the second.",
    aboutTitle: "About",
    versionLabel: "Version",
    dbReadyLabel: "Local database",
    dbReadyYes: "Ready",
    dbReadyNo: "Unavailable",
    noWindows: "No fragments.",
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
    of100: "из 100",
    verdictLow: "Явных признаков машинно сгенерированного текста не найдено.",
    verdictMedium:
      "Есть стилистические признаки; текст мог быть частично сгенерирован или сильно отредактирован.",
    verdictHigh:
      "Найдены сильные стилистические признаки, характерные для машинно сгенерированного текста.",
    groupScoresTitle: "Баллы по группам признаков",
    windowsTitle: "Фрагменты",
    groupRhythm: "Ритм",
    groupLexical: "Лексика",
    groupTemplates: "Шаблоны",
    groupStructure: "Структура",
    groupPunctuation: "Пунктуация",
    tableSignal: "Признак",
    tableGroup: "Группа",
    tableValue: "Значение",
    tablePoints: "Балл",
    tableExplanation: "Объяснение",
    sig_sentence_length_cv: "Ритм предложений",
    sig_short_sentence_ratio: "Короткие предложения",
    sig_word_length_cv: "Разнообразие длины слов",
    sig_moving_type_token_ratio: "Богатство словаря",
    sig_hapax_ratio: "Слова один раз",
    sig_repeated_trigram_ratio: "Повторяющиеся фразы",
    sig_repeated_sentence_start_ratio: "Одинаковые начала предложений",
    sig_adjacent_sentence_similarity: "Похожие соседние предложения",
    sig_template_phrase_density: "Шаблонные обороты",
    sig_connector_density: "Слова-связки",
    sig_paragraph_length_cv: "Ритм абзацев",
    sig_question_exclamation_ratio: "Вопросы и восклицания",
    sig_comma_variation: "Ритм запятых",
    sig_list_line_ratio: "Строки списками",
    sig_dash_paren_density: "Тире и скобки",
    settingsTitle: "Настройки",
    settingsSubtitle: "Настройки хранятся только на этом устройстве.",
    appearanceTitle: "Оформление",
    themeLabel: "Тема",
    themeLight: "Светлая",
    themeDark: "Тёмная",
    languageLabel: "Язык интерфейса",
    analysisTitle: "Анализ",
    autosaveLabel: "Автосохранение проверок в историю",
    autosaveHint: "Когда включено, каждая проверка попадает на экран истории.",
    highlightLabel: "Подсвечивать подозрительные фрагменты",
    highlightHint: "Отмечает окна с высоким баллом внутри текста.",
    windowSizeLabel: "Размер окна анализа",
    windowSizeHint:
      "Длинные тексты проверяются перекрывающимися фрагментами по столько слов.",
    thresholdsTitle: "Пороги уровней риска",
    thresholdsHint:
      "Балл не ниже первого значения — средний риск, не ниже второго — высокий.",
    levelMediumLabel: "Средний риск от",
    levelHighLabel: "Высокий риск от",
    thresholdsError:
      "Введите два разных числа от 5 до 95; первое должно быть меньше второго.",
    aboutTitle: "О программе",
    versionLabel: "Версия",
    dbReadyLabel: "Локальная база данных",
    dbReadyYes: "Готова",
    dbReadyNo: "Недоступна",
    noWindows: "Фрагментов нет.",
  },
};

const THEME_STORAGE_KEY = "text-origin-check-theme";
const LANG_STORAGE_KEY = "text-origin-check-lang";
const SETTINGS_STORAGE_KEY = "text-origin-check-settings";

function loadSettings(): AppSettings {
  const fallback: AppSettings = {
    autosave: true,
    highlight: true,
    windowSize: 180,
    levelMedium: 38,
    levelHigh: 62,
  };
  try {
    const raw = storedValue(SETTINGS_STORAGE_KEY);
    if (!raw) {
      return fallback;
    }
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    if (typeof parsed.autosave === "boolean") {
      fallback.autosave = parsed.autosave;
    }
    if (typeof parsed.highlight === "boolean") {
      fallback.highlight = parsed.highlight;
    }
    if (parsed.windowSize !== undefined && [120, 180, 260, 360].includes(parsed.windowSize)) {
      fallback.windowSize = parsed.windowSize;
    }
    if (
      typeof parsed.levelMedium === "number" &&
      parsed.levelMedium >= 5 &&
      parsed.levelMedium <= 95
    ) {
      fallback.levelMedium = Math.round(parsed.levelMedium);
    }
    if (
      typeof parsed.levelHigh === "number" &&
      parsed.levelHigh >= 5 &&
      parsed.levelHigh <= 95
    ) {
      fallback.levelHigh = Math.round(parsed.levelHigh);
    }
    if (fallback.levelMedium >= fallback.levelHigh) {
      fallback.levelMedium = 38;
      fallback.levelHigh = 62;
    }
    return fallback;
  } catch {
    return fallback;
  }
}

let settings: AppSettings = loadSettings();

function saveSettings() {
  storeValue(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
}

function levelOf(score: number): Level {
  if (score >= settings.levelHigh) {
    return "high";
  }
  if (score >= settings.levelMedium) {
    return "medium";
  }
  return "low";
}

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

const setThemeLight = document.querySelector<HTMLButtonElement>("#set-theme-light")!;
const setThemeDark = document.querySelector<HTMLButtonElement>("#set-theme-dark")!;
const setAutosave = document.querySelector<HTMLInputElement>("#set-autosave")!;
const setHighlight = document.querySelector<HTMLInputElement>("#set-highlight")!;
const setWindowSize = document.querySelector<HTMLSelectElement>("#set-window-size")!;
const setLevelMedium = document.querySelector<HTMLInputElement>("#set-level-medium")!;
const setLevelHigh = document.querySelector<HTMLInputElement>("#set-level-high")!;
const setThresholdsError = document.querySelector<HTMLElement>("#set-thresholds-error")!;
const aboutVersion = document.querySelector<HTMLElement>("#about-version")!;
const aboutDb = document.querySelector<HTMLElement>("#about-db")!;
let dbReady: boolean | null = null;

function updateThemeControls() {
  const theme = (document.documentElement.dataset.theme ?? "dark") as Theme;
  themeToggle.setAttribute("aria-pressed", String(theme === "light"));
  themeIcon.textContent = theme === "dark" ? "☀" : "☾";
  themeLabel.textContent = theme === "dark" ? t("toLight") : t("toDark");
  setThemeLight.classList.toggle("is-active", theme === "light");
  setThemeDark.classList.toggle("is-active", theme === "dark");
  setThemeLight.setAttribute("aria-pressed", String(theme === "light"));
  setThemeDark.setAttribute("aria-pressed", String(theme === "dark"));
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

const viewCheck = document.querySelector<HTMLElement>("#view-check")!;
const viewDatabase = document.querySelector<HTMLElement>("#view-database")!;
const viewHistory = document.querySelector<HTMLElement>("#view-history")!;
const viewSettings = document.querySelector<HTMLElement>("#view-settings")!;
const contentArea = document.querySelector<HTMLElement>(".content")!;
const navItems = document.querySelectorAll<HTMLButtonElement>(".nav-item");

const SECTION_ELEMENTS: Record<string, HTMLElement> = {
  check: viewCheck,
  database: viewDatabase,
  history: viewHistory,
  settings: viewSettings,
};

function setActiveNav(section: string) {
  navItems.forEach((item) => {
    item.classList.toggle("is-active", item.dataset.section === section);
  });
}

function showSection(section: string) {
  const target = SECTION_ELEMENTS[section] ?? viewCheck;
  setActiveNav(SECTION_ELEMENTS[section] ? section : "check");
  target.scrollIntoView({ behavior: "smooth", block: "start" });
  if (section === "settings") {
    void loadAppStatus();
  } else if (section === "database") {
    void loadDocuments();
  } else if (section === "history") {
    void loadChecks();
  }
}

const sectionSpy = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) {
        continue;
      }
      for (const [section, element] of Object.entries(SECTION_ELEMENTS)) {
        if (entry.target === element) {
          setActiveNav(section);
        }
      }
    }
  },
  { root: contentArea, rootMargin: "-15% 0px -75% 0px", threshold: 0 },
);
Object.values(SECTION_ELEMENTS).forEach((element) => sectionSpy.observe(element));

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
interface ReportRefs {
  panel: HTMLElement;
  hero: HTMLElement;
  donutValue: SVGCircleElement;
  score: HTMLElement;
  level: HTMLElement;
  verdict: HTMLElement;
  meta: HTMLElement;
  groupBars: HTMLElement;
  findingsWrap: HTMLElement;
  findingsBody: HTMLTableSectionElement;
  findingsEmpty: HTMLElement;
  windowBars: HTMLElement;
  fragmentPreview: HTMLElement;
}

function buildReportRefs(ids: Record<string, string>): ReportRefs {
  const pick = <T extends Element = HTMLElement>(key: string): T =>
    document.querySelector<T>(`#${ids[key]}`)!;
  return {
    panel: pick("panel"),
    hero: pick("hero"),
    donutValue: pick<SVGCircleElement>("donut"),
    score: pick("score"),
    level: pick("level"),
    verdict: pick("verdict"),
    meta: pick("meta"),
    groupBars: pick("groupBars"),
    findingsWrap: pick("findingsWrap"),
    findingsBody: pick<HTMLTableSectionElement>("findingsBody"),
    findingsEmpty: pick("findingsEmpty"),
    windowBars: pick("windowBars"),
    fragmentPreview: pick("fragmentPreview"),
  };
}

const checkRefs = buildReportRefs({
  panel: "result-panel",
  hero: "result-hero",
  donut: "result-donut-value",
  score: "result-score",
  level: "result-level",
  verdict: "result-verdict",
  meta: "result-meta",
  groupBars: "group-bars",
  findingsWrap: "findings-table-wrap",
  findingsBody: "findings-body",
  findingsEmpty: "findings-empty",
  windowBars: "window-bars",
  fragmentPreview: "fragment-preview",
});
const historyRefs = buildReportRefs({
  panel: "check-detail",
  hero: "hist-hero",
  donut: "hist-donut-value",
  score: "hist-score",
  level: "hist-level",
  verdict: "hist-verdict",
  meta: "hist-meta",
  groupBars: "hist-group-bars",
  findingsWrap: "hist-findings-table-wrap",
  findingsBody: "hist-findings-body",
  findingsEmpty: "hist-findings-empty",
  windowBars: "hist-window-bars",
  fragmentPreview: "hist-fragment-preview",
});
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
  syncSettingsControls();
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

function signalLabel(signal: string): string {
  const key = `sig_${signal}`;
  return STRINGS[currentLang][key] ?? STRINGS.en[key] ?? signal.replace(/_/g, " ");
}

const GROUP_LABEL_KEYS: Record<string, string> = {
  rhythm: "groupRhythm",
  lexical: "groupLexical",
  templates: "groupTemplates",
  structure: "groupStructure",
  punctuation: "groupPunctuation",
};

function groupLabel(group: string): string {
  const key = GROUP_LABEL_KEYS[group];
  return key ? t(key) : group;
}

function formatValue(value: number): string {
  if (!Number.isFinite(value)) {
    return "–";
  }
  const abs = Math.abs(value);
  if (abs >= 100) {
    return value.toFixed(0);
  }
  if (abs >= 10) {
    return value.toFixed(1);
  }
  if (abs >= 1) {
    return value.toFixed(2);
  }
  return value.toFixed(3);
}

function sliceByBytes(text: string, startByte: number, endByte: number): string {
  const map = byteOffsetMap(text);
  const start = map.get(startByte) ?? text.length;
  const end = map.get(endByte) ?? text.length;
  return text.slice(start, end);
}

function findingElement(finding: HeuristicFinding): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "finding-item";
  const head = document.createElement("div");
  head.className = "finding-head";
  const name = document.createElement("span");
  name.textContent = signalLabel(finding.signal);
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

const DONUT_CIRCUMFERENCE = 2 * Math.PI * 52;

const GROUP_DEFS: { key: string; labelKey: string; cap: number }[] = [
  { key: "rhythm", labelKey: "groupRhythm", cap: 30 },
  { key: "lexical", labelKey: "groupLexical", cap: 25 },
  { key: "templates", labelKey: "groupTemplates", cap: 20 },
  { key: "structure", labelKey: "groupStructure", cap: 10 },
  { key: "punctuation", labelKey: "groupPunctuation", cap: 15 },
];

function barFillClass(ratio: number): string {
  if (ratio >= 0.66) {
    return "fill-high";
  }
  if (ratio >= 0.4) {
    return "fill-medium";
  }
  return "fill-low";
}

function renderReportInto(
  refs: ReportRefs,
  report: HeuristicReport,
  text: string,
  metaExtra: string[],
) {
  refs.panel.hidden = false;
  const level = levelOf(report.score);
  refs.hero.className = `report-hero level-${level}`;
  refs.score.textContent = String(Math.round(report.score));
  const frac = Math.max(0, Math.min(1, report.score / 100));
  refs.donutValue.style.strokeDasharray = `${(DONUT_CIRCUMFERENCE * frac).toFixed(1)} ${DONUT_CIRCUMFERENCE.toFixed(1)}`;
  refs.level.textContent = levelText(level);
  refs.level.className = `level-badge level-${level}`;
  refs.verdict.textContent = t(
    level === "high"
      ? "verdictHigh"
      : level === "medium"
        ? "verdictMedium"
        : "verdictLow",
  );
  refs.meta.textContent = [
    ...metaExtra,
    `${t("language")}: ${report.language}`,
    `${t("confidence")}: ${Math.round(report.confidence * 100)}%`,
    `${report.word_count} ${t("words")}`,
    `${report.sentence_count} ${t("sentences")}`,
    `${report.paragraph_count} ${t("paragraphs")}`,
  ].join(" · ");

  refs.groupBars.replaceChildren();
  for (const group of GROUP_DEFS) {
    const sum = report.findings
      .filter((finding) => finding.group === group.key)
      .reduce((total, finding) => total + finding.score, 0);
    const ratio = group.cap > 0 ? sum / group.cap : 0;
    const row = document.createElement("div");
    row.className = "bar-row";
    const label = document.createElement("span");
    label.textContent = t(group.labelKey);
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = `bar-fill ${barFillClass(ratio)}`;
    fill.style.width = `${Math.min(100, ratio * 100).toFixed(1)}%`;
    track.append(fill);
    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = `${sum.toFixed(1)} / ${group.cap}`;
    row.append(label, track, value);
    refs.groupBars.append(row);
  }

  refs.findingsBody.replaceChildren();
  const hasFindings = report.findings.length > 0;
  refs.findingsWrap.hidden = !hasFindings;
  refs.findingsEmpty.hidden = hasFindings;
  refs.findingsEmpty.textContent = t("noFindings");
  for (const finding of report.findings) {
    const row = document.createElement("tr");
    const signalCell = document.createElement("td");
    signalCell.textContent = signalLabel(finding.signal);
    const groupCell = document.createElement("td");
    groupCell.textContent = groupLabel(finding.group);
    const valueCell = document.createElement("td");
    valueCell.className = "num";
    valueCell.textContent = formatValue(finding.value);
    const pointsCell = document.createElement("td");
    pointsCell.className = "num";
    pointsCell.textContent = `+${finding.score.toFixed(1)}`;
    const detailCell = document.createElement("td");
    detailCell.textContent = finding.detail;
    row.append(signalCell, groupCell, valueCell, pointsCell, detailCell);
    refs.findingsBody.append(row);
  }

  refs.windowBars.replaceChildren();
  if (report.windows.length === 0) {
    const empty = document.createElement("p");
    empty.className = "finding-detail";
    empty.textContent = t("noWindows");
    refs.windowBars.append(empty);
  }
  for (const window of report.windows) {
    const block = document.createElement("div");
    block.className = "window-block";
    const windowLevel = levelOf(window.score);
    const row = document.createElement("div");
    row.className = "bar-row";
    const label = document.createElement("span");
    label.textContent = `${t("windowLabel")} ${window.start_word}–${window.end_word}`;
    const track = document.createElement("div");
    track.className = "bar-track";
    const fill = document.createElement("div");
    fill.className = `bar-fill ${barFillClass(window.score / 100)}`;
    fill.style.width = `${Math.max(0, Math.min(100, window.score)).toFixed(1)}%`;
    track.append(fill);
    const value = document.createElement("span");
    value.className = "bar-value";
    value.textContent = String(Math.round(window.score));
    value.setAttribute("title", levelText(windowLevel));
    row.append(label, track, value);
    const snippet = document.createElement("p");
    snippet.className = "window-snippet";
    const rawSnippet = sliceByBytes(text, window.start_offset, window.end_offset)
      .replace(/\s+/g, " ")
      .trim();
    snippet.textContent =
      rawSnippet.length > 140 ? `${rawSnippet.slice(0, 140)}…` : rawSnippet;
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
    block.append(row, snippet, details);
    refs.windowBars.append(block);
  }

  if (settings.highlight) {
    renderFragments(text, report, refs.fragmentPreview);
  } else {
    refs.fragmentPreview.textContent = text;
  }
}

function renderResult(report: HeuristicReport, text: string) {
  renderReportInto(checkRefs, report, text, []);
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
    const report = await invoke<HeuristicReport>("analyze_text", {
      text,
      windowSize: settings.windowSize,
    });
    lastReport = report;
    lastText = text;
    renderResult(report, text);
    const doneMessage = `${t("done")} ${report.word_count} ${t("words")}, ${report.sentence_count} ${t("sentences")}.`;
    if (!settings.autosave) {
      setStatus(statusLine, doneMessage);
    } else {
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
  checkRefs.panel.hidden = true;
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
    checkRefs.panel.hidden = true;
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
  checkRefs.panel.hidden = true;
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
    const badgeLevel = levelOf(check.score);
    badge.className = `level-badge level-${badgeLevel}`;
    badge.textContent = levelText(badgeLevel);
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
    renderReportInto(historyRefs, report, record.text, [
      formatDate(record.created_at),
    ]);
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

function syncSettingsControls() {
  setAutosave.checked = settings.autosave;
  setHighlight.checked = settings.highlight;
  setWindowSize.value = String(settings.windowSize);
  if (document.activeElement !== setLevelMedium) {
    setLevelMedium.value = String(settings.levelMedium);
  }
  if (document.activeElement !== setLevelHigh) {
    setLevelHigh.value = String(settings.levelHigh);
  }
  aboutDb.textContent =
    dbReady === null ? "—" : dbReady ? t("dbReadyYes") : t("dbReadyNo");
}

async function loadAppStatus() {
  try {
    const status = await invoke<AppStatus>("app_status");
    aboutVersion.textContent = status.version;
    dbReady = status.database_ready;
  } catch {
    aboutVersion.textContent = "—";
    dbReady = false;
  }
  syncSettingsControls();
}

setThemeLight.addEventListener("click", () => applyTheme("light", true));
setThemeDark.addEventListener("click", () => applyTheme("dark", true));

setAutosave.addEventListener("change", () => {
  settings.autosave = setAutosave.checked;
  saveSettings();
});

setHighlight.addEventListener("change", () => {
  settings.highlight = setHighlight.checked;
  saveSettings();
  if (lastReport) {
    renderResult(lastReport, lastText);
  }
});

setWindowSize.addEventListener("change", () => {
  const value = Number(setWindowSize.value);
  if ([120, 180, 260, 360].includes(value)) {
    settings.windowSize = value;
    saveSettings();
  }
});

function onThresholdsChange() {
  const medium = Number(setLevelMedium.value);
  const high = Number(setLevelHigh.value);
  const valid =
    Number.isInteger(medium) &&
    Number.isInteger(high) &&
    medium >= 5 &&
    medium <= 95 &&
    high >= 5 &&
    high <= 95 &&
    medium < high;
  if (!valid) {
    setThresholdsError.hidden = false;
    setLevelMedium.value = String(settings.levelMedium);
    setLevelHigh.value = String(settings.levelHigh);
    return;
  }
  setThresholdsError.hidden = true;
  settings.levelMedium = medium;
  settings.levelHigh = high;
  saveSettings();
  if (lastReport) {
    renderResult(lastReport, lastText);
  }
}

setLevelMedium.addEventListener("change", onThresholdsChange);
setLevelHigh.addEventListener("change", onThresholdsChange);

syncSettingsControls();

applyTheme(storedTheme() ?? systemTheme(), false);
applyLanguage(currentLang, false);
saveDocBtn.disabled = true;
