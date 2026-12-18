import Button from "@/components/Button";
import { MODEL_CONTEXT_LIMITS } from "@/lib/tokenizer";

type ExportPanelProps = {
  selectedModel: string;
  setSelectedModel: (value: string) => void;
  compressionLevel: string;
  setCompressionLevel: (value: string) => void;
  exportText: string;
  onCopy: () => void;
};

export default function ExportPanel({
  selectedModel,
  setSelectedModel,
  compressionLevel,
  setCompressionLevel,
  exportText,
  onCopy,
}: ExportPanelProps) {
  const estimatedTokens = Math.ceil(exportText.length / 4);
  const contextLimit = MODEL_CONTEXT_LIMITS[selectedModel] ?? 128_000;
  const usage = Math.min((estimatedTokens / contextLimit) * 100, 100);
  const fit = estimatedTokens < contextLimit;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-4">
        <div className="space-y-2">
          <label htmlFor="target-model" className="block text-xs font-medium text-muted">
            Target model
          </label>
          <select
            id="target-model"
            value={selectedModel}
            onChange={(e) => setSelectedModel(e.target.value)}
            className="w-full rounded border border-ink/15 bg-surface px-3 py-2 text-sm text-ink transition-colors duration-150 ease-out focus:border-accent focus:outline-none"
          >
            {["GPT", "Gemini", "Claude"].map((model) => (
              <option key={model}>{model}</option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <label htmlFor="compression-level" className="block text-xs font-medium text-muted">
            Compression
          </label>
          <select
            id="compression-level"
            value={compressionLevel}
            onChange={(e) => setCompressionLevel(e.target.value)}
            className="w-full rounded border border-ink/15 bg-surface px-3 py-2 text-sm text-ink transition-colors duration-150 ease-out focus:border-accent focus:outline-none"
          >
            {["Compact", "Balanced", "Detailed"].map((level) => (
              <option key={level}>{level}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between font-mono text-xs">
          <span className="text-ink">~{estimatedTokens.toLocaleString()} tokens</span>
          <span className={fit ? "text-muted" : "text-accent"}>
            {fit ? "Fits" : "Exceeds"} · {contextLimit.toLocaleString()} limit
          </span>
        </div>
        <div className="h-1 w-full overflow-hidden rounded bg-surface">
          <div
            className="h-full bg-accent transition-all duration-200 ease-out"
            style={{ width: `${Math.max(usage, exportText ? 2 : 0)}%` }}
          />
        </div>
      </div>

      <textarea
        readOnly
        aria-label="Exported continuation prompt"
        className="h-56 w-full resize-none rounded border border-ink/15 bg-surface p-3 font-mono text-xs leading-relaxed text-ink focus:border-accent focus:outline-none"
        value={exportText || "Import a conversation to generate an export prompt."}
      />

      <div className="flex items-center gap-4">
        <Button onClick={onCopy} disabled={!exportText}>
          Copy prompt
        </Button>
        {exportText && (
          <a
            className="inline-flex items-center rounded border border-ink/15 bg-surface px-4 py-2 text-sm font-medium text-ink transition-colors duration-150 ease-out hover:border-ink/30"
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(exportText)}`}
            download="conversation-export.txt"
          >
            Download .txt
          </a>
        )}
      </div>
    </div>
  );
}
