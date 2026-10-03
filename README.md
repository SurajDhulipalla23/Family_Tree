# Family Tree

A family tree that everyone fills in together. Share one invite link; each relative signs in with their email, adds a quick card about themselves (photo, what they do, where they live, a few words), and connects themselves to the family. There are three views:

- **Tree**: generations laid out top to bottom, couples side by side, children under their parents.
- **People**: every card in a searchable grid.
- **Map**: a world map pinned with where everyone lives. Nearby pins group together as you zoom out.

And two things on top of the views:

- **How are we related?** Pick any two people to see what they are to each other ("second cousin once removed", "sibling-in-law") and the chain of people linking them. Every card also shows what that person is to you. Cards don't record gender, so the wording is neutral: "aunt/uncle", "niece/nephew".
- **Birthdays**: the header button lists everyone's next birthday and the age they turn, with a count of the ones in the coming week. Only living people with a day and month on their card are listed.

Built with Next.js 16, Supabase (Postgres, email auth, storage, realtime), React Flow + dagre for the tree, and Leaflet + OpenStreetMap for the map.

## How access works

There's no admin. Contributions are open, with database rules (row-level security) keeping each person's card safe:

| Who | Can |
| --- | --- |
| Anyone with the invite link | Sign in with their email and join |
| Members | See every card, add relatives, connect people, and share the invite link onward |
| You, on your own card | Edit or delete it. Nobody else can |
| Anyone, on an unclaimed card (a relative who isn't on the app, e.g. a grandparent) | Edit it. The real person can later press **This is me** to claim it |
| Whoever added a link, or the owner of either card | Remove that link |

People outside the family (no invite link) see nothing.

## Run it locally

Needs Node 20+ and Docker.

```bash
npm install
```

```bash
npx supabase start
```

```bash
npm run dev:local
```

`dev:local` points the app at the local Supabase stack (it ignores `.env.local`). The local database comes seeded with a sample family. Open <http://localhost:3000/join/local-dev> to join it. Sign-in emails, including the 6-digit code, show up in Mailpit at <http://127.0.0.1:54324>.

`npx supabase db reset` wipes the local database and re-seeds it.

`npm test` runs the unit tests for the relationship and birthday logic (needs Node 22.18+).

## Set up your real Supabase project

1. **Database.** In the Supabase dashboard → SQL Editor:
   - If this project ran the previous version of the app, first run `supabase/remove_old_version.sql`. This deletes the old tables.
   - Run `supabase/migrations/20260930000000_family_tree.sql`.
   - Name your family and get the invite code:
     ```sql
     update family set name = 'The Rao Family';
     select join_code from family;
     ```
2. **Email.** Supabase's built-in email sender only delivers to your own project team and is heavily rate-limited, so relatives won't get their codes until you add your own SMTP. Under Authentication → Emails → SMTP Settings, connect a provider; [Resend](https://resend.com) has a free tier.
3. **Email template.** Under Authentication → Emails → Templates, paste `supabase/templates/magic_link.html` into both **Magic Link** and **Confirm signup**. This puts the 6-digit code in the email, so people can sign in even when the email opens in a different browser or on another device.
4. **URLs.** Under Authentication → URL Configuration, set **Site URL** to your deployed URL (e.g. `https://our-family.vercel.app`). Add `https://our-family.vercel.app/**` and `http://localhost:3000/**` to **Redirect URLs**.
5. **Keys.** Copy `.env.example` to `.env.local` and fill in the project URL and anon key (Project Settings → API).

## Deploy

On Vercel: import the repo, add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` as environment variables, and deploy. Then send family the link `https://<your-domain>/join/<join_code>`. Anyone already in can copy it from the **Invite** button.

To stop old links from working (say one got shared too widely), rotate the code. People who have already joined keep access.

```sql
update family set join_code = substr(replace(gen_random_uuid()::text, '-', ''), 1, 16);
```

## Notes

- Locations are rounded to about 1 km, and the place search only suggests cities, towns, regions, and countries, so nobody's home address ends up on the map. Place search uses [Photon](https://photon.komoot.io) (OpenStreetMap data).
- Map tiles come from openstreetmap.org, whose [tile policy](https://operations.osmfoundation.org/policies/tiles/) is fine for a family-sized app. For heavy traffic, switch `TILES` in `app/(family)/map/MapView.tsx` to a provider such as MapTiler or Stadia.
- Photos are cropped to a square and shrunk to 512px in the browser before upload.
