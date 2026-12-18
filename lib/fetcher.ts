import fs from "fs";
import path from "path";
import puppeteer from "puppeteer-core";
import chromium from "@sparticuz/chromium";

export type Message = {
    role: "user" | "assistant" | "system";
    content: string;
};

export type FetchResult =
    | { success: true; messages: Message[]; isDemo: false }
    | { success: false; messages: Message[]; isDemo: boolean; reason: string };

/**
 * Fetches a ChatGPT shared conversation and parses it into an ordered list of messages.
 * Returns an empty array if fetching fails (never silently substitutes demo data).
 */
export async function fetchConversation(url: string): Promise<Message[]> {
    const result = await fetchConversationWithMeta(url);
    return result.messages;
}

export async function fetchConversationWithMeta(url: string): Promise<FetchResult> {
    if (!isHttpUrl(url)) {
        return {
            success: false,
            messages: [],
            isDemo: false,
            reason: "Please enter a valid http(s) URL.",
        };
    }

    const shareId = extractShareId(url);
    if (!shareId) {
        return {
            success: false,
            messages: [],
            isDemo: false,
            reason: "Unsupported URL. Paste a public ChatGPT share link (chatgpt.com/share/...) or switch to 'Paste Chat' mode.",
        };
    }

    const { messages, reason } = await tryChatGPTShareFetch(url, shareId);
    if (messages && messages.length > 0) {
        return { success: true, messages, isDemo: false };
    }

    return {
        success: false,
        messages: [],
        isDemo: false,
        reason:
            reason ??
            `Could not extract messages from share '${shareId}'. The link may be private, expired, or blocked. Try 'Paste Chat' mode instead.`,
    };
}

/**
 * Parses raw pasted conversation text or exported JSON (e.g. ChatGPT conversations.json)
 * into structured messages.
 */
export function parseRawConversation(rawText: string): Message[] {
    const trimmed = rawText.trim();
    if (!trimmed) return [];

    // 1. Try JSON formats first (ChatGPT export JSON, API response, or Message[])
    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
        try {
            const parsed = JSON.parse(trimmed) as unknown;
            const fromApi = parseApiResponse(parsed);
            if (fromApi.length > 0) return fromApi;

            if (Array.isArray(parsed)) {
                const direct = parsed
                    .map((item) => {
                        if (!item || typeof item !== "object") return null;
                        const rec = item as Record<string, unknown>;
                        const role = normalizeRole(String(rec.role ?? ""));
                        const content =
                            typeof rec.content === "string"
                                ? rec.content.trim()
                                : "";
                        if (!role || !content) return null;
                        return { role, content };
                    })
                    .filter((m): m is Message => m !== null);
                if (direct.length > 0) return direct;

                // Handle ChatGPT conversations.json array (take first conversation with mapping)
                for (const conv of parsed) {
                    const fromConv = parseApiResponse(conv);
                    if (fromConv.length > 0) return fromConv;
                }
            }
        } catch {
            // Not valid JSON — fall through to text transcript parsing
        }
    }

    // 2. Parse copied ChatGPT web transcripts ("You said:" / "ChatGPT said:")
    //    or standard role-prefixed transcripts ("[USER]:", "User:", "Assistant:", etc.)
    const turnRegex =
        /^(?:\[(USER|ASSISTANT|SYSTEM)\]:|(You|User|Human|Assistant|ChatGPT|Claude|Gemini|AI|System)\s*(?:said)?:)\s*$/im;
    const inlineTurnRegex =
        /^(?:\[(USER|ASSISTANT|SYSTEM)\]:\s*|(You|User|Human|Assistant|ChatGPT|Claude|Gemini|AI|System):[ \t]+)/i;

    const lines = trimmed.split(/\r?\n/);
    const messages: Message[] = [];
    let currentRole: Message["role"] | null = null;
    let buffer: string[] = [];

    const flush = () => {
        const content = buffer.join("\n").trim();
        if (content && currentRole) {
            messages.push({ role: currentRole, content });
        }
        buffer = [];
    };

    for (const line of lines) {
        const headerMatch = line.match(turnRegex);
        if (headerMatch) {
            flush();
            currentRole = normalizeRole(headerMatch[1] ?? headerMatch[2] ?? "");
            continue;
        }

        const inlineMatch = line.match(inlineTurnRegex);
        if (inlineMatch) {
            flush();
            currentRole = normalizeRole(inlineMatch[1] ?? inlineMatch[2] ?? "");
            const rest = line.slice(inlineMatch[0].length);
            if (rest) buffer.push(rest);
            continue;
        }

        if (currentRole) {
            buffer.push(line);
        }
    }
    flush();

    if (messages.length > 0) {
        return messages;
    }

    // 3. Fallback: treat unstructured text as a single user transcript so it can still be analysed
    return [{ role: "user", content: trimmed }];
}

function normalizeRole(raw: string): Message["role"] | null {
    const r = raw.trim().toLowerCase();
    if (r === "user" || r === "you" || r === "human") return "user";
    if (r === "assistant" || r === "chatgpt" || r === "claude" || r === "gemini" || r === "ai") {
        return "assistant";
    }
    if (r === "system") return "system";
    return null;
}

// ─── Strategy: Puppeteer Share Page & DOM/Hydration Extraction ────────────────

async function resolveBrowserExecutable(): Promise<string> {
    if (process.env.CHROME_EXECUTABLE_PATH && fs.existsSync(process.env.CHROME_EXECUTABLE_PATH)) {
        return process.env.CHROME_EXECUTABLE_PATH;
    }

    const isLocal = process.env.NODE_ENV === "development" || process.platform === "win32";
    if (isLocal) {
        const localAppData = process.env.LOCALAPPDATA ?? "";
        const candidates =
            process.platform === "win32"
                ? [
                      "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
                      "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
                      path.join(localAppData, "Google\\Chrome\\Application\\chrome.exe"),
                      "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
                      "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
                  ]
                : process.platform === "darwin"
                  ? [
                        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
                        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
                    ]
                  : [
                        "/usr/bin/google-chrome",
                        "/usr/bin/chromium",
                        "/usr/bin/chromium-browser",
                    ];

        const found = candidates.find((p) => p && fs.existsSync(p));
        if (found) return found;
    }

    return chromium.executablePath(
        "https://github.com/Sparticuz/chromium/releases/download/v122.0.0/chromium-v122.0.0-pack.tar"
    );
}

async function tryChatGPTShareFetch(
    shareUrl: string,
    shareId: string
): Promise<{ messages: Message[] | null; reason?: string }> {
    let browser = null;

    try {
        const executablePath = await resolveBrowserExecutable();

        browser = await puppeteer.launch({
            args: [
                ...chromium.args,
                "--no-sandbox",
                "--disable-setuid-sandbox",
                "--disable-blink-features=AutomationControlled",
            ],
            defaultViewport: { width: 1920, height: 1080 },
            executablePath,
            headless: true,
        });

        const page = await browser.newPage();

        await page.setUserAgent(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
        );
        page.setDefaultNavigationTimeout(45000);

        console.log(`[fetcher] Visiting URL: ${shareUrl}`);
        await page.goto(shareUrl, { waitUntil: "domcontentloaded" });

        // Wait for either rendered messages, a challenge screen, or network idle
        await Promise.race([
            page.waitForSelector("[data-message-author-role]", { timeout: 12000 }).catch(() => null),
            page.waitForNetworkIdle({ idleTime: 1000, timeout: 12000 }).catch(() => null),
        ]);

        // Detect anti-bot / Cloudflare challenge or inaccessible share page
        const pageStatus = await page.evaluate(() => {
            const title = document.title || "";
            const bodyText = document.body?.innerText || "";
            const hasTurnstile = Boolean(
                document.querySelector('iframe[src*="challenges.cloudflare.com"], .cf-turnstile, #challenge-form')
            );
            const isCloudflareBlock =
                hasTurnstile ||
                /just a moment/i.test(title) ||
                /verify you are human|checking your browser/i.test(bodyText);
            const isNotFound =
                /unable to load conversation|share link not found|conversation not found|404/i.test(
                    bodyText.slice(0, 500)
                );
            return { isCloudflareBlock, isNotFound, title };
        });

        if (pageStatus.isCloudflareBlock) {
            console.warn("[fetcher] Cloudflare challenge detected on share page.");
            return {
                messages: null,
                reason: "ChatGPT's Cloudflare verification blocked automated fetching for this share link. Switch to 'Paste Chat' mode to paste the conversation directly.",
            };
        }

        if (pageStatus.isNotFound) {
            return {
                messages: null,
                reason: "This ChatGPT share link could not be loaded (it may be private, expired, or deleted).",
            };
        }

        // 1. Try __reactRouterContext / __remixContext loaderData
        const remixStateStr = await page.evaluate(() => {
            const win = window as unknown as Record<string, unknown>;
            const ctx = win.__reactRouterContext || win.__remixContext;
            return ctx ? JSON.stringify(ctx) : null;
        });

        if (remixStateStr) {
            try {
                const parsed = JSON.parse(remixStateStr) as {
                    state?: { loaderData?: Record<string, Record<string, unknown>> };
                };
                const loaderData = parsed?.state?.loaderData;
                if (loaderData) {
                    for (const key of Object.keys(loaderData)) {
                        const routeData = loaderData[key];
                        const extracted = parseApiResponse(routeData);
                        if (extracted.length > 0) {
                            console.log(`[fetcher] Extracted ${extracted.length} messages from router loaderData (${key})`);
                            return { messages: extracted };
                        }
                    }
                }
            } catch (err) {
                console.log("[fetcher] Failed parsing __remixContext/__reactRouterContext:", err);
            }
        }

        // 2. Try #__NEXT_DATA__
        const nextDataStr = await page.evaluate(() => {
            const script = document.querySelector("#__NEXT_DATA__");
            return script ? script.innerHTML : null;
        });

        if (nextDataStr) {
            try {
                const parsed = JSON.parse(nextDataStr) as Record<string, unknown>;
                const messages = extractFromNextData(parsed);
                if (messages.length > 0) {
                    console.log(`[fetcher] Extracted ${messages.length} messages from __NEXT_DATA__`);
                    return { messages };
                }
            } catch {
                // ignore
            }
        }

        // 3. Try in-page fetch against ChatGPT share backend endpoints (keeps cookies/session)
        const apiData = await page.evaluate(async (id: string) => {
            const endpoints = [
                `/backend-api/share/${id}`,
                `/backend-api/share/link/${id}`,
            ];
            for (const ep of endpoints) {
                try {
                    const res = await fetch(ep, { credentials: "include" });
                    if (!res.ok) continue;
                    const text = await res.text();
                    if (text.trim().startsWith("{")) {
                        return text;
                    }
                } catch {
                    // try next
                }
            }
            return null;
        }, shareId);

        if (apiData) {
            try {
                const parsed = JSON.parse(apiData) as unknown;
                const messages = parseApiResponse(parsed);
                if (messages.length > 0) {
                    console.log(`[fetcher] Extracted ${messages.length} messages from in-page backend API`);
                    return { messages };
                }
            } catch {
                // ignore
            }
        }

        // 4. Fallback: scrape rendered conversation messages directly from the DOM
        const domMessages = await page.evaluate(() => {
            const nodes = Array.from(document.querySelectorAll("[data-message-author-role]"));
            const extracted: Array<{ role: string; content: string }> = [];

            for (const node of nodes) {
                const role = node.getAttribute("data-message-author-role") || "";
                if (role !== "user" && role !== "assistant" && role !== "system") continue;

                // Prefer markdown/text container inside message node if present
                const contentEl =
                    node.querySelector(".markdown, .whitespace-pre-wrap") ?? node;
                const content = (contentEl as HTMLElement).innerText?.trim() ?? "";
                if (content) {
                    extracted.push({ role, content });
                }
            }
            return extracted;
        });

        if (domMessages.length > 0) {
            const validMessages: Message[] = domMessages.filter(
                (m): m is Message =>
                    m.role === "user" || m.role === "assistant" || m.role === "system"
            );
            if (validMessages.length > 0) {
                console.log(`[fetcher] Extracted ${validMessages.length} messages from rendered DOM`);
                return { messages: validMessages };
            }
        }

        return {
            messages: null,
            reason: `Could not locate conversation data on '${shareUrl}'. ChatGPT may have changed its page format or blocked automated access. Try 'Paste Chat' mode instead.`,
        };
    } catch (error) {
        const msg = error instanceof Error ? error.message : String(error);
        console.error("[fetcher] Puppeteer error:", msg);
        return {
            messages: null,
            reason: `Failed to fetch share link (${msg}). Try 'Paste Chat' mode instead.`,
        };
    } finally {
        if (browser) await browser.close();
    }
}

// ─── Parsers ─────────────────────────────────────────────────────────────────

/**
 * Parses the JSON response from ChatGPT's backend API or router loader data.
 * Handles multiple known response shapes.
 */
function parseApiResponse(data: unknown): Message[] {
    if (!data || typeof data !== "object") return [];
    const d = data as Record<string, unknown>;

    // Shape 1: { linear_conversation: [...] }
    if (Array.isArray(d.linear_conversation)) {
        return flattenLinearConversation(d.linear_conversation);
    }

    // Shape 2: { mapping: { ... } }
    if (d.mapping && typeof d.mapping === "object") {
        return flattenMapping(d.mapping as Record<string, ConvNode>);
    }

    // Shape 3: nested inside { serverResponse: { ... } }
    if (d.serverResponse && typeof d.serverResponse === "object") {
        const res = parseApiResponse(d.serverResponse);
        if (res.length > 0) return res;
    }

    // Shape 4: nested inside { data: { ... } }
    if (d.data && typeof d.data === "object") {
        const res = parseApiResponse(d.data);
        if (res.length > 0) return res;
    }

    // Shape 5: nested inside { conversation: { ... } }
    if (d.conversation && typeof d.conversation === "object") {
        const res = parseApiResponse(d.conversation);
        if (res.length > 0) return res;
    }

    // Shape 6: array of messages directly
    if (Array.isArray(data)) {
        return flattenLinearConversation(data);
    }

    return [];
}

function extractFromNextData(data: Record<string, unknown>): Message[] {
    try {
        const props = data?.props as Record<string, unknown>;
        const pageProps = props?.pageProps as Record<string, unknown>;
        const serverResponse = pageProps?.serverResponse as Record<string, unknown>;
        const shareData = (serverResponse?.data ?? pageProps?.data) as Record<string, unknown>;

        if (!shareData) return [];
        return parseApiResponse(shareData);
    } catch {
        return [];
    }
}

type ConvNode = {
    id?: string;
    parent?: string | null;
    children?: string[];
    message?: {
        author?: { role: string };
        content?: { content_type: string; parts: unknown[] };
        create_time?: number;
        status?: string;
    };
};

function flattenMapping(mapping: Record<string, ConvNode>): Message[] {
    const messages: Message[] = [];

    const root = Object.values(mapping).find(
        (node) => node.parent === null || node.parent === undefined || node.parent === ""
    );

    if (!root) return [];

    let current: ConvNode | undefined = root;

    while (current) {
        const msg = current.message;
        if (msg?.content?.content_type === "text" && msg.author?.role) {
            const role = msg.author.role;
            if (role === "user" || role === "assistant" || role === "system") {
                const content = (msg.content.parts ?? [])
                    .filter((p) => typeof p === "string")
                    .join("\n")
                    .trim();

                if (content) {
                    messages.push({ role, content });
                }
            }
        }

        if (!current.children || current.children.length === 0) {
            break;
        }

        const nextId: string = current.children[0];
        current = mapping[nextId];
    }

    return messages;
}

function flattenLinearConversation(linear: unknown[]): Message[] {
    const messages: Message[] = [];
    for (const item of linear) {
        const node = item as ConvNode;
        const msg = node?.message;
        if (!msg) continue;
        const role = msg.author?.role ?? "";
        if (role !== "user" && role !== "assistant" && role !== "system") continue;
        const content = (msg.content?.parts ?? [])
            .filter((p) => typeof p === "string")
            .join("\n")
            .trim();
        if (content) messages.push({ role: role as "user" | "assistant" | "system", content });
    }
    return messages;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function extractShareId(url: string): string | null {
    try {
        const parsed = new URL(url);
        const host = parsed.hostname.toLowerCase();
        if (!host.includes("chatgpt.com") && !host.includes("chat.openai.com")) {
            return null;
        }
        const match = parsed.pathname.match(/\/share\/(?:e\/)?([a-zA-Z0-9-]+)/i);
        return match ? match[1] : null;
    } catch {
        return null;
    }
}

function isHttpUrl(url: string): boolean {
    return /^https?:\/\//i.test(url);
}

/**
 * Explicit sample conversation for users who click "Try Sample".
 * Never returned silently when a real import fails.
 */
export function getDemoConversation(): Message[] {
    return [
        {
            role: "user",
            content:
                "We are building a multi-tenant B2B analytics SaaS with Next.js 14 App Router and PostgreSQL. Should we use row-level security (RLS) in Postgres or filter tenant_id in our Prisma middleware?",
        },
        {
            role: "assistant",
            content:
                "For strong tenant isolation, PostgreSQL Row-Level Security (RLS) paired with a session variable (`SET LOCAL app.current_tenant_id = ...`) is safer than relying solely on application-layer Prisma filters, because even raw SQL queries or forgotten `where` clauses remain protected. We can still keep `tenantId` in Prisma models for ergonomic typing and query indexing, while enforcing RLS at the database boundary.",
        },
        {
            role: "user",
            content:
                "Let's go with Postgres RLS + Prisma typed models, and use Redis for caching per-tenant dashboard aggregations. Can you summarize the open questions for billing later?",
        },
        {
            role: "assistant",
            content:
                "Sounds like a solid architecture! Remaining open items to decide before launch: (1) whether to bill per seat or per tracked event volume in Stripe, and (2) cache invalidation TTL strategy for real-time vs. hourly dashboard widgets.",
        },
    ];
}
