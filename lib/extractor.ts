import type { Message } from "./fetcher";
import { generateGeminiJson, getGeminiApiKey, stripJsonFences } from "./gemini";
import {
    chunkMessages,
    getConversationStats,
    LARGE_CHAT_THRESHOLD,
} from "./chunker";
import { mergeMemories, hierarchicalMerge } from "./merger";
import {
    extractCodeBlocks,
    deduplicateCodeBlocks,
    selectTopCodeBlocks,
    summarizeCodeBlock,
} from "./code-extractor";

export type StructuredMemory = {
    overview: string;
    topics: string[];
    decisions: string[];
    important_points: string[];
    code_references: string[];
    assumptions: string[];
    unresolved_questions: string[];
    action_items: string[];
};

const EXTRACTION_SYSTEM_PROMPT = `You are an AI conversation memory extraction engine.
Extract structured memory from this conversation segment without losing important context.
Return a JSON object with EXACTLY these keys:
- overview: string (1-2 sentence summary of what THIS SEGMENT covers)
- topics: string[] (main topics discussed in this segment)
- decisions: string[] (key decisions made)
- important_points: string[] (important information, facts, or conclusions)
- code_references: string[] (files, functions, APIs, or technical artifacts mentioned)
- assumptions: string[] (assumptions made during the conversation)
- unresolved_questions: string[] (open questions or unresolved items)
- action_items: string[] (concrete next steps or tasks mentioned)
Respond ONLY with valid JSON. Do not wrap in markdown code blocks.`;

/**
 * Main entry point. Automatically routes to single or chunked extraction
 * depending on conversation size. Returns merged StructuredMemory.
 */
export async function extractMemory(messages: Message[]): Promise<StructuredMemory> {
    getGeminiApiKey();

    const { totalTokens, strategy } = getConversationStats(messages);
    console.log(`[extractor] ${messages.length} messages, ~${totalTokens} tokens, strategy: ${strategy}`);

    // Gemini Flash handles 1M tokens natively, but keep chunked path for huge chats
    if (totalTokens <= LARGE_CHAT_THRESHOLD) {
        return extractSinglePass(messages);
    }

    return extractChunked(messages, strategy === "hierarchical");
}

/**
 * Extracts memory from a conversation in a single Gemini call.
 */
async function extractSinglePass(messages: Message[]): Promise<StructuredMemory> {
    const conversationText = formatMessages(messages);

    const responseText = await generateGeminiJson({
        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
        prompt: `Extract memory from this conversation:\n\n${conversationText.slice(0, 400_000)}`,
        temperature: 0.2,
    });

    const parsed = parseMemoryResponse(responseText);
    if (!parsed) {
        throw new Error("Gemini returned an empty or invalid JSON memory response.");
    }
    return parsed;
}

/**
 * Splits massive conversations into chunks, extracts memory from each, then merges.
 * Also augments code_references with real extracted code block summaries.
 */
async function extractChunked(
    messages: Message[],
    useHierarchical: boolean
): Promise<StructuredMemory> {
    const chunks = chunkMessages(messages);

    console.log(`[extractor] Processing ${chunks.length} chunks (hierarchical: ${useHierarchical})`);

    const BATCH_SIZE = 4;
    const chunkMemories: StructuredMemory[] = [];

    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
        const batch = chunks.slice(i, i + BATCH_SIZE);
        const batchResults = await Promise.all(
            batch.map(async (chunk) => {
                const text = formatMessages(chunk.messages);
                try {
                    const responseText = await generateGeminiJson({
                        systemInstruction: EXTRACTION_SYSTEM_PROMPT,
                        prompt: `Extract memory from conversation segment ${chunk.index + 1}:\n\n${text.slice(0, 400_000)}`,
                        temperature: 0.2,
                    });
                    return parseMemoryResponse(responseText);
                } catch (err) {
                    console.error(`[extractor] Chunk ${chunk.index} error:`, err);
                    return null;
                }
            })
        );

        chunkMemories.push(...batchResults.filter((m): m is StructuredMemory => m !== null));
    }

    if (chunkMemories.length === 0) {
        throw new Error("All Gemini chunk extraction calls failed. Check your GEMINI_API_KEY and rate limits.");
    }

    const merged = useHierarchical
        ? hierarchicalMerge(chunkMemories)
        : mergeMemories(chunkMemories);

    const rawCodeBlocks = extractCodeBlocks(messages);
    const deduped = deduplicateCodeBlocks(rawCodeBlocks);
    const topBlocks = selectTopCodeBlocks(deduped, 2000);

    if (topBlocks.length > 0) {
        const realCodeRefs = topBlocks.map(summarizeCodeBlock);
        const combined = [...realCodeRefs, ...merged.code_references];
        const seen = new Set<string>();
        merged.code_references = combined.filter((ref) => {
            const key = ref.toLowerCase().slice(0, 40);
            if (seen.has(key)) return false;
            seen.add(key);
            return true;
        });
    }

    return merged;
}

function formatMessages(messages: Message[]): string {
    return messages
        .map((m) => `[${m.role.toUpperCase()}]: ${m.content}`)
        .join("\n\n");
}

function parseMemoryResponse(content: string | undefined | null): StructuredMemory | null {
    if (!content) return null;
    try {
        const parsed = JSON.parse(stripJsonFences(content)) as Partial<StructuredMemory>;
        return {
            overview: parsed.overview ?? "",
            topics: Array.isArray(parsed.topics) ? parsed.topics : [],
            decisions: Array.isArray(parsed.decisions) ? parsed.decisions : [],
            important_points: Array.isArray(parsed.important_points) ? parsed.important_points : [],
            code_references: Array.isArray(parsed.code_references) ? parsed.code_references : [],
            assumptions: Array.isArray(parsed.assumptions) ? parsed.assumptions : [],
            unresolved_questions: Array.isArray(parsed.unresolved_questions) ? parsed.unresolved_questions : [],
            action_items: Array.isArray(parsed.action_items) ? parsed.action_items : [],
        };
    } catch {
        console.error("[extractor] JSON Parse error for payload:", content.substring(0, 100), "...");
        return null;
    }
}
