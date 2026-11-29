# Making a new copy of the site (white label)

One codebase, one brand file per copy. The Rage site stays as it is. A new copy is the same code with its own
brand file, its own database, its own Vercel project, its own Discord bot and its own domain.

## What goes in the brand file (src/brand/<id>.ts)

| Field | What it changes |
| --- | --- |
| name, wordmark, sublabel | Site name in titles, top bar, footer, share cards |
| tagline | Footer line |
| codePrefix | Prefix of registration codes (RAGE-1234 becomes NOVA-1234) |
| accountName | Name of the optional account link in the texts |
| emailPlaceholder, ignPlaceholder | Example texts in the sign-up and registration fields |
| images.logo / cover / og | Files in /public/brand: logo, hero and default tournament cover, share image (1200x630) |
| colors | accent, accentHover, accentInk (text on the accent), bg, surface, elevated, gold (prizes only) |
| links | Website, Discord invite, Facebook. Use null to hide one |
| game | Game name in English and Arabic (hero line, texts) |
| modes | ffa, teamSd, duels on or off. sniperVariant is CrossFire only, set false for other games |
| locales | Languages served and the default. One language hides the language switch |

Start from `src/brand/sample.ts` (fake name and pink colors), copy it to `src/brand/<id>.ts`, edit it,
and register it in `src/brand/index.ts` (one line). Put the new images in `public/brand/`.

## Steps for a new copy (needs the owner's approval before creating any account)

1. **Code.** Fork or clone this repo for the new copy (or reuse the same repo with a different Vercel project).
   Add the brand file and register it. To pick it, set `NEXT_PUBLIC_BRAND=<id>` in that Vercel project.
2. **Database.** Create a NEW Supabase project (never reuse the Rage one). Run every file in
   `supabase/migrations/` in order. Then edit and run `supabase/scripts/new_copy_game.sql` to rename the game.
   Make the first organizer with `supabase/scripts/promote_organizer.sql` after that person signs up.
3. **Vercel.** Create a NEW project from the repo. Environment variables:
   `NEXT_PUBLIC_BRAND`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
   `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SITE_URL` (the new domain). Server-only keys stay in Vercel only.
4. **Login providers.** In the new Supabase project add the site URL and redirect URLs, and turn on
   Google and Discord login with their own OAuth apps if wanted.
5. **Discord bot (optional).** Create a NEW Discord app for that server. The bot code is on the
   `feat/discord-results-bot` branch (`bot/`). Give it that site's URL and keys, not the Rage ones.
6. **Domain.** Add the domain in Vercel and point DNS to it. Update `NEXT_PUBLIC_SITE_URL`.
7. **Images.** Replace the files in the image table below (same name, or new name plus the path in the brand file).
8. **Check.** Open the site in both languages, create a test tournament, register a fake player, then delete them.

## Image slots (everything you can change)

Files live in `public/brand/` (the favicon in `public/`). Paths are set in `images` inside the brand file.

| Brand field | Default file | What it is | Where it shows | Size and format |
| --- | --- | --- | --- | --- |
| `images.logo` | `public/brand/logo-rage-fire.png` | Wide logo | Login and sign-up card, featured tournament card on the home page | PNG, transparent, about 850x340 (2.5:1), light colors for the dark page |
| `images.navLogo` | none (text wordmark) | Top bar logo, optional | Top bar on every page, replaces the text name when set | PNG, transparent, about 400x120, shown 32px high |
| `images.cover` | `public/brand/rage-characters.png` | Hero art and default tournament art | Home page hero background, and the cover of every tournament that has no cover of its own (cards, tournament page, admin) | 1672x941 (16:9), PNG or JPG, under 500 KB, main subject on the right, dark edges |
| `images.og` | `public/brand/og-default.jpg` | Link preview image | When the site link is shared on Discord, WhatsApp, Facebook | JPG 1200x630 |
| `images.favicon` | `public/favicon.ico` | Browser tab icon | Browser tab and bookmarks | Square, 64x64 or larger, .ico or .png |

Images that are NOT files in the code, they are uploaded inside the site and stored in that copy's own Supabase storage:
- Tournament cover: the admin sets it per tournament (overrides `images.cover`).
- Team logos: the team captain uploads them.
- Player avatars: from the profile or the Google/Discord login.

Not used by the site now: `public/brand/rage-weapon.png` and `public/brand/rage-icon-1024.png`. Delete them in a new copy.
The share card image (`/api/card`) has no logo file, only the brand name and colors.

## Things that stay separate per copy
Database and accounts, Vercel project and env vars, Discord app and bot, domain, Supabase auth settings.
Players and tournaments of one copy never show in another.

## Known limits
- Tournament texts written in the admin (titles, rules, prizes) live in the database, so a new copy starts empty.
- The Rules text and some long help texts inside the admin are written for esports in general, not for one game.
- Fonts are shared (Barlow, Cairo). Changing fonts is a code change, not a brand file field.
