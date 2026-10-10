/**
 * People who join by link get an account with a placeholder address instead of a real
 * email. `.invalid` is reserved and can never receive mail. The same domain is checked in
 * supabase/migrations/20261010000000_personal_links.sql.
 */
export const LINK_EMAIL_DOMAIN = "family-tree.invalid";

export function isLinkAccount(email: string | null | undefined) {
  return !email || email.endsWith(`@${LINK_EMAIL_DOMAIN}`);
}

/** Email-code sign-in is off unless the deployment has set up email sending and opted in. */
export const EMAIL_SIGN_IN = process.env.NEXT_PUBLIC_EMAIL_SIGN_IN === "true";
