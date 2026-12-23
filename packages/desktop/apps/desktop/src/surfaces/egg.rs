//! Desktop host adapter for `opencode-feature-egg` (`features/egg`).
//!
//! On `wasm32`, the 3D `wgpu` pin board, Brick Breaker game, and Web Audio synth are omitted to
//! keep `app_bg.wasm` lean; only the static new-session wordmark and a zero-sized `EGG` slot
//! remain so `view::draft` and `view::mod` work identically without `opencode-feature-egg`.

use opencode_kernel::Slot;

pub(crate) static EGG: Slot<Egg> = Slot::new();

#[cfg(not(target_arch = "wasm32"))]
mod native {
    pub use opencode_feature_egg::*;

    use opencode_kernel::{CommandEntry, Feature, KernelBuilder};

    use super::EGG;
    use crate::{App, Route};

    impl opencode_feature_egg::EggHost for App {
        fn egg(&self) -> &Egg {
            // Untracked: egg frames step and draw without the view running; `egg::poll` says when
            // the view must rebuild.
            self.kernel.slots.untracked(&EGG)
        }

        fn egg_mut(&mut self) -> &mut Egg {
            self.kernel.slots.get_mut(&EGG)
        }

        fn is_draft_route(&self) -> bool {
            matches!(&*self.route, Route::Draft(_))
        }

        fn interface_sounds(&self) -> bool {
            self.settings.sounds.interface
        }

        fn focus_composer(&mut self) {
            self.composer.focused = true;
        }
    }

    /// Kernel feature registration for the new-session Easter egg.
    pub struct EggFeature;

    impl Feature<App> for EggFeature {
        fn id(&self) -> &'static str {
            "feature.egg"
        }

        fn register(&self, builder: &mut KernelBuilder<App>) {
            builder.register_slot(&EGG);
            builder.add_command(
                CommandEntry::from_key(
                    "egg.play",
                    opencode_i18n::key!("rune.egg.play"),
                    crate::commands::order::EGG_PLAY,
                    |s, tx| run_play_command(s, tx),
                )
                .when(|s| can_play_command(s)),
            );
            builder.schedule(crate::tick::stage::INGEST_LOCAL, "egg.poll", |s, now, tx| {
                poll(s, now, tx)
            });
            builder.add_visibility("egg.visibility", |s, shown, tx| visibility(s, shown, tx));
        }
    }
}

#[cfg(not(target_arch = "wasm32"))]
pub use native::*;

#[cfg(target_arch = "wasm32")]
mod web {
    use opencode_kernel::{Feature, KernelBuilder};

    use super::EGG;
    use crate::App;

    #[derive(Default)]
    pub struct Egg;

    /// Kernel feature registration for the no-op browser wordmark slot.
    pub struct EggFeature;

    impl Feature<App> for EggFeature {
        fn id(&self) -> &'static str {
            "feature.egg"
        }

        fn register(&self, builder: &mut KernelBuilder<App>) {
            builder.register_slot(&EGG);
        }
    }

    pub mod view {
        use opencode_ui::palette::Pal;
        use rune::{El, el, row};

        use crate::App;

        /// The flat new-session OpenCode wordmark (`new-session/view.tsx:105-113`,
        /// `features/egg/src/view.rs`), without the interactive Easter egg.
        pub fn wordmark(_s: &App, p: &Pal, width: f32, top: Option<f32>, _dark: bool) -> El {
            let width = f64::from(if width > 0.0 { width } else { 1280.0 });
            let span = 0.8 * (width - 48.0).min(720.0);
            let content = (width - 48.0).min(880.0);
            let bx = 24.0 + (width - 48.0 - content) / 2.0 + (content - span) / 2.0;
            let by = f64::from(top.unwrap_or(0.0));
            let bw = span;
            let bh = span * 42.0 / 234.0;
            let pitch = (bw / 78.0).round().max(3.0);
            let sx = (bx + (bw - pitch * 78.0) / 2.0).round();
            let sy = (by + (bh - pitch * 14.0) / 2.0).round();
            let k = (pitch / 3.0) as f32;
            let at = [(sx - bx) as f32, (sy - by) as f32];
            let (stem, weak) = letter_colors(p);
            let (stem, weak) = (stem.alpha(stem.a * 0.16), weak.alpha(weak.a * 0.16));
            let still = logo_at(k, stem, weak).key("wordmark").absolute(at[0], at[1]);
            let boxed =
                el().key("wordmark-box").w(bw as f32).h(bh as f32).instant_changes().child(still);
            row().key("wordmark-row").w_full().justify_center().child(boxed)
        }

        fn logo_at(k: f32, stem: rune::Color, weak: rune::Color) -> El {
            const RECTS: [(f32, f32, f32, f32, bool); 116] = [
        (9., 3., 18., 3., false), (39., 3., 24., 3., false), (72., 3., 24., 3., false), (105., 3., 6., 3., false), (123., 3., 6., 3., false), (138., 3., 24., 3., false),
        (177., 3., 12., 3., false), (204., 3., 6., 3., false), (222., 3., 6., 3., false), (6., 6., 24., 3., false), (39., 6., 24., 3., false), (72., 6., 24., 3., false),
        (105., 6., 6., 3., false), (123., 6., 6., 3., false), (138., 6., 24., 3., false), (174., 6., 18., 3., false), (204., 6., 6., 3., false), (222., 6., 6., 3., false),
        (6., 9., 6., 3., false), (24., 9., 6., 3., false), (39., 9., 6., 3., false), (57., 9., 6., 3., false), (78., 9., 12., 3., false), (105., 9., 6., 3., false),
        (123., 9., 6., 3., false), (144., 9., 12., 3., false), (171., 9., 6., 3., false), (189., 9., 6., 3., false), (204., 9., 6., 3., false), (222., 9., 6., 3., false),
        (6., 12., 6., 3., false), (39., 12., 6., 3., false), (78., 12., 12., 3., false), (105., 12., 6., 3., false), (123., 12., 6., 3., false), (144., 12., 12., 3., false),
        (171., 12., 6., 3., false), (189., 12., 6., 3., false), (204., 12., 6., 3., false), (222., 12., 6., 3., false), (6., 15., 6., 3., false), (39., 15., 6., 3., false),
        (78., 15., 12., 3., false), (105., 15., 6., 3., false), (123., 15., 6., 3., false), (144., 15., 12., 3., false), (171., 15., 6., 3., false), (189., 15., 6., 3., false),
        (204., 15., 6., 3., false), (222., 15., 6., 3., false), (6., 18., 6., 3., false), (39., 18., 18., 3., false), (78., 18., 12., 3., false), (105., 18., 24., 3., false),
        (144., 18., 12., 3., false), (171., 18., 24., 3., false), (204., 18., 24., 3., false), (6., 21., 6., 3., false), (39., 21., 18., 3., false), (78., 21., 12., 3., false),
        (105., 21., 24., 3., false), (144., 21., 12., 3., false), (171., 21., 24., 3., false), (204., 21., 24., 3., false), (6., 24., 6., 3., false), (39., 24., 6., 3., false),
        (78., 24., 12., 3., false), (105., 24., 6., 3., false), (123., 24., 6., 3., false), (144., 24., 12., 3., false), (171., 24., 6., 3., false), (189., 24., 6., 3., false),
        (204., 24., 6., 3., false), (222., 24., 6., 3., false), (6., 27., 6., 3., false), (39., 27., 6., 3., false), (78., 27., 12., 3., false), (105., 27., 6., 3., false),
        (123., 27., 6., 3., false), (144., 27., 12., 3., false), (171., 27., 6., 3., false), (189., 27., 6., 3., false), (204., 27., 6., 3., false), (222., 27., 6., 3., false),
        (6., 30., 6., 3., false), (24., 30., 6., 3., false), (39., 30., 6., 3., false), (57., 30., 6., 3., false), (78., 30., 12., 3., false), (105., 30., 6., 3., false),
        (123., 30., 6., 3., false), (144., 30., 12., 3., false), (171., 30., 6., 3., false), (189., 30., 6., 3., false), (204., 30., 6., 3., false), (222., 30., 6., 3., false),
        (6., 33., 24., 3., false), (39., 33., 24., 3., false), (78., 33., 12., 3., false), (105., 33., 6., 3., false), (123., 33., 6., 3., false), (138., 33., 24., 3., false),
        (171., 33., 6., 3., false), (189., 33., 6., 3., false), (204., 33., 6., 3., false), (222., 33., 6., 3., false), (9., 36., 18., 3., false), (39., 36., 24., 3., false),
        (78., 36., 12., 3., false), (105., 36., 6., 3., false), (123., 36., 6., 3., false), (138., 36., 24., 3., false), (171., 36., 6., 3., false), (189., 36., 6., 3., false),
        (204., 36., 6., 3., false), (222., 36., 6., 3., false),
    ];
            let mut logo = el().size(78.0 * 3.0 * k, 14.0 * 3.0 * k).dir(rune::Direction::Ltr);
            for (x, y, w, h, counter) in RECTS {
                logo = logo.child(
                    el().absolute(x * k, y * k).size(w * k, h * k).fill(if counter { weak } else { stem }),
                );
            }
            logo
        }

        fn letter_colors(p: &Pal) -> (rune::Color, rune::Color) {
            let hex = |h: &str| rune::color::hex(h).unwrap_or(rune::Color::BLACK);
            match (p.theme, p.dark) {
                (0, true) => (hex("#7e7e7e"), hex("#343434")),
                (0, false) => (hex("#8f8f8f"), hex("#8f8f8f").alpha(0.3)),
                (_, _) => (p.standard.icon, p.standard.icon.alpha(0.3)),
            }
        }
    }
}

#[cfg(target_arch = "wasm32")]
pub use web::*;
