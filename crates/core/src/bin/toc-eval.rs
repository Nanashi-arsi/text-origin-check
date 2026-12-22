use std::collections::BTreeMap;
use std::env;
use std::fs;
use std::path::{Path, PathBuf};
use std::process::exit;

use text_origin_check_core::heuristics::{analyze, RiskLevel};

struct Row {
    label: String,
    file: String,
    score: f64,
    level: RiskLevel,
    confidence: f64,
    words: usize,
    sentences: usize,
}

fn main() {
    let args: Vec<String> = env::args().skip(1).collect();
    let mut root: Option<PathBuf> = None;
    let mut csv_path: Option<PathBuf> = None;
    let mut iter = args.into_iter();
    while let Some(arg) = iter.next() {
        match arg.as_str() {
            "--csv" => {
                csv_path = iter.next().map(PathBuf::from);
            }
            "--help" | "-h" => {
                print_help();
                return;
            }
            other => {
                if root.is_none() {
                    root = Some(PathBuf::from(other));
                }
            }
        }
    }
    let Some(root) = root else {
        print_help();
        exit(2);
    };
    if !root.is_dir() {
        eprintln!("Папка не найдена: {}", root.display());
        exit(2);
    }
    let mut files = Vec::new();
    collect(&root, &root, &mut files);
    files.sort();
    let mut rows = Vec::new();
    for path in &files {
        let text = match fs::read_to_string(path) {
            Ok(text) => text,
            Err(_) => continue,
        };
        let report = analyze(&text);
        let relative = path.strip_prefix(&root).unwrap_or(path);
        let label = relative
            .components()
            .next()
            .and_then(|component| component.as_os_str().to_str())
            .filter(|_| relative.components().count() > 1)
            .unwrap_or("unlabeled")
            .to_owned();
        rows.push(Row {
            label,
            file: relative.display().to_string(),
            score: report.score,
            level: report.level,
            confidence: report.confidence,
            words: report.word_count,
            sentences: report.sentence_count,
        });
    }
    if rows.is_empty() {
        eprintln!("Не найдено текстовых файлов (.txt, .md) в папке {}", root.display());
        exit(2);
    }
    println!("{:<14} {:<40} {:>6} {:<8} {:>6} {:>8}", "метка", "файл", "балл", "уровень", "ув.", "слов");
    for row in &rows {
        println!(
            "{:<14} {:<40} {:>6.1} {:<8} {:>6.2} {:>8}",
            row.label,
            truncate(&row.file, 40),
            row.score,
            row.level.as_str(),
            row.confidence,
            row.words
        );
    }
    println!();
    let mut by_label: BTreeMap<String, Vec<&Row>> = BTreeMap::new();
    for row in &rows {
        by_label.entry(row.label.clone()).or_default().push(row);
    }
    for (label, group) in &by_label {
        let total = group.len();
        let flagged = group.iter().filter(|row| row.level != RiskLevel::Low).count();
        let high = group.iter().filter(|row| row.level == RiskLevel::High).count();
        println!(
            "Метка {:<12} всего {:>3}: помечено (средний/высокий) {:>3}, высокий {:>3}",
            label, total, flagged, high
        );
    }
    if let Some(path) = csv_path {
        let mut out = String::from("label,file,score,level,confidence,words,sentences\n");
        for row in &rows {
            out.push_str(&format!(
                "{},{},{:.1},{},{:.2},{},{}\n",
                csv_field(&row.label),
                csv_field(&row.file),
                row.score,
                row.level.as_str(),
                row.confidence,
                row.words,
                row.sentences
            ));
        }
        if let Ok(()) = fs::write(&path, out) {
            println!();
            println!("CSV сохранён: {}", path.display());
        }
    }
}

fn print_help() {
    println!("Использование: toc-eval <папка-корпус> [--csv файл.csv]");
    println!("Ожидается: подпапки-метки (например human/, ai/, ai_edited/) с файлами .txt внутри.");
}

fn collect(root: &Path, dir: &Path, out: &mut Vec<PathBuf>) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let _ = root;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_dir() {
            collect(root, &path, out);
        } else if path
            .extension()
            .and_then(|ext| ext.to_str())
            .map(|ext| matches!(ext.to_lowercase().as_str(), "txt" | "md" | "text"))
            .unwrap_or(false)
        {
            out.push(path);
        }
    }
}

fn truncate(text: &str, max_chars: usize) -> String {
    if text.chars().count() <= max_chars {
        text.to_owned()
    } else {
        let mut cut: String = text.chars().take(max_chars.saturating_sub(1)).collect();
        cut.push('…');
        cut
    }
}

fn csv_field(text: &str) -> String {
    if text.contains(',') || text.contains('"') || text.contains('\n') {
        format!("\"{}\"", text.replace('"', "\"\""))
    } else {
        text.to_owned()
    }
}
