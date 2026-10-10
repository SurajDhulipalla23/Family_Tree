#!/bin/sh
# Runs the app against the local Supabase stack (`npx supabase start`) instead of .env.local.
set -e
eval "$(npx supabase status -o env 2>/dev/null | grep -E '^(API_URL|ANON_KEY|SERVICE_ROLE_KEY)=')"
if [ -z "$API_URL" ]; then
  echo "Local Supabase isn't running. Start it with: npx supabase start" >&2
  exit 1
fi
export NEXT_PUBLIC_SUPABASE_URL="$API_URL"
export NEXT_PUBLIC_SUPABASE_ANON_KEY="$ANON_KEY"
export SUPABASE_SERVICE_ROLE_KEY="$SERVICE_ROLE_KEY"
exec npx next dev "$@"
