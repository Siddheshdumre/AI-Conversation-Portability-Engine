import Link from "next/link";

type ImportedChat = {
  title: string;
  url: string;
  tokenCount: number;
};

type SidebarProps = {
  importedChats: ImportedChat[];
  geminiConfigured: boolean | null;
};

export default function Sidebar({ importedChats, geminiConfigured }: SidebarProps) {
  return (
    <aside className="flex flex-col bg-bg lg:h-full lg:overflow-hidden">
      <div className="flex items-center justify-between border-b border-ink/10 px-4 py-4">
        <Link
          href="/"
          className="text-sm font-semibold tracking-tight text-ink transition-colors duration-150 ease-out hover:text-accent"
        >
          Portability
        </Link>
        <Link
          href="/dashboard"
          className="rounded border border-ink/15 px-2.5 py-1 text-xs font-medium text-ink transition-colors duration-150 ease-out hover:border-ink/30"
        >
          + New
        </Link>
      </div>

      <div className="hidden flex-1 overflow-y-auto px-4 py-4 lg:block">
        <p className="mb-3 text-xs font-medium text-muted">Session ({importedChats.length}/7)</p>
        {importedChats.length === 0 ? (
          <p className="text-xs text-muted">No imports yet.</p>
        ) : (
          <ul className="divide-y divide-ink/10">
            {importedChats.map((chat, i) => (
              <li key={i} className="py-3 first:pt-0">
                <p className="truncate text-sm text-ink" title={chat.title}>
                  {chat.title || chat.url}
                </p>
                <p className="mt-1 font-mono text-xs text-muted">
                  ~{chat.tokenCount.toLocaleString()} tokens
                </p>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="flex items-center justify-between border-t border-ink/10 px-4 py-3 text-xs text-muted max-lg:border-t-0">
        <span>Gemini API</span>
        <span className={`font-mono ${geminiConfigured === false ? "text-accent" : "text-ink"}`}>
          {geminiConfigured === true
            ? "Connected"
            : geminiConfigured === false
              ? "Missing key"
              : "Checking"}
        </span>
      </div>
    </aside>
  );
}
