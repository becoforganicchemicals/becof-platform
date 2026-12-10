# Moving the Becof backend from Lovable Cloud to our own Supabase

Status: **planned, not started.** The site stays on Lovable Cloud until Benjamin decides to go.
Written 10 December 2026. Recheck the numbers in "What moves" on the day, as they grow.

## Why

The database, file storage, user logins and the 11 server functions live in Lovable's own
Supabase account (project `waqopmlryzsdvsevbcpo`). We can only change them by asking Lovable's AI,
which costs credits, and we cannot deploy server functions, read logs or take our own backups.
In our own Supabase account, Claude can do all of that directly.

## What moves

| Part | Size today | Notes |
|---|---|---|
| Database | 15 MB, 37 tables, 35 functions, 55 triggers | Postgres 17. Extensions: pgcrypto, uuid-ossp, pg_net, pg_stat_statements, supabase_vault |
| User accounts | 11, all email and password | Copied with their password hashes, so passwords keep working |
| Files | 74 files, 57 MB in 11 buckets | Private buckets: career-cvs, product-pdfs, partner-documents, marketing-assets, review-images |
| Server functions | 11 | mpesa-stk-push, mpesa-stk-query, mpesa-callback, create-guest-order, redeem-points, admin-adjust-points, request-affiliate-payout, send-order-email, send-partner-email, send-affiliate-email, send-contact-email |
| Function secrets | 7 | RESEND_API_KEY, ADMIN_EMAIL, DARAJA_CONSUMER_KEY, DARAJA_CONSUMER_SECRET, DARAJA_SHORTCODE, DARAJA_PASSKEY, DARAJA_CALLBACK_URL |
| Vault secret | 1 | `vercel_deploy_hook_url`, used by `request_site_rebuild()` to rebuild the site when content changes |
| Stored links to the old address | 6 rows | impact_awards.image_url (1), profiles.avatar_url (3), partner_profiles.logo_url (2) |

What customers notice: everyone is signed out once and signs in again with the same password.

## Decisions

- **Region:** Frankfurt (`eu-central-1`). Decided.
- **Plan:** Pro (USD 25 a month) recommended. Free pauses a project after about a week with no
  visitors and keeps no backups. To keep the bill to one project, create a **new organisation
  "Becof"** on Pro and leave aptigraph and Nyuzi in the existing free organisation.
- **Switch time:** late evening, when few people shop. To be chosen.

## Who does what

| Step | Claude can do it once given | Benjamin |
|---|---|---|
| Create the project | Supabase connector (already connected) | Approve the cost, choose the database password |
| Database structure, data, user accounts | Supabase connector + Lovable connector (already connected) | Nothing |
| Copy files | Supabase CLI login, temporary admin account on the old backend | Run `supabase login` once |
| Deploy functions and set secrets | Supabase CLI login + the secrets file | Fill in the secrets file |
| Sign-in and email settings | Supabase CLI login (Management API) | Nothing |
| Vercel settings and preview | Vercel connector with access to the "benjaminbaya" team | Approve Vercel access once, or change 2 settings by hand |
| Switch the live site | All of the above | Say "go" |

Claude never commits or pushes; Benjamin pushes as usual.

---

## Phase 0: Give access (Benjamin, about 10 minutes)

1. **Supabase CLI login.** In the terminal:
   ```
   supabase login
   ```
   A browser opens; approve it. This lets Claude create the project, deploy functions, set
   secrets and change sign-in settings from this machine.

2. **Secrets file.** Create `apps/web-app/supabase/.env.secrets` (listed in `.gitignore`, so it
   never goes into a commit; Claude checks this again before anything else) with the real values. The M-Pesa values are in the Safaricom
   Daraja portal, under the Becof app; the Resend key is at resend.com → API Keys (make a new one
   called "becof-supabase").
   ```
   RESEND_API_KEY=
   ADMIN_EMAIL=
   DARAJA_CONSUMER_KEY=
   DARAJA_CONSUMER_SECRET=
   DARAJA_SHORTCODE=
   DARAJA_PASSKEY=
   ```
   `DARAJA_CALLBACK_URL` is left out: Claude sets it to the new project's address.
   Never paste these values into the chat.

3. **Vercel access** (pick one):
   - Reconnect the Vercel connector in claude.ai settings and grant it the "benjaminbaya" team.
     Claude then changes the settings and checks deployments itself.
   - Or change the two settings by hand in Phase 6 and Phase 7. Claude gives the exact values.

4. **Database password.** Benjamin picks a long password and keeps it in a password manager.
   Claude needs it only during the move. Pass it by putting `SUPABASE_DB_PASSWORD=...` in the same
   secrets file; Claude never prints it.

## Phase 1: Create the new project (Claude, 5 minutes)

1. Create the organisation "Becof" on Pro in the Supabase dashboard (Benjamin, needs a card), or
   let Claude use the existing organisation.
2. Claude creates the project (shows the cost first and waits for a yes):
   ```
   supabase projects create becof --org-id <ORG_ID> --region eu-central-1 --db-password "$SUPABASE_DB_PASSWORD"
   ```
   Result: a new project reference, called `NEW_REF` below. New address:
   `https://NEW_REF.supabase.co`.
3. Install the Postgres tools locally so Claude can load data in bulk:
   ```
   brew install libpq && brew link --force libpq
   ```

## Phase 2: Rebuild the database structure (Claude, about 1 hour)

1. Turn on the same extensions: pgcrypto, uuid-ossp, pg_net, supabase_vault (pg_stat_statements is
   on by default).
2. Apply the history in order: every file in `supabase/migrations/` (37 files, by date), then
   `drizzle/migrations/` 0000 to 0014. Lovable applied 0010 as its own 0011 to 0013, so Claude
   applies Lovable's versions, which are the ones that match the live database.
3. **Compare old and new**, with the same catalogue query run on both (old through the Lovable
   connector, new through the Supabase connector):
   - tables, columns, types, defaults, constraints, indexes
   - functions (full definitions), triggers, views
   - row level security on or off per table, every policy (text compared)
   - grants on tables and functions, enum types and their values
   - storage buckets and their settings, storage policies
   Any difference is fixed on the new side until the two lists match exactly. A migration file
   records every fix, so the repo describes the real database.
4. Copy the vault secret:
   ```
   -- old (read):  select decrypted_secret from vault.decrypted_secrets where name = 'vercel_deploy_hook_url';
   -- new (write): select vault.create_secret('<that value>', 'vercel_deploy_hook_url');
   ```

## Phase 3: Server functions and secrets (Claude, 15 minutes)

```
cd apps/web-app
supabase secrets set --env-file supabase/.env.secrets --project-ref NEW_REF
supabase secrets set DARAJA_CALLBACK_URL=https://NEW_REF.supabase.co/functions/v1/mpesa-callback --project-ref NEW_REF
supabase functions deploy --project-ref NEW_REF --use-api
```
`supabase/config.toml` keeps `verify_jwt = false` for mpesa-callback (Safaricom sends no login).
SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase itself.
The database password line in the secrets file is removed before `secrets set`, or put in a
separate file.

Check: list the functions and secrets (names only), and call mpesa-callback with an empty body to
confirm it answers.

## Phase 4: Sign-in and email settings (Claude, 15 minutes)

Through the Supabase Management API (`supabase` CLI login):
- **Site URL:** `https://www.becoforganicchemicals.com`
- **Redirect URLs:** `https://www.becoforganicchemicals.com/**`, `https://becoforganicchemicals.com/**`,
  `https://*-benjaminbaya.vercel.app/**` (previews), `http://localhost:5174/**`
- **Email sending (SMTP) through Resend**, so sign-up and password-reset emails are delivered
  (Supabase's built-in sender only mails project members): host `smtp.resend.com`, port 465,
  user `resend`, password = the Resend key, sender `Becof <no-reply@` our verified Resend
  domain `>`.
- **Email confirmation:** same as today (Claude reads the current behaviour first: whether new
  sign-ups must confirm their email).
- **Email templates:** confirm sign-up and reset password, in Becof wording.

## Phase 5: Rehearsal copy (Claude, about 1 hour; the live site is not touched)

1. **Data out of the old backend.** One query per table through the Lovable connector, as JSON.
   The connector's free plan allows only a few queries a minute, so this is done patiently.
   Includes `auth.users` and `auth.identities` (with password hashes).
2. **Data into the new backend** with psql, in one transaction per step, with triggers held off
   (`set session_replication_role = replica`) so the sign-up triggers do not create duplicate
   profiles or roles. Then reset every sequence to its highest id.
3. **Fix stored links:** replace `https://waqopmlryzsdvsevbcpo.supabase.co` with
   `https://NEW_REF.supabase.co` in impact_awards.image_url, profiles.avatar_url and
   partner_profiles.logo_url (and anywhere else a fresh search finds it).
4. **Files.**
   - Public buckets: downloaded through their public links.
   - Private buckets: Claude creates a temporary admin account on the old backend, signs in as
     it, downloads the files, then deletes the account (shown before and after).
   - Uploaded to the same bucket and path on the new backend with its service key, so every
     stored path keeps working.
5. **Count check:** rows per table, users, files and bytes per bucket must match the old backend.

## Phase 6: Test on a private preview (Claude + Benjamin, about 1 hour)

1. In Vercel, set **Preview** values only (Production keeps the old backend):
   ```
   VITE_SUPABASE_URL=https://NEW_REF.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<new anon key, Claude provides it>
   VITE_SUPABASE_PROJECT_ID=NEW_REF
   ```
2. Benjamin pushes a branch called `move-backend` (one commit: `supabase/config.toml` project_id
   changed to NEW_REF). Vercel builds a preview against the new backend.
3. Claude checks without a login: home, shop, product pages, learn articles, partners map,
   images and PDFs load; the pre-rendered pages contain products.
4. Benjamin checks with a login (Claude watches the logs):
   - sign in with his usual password; open admin, profile, distributor dashboard
   - place a small order and pay with M-Pesa (KES 1 product or the smallest pack) on the preview;
     it must turn paid and send one email
   - submit the contact form and a test distributor application with a certificate
   - open a certificate in admin
   - reset a password for a test account
5. Anything wrong is fixed and retested. Nothing has changed for customers yet.

## Phase 7: Switch over (about 20 minutes, late evening, only after Benjamin says go)

| Time | Step | Who |
|---|---|---|
| T−10 min | Check that no M-Pesa payment is waiting on the old backend | Claude |
| T | Copy the data again (fresh copy of every table, users, and any new files since the rehearsal) | Claude |
| T+10 | Set the three **Production** values in Vercel to the new backend, redeploy | Claude or Benjamin |
| T+12 | Live site checks: pages, sign-in, images, admin | Claude + Benjamin |
| T+15 | One real M-Pesa test order on the live site | Benjamin |
| T+20 | Look at the old backend for any order or sign-up that arrived during the switch; copy it across | Claude |

M-Pesa needs no change in the Daraja portal: the callback address is sent with each payment
request, and the new functions send the new address.

**Going back if something breaks:** set the three Vercel Production values back to the old
backend and redeploy (2 minutes). Anything customers did on the new backend in the meantime is
copied back by hand; the data is small enough for that.

## Phase 8: After the move

- **Lovable:** use it only for design and page work, or not at all. Its preview and any database
  or function change made through Lovable still go to the **old** backend. Add this to
  `CLAUDE.md` and to Lovable's project knowledge.
- **Repo:** `supabase/config.toml` project_id becomes NEW_REF; `.env.example` notes that secrets
  are set with `supabase secrets set`; the memory note about applying changes through the
  Lovable connector is replaced.
- **Old backend:** kept untouched for 30 days as a fallback, then left to Lovable.
- **Backups:** Pro keeps daily backups for 7 days. Claude can also export a copy to Google Drive
  monthly if wanted.
- **From then on Claude can, without Lovable:** apply migrations, deploy and redeploy functions,
  change secrets and sign-in settings, read function logs and database health, and check
  security advisories.

## Risks and how they are covered

| Risk | Cover |
|---|---|
| A difference in the database structure breaks a page | Full catalogue comparison in Phase 2, full test in Phase 6 |
| Users cannot sign in | Password hashes copied as they are; tested with Benjamin's own login in Phase 6 |
| Sign-up or reset emails not delivered | Resend SMTP set up and tested in Phase 6 |
| An order or payment arrives during the switch | Switch late; check for waiting payments first; sweep the old backend afterwards |
| Something unexpected on the live site | Two-minute switch back in Vercel |
| Lovable later changes the old backend by mistake | Rule in CLAUDE.md and Lovable knowledge; old backend is no longer used by the site |

## Rough cost

- Supabase Pro: USD 25 a month (includes enough compute for this one small project).
- Lovable: credits no longer needed for backend work.
- Resend, Vercel, Safaricom: unchanged.
