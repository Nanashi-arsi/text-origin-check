#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct Fingerprint {
    pub hash: u64,
    pub position: usize,
}

pub fn winnow(hashes: &[u64], window: usize) -> Vec<Fingerprint> {
    let _ = (hashes, window);
    Vec::new()
}
