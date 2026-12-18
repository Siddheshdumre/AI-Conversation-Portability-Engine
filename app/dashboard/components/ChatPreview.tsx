type Message = {
  role: "user" | "assistant" | "system";
  content: string;
};

export default function ChatPreview({
  messages,
  tokenCount = 0,
}: {
  messages: Message[];
  tokenCount?: number;
}) {
  return (
    <aside className="flex flex-col bg-bg lg:h-full lg:overflow-hidden">
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
        <h2 className="text-xs font-medium uppercase tracking-wider text-muted">Transcript</h2>
        {messages.length > 0 && (
          <span className="font-mono text-[11px] text-muted">
            {messages.length} · ~{tokenCount.toLocaleString()}t
          </span>
        )}
      </div>

      <div className="max-h-72 flex-1 overflow-y-auto px-4 lg:max-h-none">
        {messages.length === 0 ? (
          <div className="flex h-36 items-center justify-center text-center lg:h-full">
            <p className="text-xs text-muted">Source messages appear here.</p>
          </div>
        ) : (
          <div className="divide-y divide-ink/10">
            {messages.map((message, idx) => (
              <article key={`${message.role}-${idx}`} className="py-3">
                <p
                  className={`mb-1 font-mono text-[11px] uppercase tracking-wider ${
                    message.role === "user" ? "text-accent" : "text-muted"
                  }`}
                >
                  {message.role}
                </p>
                {message.content.includes("```") ? (
                  <pre className="overflow-x-auto rounded border border-ink/10 bg-surface p-2 font-mono text-[11px] leading-relaxed text-ink">
                    {message.content}
                  </pre>
                ) : (
                  <p className="whitespace-pre-wrap text-xs leading-relaxed text-ink/85">
                    {message.content}
                  </p>
                )}
              </article>
            ))}
          </div>
        )}
      </div>
    </aside>
  );
}
