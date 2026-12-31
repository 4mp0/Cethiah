const plugin = require("@opencode/plugin");
const reading = require("./memory");

// A single app owner samples memory, regardless of how many windows are open.
// Use MemAvailable (including reclaimable cache), not MemFree.
module.exports = plugin.defineApp(ctx => {
    const Contracts = ctx.GetService("Contracts");
    const Process = ctx.GetService("Process");
    const linux = ctx.GetService("App").Platform === "linux";
    const preference = ctx.GetService("Store").Value("performance.mode", linux ? "auto" : "balanced");
    let state = { mode: "balanced", preference: "balanced" };
    let timer;
    let generation = 0;

    function publish(next) {
        state = next;
        Contracts.Provide("cethiah-performance", next);
    }

    async function sample(token) {
        let text = "";
        try {
            // cat still returns meminfo on stdout on kernels without PSI.
            const result = await Process.RunAsync({
                program: "/usr/bin/cat", args: ["/proc/meminfo", "/proc/pressure/memory"], timeout: 3,
            });
            if (!result.timedOut) text = result.stdout;
        } catch {
            // A sandboxed desktop may not permit reading procfs.
        }
        if (generation !== token) return;
        const next = reading(text, state.mode);
        if (!next.unavailable || !state.unavailable) publish(next);
        timer = task.delay(10, () => sample(token));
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

    if (linux) require("./dictation")(ctx);
    preference.Changed.Connect(configure);
    ctx.Disposing.Connect(stop);
    configure();
});
