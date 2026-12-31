// Keep one pending change across all desktop windows. The speech launcher owns
// the machine-local preference, including any explicit model override.
module.exports = function dictation(ctx) {
    const App = ctx.GetService("App");
    const Process = ctx.GetService("Process");
    const Contracts = ctx.GetService("Contracts");
    let provided;
    let busy = false;
    let mode;
    let disposed = false;
    function publish(error) {
        if (disposed) return;
        if (provided) provided.Withdraw();
        provided = Contracts.Provide("cethiah-performance.dictation", { mode, busy, error, request });
    }
    function request(value) {
        if (disposed || busy || (value && value !== "fast" && value !== "accurate")) return;
        busy = true;
        publish();
        task.spawn(async () => {
            const cli = App.CliCommand()?.program;
            const suffix = "/opencode-cli";
            const unavailable = "Install the current Linux speech runtime to choose a model.";
            let error = unavailable;
            try {
                if (cli?.startsWith("/") && cli.endsWith(suffix)) {
                    const out = await Process.RunAsync({
                        program: cli.slice(0, -suffix.length) + "/voice/transcribe",
                        args: value ? ["--cethiah-mode", value] : ["--cethiah-mode"],
                        timeout: 4,
                    });
                    const result = out.stdout.trim();
                    if (out.ok && ["fast", "accurate", "custom"].includes(result)) {
                        mode = result;
                        error = "";
                    } else if (value) {
                        error = "Could not save the dictation preference. Check your profile permissions.";
                    }
                }
            } catch {
                error = unavailable;
            }
            busy = false;
            publish(error);
        });
    }
    ctx.Disposing.Connect(() => { disposed = true; });
    request();
};
