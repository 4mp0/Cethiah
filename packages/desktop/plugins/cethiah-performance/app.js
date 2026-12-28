const plugin = require("@opencode/plugin");

// A single app owner samples memory, regardless of how many windows are open.
// Use MemAvailable (including reclaimable cache), not MemFree.
module.exports = plugin.defineApp(ctx => {
    const Contracts = ctx.GetService("Contracts");
    const Process = ctx.GetService("Process");
    const linux = ctx.GetService("App").Platform === "linux";
    const preference = ctx.GetService("Store").Value("performance.mode", linux ? "auto" : "balanced");
    let state = { mode: "balanced", preference: "balanced" };
    let provided;
    let timer;
    let generation = 0;

    function publish(next) {
        state = next;
        if (provided) provided.Withdraw();
        provided = Contracts.Provide("cethiah-performance", next);
    }

    async function sample(token) {
        let available;
        let total;
        try {
            const result = await Process.RunAsync({ program: "/usr/bin/cat", args: ["/proc/meminfo"], timeout: 3 });
            if (result.ok) {
                available = Number(/^MemAvailable:\s+(\d+) kB/m.exec(result.stdout)?.[1]);
                total = Number(/^MemTotal:\s+(\d+) kB/m.exec(result.stdout)?.[1]);
            }
        } catch {
            // A sandboxed desktop may not permit reading procfs.
        }
        if (generation !== token) return;
        if (total > 0 && available >= 0 && available <= total) {
            const mib = available / 1024;
            const low = Math.min(1536, Math.max(512, total / 1024 * 0.16));
            const mode = mib < low ? "saver" : mib > low * 1.45 ? "balanced" : state.mode;
            publish({ preference: "auto", mode, available: Math.round(mib), threshold: Math.round(low) });
        } else {
            publish({ preference: "auto", mode: "balanced", unavailable: true });
        }
        timer = task.delay(20, () => sample(token));
    }

    function stop() {
        generation++;
        if (timer) task.cancel(timer);
        timer = null;
    }

    function configure() {
        stop();
        const selected = preference.Get();
        if (linux && selected === "auto") {
            publish({ preference: "auto", mode: state.mode });
            const token = generation;
            timer = task.delay(0.25, () => sample(token));
            return;
        }
        const mode = selected === "saver" ? "saver" : "balanced";
        publish({ preference: mode, mode });
    }

    preference.Changed.Connect(configure);
    ctx.Disposing.Connect(stop);
    configure();
});
