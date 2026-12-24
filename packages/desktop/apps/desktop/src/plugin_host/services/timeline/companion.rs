//! Bounded view for the character's speech balloon. Use the same visible
//! boundary as the timeline and never look through a newer user prompt.
use super::{App, Message, Part, TurnSummary, spec};

pub(super) fn preview(app: &App, sid: &str) -> Option<TurnSummary> {
    let transcript = app.transcripts.get(sid)?;
    let revert = app
        .session(sid)
        .and_then(opencode_kit::model::SessionInfo::revert);
    for message in transcript.messages[..transcript.visible_len(revert)]
        .iter()
        .rev()
    {
        let reply = match message {
            Message::User { .. } | Message::Note { .. } => return None,
            Message::Notice(_) | Message::Compaction(_) => continue,
            Message::Assistant(reply) => reply,
        };
        for part in reply.parts.iter().rev() {
            let Part::Text { text } = part else { continue };
            if text.is_blank() {
                continue;
            }
            let text = text.with_str(|s| {
                let s = s.trim();
                // At most 700 Unicode scalars plus a truncation marker.
                match s.char_indices().nth(700) {
                    Some((end, _)) => format!("{}…", &s[..end]),
                    None => s.to_owned(),
                }
            });
            return Some(TurnSummary {
                id: reply.id.clone(),
                message_id: reply.id.clone(),
                role: spec::TurnRole::Assistant,
                text,
                timestamp: if reply.created > 0 {
                    reply.created
                } else {
                    reply.completed.unwrap_or(0)
                } as f64,
                steps: 1,
                completed: !app.busy(sid) && (reply.completed.is_some() || reply.has_error()),
            });
        }
    }
    None
}
