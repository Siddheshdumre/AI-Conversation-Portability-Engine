import { NextRequest, NextResponse } from "next/server";
import {
    fetchConversationWithMeta,
    getDemoConversation,
    parseRawConversation,
    type Message,
} from "@/lib/fetcher";
import { extractMemory } from "@/lib/extractor";
import { generateAnalysis } from "@/lib/analyzer";
import { compressForExport } from "@/lib/compressor";
import { estimateMessagesTokens } from "@/lib/tokenizer";
import { getConversationStats } from "@/lib/chunker";

export const maxDuration = 60;

type ImportRequestBody = {
    url?: string;
    rawText?: string;
    sample?: boolean;
};

export async function POST(request: NextRequest) {
    try {
        const body = (await request.json()) as ImportRequestBody;
        const { url, rawText, sample } = body;

        if (!process.env.GEMINI_API_KEY?.trim()) {
            return NextResponse.json(
                {
                    error: "GEMINI_API_KEY is missing. Add GEMINI_API_KEY=... to .env.local in the project root and restart the dev server.",
                },
                { status: 400 }
            );
        }

        let messages: Message[] = [];
        let isDemoData = false;

        if (sample) {
            messages = getDemoConversation();
            isDemoData = true;
        } else if (typeof rawText === "string" && rawText.trim().length > 0) {
            messages = parseRawConversation(rawText);
        } else if (typeof url === "string" && url.trim().length > 0) {
            try {
                new URL(url.trim());
            } catch {
                return NextResponse.json({ error: "Invalid URL format." }, { status: 400 });
            }

            const fetchResult = await fetchConversationWithMeta(url.trim());
            if (!fetchResult.success) {
                return NextResponse.json(
                    {
                        error:
                            fetchResult.reason ||
                            "Could not extract messages from this link. It may be private, expired, or blocked by Cloudflare.",
                    },
                    { status: 422 }
                );
            }
            messages = fetchResult.messages;
            isDemoData = fetchResult.isDemo;
        } else {
            return NextResponse.json(
                { error: "Provide either a share URL or pasted conversation text." },
                { status: 400 }
            );
        }

        if (messages.length === 0) {
            return NextResponse.json(
                {
                    error: "Could not extract any messages from the input. Try pasting the conversation text directly.",
                },
                { status: 422 }
            );
        }

        // Step 2: Analyse conversation size and determine strategy
        const stats = getConversationStats(messages);
        const tokenCount = estimateMessagesTokens(messages);

        console.log(
            `[import] ${messages.length} messages | ~${stats.totalTokens} tokens | strategy: ${stats.strategy} | chunks: ~${stats.estimatedChunks}`
        );

        // Step 3: Extract structured memory (auto-routes to chunked pipeline if large)
        const memory = await extractMemory(messages);

        // Step 4: Generate analysis from memory
        const analysis = await generateAnalysis(memory);

        // Step 5: Build default export (Balanced, GPT)
        const exportText = compressForExport(memory, "GPT", "Balanced");

        return NextResponse.json({
            success: true,
            messages,
            memory,
            analysis,
            exportText,
            tokenCount,
            isDemoData,
            conversationStats: {
                totalTokens: stats.totalTokens,
                estimatedChunks: stats.estimatedChunks,
                isLarge: stats.isLarge,
                strategy: stats.strategy,
            },
        });
    } catch (err) {
        const message = err instanceof Error ? err.message : "Internal server error.";
        console.error("[/api/import]", err);
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
