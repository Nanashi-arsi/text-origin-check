use serde::Serialize;
use tauri::State;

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
