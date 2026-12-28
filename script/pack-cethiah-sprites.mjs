// Extract whole portraits from the approved art. Anchor at the collar and waist,
// not the moving hands or the outer hair silhouette. Requires ImageMagick 7.
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync, mkdirSync } from "node:fs"
import { fileURLToPath } from "node:url"

const dir = fileURLToPath(new URL("../packages/desktop/plugins/cethiah-companion/character/", import.meta.url))
const source = fileURLToPath(new URL("../docs/companion/cethiah-blonde.png", import.meta.url))
const manifest = JSON.parse(readFileSync(dir + "manifest.json", "utf8"))
const anchors = [189, 482, 778, 1074, 193, 487, 754, 1077, 185, 482, 784, 1094, 187, 481, 773, 1080]
const bottoms = [309, 615, 921, 1238]
mkdirSync(dir + "sprites/keys", { recursive: true })
const keys = anchors.map((x, index) => {
    const path = "sprites/keys/" + String(index).padStart(2, "0") + ".webp"
    const y = bottoms[Math.floor(index / 4)] - 304
    execFileSync("magick", [source, "-crop", "270x304+" + (x - 135) + "+" + y, "+repage", "-resize", "248x280!", "-quality", "94", dir + path])
    return path
})
execFileSync("magick", ["montage", ...keys.map(file => dir + file), "-background", "none", "-geometry", "+0+0", "-tile", "4x4", "-quality", "95", dir + "sprites/expressions.webp"])

// Repeated references hold a drawing without decoding additional textures.
const hold = (key, ticks) => Array(ticks).fill(key)
function clip(fps, loop, ...ticks) {
    return { kind: "sprite", loop, fps, frames: ticks.flat().map(key => keys[key]) }
}
manifest.character.visualBrief.hair = { base: "blonde", accent: "golden", balance: "Fully blonde with a swept bun, side locks and burgundy ribbon" }
manifest.character.visualBrief.complexion = "Warm brown morena Filipina"
manifest.character.assetPolicy.assetProvenance = "Original Cethiah companion redesign based on the supplied expression strip. Source atlas in docs/companion."
manifest.states = {
    idle: { ...clip(1, true, 0), required: true },
    blink: clip(24, false, 0, 1, 2, 2, 1, 0),
    greeting: clip(8, false, 4, 4, 5, 5, 4, 4, 5, 5, 4, 7, 7, 7, 4),
    happy: clip(6, false, 7, 7, 4, 4, 7),
    annoyed: clip(8, false, hold(12, 6), 13, 13, 12),
    curious: clip(5, false, 8, 8, 8, 9, 9, 9, 8),
    sleepy: clip(6, false, 1, 1, 2, 2, 2, 2, 1),
    thinking: clip(5, true, hold(8, 9), hold(9, 6), hold(8, 4)),
    working: clip(10, true, hold(12, 27), 13, 13, hold(12, 7)),
    concerned: clip(6, false, 14),
    celebrating: clip(6, false, 15, 15, 15, 15, 7, 7, 7, 15),
    affectionate: clip(6, false, 6, 6, 6, 6, 6, 0, 2, 2, 0),
    shy: clip(7, false, 1, 1, 2, 2, 2, 2, 1, 0),
    responding: clip(7, true, 3, 3, 0, 3, 3, 3, 0, 0, 3, 3, 0, 1, 2, 1, 0),
    listening: clip(5, true, hold(10, 7), hold(11, 4), hold(10, 3)),
}
writeFileSync(dir + "manifest.json", JSON.stringify(manifest, null, 2) + "\n")
