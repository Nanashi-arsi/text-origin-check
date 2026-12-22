use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Hash, Serialize, Deserialize)]
#[serde(transparent)]
pub struct DocumentId(pub String);

impl DocumentId {
    pub fn new(value: impl Into<String>) -> Self {
        Self(value.into())
    }
}

impl std::fmt::Display for DocumentId {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.write_str(&self.0)
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TextDocument {
    pub id: DocumentId,
    pub title: String,
    pub content: String,
    pub created_at: DateTime<Utc>,
    pub updated_at: DateTime<Utc>,
}

impl TextDocument {
    pub fn new(id: DocumentId, title: impl Into<String>, content: impl Into<String>) -> Self {
        let now = Utc::now();
        Self {
            id,
            title: title.into(),
            content: content.into(),
            created_at: now,
            updated_at: now,
        }
    }
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct SimilarityScore {
    pub value: f64,
    pub matched_units: usize,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct HeuristicFinding {
    pub signal: String,
    pub group: String,
    pub score: f64,
    pub value: f64,
    pub detail: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CheckReport {
    pub document_id: DocumentId,
    pub similarity: SimilarityScore,
    pub findings: Vec<HeuristicFinding>,
    pub created_at: DateTime<Utc>,
}

impl CheckReport {
    pub fn new(document_id: DocumentId) -> Self {
        Self {
            document_id,
            similarity: SimilarityScore::default(),
            findings: Vec::new(),
            created_at: Utc::now(),
        }
    }
}
