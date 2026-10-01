import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "You're invited · Family Tree" };

export default async function JoinPage({ params }: PageProps<"/join/[code]">) {
  const { code } = await params;
  const supabase = await createClient();
  const { data: familyName } = await supabase.rpc("invite_info", { code });

  if (!familyName) {
    return (
      <Centered>
        <h1 className="font-serif text-3xl">This invite link doesn&apos;t work</h1>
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
        <p className="text-sm font-medium tracking-wide text-accent uppercase">You&apos;re invited to the family tree of</p>
        <h1 className="mt-2 font-serif text-4xl leading-tight">{familyName}</h1>
        <p className="mt-4 text-lg text-ink-2">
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
        <h1 className="font-serif text-3xl">Something went wrong joining</h1>
        <p className="mt-3 text-ink-2">Please try opening the link again.</p>
      </Centered>
    );
  }

  const { data: mine } = await supabase.from("people").select("id").eq("owner_id", user.id).maybeSingle();
  redirect(mine ? "/tree" : "/me");
}

function Centered({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="flex w-full max-w-lg flex-col items-start">{children}</div>
    </div>
  );
}
