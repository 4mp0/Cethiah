// Extract whole portraits from the approved art. Anchor at the collar and waist,
// not the moving hands or the outer hair silhouette. Requires ImageMagick 7.
import { createHash } from "node:crypto"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, unlinkSync, rmdirSync } from "node:fs"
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

// Register the new eyelids, eye direction and mouth shapes to the same
// collar. Only the first nine cels share an upright, forward-facing head.
const expressions = fileURLToPath(new URL("../docs/companion/cethiah-expression-keys.png", import.meta.url))
for (const [i, x] of [159, 472, 786, 1100, 159, 473, 787, 1100, 159].entries()) {
    const y = [5, 318, 631][Math.floor(i / 4)]
    const key = dir + "sprites/keys/" + (16 + i) + ".webp"
    execFileSync("magick", [expressions, "-crop", "280x304+" + (x - 140) + "+" + y, "+repage", "-resize", "248x280!", "-quality", "96", key])
}

// Bake the mesh offline. No compiler, atlas transforms or motion synthesis at runtime.
const compiler = process.env.CXX || "c++"
const build = mkdtempSync(join(tmpdir(), "cethiah-motion-"))
const binary = join(build, "render")
execFileSync(compiler, ["-std=c++17", "-O2", fileURLToPath(new URL("./render-cethiah-motion.cpp", import.meta.url)), "-lwebp", "-o", binary])
execFileSync(binary, [dir])
unlinkSync(binary)
rmdirSync(build)
manifest.character.visualBrief.hair = { base: "blonde", accent: "golden", balance: "Fully blonde with a swept bun, side locks and burgundy ribbon" }
manifest.character.visualBrief.complexion = "Warm brown morena Filipina"
manifest.character.assetPolicy.assetProvenance = "Original Cethiah companion redesign based on the supplied expression strip. Portrait and expression atlases in docs/companion."
const rates = {
    idle: 15, blink: 60, greeting: 36, happy: 36, annoyed: 36, curious: 36, sleepy: 20,
    thinking: 20, working: 24, concerned: 24, celebrating: 36, affectionate: 36, shy: 36,
    responding: 30, listening: 24,
}
const looping = ["idle", "thinking", "working", "responding", "listening"]
for (const name of looping) rates[name + "Alt"] = rates[name]
manifest.states = {}
for (const [name, fps] of Object.entries(rates)) {
    const frames = Array.from({ length: 60 }, (_, i) => "sprites/motion/" + name + "/" + String(i).padStart(2, "0") + ".webp")
    const unique = new Set(frames.map(frame => createHash("sha256").update(readFileSync(dir + frame)).digest("hex")))
    if (unique.size !== 60) throw new Error(name + " has only " + unique.size + " distinct frames")
    manifest.states[name] = {
        kind: "sprite",
        loop: looping.includes(name.replace(/Alt$/, "")),
        fps, frames, required: name === "idle",
    }
}
writeFileSync(dir + "manifest.json", JSON.stringify(manifest, null, 2) + "\n")
