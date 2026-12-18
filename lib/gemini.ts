import { GoogleGenerativeAI } from "@google/generative-ai";

const DEFAULT_GEMINI_MODELS = [
    "gemini-2.5-flash",
    "gemini-3-flash-preview",
    "gemini-2.5-flash-lite",
];

export function getGeminiApiKey(): string {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
        throw new Error(
            "GEMINI_API_KEY is not configured. Create a .env.local file with GEMINI_API_KEY=... and restart the server."
        );
    }
    return apiKey;
}

/**
 * Generates JSON text via Google Gemini, trying GEMINI_MODEL first (if set)
 * or stepping through current Flash models if one returns a 404 model-not-found.
 */
export async function generateGeminiJson({
    systemInstruction,
    prompt,
    temperature = 0.2,
}: {
    systemInstruction: string;
    prompt: string;
    temperature?: number;
}): Promise<string> {
    const apiKey = getGeminiApiKey();
    const genAI = new GoogleGenerativeAI(apiKey);

    const configuredModel = process.env.GEMINI_MODEL?.trim();
    const candidates = configuredModel
        ? [configuredModel, ...DEFAULT_GEMINI_MODELS.filter((m) => m !== configuredModel)]
        : DEFAULT_GEMINI_MODELS;

    let lastError: unknown = null;

    for (const modelName of candidates) {
        try {
            const model = genAI.getGenerativeModel({
                model: modelName,
                systemInstruction,
            });

            const result = await model.generateContent({
                contents: [{ role: "user", parts: [{ text: prompt }] }],
                generationConfig: {
                    responseMimeType: "application/json",
                    temperature,
                },
            });

            return result.response.text();
        } catch (err) {
            lastError = err;
            const msg = err instanceof Error ? err.message : String(err);
            const isModelNotFound = /404|not found|is not supported/i.test(msg);
            if (isModelNotFound && !configuredModel) {
                console.warn(`[gemini] Model '${modelName}' unavailable, trying next candidate...`);
                continue;
            }
            throw new Error(`Gemini request failed (${modelName}): ${msg}`);
        }
    }

    const msg = lastError instanceof Error ? lastError.message : String(lastError);
    throw new Error(`No Gemini Flash model succeeded: ${msg}`);
}

export function stripJsonFences(content: string): string {
    let cleanContent = content.trim();
    if (cleanContent.startsWith("```json")) {
        cleanContent = cleanContent.replace(/^```json\s*/, "").replace(/\s*```$/, "");
    } else if (cleanContent.startsWith("```")) {
        cleanContent = cleanContent.replace(/^```\s*/, "").replace(/\s*```$/, "");
    }
    return cleanContent;
}
