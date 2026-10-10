import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { LINK_EMAIL_DOMAIN } from "@/lib/linkAccounts";
import { createClient as createSessionClient } from "./server";

// Server only. The service key bypasses every database rule, so nothing in this file may be
// imported by a client component, and every caller must check what the visitor is allowed
// to do (a valid invite code or personal link) before using it.

export function hasServiceKey() {
  return Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY);
}

export function createAdminClient() {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("SUPABASE_SERVICE_ROLE_KEY is not set");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

/** Creates an account with no real email. It can only be entered through links. */
export async function createLinkAccount(admin: SupabaseClient) {
  const email = `${crypto.randomUUID()}@${LINK_EMAIL_DOMAIN}`;
  const { data, error } = await admin.auth.admin.createUser({ email, email_confirm: true });
  if (error || !data.user) throw new Error(error?.message ?? "Could not create an account");
  return { id: data.user.id, email };
}

/**
 * Signs this browser in as the given account without sending anything: the server asks for
 * a one-time sign-in token and uses it straight away. Returns the signed-in client.
 */
export async function signInAs(admin: SupabaseClient, email: string) {
  const { data, error } = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) throw new Error(error?.message ?? "Could not start a session");

  const supabase = await createSessionClient();
  const { error: verifyError } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  if (verifyError) throw new Error(verifyError.message);
  return supabase;
}
