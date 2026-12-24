//! The Linux companion's host owns the tray. On Windows only the hidden last window owns it.

use opencode_i18n::t;
use opencode_kernel::Slot;
use rune::{AppHandle, Tray, TrayError, TrayEvent, TrayIcon, TrayItem, TraySpec};

use crate::App;

pub(super) static ICON: Slot<Tray> = Slot::new();
#[cfg(target_os = "linux")]
pub(super) static STARTED: Slot<()> = Slot::new();

pub(super) fn create(app: AppHandle<App>) -> Result<Tray, TrayError> {
    let product = crate::launch::product();
    #[cfg(target_os = "linux")]
    let png = include_bytes!("../../../assets/cethiah-tray.png");
    #[cfg(windows)]
    let png: &[u8] = if matches!(option_env!("OPENCODE_RUNE_BUILD_CHANNEL"), Some("stable")) {
        include_bytes!("../../../assets/icon-prod/32x32.png")
    } else {
        include_bytes!("../../../assets/icon-dev/32x32.png")
    };
    let name = if cfg!(target_os = "linux") { "Cethiah" } else { product.name() };
    let spec = TraySpec::new(product.id(), name, TrayIcon::from_png(png)?)
        .tooltip(name)
        .menu(vec![
            TrayItem::action("open", t!("common.open")),
            #[cfg(target_os = "linux")]
            TrayItem::action("companion", "Show / hide companion"),
            TrayItem::Separator,
            TrayItem::action("quit", t!("desktop.backgroundNotice.quit")),
        ]);
    Tray::new(spec, move |event| match event {
        TrayEvent::Activate { .. } => app.open(),
        TrayEvent::Menu(id) if id == "open" => app.open(),
        #[cfg(target_os = "linux")]
        TrayEvent::Menu(id) if id == "companion" => app.update(|s, tx| {
            crate::plugin_host::run_command(s, "cethiah-companion.toggle", tx);
        }),
        #[cfg(target_os = "linux")]
        TrayEvent::HostChanged(false) => app.update(|s, _| {
            if s.window.hidden {
                s.reveal();
            }
        }),
        TrayEvent::Menu(id) if id == "quit" => app.update(|s, tx| s.quit(tx)),
        _ => {}
    })
}
