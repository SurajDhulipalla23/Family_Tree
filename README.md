# Family Tree

A family tree that everyone fills in together. Share one invite link in the family group chat; each relative taps it to join (no email, no password), adds a quick card about themselves (photo, what they do, where they live, a few words), and connects themselves to the family.

![A one-minute demo: the whole family tree, the map, how two people are related and upcoming birthdays, then joining from an invite link, adding a card and connecting to a parent](docs/demo.gif)

*The demo uses a made-up family. [Watch it as a video](docs/demo.mp4) for full quality.*

There are three views:

- **Tree**: generations laid out top to bottom, couples side by side, children under their parents.
- **People**: every card in a searchable grid.
- **Map**: a world map pinned with where everyone lives. Nearby pins group together as you zoom out.

And two things on top of the views:

- **How are we related?** Pick any two people to see what they are to each other ("second cousin once removed", "sibling-in-law") and the chain of people linking them. Every card also shows what that person is to you. Cards don't record gender, so the wording is neutral: "aunt/uncle", "niece/nephew".
- **Birthdays**: the header button lists everyone's next birthday and the age they turn, with a count of the ones in the coming week. Only living people with a day and month on their card are listed.

Built with Next.js 16, Supabase (Postgres, email auth, storage, realtime), React Flow + dagre for the tree, and Leaflet + OpenStreetMap for the map.

## How access works

Nobody needs an email address or a password. There are two kinds of link:

- **The family invite link** (`/join/<code>`) goes in the group chat. Anyone who opens it and taps **Join** is in.
- **A personal link** (`/k/<token>`) belongs to one card. Opening it puts that person straight into their own card, on as many devices as they like. It is how someone gets back in on a new phone, and how you bring in a relative who would never fill in a form: make their card, then send them their link.

Contributions are open, with database rules (row-level security) deciding who can change what:

| Who | Can |
| --- | --- |
| Anyone with the invite link | Join with one tap, while joining is open |
| Members | See every card, add relatives, connect people, and share the invite link onward |
| You, on your own card | Edit or delete it, and get its personal link |
| Members, on a card nobody has opened yet (a relative who isn't on the app, e.g. a grandparent) | Edit it, and send that relative its personal link |
| Whoever added a connection, or the owner of either card | Remove that connection |
| Admins | Everything below |

People outside the family (no link) see nothing.

### Admins

The first person to join is the admin, so **open the invite link yourself before you share it**. Admins get a **Manage** page where they can:

- **Pause joining.** The invite link then lets nobody in. Admins can still bring people in one at a time by adding a card and sending its personal link, which makes for a fully invite-only tree.
- **Replace the invite link**, if it reached someone it shouldn't have. People already in keep access.
- **See who has access**: every member, the card they hold, and when they joined.
- **Remove a member.** They are signed out on every device, their personal link and any link they were shown stop working, and their card stays on the tree for the family to keep or delete.
- **Make another member an admin**, so you're not the only one who can help.

Admins can also delete any card or connection, and get the personal link for a card someone else already uses, which is how a relative with a new phone gets back in. Ordinary members can't do that, so one member can't take over another's card.

A personal link is a key: whoever holds it can open that card. Send each one to its owner directly, not to a group.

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

`dev:local` points the app at the local Supabase stack (it ignores `.env.local`). The local database comes seeded with a sample family. Open <http://localhost:3000/join/local-dev> to join it.

To try email sign-in locally, start it with `NEXT_PUBLIC_EMAIL_SIGN_IN=true npm run dev:local`. Sign-in emails, including the 6-digit code, show up in Mailpit at <http://127.0.0.1:54324>.

`npx supabase db reset` wipes the local database and re-seeds it.

`npm test` runs the unit tests for the relationship and birthday logic (needs Node 22.18+).

## Set up your real Supabase project

1. **Database.** In the Supabase dashboard → SQL Editor, run the two files in `supabase/migrations/` in order: first `20260930000000_family_tree.sql`, then `20261010000000_personal_links.sql`. (If this project ran the previous version of the app, run `supabase/remove_old_version.sql` before them. It deletes the old tables.)
2. **Name your family and get the invite code:**
   ```sql
   update family set name = 'The Bennett Family';
   select join_code from family;
   ```
3. **Keys.** From Project Settings → API you need three values:
   - the project URL
   - the anon (publishable) key
   - the `service_role` (secret) key. The app's server uses it to sign people in when they open a link. It bypasses every database rule, so treat it like a password: it goes in your host's settings and in `.env.local`, never in the repo, and never in a variable whose name starts with `NEXT_PUBLIC_`.

## Deploy

On Vercel: import the repo and add three environment variables before deploying:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | the project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | the anon (publishable) key |
| `SUPABASE_SERVICE_ROLE_KEY` | the `service_role` (secret) key |

Then send family the link `https://<your-domain>/join/<join_code>`. Anyone already in can copy it from the **Invite** button.

Your family's data lives only in your Supabase project. The repo holds no names, cards, or keys, so it can be public while the tree stays private. Don't post the invite link anywhere public.

### Rolling it out carefully

1. Deploy, then open the invite link yourself first. That makes you the admin.
2. Share the link with a few relatives and watch **Manage → Who has access** as they join.
3. Once everyone you expect is in, press **Pause joining**. From then on, add people by making their card and sending its personal link.
4. If someone you don't recognise shows up, press **Remove**, then **Replace the invite link** (or keep joining paused).

If you ever lose admin access yourself, restore it from the Supabase SQL editor:

```sql
update members set is_admin = true
where user_id = (select owner_id from people where full_name = 'Your Name');
```

### Optional: email sign-in

Off by default. Turn it on if some relatives want their card locked to their own email address: not even an admin can get the personal link for an email-protected card.

1. Supabase's built-in email sender only delivers to your own project team, so connect your own under Authentication → Emails → SMTP Settings. [Resend](https://resend.com) has a free tier; it needs a domain you own.
2. Under Authentication → Emails → Templates, paste `supabase/templates/magic_link.html` into both **Magic Link** and **Confirm signup**. This puts a 6-digit code in the email, so it works even when the email is opened on another device.
3. Under Authentication → URL Configuration, set **Site URL** to your deployed URL and add `https://<your-domain>/**` to **Redirect URLs**.
4. Add the environment variable `NEXT_PUBLIC_EMAIL_SIGN_IN=true` and redeploy. The invite page then also offers "Use my email instead".

## Notes

- Locations are rounded to about 1 km, and the place search only suggests cities, towns, regions, and countries, so nobody's home address ends up on the map. Place search uses the [Open-Meteo geocoding API](https://open-meteo.com/en/docs/geocoding-api) (GeoNames data), which is free for non-commercial sites and needs no key.
- Map tiles come from openstreetmap.org, whose [tile policy](https://operations.osmfoundation.org/policies/tiles/) is fine for a family-sized app. For heavy traffic, switch `TILES` in `app/(family)/map/MapView.tsx` to a provider such as MapTiler or Stadia.
- Profile photos are framed by the person (drag to move, pinch or slide to zoom), then cut to that square and shrunk to 512px in the browser before upload. They are stored at long random addresses that can't be guessed or listed, but aren't behind a login: anyone handed a photo's exact address can open it.
- People who join by link get an account with a placeholder address ending in `@family-tree.invalid`, which can never receive mail. You'll see these under Authentication → Users.
- Removing a member from the Manage page takes away their access but leaves their (now useless) account under Authentication → Users. Delete it there if you want it gone.

## Licence

[MIT](LICENSE). Use it for your own family, change it, build on it.
