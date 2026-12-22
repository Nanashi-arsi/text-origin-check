use serde::Serialize;
use tauri::State;

use text_origin_check_core::heuristics::{analyze_with_window, HeuristicReport};
use text_origin_check_core::preprocessing::detect_language;

use crate::db::{self, CheckRecord, CheckSummary, DocumentRecord, DocumentSummary};
use crate::state::AppState;

#[derive(Debug, Serialize)]
pub struct AppStatus {
    pub name: &'static str,
    pub version: &'static str,
    pub database_ready: bool,
}

#[tauri::command]
pub fn app_status(state: State<'_, AppState>) -> AppStatus {
    AppStatus {
        name: text_origin_check_core::APP_NAME,
        version: env!("CARGO_PKG_VERSION"),
        database_ready: state.is_database_ready(),
    }
}

#[tauri::command]
pub fn analyze_text(text: String, window_size: Option<usize>) -> HeuristicReport {
    analyze_with_window(&text, window_size.unwrap_or(180).clamp(80, 400))
}

#[tauri::command]
pub fn list_documents(state: State<'_, AppState>) -> Result<Vec<DocumentSummary>, String> {
    state
        .with_connection(|connection| db::list_documents(connection))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn save_document(
    state: State<'_, AppState>,
    title: String,
    source_name: String,
    content: String,
) -> Result<DocumentSummary, String> {
    let language = detect_language(&content).as_str();
    state
        .with_connection(|connection| {
            db::insert_document(connection, &title, &source_name, language, &content)
        })
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn get_document(
    state: State<'_, AppState>,
    id: String,
) -> Result<Option<DocumentRecord>, String> {
    state
        .with_connection(|connection| db::get_document(connection, &id))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_document(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    state
        .with_connection(|connection| db::delete_document(connection, &id))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn record_check(
    state: State<'_, AppState>,
    title: String,
    source_name: String,
    document_id: Option<String>,
    text: String,
    report: HeuristicReport,
) -> Result<CheckSummary, String> {
    let report_json = serde_json::to_string(&report).map_err(|error| error.to_string())?;
    state
        .with_connection(|connection| {
            db::insert_check(
                connection,
                document_id.as_deref(),
                &title,
                &source_name,
                &text,
                &report.language,
                report.score,
                report.level.as_str(),
                report.confidence,
                report.word_count as i64,
                report.sentence_count as i64,
                &report_json,
            )
        })
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn list_checks(
    state: State<'_, AppState>,
    limit: Option<i64>,
) -> Result<Vec<CheckSummary>, String> {
    let limit = limit.unwrap_or(100).clamp(1, 500);
    state
        .with_connection(|connection| db::list_checks(connection, limit))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn get_check(state: State<'_, AppState>, id: String) -> Result<Option<CheckRecord>, String> {
    state
        .with_connection(|connection| db::get_check(connection, &id))
        .map_err(|error| error.to_string())
}

#[tauri::command]
pub fn delete_check(state: State<'_, AppState>, id: String) -> Result<bool, String> {
    state
        .with_connection(|connection| db::delete_check(connection, &id))
        .map_err(|error| error.to_string())
}
