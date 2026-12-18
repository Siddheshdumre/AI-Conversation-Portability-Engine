"use client";

import { useMemo, useState, useCallback, useEffect } from "react";
import Input from "@/components/Input";
import Button from "@/components/Button";
import LoadingSpinner from "@/components/LoadingSpinner";
import Toast from "@/components/Toast";
import Sidebar from "./components/Sidebar";
import ChatPreview from "./components/ChatPreview";
import AnalysisTabs from "./components/AnalysisTabs";
import type { StructuredMemory } from "@/lib/extractor";
import type { ConversationAnalysis } from "@/lib/analyzer";

export type Message = {
  role: "user" | "assistant" | "system";
  content: string;
};

type ImportedChat = {
  title: string;
  url: string;
  tokenCount: number;
};

type InputMode = "url" | "paste";

const loadingSteps = ["Fetching", "Parsing", "Extracting", "Analyzing"];

export default function DashboardPage() {
  const [inputMode, setInputMode] = useState<InputMode>("url");
  const [chatLink, setChatLink] = useState("");
  const [rawText, setRawText] = useState("");
  const [loading, setLoading] = useState(false);
  const [stepIndex, setStepIndex] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [memory, setMemory] = useState<StructuredMemory | null>(null);
  const [analysis, setAnalysis] = useState<ConversationAnalysis | null>(null);
  const [exportText, setExportText] = useState("");
  const [tokenCount, setTokenCount] = useState<number>(0);
  const [importedChats, setImportedChats] = useState<ImportedChat[]>([]);
  const [activeTab, setActiveTab] = useState("Summary");
  const [selectedModel, setSelectedModel] = useState("GPT");
  const [compressionLevel, setCompressionLevel] = useState("Balanced");
  const [toast, setToast] = useState(false);
  const [isDemoData, setIsDemoData] = useState(false);
  const [geminiConfigured, setGeminiConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d: { geminiConfigured?: boolean }) => {
        setGeminiConfigured(Boolean(d.geminiConfigured));
      })
      .catch(() => setGeminiConfigured(null));
  }, []);

  const canImportUrl = useMemo(() => /^https?:\/\/.+/.test(chatLink.trim()), [chatLink]);
  const canImportPaste = useMemo(() => rawText.trim().length > 0, [rawText]);

  const runImport = useCallback(
    async (options?: { sample?: boolean }) => {
      const useSample = Boolean(options?.sample);

      if (!useSample) {
        if (inputMode === "url" && !canImportUrl) {
          setError("Enter a valid http(s) URL.");
          return;
        }
        if (inputMode === "paste" && !canImportPaste) {
          setError("Paste a conversation transcript or JSON export.");
          return;
        }
      }

      setError(null);
      setLoading(true);
      setStepIndex(0);

      const stepInterval = setInterval(() => {
        setStepIndex((prev) => Math.min(prev + 1, loadingSteps.length - 1));
      }, 1200);

      try {
        const payload = useSample
          ? { sample: true }
          : inputMode === "paste"
            ? { rawText: rawText.trim() }
            : { url: chatLink.trim() };

        const res = await fetch("/api/import", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });

        const data = (await res.json()) as {
          success?: boolean;
          error?: string;
          messages?: Message[];
          memory?: StructuredMemory;
          analysis?: ConversationAnalysis;
          exportText?: string;
          tokenCount?: number;
          isDemoData?: boolean;
        };

        if (!res.ok || !data.success) {
          setError(data.error ?? "Import failed. Try again.");
          return;
        }

        setMessages(data.messages ?? []);
        setMemory(data.memory ?? null);
        setAnalysis(data.analysis ?? null);
        setExportText(data.exportText ?? "");
        setTokenCount(data.tokenCount ?? 0);
        setIsDemoData(data.isDemoData ?? false);

        const sourceLabel = useSample
          ? "Sample thread"
          : inputMode === "paste"
            ? "Pasted chat"
            : chatLink.trim();
        const title =
          data.memory?.overview?.slice(0, 48) ??
          (inputMode === "url" && !useSample ? new URL(chatLink.trim()).hostname : sourceLabel);

        setImportedChats((prev) =>
          [{ title, url: sourceLabel, tokenCount: data.tokenCount ?? 0 }, ...prev].slice(0, 7)
        );
        setActiveTab("Summary");
      } catch {
        setError("Network error. Check your connection and try again.");
      } finally {
        clearInterval(stepInterval);
        setLoading(false);
      }
    },
    [canImportPaste, canImportUrl, chatLink, inputMode, rawText]
  );

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLInputElement>) => {
      if (e.key === "Enter") void runImport();
    },
    [runImport]
  );

  return (
    <main className="min-h-screen bg-bg text-ink lg:h-screen lg:overflow-hidden">
      <div className="flex min-h-screen flex-col divide-y divide-ink/10 lg:grid lg:h-full lg:min-h-0 lg:grid-cols-[220px_1fr_320px] lg:divide-x lg:divide-y-0">
        <Sidebar importedChats={importedChats} geminiConfigured={geminiConfigured} />

        <section className="flex min-h-0 flex-col divide-y divide-ink/10 lg:h-full lg:overflow-hidden">
          <div className="space-y-4 p-4 md:p-6">
            <div className="flex items-center justify-between gap-4">
              <div className="flex gap-4">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode("url");
                    setError(null);
                  }}
                  className={`border-b-2 pb-1 text-xs font-medium transition-colors duration-150 ease-out ${
                    inputMode === "url"
                      ? "border-accent text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  Share link
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode("paste");
                    setError(null);
                  }}
                  className={`border-b-2 pb-1 text-xs font-medium transition-colors duration-150 ease-out ${
                    inputMode === "paste"
                      ? "border-accent text-ink"
                      : "border-transparent text-muted hover:text-ink"
                  }`}
                >
                  Paste chat
                </button>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void runImport({ sample: true })}
                className="text-xs text-muted transition-colors duration-150 ease-out hover:text-ink disabled:opacity-40"
              >
                Load sample
              </button>
            </div>

            {inputMode === "url" ? (
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  value={chatLink}
                  onChange={(e) => setChatLink(e.target.value)}
                  onKeyDown={handleKeyDown}
                  placeholder="https://chatgpt.com/share/..."
                  aria-label="Chat link"
                />
                <Button onClick={() => void runImport()} disabled={loading} className="shrink-0">
                  {loading ? (
                    <>
                      <LoadingSpinner />
                      <span className="ml-2">Importing</span>
                    </>
                  ) : (
                    "Import"
                  )}
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <textarea
                  value={rawText}
                  onChange={(e) => setRawText(e.target.value)}
                  rows={4}
                  placeholder="You said: ...&#10;ChatGPT said: ..."
                  aria-label="Conversation transcript"
                  className="w-full resize-none rounded border border-ink/15 bg-surface p-3 text-sm text-ink placeholder:text-muted transition-colors duration-150 ease-out focus:border-accent focus:outline-none"
                />
                <div className="flex justify-end">
                  <Button onClick={() => void runImport()} disabled={loading}>
                    {loading ? (
                      <>
                        <LoadingSpinner />
                        <span className="ml-2">Analyzing</span>
                      </>
                    ) : (
                      "Analyze"
                    )}
                  </Button>
                </div>
              </div>
            )}

            {geminiConfigured === false && (
              <p className="rounded border border-accent/40 bg-surface px-3 py-2 text-xs text-ink">
                <span className="font-medium text-accent">Config required:</span> Add{" "}
                <code className="font-mono">GEMINI_API_KEY</code> to{" "}
                <code className="font-mono">.env.local</code> and restart the server.
              </p>
            )}

            {loading && (
              <div className="flex flex-wrap gap-4 font-mono text-xs">
                {loadingSteps.map((step, idx) => (
                  <span
                    key={step}
                    className={`transition-colors duration-150 ease-out ${
                      idx === stepIndex
                        ? "text-accent"
                        : idx < stepIndex
                          ? "text-ink"
                          : "text-muted/50"
                    }`}
                  >
                    {idx < stepIndex ? "✓" : idx === stepIndex ? "→" : "·"} {step}
                  </span>
                ))}
              </div>
            )}

            {isDemoData && !loading && messages.length > 0 && (
              <p className="font-mono text-xs text-muted">
                Sample thread active (extracted via Gemini).
              </p>
            )}

            {error && (
              <div className="rounded border border-accent/40 bg-surface p-3 text-xs text-ink">
                <p className="leading-relaxed">{error}</p>
                <div className="mt-2 flex gap-4">
                  <button
                    type="button"
                    className="font-medium text-accent transition-colors duration-150 ease-out hover:text-accent/80"
                    onClick={() => void runImport()}
                  >
                    Retry
                  </button>
                  {inputMode === "url" && (
                    <button
                      type="button"
                      className="text-muted transition-colors duration-150 ease-out hover:text-ink"
                      onClick={() => {
                        setInputMode("paste");
                        setError(null);
                      }}
                    >
                      Switch to Paste chat
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="min-h-0 flex-1 overflow-hidden">
            <AnalysisTabs
              activeTab={activeTab}
              setActiveTab={setActiveTab}
              selectedModel={selectedModel}
              setSelectedModel={setSelectedModel}
              compressionLevel={compressionLevel}
              setCompressionLevel={setCompressionLevel}
              analysis={analysis}
              memory={memory}
              exportText={exportText}
              onExportChange={async (model, compression) => {
                if (!memory) return;
                try {
                  const res = await fetch("/api/export", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ memory, model, compression }),
                  });
                  const data = (await res.json()) as { exportText?: string };
                  if (data.exportText) setExportText(data.exportText);
                } catch {
                  // silently ignore
                }
              }}
              onCopy={async () => {
                await navigator.clipboard.writeText(exportText);
                setToast(true);
                setTimeout(() => setToast(false), 1600);
              }}
            />
          </div>
        </section>

        <ChatPreview messages={messages} tokenCount={tokenCount} />
      </div>
      {toast && <Toast message="Copied to clipboard" />}
    </main>
  );
}
