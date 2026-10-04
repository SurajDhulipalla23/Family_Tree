import type { Viewport } from "next";
import Link from "next/link";
import { LogoMark } from "@/components/Icons";
import { safeNext } from "@/lib/safeNext";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Family Tree" };

// Matches the evergreen backdrop so phone browser bars blend in.
export const viewport: Viewport = { themeColor: "#0e4a33" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const expired = params.error === "expired";
  const joining = next.startsWith("/join/");

  return (
    <div className="ft-evergreen flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm rounded-3xl border border-line bg-surface/70 p-7 shadow-pop backdrop-blur sm:p-8">
        <Link href="/" className="inline-flex items-center gap-2.5 text-sm font-medium text-ink-2 hover:text-ink">
          <LogoMark className="h-8 w-8 rounded-[9px] ring-1 ring-white/15" />
          Family Tree
        </Link>
        <h1 className="mt-7 font-display text-3xl">{joining ? "Join the family tree" : "Welcome back"}</h1>
        <p className="mt-2 text-ink-2">
          {joining
            ? "First, your email. We'll send a code so you can come back and edit your card any time. No password needed."
            : "Enter your email and we'll send you a sign-in code."}
        </p>
        {expired && (
          <p className="mt-4 rounded-xl bg-danger-soft px-3 py-2 text-sm text-danger">
            That sign-in link has expired or was already used. Ask for a new code below.
          </p>
        )}
        <LoginForm next={next} />
      </div>
    </div>
  );
}
