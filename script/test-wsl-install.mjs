import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const runtime = require("../packages/desktop/plugins/wsl/runtime.js");

assert.equal(runtime.installScript("local"), null);
assert.equal(runtime.installScript("2.6.6"), null);
console.log("[wsl-install] Automatic installs stay disabled until a Cethiah CLI artifact is available.");
