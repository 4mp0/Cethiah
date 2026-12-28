//! Insert live hypotheses into their owning editor and reconcile the final result.
use rune::{TextEdit, Tx};

use crate::machine::{Delivery, Phase};
use crate::{DictationHost, DictationTarget, Problem};

pub(super) enum LiveDraft {
    /// The exact document is retained to avoid overwriting edits made while dictating.
    Active { start: usize, end: usize, original: String, prefix: String, suffix: String, expected: String },
    /// The user edited the document. Leave their changes untouched until the take ends.
    Edited,
}

pub(super) fn sync_live(host: &mut dyn DictationHost) {
    let (target, words) = match &host.dictation().phase {
        Phase::Listening { rec, heard: Some(words), .. } | Phase::Finishing { rec, heard: Some(words), .. } => {
            (rec.target.as_ref().clone(), words.text())
        }
        _ => return,
    };
    if !host.dictation_can_deliver(&target) || words.trim().is_empty() {
        return;
    }
    let live = host.dictation_mut().live.take();
    let Some(editor) = host.dictation_editor(&target) else {
        host.dictation_mut().live = live;
        return;
    };
    let live = update(editor, live, words.trim());
    host.dictation_mut().live = Some(live);
}

/// Start at the current selection. Subsequent hypotheses amend the same undo
/// step, preserving the caret and all text outside the dictated range.
fn update(editor: &mut TextEdit, live: Option<LiveDraft>, words: &str) -> LiveDraft {
    let Some(live) = live else {
        let (start, end) = editor.range();
        let original = editor.text[start..end].to_owned();
        let (prefix, suffix) = spacing(editor, start, end);
        insert(editor, words);
        return LiveDraft::Active {
            start,
            end: editor.focus,
            original,
            prefix,
            suffix,
            expected: editor.text.clone(),
        };
    };
    let LiveDraft::Active { start, end, original, prefix, suffix, expected } = live else {
        return live;
    };
    if editor.text != expected {
        return LiveDraft::Edited;
    }
    let replacement = format!("{prefix}{words}{suffix}");
    let mut next = expected;
    next.replace_range(start..end, &replacement);
    editor.amend_text(next);
    LiveDraft::Active {
        start,
        end: start + replacement.len(),
        original,
        prefix,
        suffix,
        expected: editor.text.clone(),
    }
}

/// Escape and no-speech results restore the selection only if nobody edited the draft.
pub(super) fn revert(host: &mut dyn DictationHost) {
    let target = host.dictation().target().cloned();
    let live = host.dictation_mut().live.take();
    let Some(target) = target else { return };
    if !host.dictation_target_valid(&target) {
        return;
    }
    let Some(LiveDraft::Active { start, end, original, expected, .. }) = live else { return };
    let Some(editor) = host.dictation_editor(&target) else { return };
    if editor.text != expected {
        return;
    }
    let mut next = expected;
    next.replace_range(start..end, &original);
    editor.amend_text(next);
    editor.set_selection(start, start + original.len());
}

/// Consume exactly once, before calling back into the host's send path.
pub(super) fn deliver(host: &mut dyn DictationHost, tx: &mut Tx) -> bool {
    let Phase::Ready { target, words, .. } = &host.dictation().phase else { return false };
    if !host.dictation_can_deliver(target) {
        return false;
    }
    // The decoder can reject a provisional transcript at the end of a take.
    // Restore before dropping its target, even if Send requested the stop.
    if words.trim().is_empty() {
        revert(host);
    }
    let Phase::Ready { target, words, delivery } = std::mem::replace(&mut host.dictation_mut().phase, Phase::Idle)
        else { unreachable!() };
    let live = host.dictation_mut().live.take();
    let text = words.trim();
    let edited = if text.is_empty() {
        false
    } else {
        let Some(editor) = host.dictation_editor(&target) else {
            host.dictation_mut().phase = Phase::Ready { target, words, delivery };
            host.dictation_mut().live = live;
            return false;
        };
        match live {
            Some(live) => matches!(update(editor, Some(live), text), LiveDraft::Edited),
            None => {
                insert(editor, text);
                false
            }
        }
    };
    tx.animated();
    tx.follow_edge();
    match delivery {
        Delivery::Final { send: Some(kind) } if !text.is_empty() && !edited && matches!(*target, DictationTarget::Prompt { .. }) => {
            // Text is already in the composer. There is no separate preview to launch.
            host.submit_prompt(kind, None, tx);
        }
        Delivery::TimedOut => {
            let says = if text.is_empty() {
                opencode_i18n::t!("rune.dictation.timedOutEmpty")
            } else {
                opencode_i18n::t!("rune.dictation.timedOut")
            };
            host.dictation_mut().fail(Problem { says: says.to_owned(), fix: None }, tx.clock());
        }
        _ => {}
    }
    true
}

fn spacing(editor: &TextEdit, start: usize, end: usize) -> (String, String) {
    let before = editor.text[..start].chars().next_back().is_some_and(|ch| !ch.is_whitespace());
    let after = editor.text[end..].chars().next().is_some_and(|ch| !ch.is_whitespace());
    (if before { " " } else { "" }.into(), if after { " " } else { "" }.into())
}

/// Insert at the selection with spacing on either side.
fn insert(editor: &mut TextEdit, words: &str) {
    let (start, end) = editor.range();
    let (prefix, suffix) = spacing(editor, start, end);
    editor.insert(&format!("{prefix}{words}{suffix}"));
}
