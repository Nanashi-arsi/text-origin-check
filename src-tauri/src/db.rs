use std::error::Error;
use std::path::Path;

use rusqlite::Connection;

pub type DbResult<T> = Result<T, Box<dyn Error>>;

pub fn init(database_path: &Path) -> DbResult<Connection> {
    if let Some(parent) = database_path.parent() {
        std::fs::create_dir_all(parent)?;
    }
    let connection = Connection::open(database_path)?;
    connection.execute_batch("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;")?;
    Ok(connection)
}
