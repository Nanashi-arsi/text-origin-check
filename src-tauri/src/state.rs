use std::path::{Path, PathBuf};
use std::sync::Mutex;

use rusqlite::Connection;

pub struct AppState {
    connection: Mutex<Connection>,
    database_path: PathBuf,
}

impl AppState {
    pub fn new(connection: Connection, database_path: PathBuf) -> Self {
        Self {
            connection: Mutex::new(connection),
            database_path,
        }
    }

    pub fn is_database_ready(&self) -> bool {
        self.connection.lock().is_ok()
    }

    #[allow(dead_code)]
    pub fn database_path(&self) -> &Path {
        &self.database_path
    }
}
