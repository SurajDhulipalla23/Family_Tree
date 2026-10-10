import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { openCard } from "@/app/actions/access";
import { FrontDoor, SetupNotice } from "@/components/FrontDoor";
import { SubmitButton } from "@/components/SubmitButton";
import { createAdminClient, hasServiceKey } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// The address itself is the secret, so keep it out of search engines and referrer headers.
export const metadata: Metadata = { title: "Your personal link · Family Tree", robots: { index: false }, referrer: "no-referrer" };

export const viewport: Viewport = { themeColor: "#0e4a33" };

export default async function PersonalLinkPage({ params }: PageProps<"/k/[token]">) {
  const { token } = await params;

  if (!hasServiceKey()) {
    return (
      <FrontDoor>
        <h1 className="font-display text-3xl">Personal links aren&apos;t switched on</h1>
        <SetupNotice />
      </FrontDoor>
    );
  }

  const admin = createAdminClient();
  const { data: link } = await admin.from("card_links").select("person_id").eq("token", token).maybeSingle();
  const { data: person } = link
    ? await admin.from("people").select("id, full_name, owner_id").eq("id", link.person_id).maybeSingle()
    : { data: null };

  if (!person) {
    return (
      <FrontDoor>
        <h1 className="font-display text-3xl">This personal link doesn&apos;t work</h1>
        <p className="mt-3 text-ink-2">
          It may have been cut off when it was copied, or the card was removed. Ask a relative to send it again from the family tree.
        </p>
        <Link href="/" className="btn-ghost mt-6">
          Go to the home page
        </Link>
      </FrontDoor>
    );
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (user && person.owner_id === user.id) redirect(`/tree?focus=${person.id}`);

  const { data: family } = await admin.from("family").select("name").maybeSingle();
  const { data: current } = user
    ? await supabase.from("people").select("full_name").eq("owner_id", user.id).maybeSingle()
    : { data: null };
  const first = person.full_name.split(/\s+/)[0];

  // Signing in happens on the button, not on opening the page, so that the previews chat
  // apps fetch for a shared link don't claim the card.
  return (
    <FrontDoor>
      {family && <p className="eyebrow text-accent">{family.name}</p>}
      <h1 className="mt-3 text-4xl leading-[1.08] font-semibold tracking-[-0.03em] sm:text-5xl">Hi {first}</h1>
      <p className="mt-5 text-lg leading-relaxed text-ink-2">
        This is your own link to the family tree. It opens your card, <strong className="text-ink">{person.full_name}</strong>, on this
        device. Keep the message it came in: the link works again whenever you need it.
      </p>
      {current && (
        <p className="mt-4 rounded-xl bg-surface-2 px-3 py-2 text-sm text-ink-2">
          This device is currently using {current.full_name}&apos;s card. Continuing switches it to {person.full_name}&apos;s.
        </p>
      )}
      <form action={openCard.bind(null, token)}>
        <SubmitButton className="btn-primary mt-8 px-6 py-3 text-base" pending="Opening…">
          Open my card
        </SubmitButton>
      </form>
      <p className="mt-3 text-sm text-ink-3">Not {first}? This link is only for them. Ask for the family invite link instead.</p>
    </FrontDoor>
  );
}
