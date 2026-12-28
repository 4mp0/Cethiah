"use strict";

const platforms = [
    { id: "arduino", label: "Arduino", program: "arduino-cli", version: ["version"], build: ["compile"] },
    { id: "pio", label: "PlatformIO", program: "pio", version: ["--version"], build: ["run", "-j", "1"] },
    { id: "idf", label: "ESP-IDF", program: "idf.py", version: ["--version"], build: ["build"] },
];

async function run(Process, program, args, cwd, timeout = 12) {
    try {
        const result = await Process.RunAsync({ program, args, cwd, timeout });
        if (result.timedOut) return { ok: false, text: program + " timed out." };
        const text = [result.stdout, result.stderr].filter(Boolean).join("\n").trim();
        return { ok: result.ok, stdout: result.stdout, text: text || result.error || program + " exited with code " + result.code };
    } catch {
        return { ok: false, text: "Could not start " + program + ". Check the desktop PATH." };
    }
}

function devices(result, key, errors, tool) {
    if (result.ok) {
        try {
            const data = JSON.parse(result.stdout);
            if (Array.isArray(data)) return data;
            if (key && Array.isArray(data[key])) return data[key];
        } catch {
            // Some CLI versions mix informational text with device JSON.
        }
    }
    errors.push(tool + " device discovery failed. Check the CLI output and port permissions.");
    return [];
}

async function inspect(Workspace, Process) {
    const entries = await Workspace.ListDirAsync();
    const names = entries.filter(entry => !entry.isDir).map(entry => entry.name);
    const markers = names.filter(name => /^(platformio\.ini|sdkconfig(?:\.defaults)?|CMakeLists\.txt|Cargo\.toml|pico_sdk_import\.cmake|prj\.conf|.*\.ino)$/i.test(name));
    const detected = names.includes("platformio.ini") ? "pio"
        : names.some(name => /\.ino$/i.test(name)) ? "arduino"
        : names.some(name => /^sdkconfig(\.defaults)?$/.test(name)) ? "idf" : null;
    const tools = [];
    for (const platform of platforms) {
        const version = await run(Process, platform.program, platform.version);
        if (version.ok) tools.push(platform.label);
    }
    const boards = [];
    const errors = [];
    if (tools.includes("Arduino")) {
        const list = await run(Process, "arduino-cli", ["board", "list", "--format", "json"]);
        for (const port of devices(list, "detected_ports", errors, "Arduino")) {
            if (!port?.port?.address) continue;
            const match = port.matching_boards?.[0];
            boards.push({ label: [port.port.address, match?.name, match?.fqbn].filter(Boolean).join(" · "), id: match?.fqbn });
        }
    }
    if (!boards.length && tools.includes("PlatformIO")) {
        const list = await run(Process, "pio", ["device", "list", "--json-output"]);
        for (const device of devices(list, null, errors, "PlatformIO")) {
            if (device?.port) boards.push({ label: [device.port, device.description].filter(Boolean).join(" · ") });
        }
    }
    return { detected, markers, tools, boards: boards.slice(0, 12), errors };
}

function buildArgs(platform, board) {
    if (platform.id !== "arduino") return platform.build;
    if (!/^[\w.-]+:[\w.-]+:[\w.-]+(?::[\w.,=-]+)?$/.test(board)) return null;
    return ["compile", "--fqbn", board, "."];
}

module.exports = { platforms, inspect, run, buildArgs };
