pub fn normalize(text: &str) -> String {
    text.to_owned()
}

pub fn tokenize(text: &str) -> Vec<String> {
    normalize(text)
        .split_whitespace()
        .map(str::to_owned)
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn normalize_is_identity_for_now() {
        assert_eq!(normalize("Hello world."), "Hello world.");
    }

    #[test]
    fn tokenize_splits_on_whitespace() {
        assert_eq!(
            tokenize("one  two\nthree"),
            vec!["one".to_owned(), "two".to_owned(), "three".to_owned()]
        );
    }
}
