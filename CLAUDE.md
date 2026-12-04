# Pylott Backend — Context for AI assistants and new developers

Pylott is a CRM + project-tracking platform with a client portal, built for professional-services
firms (immigration consultancies, legal, accounting), starting with agencies in Dubai/UAE.
This repo is the REST API. The frontend lives in a separate repo (`KIRO - PYLOTH WEBSITE`,
GitHub `Jimicodes91/Kiro-analysis`).

## Stack
- Node + TypeScript, Express 4, `express-async-errors`, `express-validator`
- DI: `tsyringe` (`@injectable`, `container.resolve`)
- Data: MySQL 8 via Knex (migrations) + Objection.js (models). Staging DB on Aiven.
- Redis (ioredis/bull) for cache/queues, Cloudinary for files, SendGrid → SMTP fallback for email
- Google Calendar via service account (`src/shared/utils/calender/gcal.ts`)
- Tests: Jest + ts-jest + fast-check (property tests). Only a handful exist.

## Layout
```
src/index.ts            runs knex migrate:latest, then starts server (migrations auto-run on deploy!)
src/app.ts              express app, CORS allow-list, body parsers
src/bootstrap.ts        env validation, DB connect, notification event listener
src/config/env.ts       ALL env vars + defaults
src/shared/routes/entrypoint.ts   mounts every module under /api/v1/...
src/shared/middlewares/guard.middleware.ts   authenticateUser (JWT + DB user), authorizeRole, verifyJWT
src/shared/middlewares/project.middleware.ts canPerformActionOnProject (project membership)
src/modules/<module>/   <name>.route.ts → <name>.controller.ts → services/*.service.ts
src/repositories/       one repository per table (extends base.repository.ts)
src/models/             Objection models
migrations/             Knex migrations (timestamped). migrations_backup/ is legacy — don't use.
seeds/                  default journeys + task types
```
Modules: admin (sysadmin), audit_trail, auth, backoffice, billing, clients, company, contact, docs,
events, firm-admin, forms (native form engine), metadata (configurable types), nativeforms (3rd-party
forms + webhooks), notifications, organization-finance, project_settings, projects (projects, tasks,
milestones, notes, members, journeys), subscription, user.

## Conventions
- Route → controller → service → repository. Services return `ServiceType` `{status, message, data?, statusCode?}`;
  controllers pass it to `genericResponse`/`successResponse`/`errorResponse`.
- Some routes are loaded with `require()` inside try/catch in entrypoint.ts because of circular
  imports — if a route group silently 404s, check the server log for "Failed to load ... routes".
- Multi-tenancy: every company-owned row has `company_id`. **Every query must filter by the
  caller's `req.user.company_id`**, never by a company id from the URL/body.
- Roles (`UserRoles`): super_admin (workspace owner), admin, consultant, client, user.
  `authorizeRole([...])` exists but is only used in a few modules — add it to any admin-only route.
- Contacts ≠ users. A contact becomes a user only after accepting an invite.
- Tasks: internal (`is_visible_to_client=false`) vs external (client-facing). Standalone tasks have no project.
- Migrations: staging schema has drifted from manual edits → always guard with `hasColumn`/`hasTable`.
  MySQL datetime format `YYYY-MM-DD HH:MM:SS`.
- Commit style: `feat(scope): ...`, `fix(scope): ...`. Branch off `v1`, merge back to `v1` (staging).
  `v1` → `main` is production. Pushing `v1` auto-deploys staging on Render.

## Commands
```
npm run dev                 # nodemon + ts-node
npm run build && npm start
npm run db:migrate          # also runs automatically on startup
npm test                    # jest
npx tsc --noEmit            # needs ~3GB heap: node --max-old-space-size=3200 node_modules/typescript/bin/tsc --noEmit
```
Local DB: `docker-compose up` (MySQL on host port 3386).

## Security model (after the Nov 2026 hardening, branch `fix/security-hardening`)
- `authenticateUser` on every non-public route. Public: signup, login, OTP, verify, forgot/reset password,
  set-password, complete-registration, Google callback, plan list, webhooks.
- `authorizeRole([...])` for firm-only actions; super_admin always passes.
- `requireSameCompany(param, roles?)` / `requireSelf(param)` when a route carries a company or user id.
- `requirePlatformAdmin` for `/admin/*`: role super_admin AND email in `PLATFORM_ADMIN_EMAILS`
  (super_admin alone also means "workspace owner", so it can't identify Pylott staff).
- Company ids always come from `req.user.company_id`, never the URL/body (platform admins excepted).
- User JSON never includes password/otp/tokens (`User.$formatJson`).
- Rate limits (in-memory) on login, OTP and password reset: `shared/middlewares/rate-limit.middleware.ts`.
- No secret fallbacks in `config/env.ts`; JWT_SECRET is mandatory outside development/test.

## Roles inside a workspace (src/shared/utils/role-policy.ts)
- super_admin = workspace owner. Created ONLY by workspace signup (or creating your first organisation); never assignable via invite/add-user.
- Owner: adds admins, consultants, clients. Admin: adds consultants and clients.
- Owner and admins deactivate/reactivate/remove admins and consultants (someone leaving). Nobody can act on the owner or on themselves.
- Owner, admins and consultants can uninvite clients (consultants/admins need "can invite clients" to invite).
- Pylott staff (platform admins) are separate: super_admin + email in PLATFORM_ADMIN_EMAILS.

## How a request is authorised (authenticateUser)
- Account switched off (`users.is_active=false` or `is_blocked`) → 401, even with a valid token.
- Role and company come from the ACTIVE `user_companies` row for `users.company_id`; if that's gone,
  the user's other active membership is used; if none, only logout / switch-org / create-org / own
  profile are allowed (403 otherwise). Organisation switched off → 403.
- Services that re-load the acting user use `getActor()` (auth.service) for the same membership role.
- Clients: any route with `:project_id` (or `:projectId`) is refused (404) unless the client is on that
  project (`ProjectRepository.isClientOnProject`: listed in form_data.project_client or a project member).
  Task routes add `clientTaskAccess` (client-facing AND assigned). Clients see only client-visible
  documents, events and notes (notes have `is_visible_to_client`, default false).
- Firm-side actions (journeys, members, comments, notes, doc edits, events changes, standalone tasks) use
  `staffOnly = authorizeRole([ADMIN, CONSULTANT])` in each route file.

## Still open
1. Secrets that were committed in the past are still in git history — they must be rotated.
2. No dedicated platform-admin role yet (env allow-list is the stop-gap).
3. Tenancy audit not finished: nativeforms submission status, events/notes/docs deletes should be re-checked.
4. Migrations still run on startup (`src/index.ts`).
5. Almost no backend tests; add auth + tenancy tests first.
