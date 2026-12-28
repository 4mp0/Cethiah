// Keep requests editable. No workspace context is collected for these guides.
module.exports = {
    study: {
        label: "Study",
        example: "Subnet masks, exam notes, a theorem…",
        tasks: [
            ["Teach me", "Start by checking what I already know. Explain the idea in plain language with one worked example, then ask me to solve a similar problem. Wait for my answer before explaining the solution."],
            ["Quiz me", "Use the material I provide for a practice quiz. Ask one question at a time and wait. Give a hint before revealing an answer, revisit mistakes, and summarize what I should review after five questions."],
            ["Make a plan", "Ask about my deadline, available time and current level if missing. Build a realistic study schedule with short practice sessions, spaced review and a measurable checkpoint for each topic."],
        ],
    },
    research: {
        label: "Research",
        example: "Compare battery chemistries for a field sensor…",
        tasks: [
            ["Investigate", "Define the question and scope. Look for primary evidence and a credible counterexample. Separate established findings from inference, cite only sources you actually consulted, and identify gaps if browsing is unavailable."],
            ["Compare", "Compare the options against the same criteria in a compact table. Include costs, constraints and tradeoffs. State your assumptions and cite sources for claims you can verify. Explain what would change the recommendation."],
            ["Check a claim", "Break the claim into checkable statements. For each, identify supporting and conflicting evidence, link to sources you actually checked, and flag anything still unverified."],
        ],
    },
    tech: {
        label: "Tech",
        example: "Wi-Fi drops, slow SQL, a sensor fault…",
        tasks: [
            ["Diagnose", "Ask for the missing environment details and the exact symptom. Rank likely causes and walk me through the safest diagnostic first. Tell me what each result would mean. Wait for my results before proposing changes."],
            ["Design", "Clarify requirements and constraints. Sketch the components and data flow, compare two possible designs, and explain failure modes, operating cost and how to validate the design."],
            ["Analyze data", "Inspect the supplied data for units, missing values, outliers and bias. Explain your method and show reproducible calculations. Separate observations from possible causes. Ask for the data if it is missing."],
        ],
    },
};
