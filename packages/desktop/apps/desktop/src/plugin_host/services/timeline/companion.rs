//! Bounded view for the character's speech balloon. Use the same visible
//! boundary as the timeline and never look through a newer user prompt.
use super::{App, Message, Part, TurnSummary, spec};

pub(super) fn preview(app: &App, sid: &str) -> Option<TurnSummary> {
    let transcript = app.transcripts.get(sid)?;
    let revert = app
        .session(sid)
        .and_then(opencode_kit::model::SessionInfo::revert);
    let visible = &transcript.messages[..transcript.visible_len(revert)];
    // Only aggregate the current assistant turn. A newer user prompt or note is a hard boundary.
    let start = visible
        .iter()
        .rposition(|message| matches!(message, Message::User { .. } | Message::Note { .. }))
        .map_or(0, |index| index + 1);

    let mut id = None;
    let mut timestamp = 0;
    let mut all_settled = true;
    let mut texts = Vec::new();
    for message in &visible[start..] {
        let Message::Assistant(reply) = message else { continue };
        if id.is_none() {
            id = Some(reply.id.clone());
            timestamp = if reply.created > 0 {
                reply.created
            } else {
                reply.completed.unwrap_or(0)
            };
        }
        all_settled &= reply.completed.is_some() || reply.has_error();
        for part in &reply.parts {
            if let Part::Text { text } = part
                && !text.is_blank()
            {
                let text = text.with_str(|s| {
                    session_view::assistant_display_text(s.trim(), reply.completed.is_none())
                        .trim()
                        .to_owned()
                });
                if !text.is_empty() {
                    texts.push(text);
                }
            }
        }
    }

    if texts.is_empty() {
        return None;
    }
    let text = texts.join("\n\n");
    let text = text.trim();
    // At most 700 Unicode scalars plus a truncation marker.
    let text = match text.char_indices().nth(700) {
        Some((end, _)) => format!("{}…", &text[..end]),
        None => text.to_owned(),
    };
    let id = id?;
    Some(TurnSummary {
        id: id.clone(),
        message_id: id,
        role: spec::TurnRole::Assistant,
        text,
        timestamp: timestamp as f64,
        steps: 1,
        completed: all_settled && !app.busy(sid),
    })
}
