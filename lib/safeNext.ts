/** Only allow same-site relative paths as post-login destinations. */
export function safeNext(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}

/** Remembers where to go after signing in via the email link. */
export const NEXT_COOKIE = "ft_next";
