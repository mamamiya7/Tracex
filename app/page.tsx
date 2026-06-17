import Link from "next/link";

export default function HomePage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-3xl rounded-[32px] border border-[color:var(--border)] bg-[color:var(--card)]/95 p-10 shadow-[0_24px_80px_rgba(28,25,23,0.12)] backdrop-blur">
        <div className="space-y-6">
          <div className="inline-flex rounded-full border border-[color:var(--border)] bg-[color:var(--muted)] px-3 py-1 text-sm text-[color:var(--muted-foreground)]">
            Tracex MVP
          </div>
          <div className="space-y-3">
            <h1 className="text-4xl font-semibold tracking-tight">Sales decomposition made explorable.</h1>
            <p className="max-w-2xl text-lg leading-8 text-[color:var(--muted-foreground)]">
              Start with a seeded Bedrock-style decomposition tree, edit the drivers, compare scenarios, and
              prepare exports for stakeholder reviews.
            </p>
          </div>
          <Link
            href="/dashboard"
            className="inline-flex items-center rounded-full bg-[color:var(--primary)] px-5 py-3 text-sm font-semibold text-[color:var(--primary-foreground)] transition hover:opacity-90"
          >
            Open Dashboard
          </Link>
        </div>
      </div>
    </main>
  );
}
