import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { fitWindowBounds } = require("../packages/desktop/plugins/cethiah-companion/character/window-bounds.js");
const display = { workX: 0, workY: 0, workWidth: 1366, workHeight: 768, primary: true };

assert.deepEqual(fitWindowBounds({ x: -1, y: -1, width: 132, height: 142 }, 300, 164, [display]), { x: 1044, y: 582, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 1212, y: 604, width: 132, height: 142 }, 300, 164, [display]), { x: 1044, y: 582, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 1044, y: 582, width: 300, height: 164 }, 132, 142, [display]), { x: 1212, y: 604, width: 132, height: 142 });
assert.deepEqual(fitWindowBounds({ x: 500, y: 240, width: 132, height: 142 }, 300, 164, [display]), { x: 500, y: 240, width: 300, height: 164 });
assert.deepEqual(fitWindowBounds({ x: 0, y: 0, width: 132, height: 142 }, 300, 164, [display]), { x: 22, y: 22, width: 300, height: 164 });
console.log("companion window bounds: 5 checks passed");
