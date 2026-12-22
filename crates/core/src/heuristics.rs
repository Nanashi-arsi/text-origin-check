use std::collections::{HashMap, HashSet};

use serde::{Deserialize, Serialize};

use crate::preprocessing::{
    detect_language, split_paragraphs, split_sentences, word_texts, Paragraph, Sentence,
    TextLanguage,
};
use crate::types::HeuristicFinding;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum RiskLevel {
    Low,
    Medium,
    High,
}

impl RiskLevel {
    pub fn as_str(&self) -> &'static str {
        match self {
            RiskLevel::Low => "low",
            RiskLevel::Medium => "medium",
            RiskLevel::High => "high",
        }
    }

    pub fn from_score(score: f64) -> Self {
        if score >= 62.0 {
            RiskLevel::High
        } else if score >= 38.0 {
            RiskLevel::Medium
        } else {
            RiskLevel::Low
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
enum FeatureGroup {
    Rhythm,
    Lexical,
    Templates,
    Structure,
    Punctuation,
}

impl FeatureGroup {
    fn cap(self) -> f64 {
        match self {
            FeatureGroup::Rhythm => 30.0,
            FeatureGroup::Lexical => 25.0,
            FeatureGroup::Templates => 20.0,
            FeatureGroup::Structure => 10.0,
            FeatureGroup::Punctuation => 15.0,
        }
    }

    fn as_str(self) -> &'static str {
        match self {
            FeatureGroup::Rhythm => "rhythm",
            FeatureGroup::Lexical => "lexical",
            FeatureGroup::Templates => "templates",
            FeatureGroup::Structure => "structure",
            FeatureGroup::Punctuation => "punctuation",
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct WindowReport {
    pub start_offset: usize,
    pub end_offset: usize,
    pub start_word: usize,
    pub end_word: usize,
    pub score: f64,
    pub level: RiskLevel,
    pub findings: Vec<HeuristicFinding>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct HeuristicReport {
    pub language: String,
    pub score: f64,
    pub level: RiskLevel,
    pub confidence: f64,
    pub word_count: usize,
    pub sentence_count: usize,
    pub paragraph_count: usize,
    pub findings: Vec<HeuristicFinding>,
    pub windows: Vec<WindowReport>,
}

struct RawFeature {
    signal: &'static str,
    group: FeatureGroup,
    value: f64,
    suspicious: f64,
    weight: f64,
    detail: String,
}

pub fn analyze(text: &str) -> HeuristicReport {
    analyze_with_window(text, 180)
}

pub fn analyze_with_window(text: &str, window_words: usize) -> HeuristicReport {
    let language = detect_language(text);
    if text.trim().is_empty() {
        return HeuristicReport {
            language: language.as_str().to_owned(),
            score: 0.0,
            level: RiskLevel::Low,
            confidence: 0.0,
            word_count: 0,
            sentence_count: 0,
            paragraph_count: 0,
            findings: Vec::new(),
            windows: Vec::new(),
        };
    }
    let sentences = split_sentences(text);
    let paragraphs = split_paragraphs(text);
    let sentence_word_counts: Vec<usize> = sentences
        .iter()
        .map(|sentence| word_texts(&sentence.text).len())
        .collect();
    let word_count: usize = sentence_word_counts.iter().sum();
    let (_doc_score, doc_findings) = compute_scope(text, &sentences, &paragraphs, language);
    let ranges = window_ranges(&sentence_word_counts, window_words);
    let mut windows = Vec::new();
    let mut window_scores = Vec::new();
    for (start_idx, end_idx) in ranges {
        let start_word = sentence_word_counts[..start_idx].iter().sum::<usize>();
        let end_word = start_word + sentence_word_counts[start_idx..end_idx].iter().sum::<usize>();
        let slice = &sentences[start_idx..end_idx];
        let first_start = slice.first().map(|s| s.start).unwrap_or(0);
        let last_end = slice.last().map(|s| s.end).unwrap_or(text.len());
        let overlap: Vec<Paragraph> = paragraphs
            .iter()
            .filter(|p| p.start < last_end && p.end > first_start)
            .cloned()
            .collect();
        let (score, findings) = compute_scope(text, slice, &overlap, language);
        window_scores.push(score);
        windows.push(WindowReport {
            start_offset: first_start,
            end_offset: last_end,
            start_word,
            end_word,
            level: RiskLevel::from_score(score),
            score,
            findings,
        });
    }
    let score = combined_score(&window_scores);
    HeuristicReport {
        language: language.as_str().to_owned(),
        score,
        level: RiskLevel::from_score(score),
        confidence: confidence_for(word_count, sentences.len()),
        word_count,
        sentence_count: sentences.len(),
        paragraph_count: paragraphs.len(),
        findings: doc_findings,
        windows,
    }
}

pub fn findings(text: &str) -> Vec<HeuristicFinding> {
    analyze(text).findings
}

fn combined_score(window_scores: &[f64]) -> f64 {
    if window_scores.is_empty() {
        return 0.0;
    }
    if window_scores.len() == 1 {
        return window_scores[0].clamp(0.0, 100.0);
    }
    let mean = window_scores.iter().sum::<f64>() / window_scores.len() as f64;
    let max = window_scores.iter().cloned().fold(0.0f64, f64::max);
    (0.65 * mean + 0.35 * max).clamp(0.0, 100.0)
}

fn confidence_for(word_count: usize, sentence_count: usize) -> f64 {
    let mut confidence: f64 = if word_count < 80 {
        0.15
    } else if word_count < 180 {
        0.35
    } else if word_count < 350 {
        0.55
    } else if word_count < 700 {
        0.75
    } else {
        0.9
    };
    if sentence_count < 5 {
        confidence = confidence.min(0.3);
    }
    confidence
}

fn window_ranges(sentence_word_counts: &[usize], window_words: usize) -> Vec<(usize, usize)> {
    let total: usize = sentence_word_counts.iter().sum();
    let count = sentence_word_counts.len();
    if count == 0 {
        return Vec::new();
    }
    if total <= window_words + 40 {
        return vec![(0, count)];
    }
    let mut ranges = Vec::new();
    let mut start = 0usize;
    while start < count {
        let mut end = start;
        let mut words = 0usize;
        while end < count && words < window_words {
            words += sentence_word_counts[end];
            end += 1;
        }
        if end == start {
            end = start + 1;
        }
        ranges.push((start, end));
        if end >= count {
            break;
        }
        start += ((end - start) / 2).max(1);
    }
    ranges
}

fn compute_scope(
    text: &str,
    sentences: &[Sentence],
    paragraphs: &[Paragraph],
    language: TextLanguage,
) -> (f64, Vec<HeuristicFinding>) {
    if sentences.is_empty() {
        return (0.0, Vec::new());
    }
    let slice_start = sentences.first().unwrap().start;
    let slice_end = sentences.last().unwrap().end;
    let slice = &text[slice_start..slice_end];
    let sentence_words: Vec<Vec<String>> = sentences
        .iter()
        .map(|sentence| word_texts(&sentence.text))
        .collect();
    let words: Vec<String> = sentence_words.iter().flatten().cloned().collect();
    let sentence_lengths: Vec<f64> = sentence_words.iter().map(|w| w.len() as f64).collect();
    let mut features: Vec<RawFeature> = Vec::new();

    if sentences.len() >= 4 {
        if let Some(cv) = coefficient_of_variation(&sentence_lengths) {
            features.push(RawFeature {
                signal: "sentence_length_cv",
                group: FeatureGroup::Rhythm,
                value: cv,
                suspicious: low_suspicious(cv, 0.65, 0.25),
                weight: 3.0,
                detail: format!(
                    "Длина предложений почти одинакова (вариация {:.2}); живой текст обычно сильно варьируется от коротких фраз к длинным.",
                    cv
                ),
            });
        }
        let short_ratio = sentence_lengths
            .iter()
            .filter(|length| **length <= 6.0)
            .count() as f64
            / sentences.len() as f64;
        features.push(RawFeature {
            signal: "short_sentence_ratio",
            group: FeatureGroup::Rhythm,
            value: short_ratio,
            suspicious: low_suspicious(short_ratio, 0.22, 0.02),
            weight: 1.5,
            detail: format!(
                "Очень короткие предложения встречаются редко (доля {:.0}%); у человека короткие вставки разбавляют ритм.",
                short_ratio * 100.0
            ),
        });
    }
    if words.len() >= 30 {
        let word_lengths: Vec<f64> = words.iter().map(|w| w.chars().count() as f64).collect();
        if let Some(cv) = coefficient_of_variation(&word_lengths) {
            features.push(RawFeature {
                signal: "word_length_cv",
                group: FeatureGroup::Rhythm,
                value: cv,
                suspicious: low_suspicious(cv, 0.38, 0.20),
                weight: 1.0,
                detail: format!(
                    "Длина слов однообразна заметно сильнее обычной (вариация {:.2}).",
                    cv
                ),
            });
        }
        let mattr = moving_ttr(&words, 50);
        features.push(RawFeature {
            signal: "moving_type_token_ratio",
            group: FeatureGroup::Lexical,
            value: mattr,
            suspicious: low_suspicious(mattr, 0.72, 0.46),
            weight: 3.0,
            detail: format!(
                "Словарь в скользящих фрагментах беден (доля разных слов {:.2}); одни и те же слова повторяются заметно чаще обычного.",
                mattr
            ),
        });
        let hapax_ratio = hapax_ratio(&words);
        features.push(RawFeature {
            signal: "hapax_ratio",
            group: FeatureGroup::Lexical,
            value: hapax_ratio,
            suspicious: low_suspicious(hapax_ratio, 0.45, 0.20),
            weight: 1.5,
            detail: format!(
                "Мало слов, встречающихся один раз (доля {:.0}% от словаря); текст словно ходит по кругу по одному набору слов.",
                hapax_ratio * 100.0
            ),
        });
        let trigram_ratio = repeated_ngram_ratio(&words, 3);
        features.push(RawFeature {
            signal: "repeated_trigram_ratio",
            group: FeatureGroup::Lexical,
            value: trigram_ratio,
            suspicious: high_suspicious(trigram_ratio, 0.03, 0.15),
            weight: 2.0,
            detail: format!(
                "Повторяются целые трёхсловные обороты (доля повторов {:.0}%).",
                trigram_ratio * 100.0
            ),
        });
    }
    if sentences.len() >= 5 {
        let starts: Vec<String> = sentence_words
            .iter()
            .filter_map(|w| w.first().cloned())
            .collect();
        if !starts.is_empty() {
            let counts = word_counts(&starts);
            let repeated = starts
                .iter()
                .filter(|w| counts.get(w.as_str()).copied().unwrap_or(0) > 1)
                .count() as f64;
            let ratio = repeated / starts.len() as f64;
            features.push(RawFeature {
                signal: "repeated_sentence_start_ratio",
                group: FeatureGroup::Lexical,
                value: ratio,
                suspicious: high_suspicious(ratio, 0.12, 0.40),
                weight: 1.0,
                detail: format!(
                    "Много предложений начинается с одного и того же слова (доля {:.0}%).",
                    ratio * 100.0
                ),
            });
        }
    }
    if sentences.len() >= 3 {
        let similarity = adjacent_similarity(&sentence_words);
        features.push(RawFeature {
            signal: "adjacent_sentence_similarity",
            group: FeatureGroup::Lexical,
            value: similarity,
            suspicious: high_suspicious(similarity, 0.10, 0.32),
            weight: 1.5,
            detail: format!(
                "Соседние предложения очень похожи по составу слов (средняя похожесть {:.2}); теме как будто не дают отклониться.",
                similarity
            ),
        });
    }
    if words.len() >= 20 {
        let (phrase_hits, connector_hits) = template_counts(&words, language);
        let phrase_density = phrase_hits as f64 * 1000.0 / words.len() as f64;
        features.push(RawFeature {
            signal: "template_phrase_density",
            group: FeatureGroup::Templates,
            value: phrase_density,
            suspicious: high_suspicious(phrase_density, 2.0, 14.0),
            weight: 3.0,
            detail: format!(
                "Много шаблонных оборотов ({:.1} на 1000 слов): фразы-клише и готовые связки встречаются чаще, чем обычно у автора.",
                phrase_density
            ),
        });
        let connector_density = connector_hits as f64 * 100.0 / words.len() as f64;
        features.push(RawFeature {
            signal: "connector_density",
            group: FeatureGroup::Templates,
            value: connector_density,
            suspicious: high_suspicious(connector_density, 1.2, 4.5),
            weight: 1.5,
            detail: format!(
                "Плотность слов-связок повышена ({:.1} на 100 слов): текст будто собран по шаблону «тезис — однако — следовательно».",
                connector_density
            ),
        });
    }
    if paragraphs.len() >= 3 {
        let lengths: Vec<f64> = paragraphs
            .iter()
            .map(|p| word_texts(&p.text).len() as f64)
            .collect();
        if let Some(cv) = coefficient_of_variation(&lengths) {
            features.push(RawFeature {
                signal: "paragraph_length_cv",
                group: FeatureGroup::Structure,
                value: cv,
                suspicious: low_suspicious(cv, 0.70, 0.25),
                weight: 3.0,
                detail: format!(
                    "Абзацы подозрительно ровные по длине (вариация {:.2}).",
                    cv
                ),
            });
        }
    }
    if sentences.len() >= 4 {
        let question_ratio = sentences
            .iter()
            .filter(|s| {
                s.text
                    .trim_end_matches(|c| matches!(c, '"' | '\'' | ')' | ']' | '\u{00BB}'))
                    .ends_with(|c| c == '?' || c == '!')
            })
            .count() as f64
            / sentences.len() as f64;
        features.push(RawFeature {
            signal: "question_exclamation_ratio",
            group: FeatureGroup::Structure,
            value: question_ratio,
            suspicious: low_suspicious(question_ratio, 0.05, 0.0),
            weight: 1.0,
            detail: "Нет вопросов и восклицаний: автор ни разу не меняет интонацию и не обращается к читателю.".to_owned(),
        });
        let commas: Vec<f64> = sentences
            .iter()
            .map(|s| s.text.matches(',').count() as f64)
            .collect();
        if commas.iter().sum::<f64>() >= 3.0 {
            if let Some(cv) = coefficient_of_variation(&commas) {
                features.push(RawFeature {
                    signal: "comma_variation",
                    group: FeatureGroup::Punctuation,
                    value: cv,
                    suspicious: low_suspicious(cv, 0.85, 0.35),
                    weight: 2.0,
                    detail: format!(
                        "Запятые распределены слишком равномерно по предложениям (вариация {:.2}).",
                        cv
                    ),
                });
            }
        }
    }
    if words.len() >= 30 {
        let lines: Vec<&str> = slice.lines().filter(|line| !line.trim().is_empty()).collect();
        if lines.len() >= 4 {
            let list_lines = lines.iter().filter(|line| is_list_line(line)).count() as f64;
            let ratio = list_lines / lines.len() as f64;
            features.push(RawFeature {
                signal: "list_line_ratio",
                group: FeatureGroup::Structure,
                value: ratio,
                suspicious: high_suspicious(ratio, 0.10, 0.45),
                weight: 1.0,
                detail: format!(
                    "Много строк оформлено списками (доля {:.0}%).",
                    ratio * 100.0
                ),
            });
        }
        let marks = slice
            .chars()
            .filter(|c| matches!(c, '\u{2014}' | '\u{2013}' | '(' | ')' | '\u{00AB}' | '\u{00BB}'))
            .count() as f64;
        let density = marks * 1000.0 / words.len() as f64;
        let good = if language == TextLanguage::English {
            7.0
        } else {
            12.0
        };
        features.push(RawFeature {
            signal: "dash_paren_density",
            group: FeatureGroup::Punctuation,
            value: density,
            suspicious: low_suspicious(density, good, 0.5),
            weight: 1.5,
            detail: format!(
                "Почти нет тире и скобочных вставок ({:.1} на 1000 слов) — у живого автора они хоть иногда появляются.",
                density
            ),
        });
    }

    let groups = [
        FeatureGroup::Rhythm,
        FeatureGroup::Lexical,
        FeatureGroup::Templates,
        FeatureGroup::Structure,
        FeatureGroup::Punctuation,
    ];
    let mut denominators: HashMap<&str, f64> = HashMap::new();
    for group in groups {
        let total: f64 = features
            .iter()
            .filter(|f| f.group == group)
            .map(|f| f.weight)
            .sum();
        denominators.insert(group.as_str(), total);
    }
    let mut score = 0.0;
    for group in groups {
        let denominator = denominators[group.as_str()];
        if denominator > 0.0 {
            let weighted: f64 = features
                .iter()
                .filter(|f| f.group == group)
                .map(|f| f.weight * f.suspicious)
                .sum();
            score += group.cap() * weighted / denominator;
        }
    }
    let mut findings: Vec<HeuristicFinding> = features
        .iter()
        .filter(|f| f.suspicious >= 0.35)
        .map(|f| {
            let denominator = denominators[f.group.as_str()];
            let contribution = if denominator > 0.0 {
                f.group.cap() * f.weight * f.suspicious / denominator
            } else {
                0.0
            };
            HeuristicFinding {
                signal: f.signal.to_owned(),
                group: f.group.as_str().to_owned(),
                score: contribution,
                value: f.value,
                detail: f.detail.clone(),
            }
        })
        .collect();
    findings.sort_by(|a, b| b.score.partial_cmp(&a.score).unwrap_or(std::cmp::Ordering::Equal));
    (score.clamp(0.0, 100.0), findings)
}

fn is_list_line(line: &str) -> bool {
    let trimmed = line.trim_start();
    if matches!(
        trimmed.chars().next(),
        Some('-' | '\u{2022}' | '\u{2013}' | '*')
    ) {
        return true;
    }
    let mut chars = trimmed.chars();
    matches!(chars.next(), Some(c) if c.is_ascii_digit())
        && matches!(chars.next(), Some('.' | ')'))
}

fn coefficient_of_variation(values: &[f64]) -> Option<f64> {
    if values.len() < 2 {
        return None;
    }
    let mean = values.iter().sum::<f64>() / values.len() as f64;
    if mean <= 0.0 {
        return None;
    }
    let variance: f64 = values.iter().map(|v| (v - mean).powi(2)).sum::<f64>() / values.len() as f64;
    Some(variance.sqrt() / mean)
}

fn low_suspicious(value: f64, good: f64, bad: f64) -> f64 {
    if good <= bad {
        return 0.0;
    }
    ((good - value) / (good - bad)).clamp(0.0, 1.0)
}

fn high_suspicious(value: f64, good: f64, bad: f64) -> f64 {
    if bad <= good {
        return 0.0;
    }
    ((value - good) / (bad - good)).clamp(0.0, 1.0)
}

fn moving_ttr(words: &[String], window: usize) -> f64 {
    if words.is_empty() {
        return 0.0;
    }
    if words.len() <= window {
        return unique_ratio(words);
    }
    let step = (window / 5).max(1);
    let mut sum = 0.0;
    let mut count = 0usize;
    for chunk in words.windows(window).step_by(step) {
        sum += unique_ratio(chunk);
        count += 1;
    }
    if count == 0 {
        unique_ratio(words)
    } else {
        sum / count as f64
    }
}

fn unique_ratio(words: &[String]) -> f64 {
    if words.is_empty() {
        return 0.0;
    }
    let unique: HashSet<&str> = words.iter().map(|w| w.as_str()).collect();
    unique.len() as f64 / words.len() as f64
}

fn hapax_ratio(words: &[String]) -> f64 {
    if words.is_empty() {
        return 0.0;
    }
    let counts = word_counts(words);
    let once = counts.values().filter(|count| **count == 1).count();
    once as f64 / counts.len() as f64
}

fn word_counts(words: &[String]) -> HashMap<String, usize> {
    let mut counts: HashMap<String, usize> = HashMap::new();
    for word in words {
        *counts.entry(word.clone()).or_insert(0) += 1;
    }
    counts
}

fn repeated_ngram_ratio(words: &[String], size: usize) -> f64 {
    if words.len() < size {
        return 0.0;
    }
    let mut counts: HashMap<Vec<String>, usize> = HashMap::new();
    for ngram in words.windows(size) {
        *counts.entry(ngram.to_vec()).or_insert(0) += 1;
    }
    let repeated = counts.values().filter(|count| **count > 1).sum::<usize>() as f64;
    let total = words.len() - size + 1;
    repeated / total as f64
}

fn adjacent_similarity(sentence_words: &[Vec<String>]) -> f64 {
    if sentence_words.len() < 2 {
        return 0.0;
    }
    let sets: Vec<HashSet<&str>> = sentence_words
        .iter()
        .map(|words| words.iter().map(|w| w.as_str()).collect())
        .collect();
    let mut sum = 0.0;
    let mut count = 0usize;
    for pair in sets.windows(2) {
        let (left, right) = (&pair[0], &pair[1]);
        if left.is_empty() || right.is_empty() {
            continue;
        }
        let intersection = left.intersection(right).count() as f64;
        let union = left.union(right).count() as f64;
        if union > 0.0 {
            sum += intersection / union;
            count += 1;
        }
    }
    if count == 0 {
        0.0
    } else {
        sum / count as f64
    }
}

const RU_PHRASES: &[&str] = &[
    "в современном мире",
    "следует отметить",
    "стоит отметить",
    "стоит подчеркнуть",
    "важно подчеркнуть",
    "необходимо отметить",
    "таким образом",
    "подводя итог",
    "подводя итоги",
    "в заключение",
    "играет важную роль",
    "играет ключевую роль",
    "на сегодняшний день",
    "в первую очередь следует",
    "не только",
    "но и",
    "прежде всего",
    "следует также отметить",
    "нельзя не отметить",
    "всё вышесказанное",
    "вышесказанное позволяет",
    "позволяет сделать вывод",
    "можно сделать вывод",
    "всё это свидетельствует",
];

const RU_CONNECTOR_PHRASES: &[&str] = &[
    "кроме того",
    "с другой стороны",
    "в то же время",
    "во-первых",
    "во-вторых",
    "в-третьих",
    "тем не менее",
    "в связи с этим",
    "на основе вышесказанного",
];

const RU_CONNECTORS: &[&str] = &[
    "однако",
    "следовательно",
    "наконец",
    "итак",
    "причём",
    "притом",
    "также",
];

const EN_PHRASES: &[&str] = &[
    "in today's world",
    "in the modern world",
    "it is important to note",
    "it is worth noting",
    "it should be noted",
    "plays an important role",
    "plays a crucial role",
    "in conclusion",
    "to sum up",
    "in summary",
    "first and foremost",
    "in other words",
    "when it comes to",
    "as mentioned above",
    "it is worth mentioning",
    "this leads to the conclusion",
];

const EN_CONNECTOR_PHRASES: &[&str] = &[
    "on the other hand",
    "in addition",
    "as a result",
    "in contrast",
    "for example",
];

const EN_CONNECTORS: &[&str] = &[
    "however",
    "furthermore",
    "moreover",
    "nevertheless",
    "consequently",
    "finally",
    "thus",
    "hence",
    "therefore",
    "additionally",
];

fn count_phrase_hits(words: &[String], phrases: &[&str]) -> usize {
    let mut hits = 0usize;
    for phrase in phrases {
        let phrase_words = word_texts(phrase);
        if phrase_words.is_empty() || phrase_words.len() > words.len() {
            continue;
        }
        hits += words
            .windows(phrase_words.len())
            .filter(|window| *window == phrase_words.as_slice())
            .count();
    }
    hits
}

fn template_counts(words: &[String], language: TextLanguage) -> (usize, usize) {
    let mut phrase_hits = 0usize;
    let mut connector_hits = 0usize;
    let mut add = |phrases: &[&str], connector_phrases: &[&str], connectors: &[&str]| {
        phrase_hits += count_phrase_hits(words, phrases);
        connector_hits += count_phrase_hits(words, connector_phrases);
        connector_hits += words
            .iter()
            .filter(|word| connectors.contains(&word.as_str()))
            .count();
    };
    match language {
        TextLanguage::Russian => add(RU_PHRASES, RU_CONNECTOR_PHRASES, RU_CONNECTORS),
        TextLanguage::English => add(EN_PHRASES, EN_CONNECTOR_PHRASES, EN_CONNECTORS),
        TextLanguage::Unknown => {
            add(RU_PHRASES, RU_CONNECTOR_PHRASES, RU_CONNECTORS);
            add(EN_PHRASES, EN_CONNECTOR_PHRASES, EN_CONNECTORS);
        }
    }
    (phrase_hits, connector_hits)
}

#[cfg(test)]
mod tests {
    use super::*;

    const UNIFORM_RU: &str = "\
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня.\n\n\
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня.\n\n\
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня. \
Следует отметить, что развитие данного направления имеет важное значение для современной практики и требует отдельного подробного рассмотрения сегодня.";

    const VARIED_RU: &str = "\
Короткая фраза. А теперь длинное предложение, которое тянется через несколько деталей о старом доме у реки, где пахло дождём, дымом и мокрой древесиной, а на крыльце сидел рыжий кот и внимательно смотрел на прохожих.\n\n\
— Ты видел его когда-нибудь? — спросил дед.\n\n\
Мария рассмеялась (сама не зная почему) и достала из кармана смятый билет. Билет был старый, почти рассыпался в руках, и цифры на нём давно выцвели, однако она берегла его целых двенадцать лет, потому что с этим билетом связана целая история — та самая поездка, о которой в семье до сих пор рассказывают за столом.\n\n\
Что было потом? Потом начался дождь. Сначала редкий и ленивый, потом такой сильный, что мы побежали под навес рынка, где торговка тётя Зина угостила всех горячим чаем из термоса и принялась ворчать на погоду, на цены и на мэра подряд.\n\n\
Иногда мне кажется, что самые важные вещи в жизни происходят случайно: опоздал на минуту — встретил человека; свернул не туда — нашёл улочку, которой нет ни на одной карте города!\n\n\
К вечеру усталость взяла своё. Мы вернулись домой промокшие, голодные и неожиданно счастливые, хотя ничего особенного в тот день так и не произошло — разве что дождь, чай, рыжий кот и билет, который всё-таки не растворился в моих пальцах.";

    #[test]
    fn uniform_template_text_scores_higher_than_varied_human_text() {
        let uniform = analyze(UNIFORM_RU);
        let varied = analyze(VARIED_RU);
        assert_eq!(uniform.language, "ru");
        assert!(uniform.score > varied.score + 25.0, "uniform {} vs varied {}", uniform.score, varied.score);
        assert_ne!(uniform.level, RiskLevel::Low);
        assert!(uniform.findings.iter().any(|f| f.signal == "template_phrase_density"));
        assert!(uniform.findings.iter().any(|f| f.signal == "sentence_length_cv"));
    }

    #[test]
    fn english_template_text_is_detected_as_english() {
        let text = "It is important to note that this topic plays an important role in modern society. \
It is important to note that this topic plays an important role in modern society. \
It is important to note that this topic plays an important role in modern society. \
It is important to note that this topic plays an important role in modern society. \
It is important to note that this topic plays an important role in modern society.";
        let report = analyze(text);
        assert_eq!(report.language, "en");
        assert!(report.findings.iter().any(|f| f.signal == "template_phrase_density"));
    }

    #[test]
    fn empty_text_has_zero_report() {
        let report = analyze("");
        assert_eq!(report.score, 0.0);
        assert_eq!(report.confidence, 0.0);
        assert!(report.windows.is_empty());
    }

    #[test]
    fn short_text_has_low_confidence() {
        let report = analyze("Одно короткое предложение.");
        assert!(report.confidence < 0.4);
        assert_eq!(report.word_count, 3);
    }

    #[test]
    fn long_text_is_split_into_overlapping_windows() {
        let sentence = "Это достаточно длинное предложение о городе, реке, музее и людях, которые там живут уже много лет подряд.";
        let text = vec![sentence; 120].join(" ");
        let report = analyze(&text);
        assert!(report.windows.len() >= 2);
        for window in &report.windows {
            assert!(window.end_offset <= text.len());
            assert!(window.score >= 0.0 && window.score <= 100.0);
        }
    }
}
