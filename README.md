# VOX school pilot

A single-school, invitation-only reporting, suggestions and polling workspace. Supabase enforces permissions on each request. The public Git repository holds application source and synthetic tests only.

## Develop

Use Node 22.12 or newer and Docker for local Supabase. Run from the repository root.

```sh
npm ci
npx supabase start
npx supabase db reset --local
cp .env.example .env.local
```

Copy the local URL and publishable (or legacy anon) key printed by Supabase into the corresponding VITE variables in .env.local. The reset command rebuilds the **local** development database. For the frontend alone, use a designated staging project's public values instead.

```sh
npm run dev
npm test
npm run build
```

Open the local URL Vite prints. Sign-in uses an email link for a previously invited school member. Links also restore access. Sessions use tab-scoped storage. Keep credentials, reports, and screenshots containing student information out of issues, logs and source control.

## Files

| Path                       | Responsibility                                                             |
| -------------------------- | -------------------------------------------------------------------------- |
| src/main.jsx               | Session, sign-in, navigation, dashboard and role-aware routes              |
| src/features/Reports.jsx   | Report intake, owner timeline, recipient changes, reviewer actions         |
| src/features/Community.jsx | Suggestions, polls, announcements, moderation and access controls          |
| src/api.js                 | Supabase browser client and RPC calls                                      |
| src/ui.jsx, src/styles.css | Shared accessible forms, visual identity, responsive styles                |
| supabase/migrations/       | Database schema, policies, private operations and public RPC wrappers      |
| supabase/config.jsonc      | Local authentication and Supabase configuration                            |
| tests/permissions.test.mjs | Local PostgreSQL integration suite with simulated authenticated identities |
| tests/staging-smoke.sql    | Transactional hosted smoke test using synthetic identities and rollback    |
| netlify.toml               | Build, SPA routing and response headers                                    |
| .github/workflows/ci.yml   | Dependency install, permissions tests and production build                 |

## Configure a school environment

In Supabase Auth, disable new public sign-ups, set the Site URL to the exact Netlify origin and allow that redirect. Invite each verified member from Authentication > Users. The email link flow uses shouldCreateUser=false. A signed-in user without an active membership cannot retrieve VOX data.

A school operator creates the membership in the SQL editor using the UUID from Authentication. Replace both sample values before running.

```sql
insert into school.profiles(id,name,kind)
values ('AUTH-USER-UUID', 'School display name', 'student');
```

For verified staff use kind 'staff'. Bootstrap the designated administrator with the following statement after creating the staff membership.

```sql
insert into school.admin_roles(person,role)
values ('VERIFIED-STAFF-UUID','administrator');
```

The administrator can grant reviewer access to eligible staff. Provide two active reviewers before intake. A student chooses the recipient. An administrator can propose a transfer. The student must confirm before the new reviewer can open the case. The school operator can separately provision a designated administrator as reviewer. Disable a departing member by setting their profile active flag to false.

For an empty hosted database, link the CLI to the correct staging project, review pending migrations and push:

```sh
npx supabase login
npx supabase link --project-ref YOUR_STAGING_PROJECT_REF
npx supabase migration list
npx supabase db push
```

## Privacy and testing

Ownership links remain restricted. Anonymous reports hide the school name from reviewers, although a description can reveal identity. System operators can access underlying records. Case changes and notes are append-only through the app. Reviewers can see only assigned cases. Students see their reports and shared updates. The database prevents duplicate votes and requires five voters before it can return results. Statistics show completed months with five or more reports.

Run the SQL smoke file as a single batch on staging. Exercise email sign-in and sign-out with invited test accounts before opening real intake. Confirm two staff recipients, escalation coverage, retention periods including backups, and student-facing privacy wording with the school lead.

## Netlify

Import this GitHub repository, use npm run build and publish dist. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to staging public values in the Netlify staging project. Keep production and preview credentials in separate contexts when adding production. Never enter a service-role or database secret into a VITE variable.

## Team assignments

| Owner              | First small PR                                    | Acceptance                                                    |
| ------------------ | ------------------------------------------------- | ------------------------------------------------------------- |
| Student experience | Verify mobile intake and keyboard navigation      | Both recipients are selectable, success reference is readable |
| Database           | Extend transition and race-condition tests        | Rejected operations leave no partial records                  |
| Staff experience   | Test reviewer absence and transfer                | Proposed reviewer sees nothing until owner confirmation       |
| QA and deployment  | Verify independent staging sign-ins and redirects | Student, staff, and admin journeys pass on desktop and phone  |

Start from the current integration branch, pull recent changes, create one branch per issue, and open a PR. Have another teammate review before merging. Reserve migration filenames with the Supabase CLI to avoid conflicts.
