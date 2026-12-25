import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { fitWindowBounds } = require("../packages/desktop/plugins/cethiah-companion/character/window-bounds.js");
const { companionWindowsToPin } = require("../packages/desktop/plugins/cethiah-companion/character/hyprland-workspace.js");
const display = { workX: 0, workY: 0, workWidth: 1366, workHeight: 768, primary: true };

assert.deepEqual(fitWindowBounds({ x: -1, y: -1, width: 132, height: 142 }, 300, 164, [display]), { x: 1044, y: 582, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 1212, y: 604, width: 132, height: 142 }, 300, 164, [display]), { x: 1044, y: 582, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 1044, y: 582, width: 300, height: 164 }, 132, 142, [display]), { x: 1212, y: 604, width: 132, height: 142 });
assert.deepEqual(fitWindowBounds({ x: 500, y: 240, width: 132, height: 142 }, 300, 164, [display]), { x: 500, y: 240, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 0, y: 0, width: 132, height: 142 }, 300, 164, [display]), { x: 22, y: 22, width: 300, height: 164 });
assert.deepEqual(companionWindowsToPin(null), []);
assert.deepEqual(companionWindowsToPin([
    { title: "Cethiah", class: "ai.cethiah.desktop", address: "0x123", pinned: false },
    { title: "Cethiah Companion", class: "other.app", address: "0x456", pinned: false },
    { title: "Cethiah Companion", class: "ai.cethiah.desktop", address: "0x789", pinned: false },
    { title: "Cethiah Companion", class: "ai.opencode.desktop.local", address: "0xabc", pinned: true },
    { title: "Cethiah Companion", class: "ai.cethiah.desktop", address: "invalid", pinned: false },
]), [{ address: "0x789", pinned: false }, { address: "0xabc", pinned: true }]);
console.log("companion window bounds and Hyprland window selection checks passed");
