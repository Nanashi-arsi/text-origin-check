use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum TextLanguage {
    Russian,
    English,
    Unknown,
}

impl TextLanguage {
    pub fn as_str(&self) -> &'static str {
        match self {
            TextLanguage::Russian => "ru",
            TextLanguage::English => "en",
            TextLanguage::Unknown => "unknown",
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Sentence {
    pub text: String,
    pub start: usize,
    pub end: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Paragraph {
    pub text: String,
    pub start: usize,
    pub end: usize,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct Word {
    pub text: String,
    pub start: usize,
    pub end: usize,
}

pub fn detect_language(text: &str) -> TextLanguage {
    let mut cyrillic = 0usize;
    let mut latin = 0usize;
    for ch in text.chars() {
        if ('\u{0400}'..='\u{04FF}').contains(&ch) {
            cyrillic += 1;
        } else if ch.is_ascii_alphabetic() {
            latin += 1;
        }
    }
    if cyrillic == 0 && latin == 0 {
        TextLanguage::Unknown
    } else if cyrillic >= latin {
        TextLanguage::Russian
    } else {
        TextLanguage::English
    }
}

pub fn normalize(text: &str) -> String {
    text.to_owned()
}

pub fn tokenize(text: &str) -> Vec<String> {
    words(text).into_iter().map(|word| word.text).collect()
}

pub fn words(text: &str) -> Vec<Word> {
    let chars: Vec<(usize, char)> = text.char_indices().collect();
    let mut result = Vec::new();
    let mut index = 0usize;
    while index < chars.len() {
        let (start, ch) = chars[index];
        if !ch.is_alphabetic() {
            index += 1;
            continue;
        }
        let mut lowered = String::new();
        let mut end = start + ch.len_utf8();
        let mut prev_was_letter = true;
        lowered.extend(ch.to_lowercase());
        index += 1;
        while index < chars.len() {
            let (pos, next) = chars[index];
            if next.is_alphabetic() {
                prev_was_letter = true;
                lowered.extend(next.to_lowercase());
                end = pos + next.len_utf8();
                index += 1;
            } else if (next == '\'' || next == '\u{2019}' || next == '-')
                && prev_was_letter
                && chars
                    .get(index + 1)
                    .map(|(_, after)| after.is_alphabetic())
                    .unwrap_or(false)
            {
                prev_was_letter = false;
                if next == '\'' || next == '\u{2019}' {
                    lowered.push('\'');
                } else {
                    lowered.push('-');
                }
                end = pos + next.len_utf8();
                index += 1;
            } else {
                break;
            }
        }
        result.push(Word {
            text: lowered,
            start,
            end,
        });
    }
    result
}

pub fn word_texts(text: &str) -> Vec<String> {
    tokenize(text)
}

const ABBREVIATIONS: &[&str] = &[
    "т", "г", "им", "ул", "др", "пр", "стр", "рис", "англ", "рус", "мск", "спб", "e.g", "i.e",
    "etc", "mr", "mrs", "ms", "dr", "prof", "st", "vs", "approx", "fig", "no", "vol", "pp",
];

fn preceding_token(text: &str, dot_pos: usize) -> String {
    let mut token_start = dot_pos;
    for (pos, ch) in text[..dot_pos].char_indices().rev() {
        if ch.is_alphanumeric() || ch == '.' {
            token_start = pos;
        } else {
            break;
        }
    }
    text[token_start..dot_pos].trim_matches('.').to_owned()
}

pub fn split_sentences(text: &str) -> Vec<Sentence> {
    let bytes = text.as_bytes();
    let mut sentences = Vec::new();
    let mut start = first_non_space(text, 0);
    let mut index = 0usize;
    let len = text.len();
    while index < len {
        let ch = text[index..].chars().next().unwrap();
        let ch_len = ch.len_utf8();
        let is_terminal = matches!(ch, '.' | '!' | '?' | '\u{2026}');
        if is_terminal {
            let mut end = index + ch_len;
            if ch == '.' {
                let prev_char = if index > 0 {
                    text[..index].chars().rev().next()
                } else {
                    None
                };
                let next_char = text[end..].chars().next();
                if prev_char.map(|c| c.is_ascii_digit()).unwrap_or(false)
                    && next_char.map(|c| c.is_ascii_digit()).unwrap_or(false)
                {
                    index = end;
                    continue;
                }
                let token = preceding_token(text, index);
                let token_lower = token.to_lowercase();
                let token_is_initial = {
                    let mut chars = token.chars();
                    matches!(chars.next(), Some(c) if c.is_uppercase())
                        && chars.next().is_none()
                };
                let is_title = matches!(
                    token_lower.as_str(),
                    "mr" | "mrs" | "ms" | "dr" | "prof" | "st"
                );
                if token_is_initial || is_title {
                    index = end;
                    continue;
                }
                if ABBREVIATIONS.contains(&token_lower.as_str()) {
                    let next = text[end..].chars().find(|c| !c.is_whitespace());
                    if next.map(|c| c.is_lowercase()).unwrap_or(false) {
                        index = end;
                        continue;
                    }
                }
                while end < len && matches!(bytes[end], b'.' | b'!' | b'?') {
                    end += 1;
                }
            }
            while end < len {
                let next = text[end..].chars().next().unwrap();
                if matches!(next, '"' | '\'' | ')' | ']' | '\u{00BB}' | '\u{2019}' | '\u{201D}') {
                    end += next.len_utf8();
                } else {
                    break;
                }
            }
            let mut lookahead = end;
            let mut newlines = 0usize;
            while lookahead < len {
                let next = text[lookahead..].chars().next().unwrap();
                if next == '\n' {
                    newlines += 1;
                    lookahead += next.len_utf8();
                } else if next.is_whitespace() {
                    lookahead += next.len_utf8();
                } else {
                    break;
                }
            }
            let boundary = if lookahead >= len {
                true
            } else {
                let next = text[lookahead..].chars().next().unwrap();
                newlines >= 2
                    || next.is_uppercase()
                    || next.is_ascii_digit()
                    || matches!(next, '(' | '"' | '\u{00AB}' | '\u{201C}')
            };
            if boundary {
                push_sentence(text, start, end, &mut sentences);
                start = first_non_space(text, lookahead);
                index = lookahead;
            } else {
                index = end;
            }
        } else {
            index += ch_len;
        }
    }
    if start < len {
        push_sentence(text, start, trimmed_end(text, len), &mut sentences);
    }
    sentences
}

fn first_non_space(text: &str, mut pos: usize) -> usize {
    while pos < text.len() {
        let ch = text[pos..].chars().next().unwrap();
        if ch.is_whitespace() {
            pos += ch.len_utf8();
        } else {
            break;
        }
    }
    pos
}

fn trimmed_end(text: &str, pos: usize) -> usize {
    let mut end = pos;
    while end > 0 {
        let prev = text[..end].chars().rev().next().unwrap();
        if prev.is_whitespace() {
            end -= prev.len_utf8();
        } else {
            break;
        }
    }
    end
}

fn push_sentence(text: &str, start: usize, end: usize, out: &mut Vec<Sentence>) {
    if end > start {
        out.push(Sentence {
            text: text[start..end].to_owned(),
            start,
            end,
        });
    }
}

pub fn split_paragraphs(text: &str) -> Vec<Paragraph> {
    let mut paragraphs = Vec::new();
    let mut current_start: Option<usize> = None;
    let mut current_end = 0usize;
    let mut offset = 0usize;
    for line in text.split_inclusive('\n') {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            if let Some(start) = current_start.take() {
                paragraphs.push(Paragraph {
                    text: text[start..current_end].to_owned(),
                    start,
                    end: current_end,
                });
            }
        } else {
            let line_start = offset + (line.len() - line.trim_start().len());
            let line_end = offset + line.trim_end().len();
            if current_start.is_none() {
                current_start = Some(line_start);
            }
            current_end = line_end;
        }
        offset += line.len();
    }
    if let Some(start) = current_start {
        paragraphs.push(Paragraph {
            text: text[start..current_end].to_owned(),
            start,
            end: current_end,
        });
    }
    paragraphs
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_is_identity_for_now() {
        assert_eq!(normalize("Hello world."), "Hello world.");
    }

    #[test]
    fn tokenize_splits_on_whitespace() {
        assert_eq!(
            tokenize("one  two\nthree"),
            vec!["one".to_owned(), "two".to_owned(), "three".to_owned()]
        );
    }

    #[test]
    fn tokenize_lowercases_and_keeps_offsets() {
        let text = "Hello, мир!";
        let words = tokenize(text);
        assert_eq!(words, vec!["hello".to_owned(), "мир".to_owned()]);
        let spans = super::words(text);
        assert_eq!(&text[spans[1].start..spans[1].end], "мир");
    }

    #[test]
    fn splits_russian_sentences_with_abbreviations_and_initials() {
        let text = "И. О. Иванов родился в 1961 г. Он учился дома. Это простой итог... Да!";
        let sentences = split_sentences(text);
        assert_eq!(sentences.len(), 4);
        assert_eq!(sentences[0].text, "И. О. Иванов родился в 1961 г.");
        assert_eq!(sentences[3].text, "Да!");
        for sentence in &sentences {
            assert_eq!(&text[sentence.start..sentence.end], sentence.text);
        }
    }

    #[test]
    fn splits_english_sentences_with_decimals_and_example_marker() {
        let text = "Dr. Smith earned 3.5 million dollars. He wrote, e.g., short essays. Done!";
        let sentences = split_sentences(text);
        assert_eq!(sentences.len(), 3);
        assert_eq!(sentences[1].text, "He wrote, e.g., short essays.");
    }

    #[test]
    fn paragraphs_split_on_blank_lines() {
        let text = "First para.\n\nSecond para.\nStill second.\n\nThird.";
        let paragraphs = split_paragraphs(text);
        assert_eq!(paragraphs.len(), 3);
        assert_eq!(paragraphs[1].text, "Second para.\nStill second.");
    }

    #[test]
    fn language_detection() {
        assert_eq!(detect_language("Это русский текст."), TextLanguage::Russian);
        assert_eq!(
            detect_language("This is an English text."),
            TextLanguage::English
        );
        assert_eq!(detect_language("12345"), TextLanguage::Unknown);
    }
}
