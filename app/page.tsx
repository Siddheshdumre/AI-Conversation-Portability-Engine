import Link from "next/link";
import Button from "@/components/Button";

const workflowSteps = [
  {
    index: "01",
    title: "Import a thread",
    detail: "Paste a public ChatGPT share link or raw conversation transcript.",
  },
  {
    index: "02",
    title: "Extract structured memory",
    detail: "Separate decisions, assumptions, open questions, and code references from filler.",
  },
  {
    index: "03",
    title: "Export for the target model",
    detail: "Format a token-budgeted continuation prompt tuned for Claude, Gemini, or GPT.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-bg text-ink">
      <header className="border-b border-ink/10">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 md:px-8">
          <Link href="/" className="text-sm font-semibold tracking-tight text-ink">
            Portability
          </Link>
          <nav className="flex items-center gap-6 text-sm">
            <Link
              href="/auth/login"
              className="text-muted transition-colors duration-150 ease-out hover:text-ink"
            >
              Sign in
            </Link>
            <Link
              href="/dashboard"
              className="font-medium text-accent transition-colors duration-150 ease-out hover:text-accent/80"
            >
              Open workspace
            </Link>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 md:px-8">
        <section className="grid gap-12 py-16 lg:grid-cols-[1.1fr_1fr] lg:items-center lg:py-24">
          <div className="space-y-6">
            <h1 className="font-display text-4xl font-medium leading-[1.08] tracking-[-0.025em] text-ink md:text-6xl">
              Move AI context between models.
            </h1>
            <p className="max-w-lg text-base leading-relaxed text-muted">
              Distill long ChatGPT threads into structured decisions, open questions, and code
              references you can paste directly into Claude, Gemini, or GPT.
            </p>
            <div className="flex items-center gap-6 pt-2">
              <Link href="/dashboard">
                <Button>Import conversation</Button>
              </Link>
              <Link
                href="/auth/login"
                className="text-sm text-muted transition-colors duration-150 ease-out hover:text-ink"
              >
                Sign in
              </Link>
            </div>
          </div>

          <div className="rounded border border-ink/10 bg-surface">
            <div className="flex items-center justify-between border-b border-ink/10 px-4 py-3">
              <span className="font-mono text-xs text-muted">export-prompt.txt</span>
              <span className="font-mono text-xs text-muted">Claude · Balanced</span>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-ink/90">
{`<context>
## Conversation Overview
Multi-tenant B2B analytics architecture with Next.js and PostgreSQL.

## Key Decisions
- Enforce tenant isolation via Postgres Row-Level Security
- Keep tenantId indexed in Prisma models for typed queries
- Cache per-tenant aggregations in Redis

## Unresolved Questions
- Stripe billing model: per-seat vs. tracked event volume
</context>`}
            </pre>
            <div className="flex items-center justify-between border-t border-ink/10 px-4 py-2 font-mono text-xs text-muted">
              <span>Compressed from 18,400 tokens</span>
              <span>~142 tokens</span>
            </div>
          </div>
        </section>

        <section className="grid gap-8 border-t border-ink/10 py-16 lg:grid-cols-[260px_1fr] lg:gap-12">
          <div>
            <h2 className="font-display text-2xl font-medium tracking-[-0.02em] text-ink">
              Three steps, no lock-in.
            </h2>
          </div>

          <div className="divide-y divide-ink/10 border-y border-ink/10">
            {workflowSteps.map((step) => (
              <div
                key={step.index}
                className="grid gap-2 py-6 sm:grid-cols-[64px_200px_1fr] sm:items-baseline sm:gap-4"
              >
                <span className="font-mono text-xs text-muted">{step.index}</span>
                <h3 className="text-sm font-medium text-ink">{step.title}</h3>
                <p className="text-sm leading-relaxed text-muted">{step.detail}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="border-t border-ink/10 py-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 text-xs text-muted md:px-8">
          <span>Portability Engine</span>
          <Link
            href="/dashboard"
            className="transition-colors duration-150 ease-out hover:text-ink"
          >
            Workspace
          </Link>
        </div>
      </footer>
    </div>
  );
}
