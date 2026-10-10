"use server";

import { redirect } from "next/navigation";
import { createAdminClient, createLinkAccount, signInAs } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

// Both actions can be called by anyone with a POST request, so each one proves the caller
// holds a valid secret (the family's invite code, or a card's personal link) before it
// touches the service key.

/** "Join" on the invite page: one tap, no email. */
export async function joinFamily(code: string) {
  let supabase = await createClient();
  const { data: familyName } = await supabase.rpc("invite_info", { code });
  if (!familyName) redirect(`/join/${encodeURIComponent(code)}`);
  // Checked before an account is made, so a paused link leaves nothing behind.
  const { data: open } = await supabase.rpc("invite_is_open", { code });

  const {
    data: { user },
  } = await supabase.auth.getUser();
  let userId = user?.id;
  if (!userId) {
    if (!open) redirect(`/join/${encodeURIComponent(code)}`);
    const admin = createAdminClient();
    const account = await createLinkAccount(admin);
    supabase = await signInAs(admin, account.email);
    userId = account.id;
  }

  const { data: joined } = await supabase.rpc("join_family", { code });
  if (!joined) redirect(`/join/${encodeURIComponent(code)}`);

  const { data: card } = await supabase.from("people").select("id").eq("owner_id", userId).maybeSingle();
  redirect(card ? "/tree" : "/me");
}

/** "Open my card" on a personal link: signs this device in as the card's own account. */
export async function openCard(token: string) {
  const admin = createAdminClient();
  const { data: link } = await admin.from("card_links").select("person_id").eq("token", token).maybeSingle();
  if (!link) redirect(`/k/${encodeURIComponent(token)}`);

  const personId: string = link.person_id;
  const { data: person } = await admin.from("people").select("owner_id").eq("id", personId).maybeSingle();
  if (!person) redirect(`/k/${encodeURIComponent(token)}`);

  let email: string | undefined;
  let ownerId: string | null = person.owner_id;

  if (!ownerId) {
    // First time this card is opened: give it an account of its own.
    const account = await createLinkAccount(admin);
    const { data: claimed } = await admin
      .from("people")
      .update({ owner_id: account.id })
      .eq("id", personId)
      .is("owner_id", null)
      .select("owner_id");
    if (claimed?.length) {
      ownerId = account.id;
      email = account.email;
    } else {
      // Someone else opened the same link a moment earlier; use the account they created.
      await admin.auth.admin.deleteUser(account.id);
      const { data: again } = await admin.from("people").select("owner_id").eq("id", personId).maybeSingle();
      ownerId = again?.owner_id ?? null;
    }
  }
  if (!ownerId) throw new Error("This card could not be opened. Please try the link again.");

  if (!email) {
    const { data } = await admin.auth.admin.getUserById(ownerId);
    email = data.user?.email;
  }
  if (!email) throw new Error("This card's account has no sign-in address.");

  await admin.from("members").upsert({ user_id: ownerId }, { onConflict: "user_id", ignoreDuplicates: true });
  await signInAs(admin, email);
  redirect(`/tree?focus=${personId}`);
}
