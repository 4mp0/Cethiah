// Linux reports reclaimable memory in KiB. The gap between entry and recovery
// keeps one large allocation from toggling animation and cache reclamation.
module.exports = function reading(text, previous) {
    const available = Number(/^MemAvailable:\s+(\d+) kB/m.exec(text)?.[1]);
    const total = Number(/^MemTotal:\s+(\d+) kB/m.exec(text)?.[1]);
    if (!(total > 0 && available >= 0 && available <= total)) {
        // A timeout under pressure is not evidence of recovery.
        return { preference: "auto", mode: previous, unavailable: true };
    }
    const mib = available / 1024;
    const low = Math.min(1536, Math.max(512, total / 1024 * 0.16));
    const recovery = low * 1.45;
    // Linux PSI reports how much time all runnable tasks were stalled on
    // memory. Swap churn can freeze the desktop even with reclaimable RAM.
    const full = Number(/^full\s+avg10=(\d+(?:\.\d+)?)\s/m.exec(text)?.[1]);
    const pressure = full >= 0 && full <= 100 ? full : null;
    const stalled = pressure !== null && pressure >= 2;
    const recovered = mib > recovery && (pressure === null || pressure <= 0.5);
    return {
        preference: "auto",
        mode: mib < low || stalled ? "saver" : recovered ? "balanced" : previous,
        pressure,
        stalled,
        available: Math.round(mib),
        threshold: Math.round(low),
        recovery: Math.round(recovery),
    };
};
