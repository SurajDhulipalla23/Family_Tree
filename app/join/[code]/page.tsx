import type { Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { LogoMark } from "@/components/Icons";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "You're invited · Family Tree" };

// Matches the evergreen backdrop so phone browser bars blend in.
export const viewport: Viewport = { themeColor: "#0e4a33" };

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const { data: familyName } = await supabase.rpc("invite_info", { code });

  if (!familyName) {
    return (
      <Centered>
        <h1 className="font-display text-3xl">This invite link doesn&apos;t work</h1>
        <p className="mt-3 text-ink-2">
          It may have been mistyped or replaced. Ask the relative who sent it for the current link.
        </p>
        <Link href="/" className="btn-ghost mt-6">
          Go to the home page
        </Link>
      </Centered>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return (
      <Centered>
        <p className="eyebrow text-accent">You&apos;re invited to the family tree of</p>
        <h1 className="mt-3 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl">{familyName}</h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-2">
          Add a quick card about yourself (what you&apos;re up to and where you live), connect yourself to your relatives, and see where
          everyone is on the family map.
        </p>
        <Link href={`/login?next=${encodeURIComponent(`/join/${code}`)}`} className="btn-primary mt-8 px-6 py-3 text-base">
          Get started
        </Link>
        <p className="mt-3 text-sm text-ink-3">Takes about two minutes. You only need an email address.</p>
      </Centered>
    );
  }

  const { data: joined, error } = await supabase.rpc("join_family", { code });
  if (error || !joined) {
    return (
      <Centered>
        <h1 className="font-display text-3xl">Something went wrong joining</h1>
        <p className="mt-3 text-ink-2">Please try opening the link again.</p>
      </Centered>
    );
  }

  const { data: mine } = await supabase.from("people").select("id").eq("owner_id", user.id).maybeSingle();
  redirect(mine ? "/tree" : "/me");
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="ft-evergreen flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-lg flex-col items-start rounded-3xl border border-line bg-surface/70 p-7 shadow-pop backdrop-blur sm:p-10">
        <LogoMark className="mb-7 h-10 w-10 rounded-[11px] ring-1 ring-white/15" />
        {children}
      </div>
    </div>
  );
}
