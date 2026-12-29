"use strict";

const platforms = [
    {
        id: "arduino", label: "Arduino", program: "arduino-cli", version: ["version"],
        setup: "Install Arduino CLI and the core for your board. Add arduino-cli to PATH and restart Cethiah.",
        guide: "https://docs.arduino.cc/arduino-cli/installation/",
        project: "Open the sketch folder containing your .ino file.",
    },
    {
        id: "pio", label: "PlatformIO", program: "pio", version: ["--version"], build: ["run", "-j", "1"],
        setup: "Install PlatformIO Core and enable its shell commands. Restart Cethiah with pio on PATH.",
        guide: "https://docs.piolabs.com/core/install",
        project: "Open the folder containing platformio.ini.",
    },
    {
        id: "idf", label: "ESP-IDF", program: "idf.py", version: ["--version"], build: ["build"],
        setup: "Install ESP-IDF and open its development terminal. Launch Cethiah there so it inherits the IDF environment.",
        guide: "https://docs.espressif.com/projects/esp-idf/en/latest/esp32/get-started/",
        project: "Open the ESP-IDF project root containing CMakeLists.txt.",
    },
];

async function run(Process, program, args, cwd, timeout = 12) {
    try {
        const env = program === "idf.py" ? { IDF_PY_BUILD_JOBS: "1" }
            : program === "pio" ? { PLATFORMIO_DISABLE_PROGRESSBAR: "true", PLATFORMIO_SETTING_ENABLE_TELEMETRY: "no" } : {};
        const result = await Process.RunAsync({ program, args, cwd, timeout, env });
        if (result.timedOut) return { ok: false, text: program + " timed out after " + timeout + " seconds." };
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

async function project(Workspace) {
    try {
        const entries = await Workspace.ListDirAsync();
        const names = entries.filter(entry => !entry.isDir).map(entry => entry.name);
        const markers = names.filter(name => /^(platformio\.ini|sdkconfig(?:\.defaults)?|CMakeLists\.txt|Cargo\.toml|pico_sdk_import\.cmake|prj\.conf|.*\.ino)$/i.test(name)).slice(0, 16);
        const detected = names.includes("platformio.ini") ? "pio"
            : names.some(name => /\.ino$/i.test(name)) ? "arduino"
            : names.some(name => /^sdkconfig(\.defaults)?$/.test(name)) ? "idf" : null;
        return { markers, detected };
    } catch {
        return { markers: [], error: "Could not read the project folder. Check its location and permissions." };
    }
}

async function inspect(Workspace, Process) {
    const [folder, probes] = await Promise.all([
        project(Workspace),
        Promise.all(platforms.map(platform => run(Process, platform.program, platform.version, undefined, platform.id === "idf" ? 45 : 12))),
    ]);
    const tools = platforms.filter((_, index) => probes[index].ok).map(platform => platform.label);
    const versions = platforms.flatMap((platform, i) => {
        if (!probes[i].ok) return [];
        const version = probes[i].stdout?.match(/\b[vV]?(\d+\.\d+(?:\.\d+)?(?:-[\w.-]+)?)\b/);
        return [version ? platform.label + " " + version[1] : platform.label];
    });
    const boards = [];
    const unknown = new Set();
    const identified = new Set();
    const errors = [];
    // Arduino and PlatformIO can both report the same generic serial port.
    // Prefer recognized board IDs, then USB descriptions, then unnamed ports.
    if (tools.includes("Arduino")) {
        const list = await run(Process, "arduino-cli", ["board", "list", "--json"]);
        for (const port of devices(list, "detected_ports", errors, "Arduino")) {
            const address = port?.port?.address;
            if (!address) continue;
            const matches = port.matching_boards || [];
            if (!matches.length) unknown.add(address);
            for (const match of matches) {
                identified.add(address);
                boards.push({ label: [address, match.name, match.fqbn].filter(Boolean).join(" · "), id: match.fqbn });
            }
        }
    }
    if (tools.includes("PlatformIO") && (!boards.length || unknown.size)) {
        const list = await run(Process, "pio", ["device", "list", "--json-output"]);
        for (const device of devices(list, null, errors, "PlatformIO")) {
            if (!device?.port || identified.has(device.port)) continue;
            const description = device.description?.trim();
            if (!description || /^n\/a$/i.test(description)) {
                // PlatformIO also enumerates unused motherboard UARTs on Linux.
                if (!/^\/dev\/ttyS\d+$/.test(device.port)) unknown.add(device.port);
                continue;
            }
            identified.add(device.port);
            boards.push({ label: device.port + " · " + description });
        }
    }
    for (const address of identified) unknown.delete(address);
    if (boards.length > 12) errors.push("Showing the first 12 device matches.");
    return { ...folder, tools, versions, boards: boards.slice(0, 12), ports: [...unknown], errors };
}

function buildArgs(platform, board) {
    if (platform.id !== "arduino") return platform.build;
    if (!/^[\w.-]+:[\w.-]+:[\w.-]+(?::[\w.,=-]+)?$/.test(board)) return null;
    return ["compile", "--jobs", "1", "--fqbn", board, "."];
}

module.exports = { platforms, inspect, run, buildArgs };
