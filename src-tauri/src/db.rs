use std::error::Error;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

use chrono::Utc;
use rusqlite::{params, Connection};

pub type DbResult<T> = Result<T, Box<dyn Error>>;

pub fn init(database_path: &Path) -> DbResult<Connection> {
    if let Some(parent) = database_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let connection = Connection::open(database_path)?;
    connection.execute_batch(
        "PRAGMA journal_mode = WAL;\
         PRAGMA foreign_keys = ON;",
    )?;
    migrate(&connection)?;
    Ok(connection)
}

fn migrate(connection: &Connection) -> DbResult<()> {
    connection.execute_batch(
        "CREATE TABLE IF NOT EXISTS documents (
            id TEXT PRIMARY KEY,
            title TEXT NOT NULL,
            source_name TEXT NOT NULL DEFAULT '',
            language TEXT NOT NULL DEFAULT 'unknown',
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS checks (
            id TEXT PRIMARY KEY,
            document_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
            source_title TEXT NOT NULL DEFAULT '',
            source_name TEXT NOT NULL DEFAULT '',
            text TEXT NOT NULL,
            language TEXT NOT NULL DEFAULT 'unknown',
            score REAL NOT NULL,
            level TEXT NOT NULL,
            confidence REAL NOT NULL,
            word_count INTEGER NOT NULL,
            sentence_count INTEGER NOT NULL,
            report_json TEXT NOT NULL,
            created_at TEXT NOT NULL
        );
        PRAGMA user_version = 1;",
    )?;
    Ok(())
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DocumentSummary {
    pub id: String,
    pub title: String,
    pub source_name: String,
    pub language: String,
    pub word_count: usize,
    pub created_at: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DocumentRecord {
    pub id: String,
    pub title: String,
    pub source_name: String,
    pub language: String,
    pub content: String,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct CheckSummary {
    pub id: String,
    pub document_id: Option<String>,
    pub source_title: String,
    pub source_name: String,
    pub language: String,
    pub score: f64,
    pub level: String,
    pub confidence: f64,
    pub word_count: i64,
    pub sentence_count: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct CheckRecord {
    pub id: String,
    pub document_id: Option<String>,
    pub source_title: String,
    pub source_name: String,
    pub text: String,
    pub language: String,
    pub score: f64,
    pub level: String,
    pub confidence: f64,
    pub word_count: i64,
    pub sentence_count: i64,
    pub report_json: String,
    pub created_at: String,
}

fn new_id(prefix: &str) -> String {
    let nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    format!("{prefix}-{nanos}")
}

fn now_text() -> String {
    Utc::now().to_rfc3339()
}

fn count_words(content: &str) -> usize {
    content.split_whitespace().count()
}

pub fn insert_document(
    connection: &Connection,
    title: &str,
    source_name: &str,
    language: &str,
    content: &str,
) -> DbResult<DocumentSummary> {
    let id = new_id("doc");
    let now = now_text();
    connection.execute(
        "INSERT INTO documents (id, title, source_name, language, content, created_at, updated_at)
         VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?6)",
        params![id, title, source_name, language, content, now],
    )?;
    Ok(DocumentSummary {
        id,
        title: title.to_owned(),
        source_name: source_name.to_owned(),
        language: language.to_owned(),
        word_count: count_words(content),
        created_at: now,
    })
}

pub fn list_documents(connection: &Connection) -> DbResult<Vec<DocumentSummary>> {
    let mut statement = connection.prepare(
        "SELECT id, title, source_name, language, content, created_at
         FROM documents ORDER BY created_at DESC",
    )?;
    let rows = statement.query_map([], |row| {
        let content: String = row.get(4)?;
        Ok(DocumentSummary {
            id: row.get(0)?,
            title: row.get(1)?,
            source_name: row.get(2)?,
            language: row.get(3)?,
            word_count: count_words(&content),
            created_at: row.get(5)?,
        })
    })?;
    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

pub fn get_document(connection: &Connection, id: &str) -> DbResult<Option<DocumentRecord>> {
    let mut statement = connection.prepare(
        "SELECT id, title, source_name, language, content, created_at, updated_at
         FROM documents WHERE id = ?1",
    )?;
    let mut rows = statement.query([id])?;
    if let Some(row) = rows.next()? {
        Ok(Some(DocumentRecord {
            id: row.get(0)?,
            title: row.get(1)?,
            source_name: row.get(2)?,
            language: row.get(3)?,
            content: row.get(4)?,
            created_at: row.get(5)?,
            updated_at: row.get(6)?,
        }))
    } else {
        Ok(None)
    }
}

pub fn delete_document(connection: &Connection, id: &str) -> DbResult<bool> {
    let changed = connection.execute("DELETE FROM documents WHERE id = ?1", params![id])?;
    Ok(changed > 0)
}

pub fn insert_check(
    connection: &Connection,
    document_id: Option<&str>,
    source_title: &str,
    source_name: &str,
    text: &str,
    language: &str,
    score: f64,
    level: &str,
    confidence: f64,
    word_count: i64,
    sentence_count: i64,
    report_json: &str,
) -> DbResult<CheckSummary> {
    let id = new_id("check");
    let now = now_text();
    connection.execute(
        "INSERT INTO checks (
            id, document_id, source_title, source_name, text, language, score, level,
            confidence, word_count, sentence_count, report_json, created_at
         ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13)",
        params![
            id,
            document_id,
            source_title,
            source_name,
            text,
            language,
            score,
            level,
            confidence,
            word_count,
            sentence_count,
            report_json,
            now
        ],
    )?;
    Ok(CheckSummary {
        id,
        document_id: document_id.map(str::to_owned),
        source_title: source_title.to_owned(),
        source_name: source_name.to_owned(),
        language: language.to_owned(),
        score,
        level: level.to_owned(),
        confidence,
        word_count,
        sentence_count,
        created_at: now,
    })
}

pub fn list_checks(connection: &Connection, limit: i64) -> DbResult<Vec<CheckSummary>> {
    let mut statement = connection.prepare(
        "SELECT id, document_id, source_title, source_name, language, score, level,
                confidence, word_count, sentence_count, created_at
         FROM checks ORDER BY created_at DESC LIMIT ?1",
    )?;
    let rows = statement.query_map([limit], |row| {
        Ok(CheckSummary {
            id: row.get(0)?,
            document_id: row.get(1)?,
            source_title: row.get(2)?,
            source_name: row.get(3)?,
            language: row.get(4)?,
            score: row.get(5)?,
            level: row.get(6)?,
            confidence: row.get(7)?,
            word_count: row.get(8)?,
            sentence_count: row.get(9)?,
            created_at: row.get(10)?,
        })
    })?;
    let mut result = Vec::new();
    for row in rows {
        result.push(row?);
    }
    Ok(result)
}

pub fn get_check(connection: &Connection, id: &str) -> DbResult<Option<CheckRecord>> {
    let mut statement = connection.prepare(
        "SELECT id, document_id, source_title, source_name, text, language, score, level,
                confidence, word_count, sentence_count, report_json, created_at
         FROM checks WHERE id = ?1",
    )?;
    let mut rows = statement.query([id])?;
    if let Some(row) = rows.next()? {
        Ok(Some(CheckRecord {
            id: row.get(0)?,
            document_id: row.get(1)?,
            source_title: row.get(2)?,
            source_name: row.get(3)?,
            text: row.get(4)?,
            language: row.get(5)?,
            score: row.get(6)?,
            level: row.get(7)?,
            confidence: row.get(8)?,
            word_count: row.get(9)?,
            sentence_count: row.get(10)?,
            report_json: row.get(11)?,
            created_at: row.get(12)?,
        }))
    } else {
        Ok(None)
    }
}

pub fn delete_check(connection: &Connection, id: &str) -> DbResult<bool> {
    let changed = connection.execute("DELETE FROM checks WHERE id = ?1", params![id])?;
    Ok(changed > 0)
}
