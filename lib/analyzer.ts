import type { StructuredMemory } from "./extractor";
import { generateGeminiJson, getGeminiApiKey, stripJsonFences } from "./gemini";

export type ConversationAnalysis = {
    summary: string;
    detailed: string;
    keyPoints: string[];
};

export async function generateAnalysis(memory: StructuredMemory): Promise<ConversationAnalysis> {
    getGeminiApiKey();

    const memoryText = JSON.stringify(memory, null, 2);

    try {
        const content = await generateGeminiJson({
            systemInstruction: "You are a technical analyst. Return only valid JSON with no markdown wrapping.",
            prompt: `Given structured conversation memory, produce three analysis outputs.
Return JSON with exactly these keys:
- summary: string (2-3 sentence executive summary, plain English)
- detailed: string (3-5 paragraph detailed analysis of what was discussed, decisions made, and why they matter)
- keyPoints: string[] (5-8 bullet point key takeaways)

Generate analysis from this structured conversation memory:\n\n${memoryText}`,
            temperature: 0.3,
        });

        if (!content) return buildFallbackAnalysis(memory);

        const parsed = JSON.parse(stripJsonFences(content)) as Partial<ConversationAnalysis>;
        return {
            summary: parsed.summary ?? buildFallbackAnalysis(memory).summary,
            detailed: parsed.detailed ?? buildFallbackAnalysis(memory).detailed,
            keyPoints: Array.isArray(parsed.keyPoints)
                ? parsed.keyPoints
                : buildFallbackAnalysis(memory).keyPoints,
        };
    } catch (err) {
        console.error("[analyzer] AI Analysis error:", err);
        return buildFallbackAnalysis(memory);
    }
}

function buildFallbackAnalysis(memory: StructuredMemory): ConversationAnalysis {
    return {
        summary: memory.overview,
        detailed: [
            memory.overview,
            memory.topics.length > 0
                ? `Topics covered include: ${memory.topics.join(", ")}.`
                : "",
            memory.decisions.length > 0
                ? `Key decisions: ${memory.decisions.join(" | ")}`
                : "",
            memory.unresolved_questions.length > 0
                ? `Open questions remain: ${memory.unresolved_questions.join("; ")}`
                : "",
        ]
            .filter(Boolean)
            .join("\n\n"),
        keyPoints: [
            ...memory.important_points.slice(0, 4),
            ...memory.decisions.slice(0, 2),
            ...memory.action_items.slice(0, 2),
        ].filter(Boolean),
    };
}
