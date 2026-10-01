import Link from "next/link";
import { safeNext } from "@/lib/safeNext";
import { LoginForm } from "./LoginForm";

export const metadata = { title: "Sign in · Family Tree" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null);
  const expired = params.error === "expired";
  const joining = next.startsWith("/join/");

  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="w-full max-w-sm">
        <Link href="/" className="font-serif text-ink-3 hover:text-ink">
          ← Family Tree
        </Link>
        <h1 className="mt-6 font-serif text-3xl">{joining ? "Join the family tree" : "Welcome back"}</h1>
        <p className="mt-2 text-ink-2">
          {joining
            ? "First, your email. We'll send a code so you can come back and edit your card any time. No password needed."
            : "Enter your email and we'll send you a sign-in code."}
        </p>
        {expired && (
          <p className="mt-4 rounded-xl bg-warm-soft px-3 py-2 text-sm text-danger">
            That sign-in link has expired or was already used. Ask for a new code below.
          </p>
        )}
        <LoginForm next={next} />
      </div>
    </div>
  );
}
