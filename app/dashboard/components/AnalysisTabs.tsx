import ExportPanel from "./ExportPanel";
import type { StructuredMemory } from "@/lib/extractor";
import type { ConversationAnalysis } from "@/lib/analyzer";

type AnalysisTabsProps = {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  selectedModel: string;
  setSelectedModel: (value: string) => void;
  compressionLevel: string;
  setCompressionLevel: (value: string) => void;
  analysis: ConversationAnalysis | null;
  memory: StructuredMemory | null;
  exportText: string;
  onExportChange: (model: string, compression: string) => Promise<void>;
  onCopy: () => void;
};

const tabs = ["Summary", "Detailed", "Key Points", "Structured Memory", "Export"];

const tabLabels: Record<string, string> = {
  Summary: "Summary",
  Detailed: "Detailed",
  "Key Points": "Key points",
  "Structured Memory": "Memory",
  Export: "Export",
};

export default function AnalysisTabs(props: AnalysisTabsProps) {
  const isEmpty = !props.analysis && !props.memory;

  const handleModelChange = async (model: string) => {
    props.setSelectedModel(model);
    await props.onExportChange(model, props.compressionLevel);
  };

  const handleCompressionChange = async (compression: string) => {
    props.setCompressionLevel(compression);
    await props.onExportChange(props.selectedModel, compression);
  };

  return (
    <section className="flex h-full flex-col bg-bg lg:overflow-hidden">
      <div className="flex overflow-x-auto border-b border-ink/10 px-4 md:px-6">
        {tabs.map((tab) => {
          const active = props.activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => props.setActiveTab(tab)}
              className={`shrink-0 border-b-2 px-3 py-3 text-xs font-medium transition-colors duration-150 ease-out ${
                active
                  ? "border-accent text-ink"
                  : "border-transparent text-muted hover:text-ink"
              }`}
            >
              {tabLabels[tab] ?? tab}
            </button>
          );
        })}
      </div>

      <div className="flex-1 overflow-y-auto p-4 md:p-6">
        <div className="max-w-3xl">
          {isEmpty ? (
            <div className="flex h-48 items-center justify-center text-center lg:h-72">
              <p className="max-w-xs text-sm text-muted">
                Import a thread to inspect extracted memory and export prompts.
              </p>
            </div>
          ) : (
          <>
            {props.activeTab === "Summary" && (
              <p className="text-sm leading-relaxed text-ink/90">
                {props.analysis?.summary ?? "No summary available."}
              </p>
            )}

            {props.activeTab === "Detailed" && (
              <div className="space-y-4 text-sm leading-relaxed text-ink/90">
                {(props.analysis?.detailed ?? "No detailed analysis available.")
                  .split("\n\n")
                  .map((paragraph, i) => (
                    <p key={i}>{paragraph}</p>
                  ))}
              </div>
            )}

            {props.activeTab === "Key Points" && (
              <ul className="divide-y divide-ink/10 text-sm text-ink/90">
                {(props.analysis?.keyPoints ?? []).length > 0 ? (
                  props.analysis!.keyPoints.map((point, i) => (
                    <li key={i} className="flex gap-3 py-3 first:pt-0">
                      <span className="font-mono text-xs text-accent">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="leading-relaxed">{point}</span>
                    </li>
                  ))
                ) : (
                  <li className="text-muted">No key points extracted.</li>
                )}
              </ul>
            )}

            {props.activeTab === "Structured Memory" && props.memory && (
              <div className="divide-y divide-ink/10 text-sm">
                {(
                  [
                    ["Overview", props.memory.overview],
                    ["Topics", props.memory.topics],
                    ["Decisions", props.memory.decisions],
                    ["Important points", props.memory.important_points],
                    ["Code references", props.memory.code_references],
                    ["Assumptions", props.memory.assumptions],
                    ["Open questions", props.memory.unresolved_questions],
                    ["Action items", props.memory.action_items],
                  ] as [string, string | string[]][]
                ).map(([label, value]) => {
                  const items = Array.isArray(value) ? value : [value];
                  if (items.length === 0 || (items.length === 1 && !items[0])) return null;
                  return (
                    <div key={label} className="py-4 first:pt-0">
                      <p className="mb-2 text-xs font-medium uppercase tracking-wider text-muted">
                        {label}
                      </p>
                      {Array.isArray(value) ? (
                        <ul className="space-y-1.5 text-ink/90">
                          {value.map((item, i) => (
                            <li key={i} className="flex gap-2 leading-relaxed">
                              <span className="text-muted">—</span>
                              <span>{item}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="leading-relaxed text-ink/90">{value}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {props.activeTab === "Export" && (
              <ExportPanel
                selectedModel={props.selectedModel}
                setSelectedModel={(m) => void handleModelChange(m)}
                compressionLevel={props.compressionLevel}
                setCompressionLevel={(c) => void handleCompressionChange(c)}
                exportText={props.exportText}
                onCopy={props.onCopy}
              />
            )}
          </>
          )}
        </div>
      </div>
    </section>
  );
}
