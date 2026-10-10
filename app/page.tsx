import type { Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { EMAIL_SIGN_IN, isLinkAccount } from "@/lib/linkAccounts";
import { createClient } from "@/lib/supabase/server";
import { LogoMark } from "@/components/Icons";
import { JoinLinkForm } from "./JoinLinkForm";

// Matches the evergreen backdrop so phone browser bars blend in.
export const viewport: Viewport = { themeColor: "#0e4a33" };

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
    <div className="ft-evergreen flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center gap-3 px-6 pt-6">
        <LogoMark className="h-9 w-9 ring-1 ring-white/15 rounded-[10px]" />
        <span className="font-display text-[17px]">Family Tree</span>
      </header>

      <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-14 px-6 py-14 md:flex-row md:items-center md:gap-10">
        <div className="max-w-xl">
          <p className="eyebrow text-accent">A tree the whole family grows</p>
          <h1 className="mt-4 text-5xl leading-[1.04] font-semibold tracking-[-0.035em] sm:text-6xl">
            The whole family,
            <br />
            <span className="text-accent">one card each.</span>
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-relaxed text-ink-2">
            Everyone adds a short card about themselves, links up with their relatives, and pins where they live. The tree grows as the
            invite link gets passed around.
          </p>

          {user ? (
            <div className="mt-9 rounded-2xl border border-line bg-surface/70 p-5 backdrop-blur">
              <p className="font-medium">
                {isLinkAccount(user.email)
                  ? "This device is signed in, but hasn't joined a family yet."
                  : `You're signed in as ${user.email}, but haven't joined a family yet.`}
              </p>
              <p className="mt-1 text-sm text-ink-2">Open the invite link a relative sent you, or paste it here:</p>
              <JoinLinkForm />
              <form action="/auth/signout" method="post" className="mt-4">
                <button className="text-sm text-ink-3 hover:text-ink">Sign out</button>
              </form>
            </div>
          ) : (
            <div className="mt-9 max-w-md">
              <p className="font-medium">Have a link from a relative? Tap it, or paste it here:</p>
              <JoinLinkForm />
              <p className="mt-3 text-sm text-ink-3">
                New here? Ask a relative for the family invite link.
                {EMAIL_SIGN_IN && (
                  <>
                    {" "}
                    <Link href="/login" className="underline underline-offset-2 hover:text-ink">
                      Sign in with email
                    </Link>
                  </>
                )}
              </p>
            </div>
          )}

          <ul className="mt-12 grid max-w-lg grid-cols-3 gap-4 border-t border-line pt-6 text-sm">
            {[
              ["Tree", "Every branch, drawn for you"],
              ["Cards", "A few lines from each person"],
              ["Map", "Where everyone lives now"],
            ].map(([title, text]) => (
              <li key={title}>
                <p className="font-display">{title}</p>
                <p className="mt-1 text-ink-3">{text}</p>
              </li>
            ))}
          </ul>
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
      <rect x="50" y="17" width={w - 70} height="8" rx="4" fill="var(--ink-2)" opacity="0.55" />
      <rect x="50" y="31" width={(w - 70) * 0.6} height="7" rx="3.5" fill="var(--edge)" opacity="0.7" />
    </g>
  );
  return (
    <svg viewBox="0 0 360 300" className="mx-auto w-full max-w-md shrink-0 drop-shadow-[0_24px_48px_rgb(0_0_0/0.35)]" aria-hidden>
      <g fill="none" stroke="var(--edge)" strokeWidth="1.5">
        <path d="M160 37h40M180 37v99" />
        <path d="M62 160v-24h235v24M180 136v24" />
        <path d="M297 214v20" />
      </g>
      <circle cx="180" cy="37" r="4" fill="var(--accent)" />
      <circle cx="180" cy="136" r="4" fill="var(--accent)" />
      {card(30, 10, 130, "#6ddba5")}
      {card(200, 10, 130, "#e8c476")}
      {card(10, 160, 105, "#8fd0d6")}
      {card(127, 160, 105, "#6ddba5")}
      {card(244, 160, 105, "#c6d285")}
      {card(244, 234, 105, "#e8c476")}
    </svg>
  );
}
