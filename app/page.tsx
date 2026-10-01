import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { JoinLinkForm } from "./JoinLinkForm";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    const { data: family } = await supabase.from("family").select("name").maybeSingle();
    if (family) redirect("/tree");
  }

  return (
    <div className="flex flex-1 flex-col">
      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center gap-12 px-6 py-16 md:flex-row md:items-center">
        <div className="max-w-xl">
          <h1 className="font-serif text-5xl leading-[1.05] sm:text-6xl">
            The whole family,
            <br />
            <span className="text-accent italic">one card each.</span>
          </h1>
          <p className="mt-6 text-lg text-ink-2">
            Everyone adds a short card about themselves, links up with their relatives, and pins where they live. The tree grows as the
            invite link gets passed around.
          </p>

          {user ? (
            <div className="mt-8 rounded-2xl border border-line bg-surface p-5">
              <p className="font-medium">You&apos;re signed in as {user.email}, but haven&apos;t joined a family yet.</p>
              <p className="mt-1 text-sm text-ink-2">Open the invite link a relative sent you, or paste it here:</p>
              <JoinLinkForm />
              <form action="/auth/signout" method="post" className="mt-4">
                <button className="text-sm text-ink-3 hover:text-ink">Sign out</button>
              </form>
            </div>
          ) : (
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <Link href="/login" className="btn-primary px-6 py-3 text-base">
                Sign in
              </Link>
              <p className="text-sm text-ink-3">New here? Ask a relative for the family invite link.</p>
            </div>
          )}
        </div>

        <HeroIllustration />
      </div>
    </div>
  );
}

function HeroIllustration() {
  const card = (x: number, y: number, w: number, tint: string) => (
    <g transform={`translate(${x} ${y})`}>
      <rect width={w} height="54" rx="14" fill="var(--surface)" stroke="var(--line)" />
      <circle cx="27" cy="27" r="15" fill={tint} />
      <rect x="50" y="17" width={w - 70} height="8" rx="4" fill="var(--ink-3)" opacity="0.6" />
      <rect x="50" y="31" width={(w - 70) * 0.6} height="7" rx="3.5" fill="var(--line)" />
    </g>
  );
  return (
    <svg viewBox="0 0 360 300" className="mx-auto w-full max-w-sm shrink-0" aria-hidden>
      <g fill="none" stroke="var(--edge)" strokeWidth="1.5">
        <path d="M160 37h40M180 37v99" />
        <path d="M62 160v-24h235v24M180 136v24" />
        <path d="M297 214v20" />
      </g>
      <circle cx="180" cy="37" r="4" fill="var(--edge)" />
      <circle cx="180" cy="136" r="4" fill="var(--edge)" />
      {card(30, 10, 130, "var(--accent-soft)")}
      {card(200, 10, 130, "var(--warm-soft)")}
      {card(10, 160, 105, "var(--warm-soft)")}
      {card(127, 160, 105, "var(--accent-soft)")}
      {card(244, 160, 105, "var(--surface-2)")}
      {card(244, 234, 105, "var(--accent-soft)")}
    </svg>
  );
}
