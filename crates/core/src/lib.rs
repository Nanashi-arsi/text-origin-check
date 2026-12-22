pub mod heuristics;
pub mod preprocessing;
pub mod shingles;
pub mod similarity;
pub mod types;
pub mod winnowing;

pub use heuristics::{HeuristicReport, RiskLevel, WindowReport};
pub use types::{CheckReport, DocumentId, HeuristicFinding, TextDocument};

pub const APP_NAME: &str = "Text Origin Check";
