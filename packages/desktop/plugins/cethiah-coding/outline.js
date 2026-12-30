// Prepare a local draft. The selected model fills in the details only on send.
const plans = {
    General: [
        "Describe the outcome and what would count as success.",
        "List the constraints and any decisions that could change the approach.",
        "Break the work into ordered steps with a result for each.",
        "Give me a first action and a way to check the finished result.",
    ],
    Build: [
        "Define the smallest useful version and its acceptance criteria.",
        "Identify affected components, interfaces and dependencies.",
        "Sequence the changes into small, independently verifiable steps.",
        "Include a user walkthrough, failure cases and a rollback path.",
    ],
    Fix: [
        "State the observed failure and the expected behavior.",
        "Give the shortest reproduction and rank likely causes by evidence.",
        "Choose a diagnostic that distinguishes those causes before proposing a fix.",
        "Describe how to verify the fix and catch regressions.",
    ],
    Study: [
        "Set a measurable learning goal and check prerequisites.",
        "Order the topics from foundations to applications.",
        "Pair each topic with a worked example and an independent exercise.",
        "Schedule review and a final self-check using the time I have.",
    ],
    Research: [
        "Frame a precise question and set comparison criteria.",
        "Identify primary sources and a credible counterexample to look for.",
        "Explain how to compare evidence and handle conflicting results.",
        "Specify the deliverable and how to distinguish findings from open questions.",
    ],
};

function suggest(text) {
    if (/\b(study|learn|exam|revision|practice|teach|quiz|course)\b/i.test(text)) return "Study";
    if (/\b(research|compare|evaluate|survey|versus|vs|literature)\b/i.test(text)) return "Research";
    if (/\b(fix|error|fails?|broken|crash(?:es)?|debug|diagnose|bug|troubleshoot)\b/i.test(text)) return "Fix";
    if (/\b(build|add|design|make|create|implement|develop|deploy|install|write)\b/i.test(text)) return "Build";
    return "General";
}

function instructions(kind) {
    return [
        "Write a plan for this request. Use headings for the goal, steps and success criteria. Wait for approval before taking action.",
        ...plans[kind].map((step, index) => (index + 1) + ". " + step),
        "Use a checklist for the steps. Label assumptions and ask only questions that would change the plan.",
    ].join("\n");
}

module.exports = { kinds: Object.keys(plans), suggest, instructions };
