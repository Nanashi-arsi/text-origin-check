mod commands;
mod db;
mod state;

use tauri::Manager;

pub fn run() {
    tauri::Builder::default()
        .setup(|app| {
            let data_dir = app.path().app_data_dir()?;
            std::fs::create_dir_all(&data_dir)?;
            let database_path = data_dir.join("text-origin-check.db");
            let connection = db::init(&database_path)?;
            app.manage(state::AppState::new(connection, database_path));
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::app_status,
            commands::analyze_text,
            commands::list_documents,
            commands::save_document,
            commands::get_document,
            commands::delete_document,
            commands::record_check,
            commands::list_checks,
            commands::get_check,
            commands::delete_check
        ])
        .run(tauri::generate_context!())
        .expect("error while running Text Origin Check");
}
