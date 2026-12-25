/// Removes a standalone numeric marker sometimes emitted before assistant prose.
/// The transcript remains unchanged. During streaming, hold an incomplete marker
/// until it can be distinguished from ordinary text.
pub fn assistant_display_text(text: &str, streaming: bool) -> &str {
    let Some(rest) = text.trim_start().strip_prefix('§') else { return text };
    let digits = rest.bytes().take_while(u8::is_ascii_digit).count();
    if digits > 6 {
        return text;
    }
    let tail = &rest[digits..];
    if streaming && tail.is_empty() {
        return "";
    }
    if digits == 0 {
        return text;
    }
    let Some(after) = tail.strip_prefix('§') else { return text };
    if streaming && after.is_empty() {
        return "";
    }
    if !after.is_empty() && !after.starts_with(char::is_whitespace) {
        return text;
    }
    after.trim_start()
}
