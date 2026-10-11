import type { Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinFamily } from "@/app/actions/access";
import { FrontDoor, SetupNotice } from "@/components/FrontDoor";
import { SubmitButton } from "@/components/SubmitButton";
import { namedAsTree } from "@/lib/family";
import { EMAIL_SIGN_IN } from "@/lib/linkAccounts";
import { hasServiceKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "You're invited · Family Tree", robots: { index: false } };

// Matches the evergreen backdrop so phone browser bars blend in.
export const viewport: Viewport = { themeColor: "#0e4a33" };

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const { data: familyName } = await supabase.rpc("invite_info", { code });

  if (!familyName) {
    return (
      <FrontDoor>
        <h1 className="font-display text-3xl">This invite link doesn&apos;t work</h1>
        <p className="mt-3 text-ink-2">
          It may have been mistyped or replaced. Ask the relative who sent it for the current link.
        </p>
        <Link href="/" className="btn-ghost mt-6">
          Go to the home page
        </Link>
      </FrontDoor>
    );
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: open } = await supabase.rpc("invite_is_open", { code });
  const { data: member } = user ? await supabase.rpc("is_member") : { data: false };

  if (!open && !member) {
    return (
      <FrontDoor>
        <p className="eyebrow text-accent">{familyName}</p>
        <h1 className="mt-3 font-display text-3xl">Joining is paused for now</h1>
        <p className="mt-3 text-ink-2">
          The family isn&apos;t adding new people through this link at the moment. Ask the relative who sent it to you: they can have
          a personal link made for you instead.
        </p>
      </FrontDoor>
    );
  }

  if (!user) {
    // Joining happens on the button, not on opening the page, so that the previews chat
    // apps fetch for a shared link don't create accounts.
    return (
      <FrontDoor>
        <p className="eyebrow text-accent">{namedAsTree(familyName) ? "You're invited to" : "You're invited to the family tree of"}</p>
        <h1 className="mt-3 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl">{familyName}</h1>
        <p className="mt-5 text-lg leading-relaxed text-ink-2">
          Add a quick card about yourself (what you&apos;re up to and where you live), connect yourself to your relatives, and see where
          everyone is on the family map.
        </p>
        {hasServiceKey() ? (
          <form action={joinFamily.bind(null, code)}>
            <SubmitButton className="btn-primary mt-8 px-6 py-3 text-base" pending="Joining…">
              Join the family tree
            </SubmitButton>
          </form>
        ) : (
          <SetupNotice />
        )}
        <p className="mt-3 text-sm text-ink-3">One tap. No email or password needed.</p>
        {EMAIL_SIGN_IN && (
          <Link href={`/login?next=${encodeURIComponent(`/join/${code}`)}`} className="mt-4 text-sm text-ink-3 underline underline-offset-2 hover:text-ink">
            Use my email instead
          </Link>
        )}
      </FrontDoor>
    );
  }

  const { data: joined, error } = await supabase.rpc("join_family", { code });
  if (error || !joined) {
    return (
      <FrontDoor>
        <h1 className="font-display text-3xl">Something went wrong joining</h1>
        <p className="mt-3 text-ink-2">Please try opening the link again.</p>
      </FrontDoor>
    );
  }

  const { data: mine } = await supabase.from("people").select("id").eq("owner_id", user.id).maybeSingle();
  redirect(mine ? "/tree" : "/me");
}
