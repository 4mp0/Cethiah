// Bump the tag with each set of bundled highlights. Local builds share a CLI version.
module.exports = {
    tag: "coding-workbench-1",
    highlights: [
        {
            title: "Start with the current changes",
            description: "Open /coding to see changed files, prepare a review or investigate a failure. Edit the request before sending it.",
        },
        {
            title: "Choose a model for the task",
            description: "Use /compare to compare context and output limits. Open /model for task guidance and look for the Image badge before attaching a screenshot.",
        },
        {
            title: "Show the problem",
            description: "Attach a photo or schematic. On Linux, /capture adds a selected screen region to the draft for review.",
        },
        {
            title: "Build firmware locally",
            description: "Open /hardware in a trusted project to find boards, check toolchains and build with Arduino CLI, PlatformIO or ESP-IDF.",
        },
    ],
};
