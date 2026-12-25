"use strict";

// Hyprland owns workspace pinning for Wayland windows. Only select this
// application's companion, never the main window or another application.
function companionWindowsToPin(clients) {
    if (!Array.isArray(clients)) return [];
    return clients
        .filter((client) => client && client.title === "Cethiah Companion" &&
            ["ai.cethiah.desktop", "ai.opencode.desktop.local"].includes(client.class) &&
            typeof client.address === "string" && /^0x[0-9a-f]+$/i.test(client.address))
        .map((client) => ({ address: client.address, pinned: client.pinned === true }));
}

module.exports = { companionWindowsToPin };
