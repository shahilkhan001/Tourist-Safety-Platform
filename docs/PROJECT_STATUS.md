# Tourist Safety Platform — Project Status

**Repository:** `shahilkhan001/Tourist-Safety-Platform`
**GitHub:** `https://github.com/shahilkhan001/Tourist-Safety-Platform`
**Visibility:** Private
**Branch:** `main`
**Current Phase:** Phase C — New Rebuild Repository
**Current Stage:** Stage 13 — Native Android Application
**Last Updated:** 2026-09-20

---

## 1. Project Continuity Purpose

This document records the current implementation state of the Tourist Safety Platform.

It is intended to provide enough context for development to continue in a new conversation without repeating the legacy audit, requirements analysis, or architectural planning.

The authoritative long-term project scope is defined in:

`docs/PROJECT_MASTER_PLAN.md`

Routine progress belongs in this document.

No secrets, credentials, API keys, private keys, passwords, or private user data may be added here.

---

## 2. Legacy Project Status

The previous capstone repository is:

`Tourist-Safety-Application`

It was audited completely before the rebuild.

The legacy repository is being preserved as historical/reference material only.

It is not the implementation foundation of the rebuilt platform.

Important preservation work completed:

- existing Git history inspected;
- legitimate historical contributor attribution preserved in the legacy repository;
- annotated preservation tag created and pushed:
  `pre-rebuild-2026-09-02`;
- legacy source was not destructively rewritten;
- rebuild-in-place was rejected;
- recommendation adopted to create a completely new repository.

The new project does not import the legacy `.git` directory or commit history.

---

## 3. Legacy Audit Outcome

Phase A — Repository Audit is complete.

Major findings included:

- insecure client-side admin protection;
- hard-coded mock admin credentials;
- client-controlled role registration;
- unauthenticated sensitive APIs;
- unauthenticated/spoofable Socket.IO behaviour;
- global tourist location broadcasts;
- SOS implemented as transient realtime events rather than persistent incidents;
- misleading emergency wording;
- hard-coded London geofence/demo data;
- simulated location presented as if it were real;
- no persistent risk-zone management;
- weak/incorrect AI training/inference assumptions;
- duplicate and inconsistent ML model artifacts;
- legacy Truffle/Ganache blockchain integration unsuitable for rebuild;
- no real Android application;
- no meaningful automated test suite;
- frontend lint failures;
- large vulnerable legacy dependency graph;
- effectively dead legacy deployments.

Final legacy decision:

**Preserve concepts where useful, rewrite production-critical functionality from scratch.**

Do not restart the legacy audit unless a specific historical question requires it.

---

## 4. New Repository Status

New local repository:

`~/Desktop/WebDev/Tourist-Safety-Platform`

New GitHub repository:

`shahilkhan001/Tourist-Safety-Platform`

Repository properties:

- completely new Git repository;
- branch: `main`;
- GitHub visibility: private;
- remote: `origin`;
- no legacy Git history imported;
- commit identity currently configured as:
  `shahilkhan001 <mdshahilkhan59@gmail.com>`.

The initial project foundation commit has been pushed successfully to GitHub. Local `main` tracks `origin/main` and both were verified at commit `b1535915d90732cfadbee65c3387a28e8faedb78`.

---

## 5. Planning Status

Phase B — Requirements and Project Master Blueprint is complete.

The formal authoritative document is:

`docs/PROJECT_MASTER_PLAN.md`

Master Plan version:

`1.0`

Current Master Plan structure:

- 140 numbered sections;
- requirements;
- product scope;
- roles;
- architecture;
- data model;
- API boundaries;
- geospatial design;
- SOS design;
- SOC workflows;
- triage;
- disaster handling;
- offline Android strategy;
- account deletion;
- security/privacy;
- AI scope;
- blockchain scope;
- deployment strategy;
- testing strategy;
- implementation roadmap;
- definition of done.

The Master Plan should remain stable unless a real scope or architecture decision changes.

---

## 6. Locked Product Scope

The rebuilt system has two primary interfaces:

1. Tourist Application
2. Safety Operations Center

Primary roles:

- TOURIST
- SOC_OPERATOR
- SOC_SUPERVISOR
- RESPONDER

Public registration always creates a TOURIST account.

Operational roles are not publicly self-registerable.

---

## 7. Geographic Strategy

Platform architecture is geographically extensible across India.

Initial pilot geography:

**Gangtok urban area and Gangtok–Tsomgo tourist corridor, Sikkim, India**

The application must still work when users are outside mapped coverage.

If no hazard dataset exists for the current area, the system must communicate:

`No mapped risk-zone information is currently available for this area.`

It must never interpret absence of mapped data as proof that an area is safe.

---

## 8. Geofencing Strategy

Risk zones are persistent backend-managed geospatial entities.

Target behaviour includes:

- OUTSIDE;
- APPROACHING;
- INSIDE;
- EXITED transition handling;
- warning-distance calculation;
- distance to actual zone boundary;
- duplicate-warning prevention;
- SOC-managed risk-zone creation/editing;
- PostGIS-based server-authoritative evaluation.

Geofencing must not rely solely on frontend circles or hard-coded coordinates.

---

## 9. SOS and Incident Strategy

SOS is database-first.

Conceptual flow:

`SOS → persistent incident → realtime notification`

SOS must survive realtime delivery failure.

Android retries use an idempotent client request ID so repeated network retries do not create duplicate emergencies.

The platform distinguishes:

- SOS saved locally;
- SOS transmitted;
- SOS received by platform;
- operator acknowledged;
- responder assigned;
- responder responding;
- incident resolved.

The system must not claim "help is on the way" without supporting operational state.

Primary incident lifecycle:

`REPORTED → ACKNOWLEDGED → TRIAGED → ASSIGNED → RESPONDING → RESOLVED → CLOSED`

Exceptional outcomes may include:

- CANCELLED;
- DUPLICATE;
- FALSE_ALARM.

---

## 10. Incident Communication

The rebuilt system will support:

- text messages attached to an incident;
- private voice-note recordings attached to an incident;
- original evidence preservation;
- authorized SOC playback;
- future extensibility to images/video/documents.

Voice media will use private object storage rather than large base64 Socket.IO messages.

---

## 11. Triage and Disaster Handling

Incidents are not handled purely first-come-first-served.

Target priority classes:

- CRITICAL
- HIGH
- MEDIUM
- STANDARD
- UNKNOWN

Priority is:

- explainable;
- dynamic;
- auditable;
- operator-overridable with reason.

Potential signals include:

- trapped status;
- severe injury;
- number of affected people;
- worsening conditions;
- severe hazard-zone context;
- communication loss.

Possible abuse signals must not silently suppress a potential emergency.

Major Incident / Disaster Mode will support grouping related individual incidents while preserving each original incident record.

---

## 12. Android and Offline Strategy

Android will be a real native application using:

- Kotlin;
- Jetpack Compose;
- Room;
- WorkManager;
- Android location APIs;
- network monitoring;
- Firebase Cloud Messaging;
- MapLibre Native;
- secure local storage.

Core offline goal:

`network unavailable → SOS saved locally → automatic retry → one backend incident → acknowledgement`

The application must truthfully distinguish a locally queued SOS from one actually received by the server.

SMS fallback and Bluetooth/BLE peer relay remain advanced research features, not required core functionality.

---

## 13. Account and Privacy Rules

Self-service account deletion is P0.

Tourists must be able to initiate account deletion directly from Web or Android.

Deletion does not require contacting an administrator.

An active emergency must never disappear because the tourist deletes their account.

Location must be:

- purpose-specific;
- permission-based;
- minimized;
- role-restricted;
- retained only as justified.

The platform must not become a permanent tourist-tracking system.

---

## 14. Identity Rules

Initial project does not implement:

- Aadhaar verification;
- passport verification;
- government KYC;
- official identity-provider integration.

The system prevents duplicate reuse of the same applicable credentials through backend/database uniqueness.

It cannot truthfully guarantee one physical person can never create multiple accounts using completely different credentials.

Stronger identity verification is reserved for future production/government collaboration.

---

## 15. Blockchain Decision

Blockchain has one narrow role:

**tamper-evident integrity verification of the project-issued Digital Tourist Identity.**

Blockchain is not the main database.

No tourist PII should be stored directly on a public blockchain.

Core features must continue working if blockchain infrastructure is unavailable.

Digital Identity must work without blockchain before blockchain anchoring is added.

---

## 16. AI Decision

AI is assistive and non-authoritative.

Target uses include:

- voice transcription;
- incident summarization;
- translation;
- category suggestion;
- severity suggestion;
- duplicate-event suggestion;
- operator assistance.

AI must not independently:

- reject SOS;
- suppress incidents;
- assign responders;
- close incidents;
- make irreversible operational decisions.

AI outage must not break core emergency workflows.

---

## 17. Locked Technology Direction

Current recommended architecture:

- Web: Next.js + TypeScript
- UI: Tailwind CSS + accessible primitives
- API: NestJS + TypeScript
- Database: PostgreSQL + PostGIS
- Managed database/auth/storage candidate: Supabase
- Realtime: authenticated Socket.IO
- Android: Kotlin + Jetpack Compose
- Android offline: Room + WorkManager
- Maps: MapLibre
- Push: Firebase Cloud Messaging
- AI: provider abstraction, initially evaluating Gemini
- Blockchain: Solidity + Hardhat + ethers on an EVM testnet such as Sepolia
- API documentation: OpenAPI
- Web E2E: Playwright
- Backend testing: Jest/integration tests
- Load testing: k6 or equivalent

Provider terms/free tiers must be rechecked immediately before adoption.

No paid or credit-card-requiring service should be selected without explicit discussion first.

---

## 18. Scale Strategy

The initial platform targets small realistic usage such as:

- one-digit users;
- 10–20 users;
- approximately 20–40 users.

The project will not introduce Kafka, Kubernetes, service mesh, Redis clusters, or unnecessary microservices for this initial scale.

Synthetic load/resilience testing may still test higher concurrency.

---

## 19. Repository Files Currently Created

Repository foundation remains in place:

- `.gitignore`
- `README.md`
- `docs/PROJECT_MASTER_PLAN.md`
- `docs/PROJECT_STATUS.md`

Stage 1 application foundation exists under:

- `apps/web`
- `apps/api`
- `.github/workflows/ci.yml`

Stage 2 database foundation now additionally includes:

- `infra/docker-compose.yml`
- `infra/.env.example`
- `apps/api/.env.example`
- `apps/api/src/database/database-url.ts`
- `apps/api/src/database/database.config.ts`
- `apps/api/src/database/data-source.ts`
- `apps/api/src/database/migrations/1788457740000-InitialGeospatialFoundation.ts`
- `apps/api/src/geography/entities/coverage-region.entity.ts`
- `apps/api/src/geography/entities/risk-zone.entity.ts`
- `apps/api/scripts/run-e2e.mjs`
- `apps/api/scripts/seed-dev.mjs`

Current state:

- Stage 0 repository/documentation foundation is committed and complete;
- Stage 1 engineering foundation is committed, pushed, and remotely CI-verified;
- Stage 2 implementation is present locally and has passed the full local Stage 2 gate;
- real local environment files `apps/api/.env` and `infra/.env` remain ignored and untracked;
- Stage 2 changes are not yet committed or pushed;
- `PROJECT_MASTER_PLAN.md` has not been changed for routine Stage 2 implementation progress.

---

## 20. Implementation Roadmap Status

Master Plan stages:

- Stage 0 — Repository and Documentation: COMPLETE
- Stage 1 — Engineering Foundation: COMPLETE
- Stage 2 — PostgreSQL/PostGIS Foundation: COMPLETE
- Stage 3 — Authentication and Account Lifecycle: COMPLETE
- Stage 4 — Web Application Shell: COMPLETE
- Stage 5 — Coverage and Geospatial Engine: COMPLETE
- Stage 6 — Tourist Location and Geofencing: COMPLETE
- Stage 7 — Core SOS: COMPLETE
- Stage 8 — Incident Lifecycle and SOC: COMPLETE
- Stage 9 — Authenticated Realtime: COMPLETE
- Stage 10 — Incident Communication: COMPLETE (Stage 10A and Stage 10B committed, pushed, and remotely verified)
- Stage 11 — Triage Engine: COMPLETE (committed, pushed, and remotely verified)
- Stage 12 — Responder Workflow: COMPLETE (committed, pushed, and remotely verified)
- Stage 13 — Native Android Application: IN PROGRESS
- Stage 14 — Android Offline Reliability: NOT STARTED
- Stage 15 — Push Notifications: NOT STARTED
- Stage 16 — Major Incident / Disaster Mode: NOT STARTED
- Stage 17 — AI Assistance: NOT STARTED
- Stage 18 — Digital Tourist Identity: NOT STARTED
- Stage 19 — Blockchain Anchoring: NOT STARTED
- Stage 20 — Advanced Offline Research: NOT STARTED
- Stage 21 — Security Hardening: NOT STARTED
- Stage 22 — Load and Resilience Testing: NOT STARTED
- Stage 23 — Production-Demo Deployment: NOT STARTED
- Stage 24 — Final Documentation and Portfolio Handover: NOT STARTED

Stage 0 remains complete.

Stage 1 completed progress:

- standardized Node `24.20.0` and npm `11.19.0`;
- added `.nvmrc`, npm engine constraints, and root workspace configuration;
- configured workspaces for `apps/web`, `apps/api`, and future `packages/*`;
- created one root `package-lock.json`;
- scaffolded Next.js `16.3.4` Web application with TypeScript, Tailwind CSS, App Router, ESLint, and `src/`;
- scaffolded NestJS 12 API with TypeScript, Jest, Oxlint, and Prettier;
- normalized workspace names to `@tourist-safety/web` and `@tourist-safety/api`;
- retained Next-maintained `apps/web/AGENTS.md`;
- removed generated framework README files, `CLAUDE.md`, and unused Nest deployment tooling;
- upgraded `ts-jest` to `29.4.12` for Jest 30 / TypeScript 6 compatibility;
- added the API TypeScript `rootDir` configuration required by TypeScript 6;
- added `cross-env` and portable Jest VM-module configuration for NestJS 12 ESM dependencies;
- explicitly reviewed and approved only the required install scripts for `@parcel/watcher@2.6.0` and `unrs-resolver@1.12.2`;
- verified `npm audit` reports `0 vulnerabilities`;
- verified no common credential patterns or `.env` files are present;
- verified dependency/build directories are ignored and no nested Git repositories or lockfiles were created;
- Web and API production builds pass;
- Web ESLint and API Oxlint pass;
- API unit test passes;
- API E2E test passes;
- production runtime verification passes: API HTTP 200 with `Hello World!`, Web HTTP 200;
- temporary runtime processes and review files were cleaned after verification.

- added `@nestjs/config@12.0.0` and Zod `4.5.4` for validated API configuration;
- established tracked `apps/api/.env.example` with only current runtime variables (`NODE_ENV` and `PORT`);
- added centralized Zod validation with safe defaults and TCP port-range validation;
- added unit coverage for defaults, coercion, invalid environment names, and invalid ports;
- verified invalid runtime configuration fails fast with exit code `1` and does not open a listener;

- added a dedicated `HealthModule` with `GET /health` operational health endpoint;
- health responses expose service status, service name, UTC timestamp, and process uptime without sensitive runtime details;
- added health-service unit coverage and `/health` E2E coverage;
- verified the production-built API serves `/health` with the expected JSON and HTTP `200`;

- added server-generated UUID request IDs exposed through `X-Request-Id`;
- added structured HTTP completion logging with request ID, method, path, status code, and duration while excluding request bodies and query data;
- added a global API exception filter with consistent JSON error responses tied to the same request ID;
- verified expected 4xx messages remain useful while unexpected 5xx responses hide internal exception messages and stack traces from clients;
- verified build, lint, unit tests, and E2E tests with request IDs, structured 404 handling, and internal-error redaction;

- added `.github/workflows/ci.yml` for pushes and pull requests targeting `main`, plus manual workflow dispatch;
- CI uses the project `.nvmrc`, npm dependency caching, `npm ci`, dependency audit, build, lint, unit tests, and API E2E tests;
- added the root `test:e2e` script so local and CI verification use the same command;
- reproduced CI locally from a clean `npm ci` install with Node `24.20.0` and npm `11.19.0`;
- verified the clean CI-style install has no unreviewed lifecycle scripts and `0 vulnerabilities`;
- verified build, lint, all unit tests, and all API E2E tests pass after the clean install;

- pushed engineering-foundation commit `1069664` to `origin/main`;
- verified GitHub Actions CI run `33729884966` for commit `1069664` completed successfully;
- verified every remote CI step passed: dependency installation, audit, build, lint, unit tests, and API E2E tests;

Stage 1 is COMPLETE. The engineering foundation passed local verification, was pushed to GitHub, and passed the remote GitHub Actions CI gate.

Stage 2 local progress:

- confirmed PostgreSQL + PostGIS as the database technology and Supabase as the managed development/demo provider direction;
- established local PostgreSQL/PostGIS through Docker using `postgis/postgis:17-3.5`;
- bound the local development PostgreSQL port to `127.0.0.1` rather than all host interfaces;
- verified PostgreSQL 17 and PostGIS 3.5.2 locally;
- configured TypeORM with `synchronize: false` and disabled automatic extension installation;
- made migrations authoritative for PostGIS installation and application schema changes;
- removed the unnecessary TypeORM-created `uuid-ossp` extension while retaining working `gen_random_uuid()`;
- established the initial `CoverageRegion` and `RiskZone` entities only, deferring later-stage domain models until their owning stages;
- standardized geographic storage on `geometry(MultiPolygon, 4326)`, accepting Polygon input through PostGIS coercion while rejecting incompatible non-areal geometry;
- added GiST indexes for both spatial geometry columns and a normal index for `risk_zones.coverage_region_id`;
- added foreign-key, non-negative warning-distance, and validity-period constraints;
- verified clean migration from a freshly recreated empty database;
- verified PostGIS installs through the migration under the `extensions` schema on a fresh database;
- verified TypeORM entity/migration synchronization with no schema drift;
- verified spatial behavior including inside/outside checks, SRID 4326, canonical MultiPolygon storage, and rejection of incompatible Point geometry;
- added shared runtime database configuration and required `DATABASE_URL` validation;
- integrated TypeORM into NestJS runtime without enabling schema synchronization;
- retained lightweight `GET /health` liveness and added database-aware `GET /health/ready`;
- established a disposable `tourist_safety_test` PostgreSQL/PostGIS E2E database that is migrated before tests and dropped afterward;
- verified the E2E runner does not modify the normal `tourist_safety` development database;
- added a GitHub Actions PostGIS service and dedicated CI `TEST_DATABASE_URL`;
- added a synthetic-only, repeatable, idempotent, reversible local development seed;
- verified seed data is explicitly synthetic and is removed cleanly after testing;
- full local Stage 2 gate passes: root build, root lint, 10 unit tests, 6 API E2E tests, dependency audit, migration status, schema-drift check, database-state verification, environment-ignore verification, secret-pattern scan, and diff check;
- `npm audit --audit-level=high` reports 0 vulnerabilities;
- local development tables are currently clean with 0 `coverage_regions` and 0 `risk_zones`;
- disposable `tourist_safety_test` database is absent after E2E cleanup.

Stage 2 is COMPLETE. The PostgreSQL/PostGIS foundation passed the full local gate, was committed and pushed, and the exact implementation commit passed the remote GitHub Actions CI gate.

Stage 3 local/backend progress:

- selected Supabase Auth for managed authentication while PostgreSQL remains authoritative for application roles and account status;
- configured the Supabase project for email/password authentication, public signup, and required email confirmation;
- anonymous sign-in, phone/SMS authentication, social providers, and manual account linking remain disabled;
- kept the development Site URL at `http://localhost:3000` and intentionally left redirect URLs unset until the Stage 4 callback/reset routes actually exist;
- the built-in Supabase email service currently has a low development-only auth-email limit; custom SMTP remains deferred until it is genuinely needed;
- added `@supabase/supabase-js@2.115.0` to the API and retained all real provider credentials outside tracked source;
- added a provider abstraction around Supabase Auth so business logic does not depend directly on Supabase-specific APIs;
- access-token verification uses verified Supabase claims through `auth.getClaims()` and fails closed when claims are missing or invalid;
- Supabase JWT `role` is never trusted for application authorization;
- normalized verified identity data to provider user ID, optional email, and verified authentication-method references;
- added the Stage 3 account migration with `users`, `tourist_profiles`, `emergency_contacts`, and `account_deletion_requests`;
- application roles are constrained to `TOURIST`, `SOC_OPERATOR`, `SOC_SUPERVISOR`, and `RESPONDER`;
- application account states are constrained to `ACTIVE`, `DISABLED`, `DELETION_PENDING`, and `DELETED`;
- `auth_user_id` is unique and the internal application user UUID remains separate from the Supabase Auth user ID;
- public `POST /api/v1/auth/bootstrap` always provisions `TOURIST`, ignores attempted privileged-role input, and is idempotent;
- added provider-identity, application-account/status, and application-role authorization guards;
- added reusable role metadata through `RequireRoles`;
- application authorization reads the PostgreSQL user role rather than provider claims;
- disabled, deletion-pending, and deleted application users are blocked from ordinary protected API access even if an older provider JWT can still verify;
- added `GET /api/v1/me`;
- added tourist profile update through `PATCH /api/v1/me/profile`;
- added authenticated emergency-contact create/list/update/delete APIs under `/api/v1/me/emergency-contacts`;
- request payloads use strict Zod validation;
- emergency-contact ownership is always scoped by both contact ID and authenticated tourist ID;
- IDOR/BOLA attempts against another tourist's emergency contacts return not-found without exposing whether the foreign resource exists;
- added recent-password-authentication verification using detailed Supabase AMR timestamps;
- recent password authentication currently requires a verified `password` AMR timestamp no older than five minutes, with limited clock-skew tolerance;
- AMR entries without a trustworthy timestamp do not satisfy the recent-auth requirement;
- initiating account deletion from `ACTIVE` requires exact final confirmation plus recent password authentication; an already-persisted `DELETION_PENDING` operation may recover with a valid provider token because provider deletion may already make fresh reauthentication impossible;
- self-service deletion is tourist-only and cannot be used by privileged SOC/responder accounts;
- deletion first places the application account in `DELETION_PENDING`, immediately blocking normal application access;
- successful provider deletion removes current Stage 3 tourist-profile/emergency-contact PII, records a completed deletion request, and leaves a minimal application-user tombstone in `DELETED` state;
- definitely missing provider-admin configuration restores the application account to `ACTIVE` and records a controlled failure;
- ambiguous provider failures fail closed by leaving the account `DELETION_PENDING`;
- failed provider deletion can be retried;
- a fresh deletion request in `PROCESSING` rejects concurrent retries, while a stale `PROCESSING` request becomes recoverable after the five-minute processing lease;
- Supabase `user_not_found` during provider deletion is treated as idempotent success because the desired provider state is already satisfied;
- the original account-deletion `requested_at` timestamp is preserved across retries;
- if provider deletion succeeded but local finalization failed, a later retry skips the already-completed provider deletion and retries only local finalization;
- deletion orchestration will be extended as incident, device, notification, Digital ID, media, and other user-owned models are introduced in their owning stages;
- E2E suites are serialized to one Jest worker because they intentionally share one disposable migrated PostgreSQL test database;
- Stage 3 local gate currently passes root Web/API build, root lint, all API unit tests, all API E2E tests, dependency audit, migration status, schema-drift verification, environment-ignore checks, secret-pattern scan, and diff check;
- current final local-gate totals are 39 passing API unit tests and 31 passing API E2E tests;
- `npm audit --audit-level=high` reports 0 vulnerabilities;
- both database migrations are applied to the development database;
- TypeORM reports no entity/migration schema drift;
- real `apps/api/.env` and `infra/.env` files remain ignored, with only example env files tracked;
- no real Supabase secret was added to tracked source.

Stage 3 is COMPLETE. The reviewed implementation passed the full local gate, was committed and pushed to `origin/main`, and the exact implementation commit passed the remote GitHub Actions CI gate.

Stage 4 local progress:

- Stage 4 Web Application Shell is now in progress;
- added web dependencies `@supabase/ssr@0.12.6` and `@supabase/supabase-js@2.115.0`;
- established a tracked web environment example with a local Nest API base URL and public Supabase configuration placeholders only;
- established validated public web configuration that fails closed on partial Supabase configuration;
- added separate Supabase browser and server client foundations;
- added the Next.js 16 `src/proxy.ts` session-refresh foundation for auth-sensitive routes only;
- Proxy is not treated as the application authorization layer; NestJS remains authoritative for application roles and status;
- added a shared Nest API request helper with optional bearer-token forwarding and safe HTTP error handling;
- added an explicit browser-to-Nest CORS contract using the configured web origin; wildcard CORS is not used and credential cookies are not accepted by the Nest API;
- real hosted Supabase values remain outside tracked source.

---

## 21. Working Method

Preferred workflow:

- use Git Bash for normal project work;
- inspect before assuming;
- use small related command batches and `&&` where appropriate;
- stop on failure and review complete output;
- create/modify project files through terminal commands where practical;
- never request, paste, stage, or commit secrets;
- avoid unnecessary dependencies and infrastructure.

Environment notes:

- NVM for Windows activation may require Administrator PowerShell;
- Git Bash currently aliases `node` to `winpty node.exe`;
- redirected/background Node processes should use the real Node executable instead of the `winpty` alias.

---

## 22. Current Known Issues

No blocking build, lint, unit-test, E2E-test, migration, spatial-schema, dependency-audit, or local runtime issue is currently present.

Non-blocking observations:

- Jest emits Node's VM Modules experimental warning because the CJS Jest setup loads NestJS 12 ESM packages through `NODE_OPTIONS=--experimental-vm-modules`;
- the intentional E2E `/__test/error` case writes its synthetic internal exception and stack trace to server-side test logs, while the HTTP response remains correctly sanitized; production/test logging policy can be revisited during security hardening;
- npm installation previously reported deprecation warnings for `eslint@9.39.5` and transitive `glob@10.5.0`, while `npm audit` remains at 0 vulnerabilities;
- Stage 2 implementation commit `8e67228` passed GitHub Actions CI run `33796819994` successfully.
- Supabase built-in email delivery is suitable only for current development use and has a low auth-email rate limit; custom SMTP must be reviewed before production/demo scale requires it.
- authentication callback, email-verification landing, and password-reset UI routes are intentionally deferred until Stage 4 rather than inventing redirect paths now.
- live provider account deletion requires a server-only Supabase secret in runtime configuration; CI and automated tests use provider mocks and do not require hosted credentials.

Security/current-state checks:

- `apps/api/.env` is ignored;
- `infra/.env` is ignored;
- no scanned credential/private-key patterns were found in pending tracked or untracked project files;
- no known project secret has been introduced into tracked source;
- the repository remains intentionally private during development.

---

## 23. Exact Next Step

Current branch:

`main`

Remote tracking branch:

`origin/main`

Latest committed repository state:

`fbbd1cf`

Current Stage 3 state:

- Stage 3 Authentication and Account Lifecycle backend implementation passed the complete local gate and staged-diff review;
- implementation commit `fbbd1cf69d7a18b8f73ef5055303ea3ff6b6a268` was committed and pushed to `origin/main`;
- GitHub Actions CI run `33875434829` for the exact implementation commit completed successfully;
- Supabase Auth provider abstraction and verified JWT-claim handling are implemented;
- public tourist bootstrap, application-account/status authorization, and PostgreSQL-backed RBAC are implemented;
- tourist profile and emergency-contact APIs are implemented with strict validation and ownership enforcement;
- explicit IDOR/BOLA tests pass;
- recent-password-authentication proof using verified AMR timestamps is implemented and tested;
- tourist self-service account deletion state handling is implemented and tested, including fail-closed provider failures and local-finalization recovery;
- Stage 3 account migration is applied and TypeORM reports no schema drift;
- root production build passes;
- root lint passes with 0 API warnings/errors;
- 39 API unit tests pass;
- 31 API E2E tests pass;
- dependency audit reports 0 vulnerabilities;
- real environment files remain ignored;
- tracked secret-pattern scan produced no finding;
- `git diff --check` passes.

Repository visibility decision:

- `shahilkhan001/Tourist-Safety-Platform` remains intentionally **PRIVATE** during development;
- future public release remains a deliberate publication/IP decision and is not a Stage 3 completion requirement.

Exact next action:

**Begin Stage 4 — Web Application Shell.**

Stage 3 gate:

`IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT → PUSH → REMOTE CI`

Current gate position:

`IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT → PUSH → REMOTE CI: PASSED`

Stage 3 remote verification:

- implementation commit: `fbbd1cf69d7a18b8f73ef5055303ea3ff6b6a268`;
- GitHub Actions workflow: `CI`;
- run ID: `33875434829`;
- result: `completed / success`.

Stage 4 may now proceed.

Do not change `PROJECT_MASTER_PLAN.md` for routine Stage 3 progress.

Do not restart the legacy audit or redesign the agreed architecture unless a concrete implementation constraint requires it.

## Stage 4 checkpoint — 2026-09-05

**Status:** IN PROGRESS — public/pre-authentication shell and authentication integration foundation implemented. Authenticated Tourist/SOC shells and live provider verification are still pending.

**Committed baseline entering this work:** `29c97dd3f23e90e294f12a52378ee208f51d1bfc` (`docs: mark authentication and account lifecycle complete`).

### Meaningful progress since the previous checkpoint

- Added `@supabase/ssr` + Supabase browser/server clients for the Next.js app.
- Added validated public web environment handling and shared API client.
- Added Next.js 16 `proxy.ts` session refresh/claim validation for `/auth/*`, `/tourist/*`, and `/soc/*`.
- Added exact-origin NestJS CORS for the local web origin with Authorization/Content-Type/X-Request-Id support.
- Real local Supabase URL/publishable-key configuration is present only in ignored environment files; no secret values were committed or pasted.
- Built public Home, Safety guide, and Emergency guidance pages with responsive navigation, footer rules, loading-safe static imagery, accessibility foundation, and truthful platform wording.
- Added real scenic public/pre-auth visual identity using optimized local WebP assets. Expensive backdrop blur/masked effects were intentionally avoided after manual performance testing.
- Home hero navigation/viewport alignment, transparent Safety-first panel, and public same-route navigation behavior were manually refined and verified.
- Safety guide and Emergency guidance were simplified to remove repetitive sections; Emergency guidance now uses a compact 2x2 action-card layout.
- Built Sign in, Create account, Check email, Forgot password, Reset password, auth error, and `/auth/confirm` flows.
- Public registration has no privileged role selection; privileged roles remain backend-provisioned.
- Login resolves the authoritative backend account and routes TOURIST to `/tourist`, SOC_OPERATOR/SOC_SUPERVISOR to `/soc`; unsupported roles fail closed.
- Signup uses `emailRedirectTo=/auth/confirm?flow=signup`.
- Password recovery uses `redirectTo=/auth/confirm?flow=recovery`.
- `/auth/confirm` supports both token-hash OTP verification and PKCE `code` exchange, then bootstraps the application account for signup or forwards recovery to reset-password.
- Supabase URL Configuration now has `Site URL = http://localhost:3000` and allowed local redirect `http://localhost:3000/**`.
- New Supabase Free projects using default SMTP cannot edit auth email templates. No custom SMTP or paid service was enabled. Development will therefore keep the default templates and use their PKCE redirect/code flow.
- Manual browser verification completed for the public and auth pages; scrolling is currently smooth after removal of expensive blur effects.
- Web production builds and API CORS/unit checks passed during implementation.

### Current constraints / known unfinished work

- `/tourist` is not implemented yet, so a successful signup callback would currently redirect to a missing route.
- `/soc` is not implemented yet.
- Logout/session-ending UI is not implemented yet.
- Do not spend a real signup/reset email until the authenticated Tourist shell and route protection are in place.
- Supabase default SMTP on the current Free setup has restrictive development delivery/rate limits; use controlled test emails only.
- No live end-to-end provider signup, email-confirmation, recovery, or reset test has been performed yet.
- Stage 4 web automated E2E coverage has not yet been established.
- The project remains private during development because of possible research/patent/IP considerations.
- The three replacement Unsplash assets selected during Stage 4 have their original image URLs recorded in the public-image provenance README. Resolve canonical photo-page/photographer attribution before any deliberate public production release.

### Exact next step

Implement the first real authenticated `/tourist` shell with server/provider-session validation, authoritative backend account resolution, role/status enforcement, unauthenticated redirect handling, and logout. Then perform one controlled real signup test:

`Register → Supabase confirmation email → default confirmation link → PKCE code → /auth/confirm → cookie session → Nest bootstrap → /tourist`.

After that, verify password recovery/reset, then build the SOC shell and continue the remaining Stage 4 loading/error/empty/accessibility/test work.

---

## Stage 4 checkpoint — 2026-09-05 — authenticated application shell and SOC account model

**Status:** IN PROGRESS — public/authentication foundation, authenticated Tourist shell, authenticated SOC shell, core Tourist account-management UI, route-state foundation, and initial Playwright E2E foundation are implemented locally. Final Stage 4 verification and commit/push are still pending.

### Meaningful progress since the previous Stage 4 checkpoint

- Committed Stage 4 public/authentication baseline `c7171458802f022c7e937fab4ef00b16042bf59a` remains the latest pushed implementation baseline; subsequent Stage 4 authenticated-shell/account work is currently uncommitted.
- Added server-side authenticated application-account resolution for protected Next.js routes.
- `/tourist` requires a valid provider session plus authoritative backend `TOURIST` / `ACTIVE` application state.
- Added responsive Tourist application shell, navigation, sign-out, dashboard foundation, truthful empty states, profile, emergency contacts, and account-management routes.
- Tourist profile editing is functional end-to-end through the authenticated Nest API and PostgreSQL.
- Emergency-contact create/read/update/delete is functional end-to-end and persists through refresh.
- Emergency-contact phone numbers now use international E.164 storage, `libphonenumber-js` client validation, country calling-code selection, dynamic examples, searchable custom country picker, keyboard controls, click-outside behavior, and adaptive up/down placement.
- Live Tourist account deletion was verified end-to-end: recent password reauthentication, Nest deletion orchestration, Supabase provider deletion, Tourist profile/contact PII removal, application-user `DELETED` tombstone, completed deletion request, local-session redirect, and inability to reuse the deleted provider credentials.
- A server-only Supabase secret key is configured only in the ignored local API environment and was never added to tracked source.
- Added `/soc` authenticated shell for `SOC_OPERATOR` and `SOC_SUPERVISOR`.
- A temporary development SOC identity was created in Supabase Auth and explicitly provisioned in local PostgreSQL as `SOC_OPERATOR` / `ACTIVE` for Stage 4 verification.
- Public registration remains unable to create privileged roles.
- Normal SOC login was manually verified through Supabase authentication, failed Tourist bootstrap, authoritative `/me` fallback, backend `SOC_OPERATOR` resolution, and redirect to `/soc`.
- Cross-role routing is enforced at the application shell: SOC Operator/Supervisor visiting `/tourist` is routed to `/soc`; Tourist visiting `/soc` is routed to `/tourist`; unsupported/inactive states fail closed.
- After SOC sign-out, both `/soc` and `/tourist` were manually verified to return `307` redirects to `/auth/login`.
- Added global application error boundary and custom not-found page.
- Added route-level Tourist and SOC loading states with accessible live/busy semantics and reduced-motion handling.
- Web lint and production build pass with the new route boundaries and authenticated shells.
- Installed `@playwright/test`.
- Added `apps/web/playwright.config.ts`.
- Added initial Stage 4 Playwright coverage for public pages, authentication screens, custom 404 behavior, and unauthenticated Tourist/SOC redirects.
- Added web `test:e2e` and `test:e2e:headed` scripts.
- The Playwright test source currently passes web lint.
- `npm audit` after Playwright installation reports 0 vulnerabilities.

### Locked SOC / privileged-account architecture decision

The platform has **two primary authenticated workspaces**:

- Tourist workspace for `TOURIST`;
- SOC workspace for `SOC_OPERATOR` and `SOC_SUPERVISOR`.

`SOC_SUPERVISOR` is the administrative SOC role rather than a separate third application/dashboard. Supervisors receive permitted operator capabilities plus privileged administration features.

Tourist accounts remain public self-registration accounts and may use the same identity across the web Tourist application and native Android Tourist application.

Privileged SOC accounts must never use public self-registration, client-selected roles, permanent shared admin codes, or default admin credentials.

After initial bootstrap, SOC accounts will use an **invite-only activation model** based on unique, cryptographically random, single-use, expiring and revocable invitation tokens. The backend invitation record determines the privileged role; the invitee cannot select or escalate it.

The first `SOC_SUPERVISOR` in a fresh deployment must be created through a trusted out-of-band owner/bootstrap process. Afterward, authorized Supervisors may invite/manage SOC Operators. Creating another Supervisor requires stronger authorization, recent authentication/MFA where appropriate, and audit logging.

The temporary directly provisioned `SOC_OPERATOR` used during Stage 4 is development/testing infrastructure only and is not the final production privileged-account workflow.

SOC Operator and SOC Supervisor accounts remain planned for mandatory MFA before production operational use.

The detailed invitation-management API/UI is intentionally deferred to later SOC operational-administration implementation and is **not required to close the Stage 4 shell**.

### Remaining Stage 4 work

- install the Playwright Chromium browser runtime and execute the initial Stage 4 web E2E suite;
- expand/fix E2E coverage if the first run exposes real issues;
- configure a suitable free custom SMTP provider for Supabase Auth before Stage 4 closes;
- perform controlled live signup/email-confirmation verification;
- verify password-recovery/reset;
- verify sign-out again as needed with a retained test account;
- perform the consolidated Stage 4 UI/accessibility/correction pass after functional work is complete;
- clean obsolete/duplicate CSS where appropriate without redesigning approved UI;
- run final root build, lint, API unit/E2E tests, web E2E, dependency/security checks, environment/secret checks, and `git diff --check`;
- update this status after the final gate;
- commit and push;
- verify remote GitHub Actions CI.

### Exact next step

Install only the Chromium browser required by Playwright, then run the new Stage 4 web E2E suite against the current application.

Stage 4 remains:

`IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT → PUSH → REMOTE CI`

Current position: **TEST — initial Playwright browser/runtime execution is next.**

---

## Stage 4 checkpoint — 2026-09-05 — live auth verification and final review

**Status:** IN PROGRESS — Stage 4 functional implementation and live authentication verification are substantially complete. Final consolidated gate, commit, push, and remote CI remain.

### Authentication and email delivery verified

- Brevo Free transactional SMTP is configured as Supabase Custom SMTP using a verified development sender and privately stored SMTP credentials.
- Supabase remains the authentication provider; Brevo is email transport only.
- Confirm-signup email template now uses the SSR token-hash callback:
  `/auth/confirm?token_hash=...&type=email&flow=signup`.
- Live Tourist registration was verified end-to-end:
  `register → Brevo confirmation email → token-hash callback → verified Supabase session → Nest Tourist bootstrap → /tourist`.
- An unconfirmed Tourist identity was manually verified to be unable to sign in.
- Confirmation-email resend is implemented and manually verified.
- Check Email displays the exact pending destination email, supports resend with a client cooldown, and provides a Wrong email / Change email path.
- Public auth forms now include malformed-email validation and common-provider typo suggestions without rejecting legitimate uncommon/custom domains.
- Signup, sign-in, and password-reset fields have accessible password visibility controls.
- Signup and reset-password screens provide live password-policy feedback for length, uppercase, lowercase, number, and symbol requirements.
- Supabase recovery email template now uses the SSR recovery token-hash callback.
- Live password recovery was verified end-to-end:
  `forgot password → Brevo recovery email → recovery callback → reset password → provider sign-out → login with new password`.
- Recovery success messaging remains account-enumeration resistant.

### Web quality and UI corrections

- Playwright browser/runtime is installed for Chromium.
- Playwright now uses the canonical local origin `http://localhost:3000`; using `127.0.0.1` prevented correct Next development hydration/HMR in the test browser.
- Stage 4 web Playwright suite passes **18/18 tests**.
- Tests cover public/auth routes, 404, signed-out Tourist/SOC protection, malformed email handling, email typo suggestion, password requirements, password visibility, Check Email state, and reset-password UI.
- Emergency-contact country selection now uses consistent SVG flags instead of OS-dependent Unicode flag emoji.
- Emergency-contact country picker retains search, keyboard operation, calling codes, E.164 serialization, dynamic phone examples, and adaptive up/down placement.
- Emergency-contact email is optional contact information and is not treated as an authenticated/verified third-party identity.
- Emergency-contact Relationship and Email address fields are labeled optional; Phone number remains required.
- Obsolete CSS from the earlier native country `<select>` implementation was removed during final cleanup.

### Deferred account-lifecycle requirement

A public Supabase signup creates an unconfirmed provider identity before confirmation. Stale unconfirmed identities that never become application accounts must later be removed automatically after a configurable grace period.

The eventual cleanup job must require at minimum:

`unconfirmed identity + older than configured grace period + no corresponding application user + no protected privileged invitation/workflow`.

It must be server-only, use provider administrative credentials securely, never delete confirmed/application users, and keep privileged invitation lifecycle separate.

Implementation is deferred to later account-lifecycle/security hardening rather than expanding Stage 4.

### Exact next step

Run the complete Stage 4 local gate:

`BUILD → LINT → API UNIT → API E2E → WEB E2E → SECURITY/AUDIT → SECRET/ENV CHECK → DIFF REVIEW → MANUAL VERIFICATION`

If all checks pass:

`STATUS UPDATE → COMMIT → PUSH → REMOTE CI`.

---

## Stage 4 locally complete — 2026-09-05

**Stage 4 local gate: PASSED.**

The public/authentication foundation and authenticated Tourist/SOC application shells have completed the local implementation, automated-test, security, and manual-verification gates.

Final verified results:

- full monorepo build: passed;
- full monorepo lint: passed with zero warnings/errors;
- API unit tests: 42/42 passed;
- API E2E tests: 31/31 passed with disposable database cleanup;
- Web Playwright E2E tests: 18/18 passed;
- GitHub Actions CI now installs Playwright Chromium and runs the Stage 4 Web Playwright E2E suite in addition to the existing API E2E suite.
- npm audit: 0 vulnerabilities;
- real local environment files remain ignored and untracked;
- tracked and untracked commit candidates passed the targeted secret-pattern scan;
- Tourist workspace, Profile, Emergency contacts, Account, navigation, country selector, and sign-out were manually verified;
- SOC_OPERATOR workspace access was manually verified;
- SOC_OPERATOR access to `/tourist` correctly redirects to `/soc`;
- authenticated route loading states operate as intended;
- the earlier `/tourist` 500 during final verification was confirmed to be caused only by the local Nest backend having stopped; after restarting the API, authenticated access worked normally.

Stage 4 local verification completed successfully. Remote release verification and final closure are recorded in the subsequent Stage 4 checkpoint.

---

## Stage 4 remote CI correction — 2026-09-05

The first remote CI run for Stage 4 failed during the Next.js build before Playwright execution because GitHub Actions did not provide the public Supabase web configuration used by authenticated server layouts.

The authentication logic was not weakened. CI now supplies non-secret placeholder values for:

- `NEXT_PUBLIC_API_BASE_URL`;
- `NEXT_PUBLIC_SUPABASE_URL`;
- `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

A local CI-like web build using those placeholder values passed successfully.

Remote verification result:

- Stage 4 implementation commit: `64ac6aa` — `feat: complete Stage 4 authenticated application shell`;
- the first remote CI run failed during the Next.js build because CI did not provide the non-secret public Supabase web configuration required by authenticated server layouts;
- authentication behavior was kept fail-closed; no production authentication logic was weakened;
- CI was corrected to provide explicit non-secret placeholder web environment values and to install Chromium/run the Web Playwright suite;
- CI correction commit: `4019b62` — `ci: configure web auth environment for Stage 4`;
- the correction was pushed successfully to `origin/main`;
- the subsequent GitHub Actions CI run passed;
- all local Stage 4 gates had already passed: build, lint, API unit 42/42, API E2E 31/31, Web Playwright 18/18, npm audit with 0 vulnerabilities, targeted secret/env checks, and manual Tourist/SOC verification;
- Stage 4 is therefore complete locally and remotely.

### Stage 4 completion state

Stage 4 now includes the public/authentication foundation, verified Supabase + Brevo email lifecycle, authenticated Tourist and SOC shells, backend-authoritative role protection, Tourist profile/emergency-contact/account-management foundations, responsive route states, authentication UX hardening, browser E2E coverage, and CI enforcement for the new Web test suite.

Deferred work remains intentionally deferred rather than incomplete Stage 4 work, including scheduled cleanup of stale unconfirmed authentication identities and the production privileged-account invitation-management workflow.

**Exact next step:** begin Stage 5 according to `docs/PROJECT_MASTER_PLAN.md`.

---

## Stage 5 complete — 2026-09-06

**Stage 5 local and remote gates: PASSED.**

Stage 5 — Coverage and Geospatial Engine completed local implementation, automated testing, database verification, security review, pilot-data verification, commit, push, and remote GitHub Actions verification. Stage 5 is complete locally and remotely.

### Implemented geospatial domain

- Added Stage 5 geographic category vocabulary:
  `LANDSLIDE`, `FLOOD`, `ROAD_CLOSURE`, `RESTRICTED_AREA`, `HIGH_ALTITUDE`, `SEVERE_WEATHER`, `CROWD`, and `OTHER`.
- Added geographic severity vocabulary:
  `LOW`, `MODERATE`, `HIGH`, and `EXTREME`; this remains intentionally separate from later incident-priority terminology.
- Added forward migration `Stage5GeospatialDomain1788631800000`.
- Added `risk_zones.created_by_user_id` as a nullable FK to `users.id` with `ON DELETE SET NULL`.
- Added database constraints for the allowed risk-zone categories and severities.
- Retained `geometry(MultiPolygon, 4326)` as the authoritative spatial representation.
- Existing and new TypeORM entities match the migrated database with no schema drift.

### Point-evaluation engine

- Added `GeographyService` and typed evaluation contracts.
- Coverage is available only when a coordinate is covered by an active `CoverageRegion`.
- Unsupported/unmapped coordinates return no mapped coverage rather than being represented as safe.
- Point construction consistently uses longitude first with SRID 4326.
- `ST_Covers` is used so polygon boundaries count as inside.
- Nearby-zone search uses a GiST-index-friendly geometry bounding-box prefilter plus exact geography `ST_DWithin` distance filtering.
- Manual query-plan verification confirmed `idx_risk_zones_geometry` is used for the optimized nearby-zone candidate search.
- Zero-radius searches are handled explicitly without an empty geography buffer excluding containing zones.
- Caller-controlled nearby radius is limited to 50,000 metres.
- Distance-to-boundary is calculated against `ST_Boundary(geometry)` using geography metres rather than generic polygon distance.
- Temporal validity follows half-open semantics:
  `valid_from <= at < valid_until`, with null endpoints supported.
- Automated coverage includes mapped/unmapped areas, inactive coverage, polygon boundaries, zero radius, nearby-versus-outside-radius behavior, positive boundary distance, severity, inactive zones, and exact validity boundaries.

### Authenticated geography API

- Added authenticated `POST /api/v1/geography/evaluate` with a JSON request body so precise coordinates are not placed in the request URL.
- Request coordinates, radius, optional evaluation time, and unexpected fields are validated with strict Zod schemas; ISO datetimes reject impossible calendar dates.
- Tourist, SOC Operator, and SOC Supervisor may perform general geography evaluation.
- Responder does not receive unrestricted general-geography access at this stage.
- Stage 5 does not persist Tourist location history; Tourist location acquisition and geofence state belong to Stage 6.

### SOC risk-zone management

- Added SOC risk-zone list/detail APIs for SOC Operator and SOC Supervisor.
- Added Supervisor-only create, update, activate, and deactivate operations.
- Tourist, Responder, and SOC Operator mutation attempts are rejected.
- Creator attribution comes from the authenticated Supervisor application principal rather than client-supplied identity data.
- Polygon input is normalized to MultiPolygon.
- Geometry is validated in PostGIS for polygonal type, 2D dimensionality, non-empty geometry, validity, and coordinate range.
- Risk-zone geometry must be spatially covered by its selected `CoverageRegion` using boundary-inclusive `ST_CoveredBy` validation.
- Coverage-region references are validated.
- Effective validity intervals are validated during create/update.
- Non-synthetic zones require source and source-reference metadata.
- Risk zones are deactivated/reactivated rather than hard-deleted.
- Added a generic `AuditLog` foundation for privileged operational actions.
- Successful Supervisor risk-zone create, update, activate, and deactivate mutations write authenticated actor audit records in the same database transaction as the mutation.

### Synthetic Sikkim pilot dataset

- Replaced the obsolete Stage 2 placeholder seed with a reversible Stage 5 pilot seed.
- Added one clearly synthetic Gangtok–Tsomgo coverage region and four clearly synthetic demonstration risk zones.
- Pilot categories include landslide, road closure, high altitude, and severe weather.
- Every pilot hazard is explicitly marked synthetic and must not be interpreted as an official hazard declaration or administrative boundary.
- Seed uses deterministic IDs and is idempotent.
- `db:seed:dev`, repeat application, `db:seed:dev:clear`, and reapplication were all verified.
- Persisted pilot geometries are valid MultiPolygons.
- Manual spatial verification proved:
  - a point inside the synthetic landslide zone is inside one zone;
  - a nearby point is outside the polygon but finds the zone within 1 km;
  - an outside-pilot point correctly reports no mapped coverage.

### Stage 5 local verification

- dependency audit: 0 vulnerabilities;
- full monorepo build: passed;
- full monorepo lint: passed with zero warnings/errors;
- API unit tests: 42/42 passed;
- API E2E tests: 56/56 passed;
- Web Playwright regression suite: 18/18 passed;
- disposable E2E database creation/migrations/cleanup: passed;
- TypeORM schema drift check: clean;
- local migration status: all four current migrations applied, including `Stage5OperationalAudit1788634500000`;
- development pilot seed apply/idempotence/clear/reapply: passed;
- real local environment files remain ignored and untracked;
- targeted Stage 5 secret-pattern scan returned no matches;
- `git diff --check` returned no whitespace errors; CRLF-to-LF notices are working-tree normalization warnings only.
- post-review hardening changed geography evaluation from GET/query parameters to POST/JSON body;
- strict ISO datetime validation rejects impossible calendar dates;
- API warning-distance validation is bounded to the PostgreSQL integer representation;
- selected CoverageRegion spatial containment is enforced for risk-zone create/update;
- privileged risk-zone mutations are transactionally audit-logged with the authenticated Supervisor actor;
- post-hardening targeted API lint/build passed and API E2E increased to 56/56 passing tests;
- `Stage5OperationalAudit1788634500000` applied successfully and TypeORM remained drift-free.

### Stage 5 remote verification

- implementation commit: `493820b` — `feat: complete Stage 5 geospatial engine`;
- full implementation commit SHA: `493820b62fc1de3d8f28e442eecd53e64cc5379e`;
- implementation commit pushed successfully to `origin/main`;
- GitHub Actions CI run `33990474826` completed successfully for the exact implementation commit;
- remote CI verified the repository build, lint, automated-test, and configured CI gates for Stage 5;
- Stage 5 is therefore COMPLETE locally and remotely.

### Stage boundary

Stage 5 intentionally does **not** implement Tourist location persistence, geofence entry/exit state, approaching-zone state, geofence notifications, or background/mobile location acquisition. Those capabilities belong to Stage 6 — Tourist Location and Geofencing.

### Exact next step

Stage 6 — Tourist Location and Geofencing is complete. The detailed completion checkpoint follows below.

---

## Stage 6 complete — 2026-09-06

**Stage 6 local and remote gates: PASSED.**

Stage 6 implemented the foreground Tourist location and geofencing foundation on top of the Stage 5 PostGIS geography engine. The implementation passed local build, lint, automated-test, database, retention, security/privacy, manual-browser, commit, push, and remote GitHub Actions verification.

### Tourist location persistence and API

- Added authenticated Tourist-only `POST /api/v1/location`.
- Browser coordinates are submitted in the JSON request body rather than placed in URLs.
- Added `CurrentLocation` with exactly one latest precise-location record per Tourist.
- Current location uses PostGIS `Point` geometry with SRID 4326.
- Stored location metadata includes accuracy, client capture time, trusted server receive time, and browser-geolocation source.
- Stage 6 does not create permanent raw Tourist travel history.
- Per-Tourist location submissions are serialized using a database row lock.
- Older samples are rejected so stale updates cannot overwrite the latest location.
- Same-timestamp retries are accepted only when coordinate and accuracy values match exactly.
- Samples more than five minutes in the future are rejected to prevent a malicious or badly skewed client clock from poisoning future location ordering.
- Risk-zone validity is evaluated using trusted server time rather than caller-supplied capture time.

### Geofence state and transition engine

- Added stable states:
  `OUTSIDE`, `APPROACHING`, and `INSIDE`.
- Added meaningful geofence event history:
  `APPROACH_STARTED`, `ENTERED`, `EXITED`, and `WARNING_SENT`.
- Added `TouristZoneState` with one current state per Tourist/risk-zone pair.
- Added coordinate-free `GeofenceEvent` records; precise coordinates are intentionally not copied into event history.
- Risk evaluation uses each active zone's own configured `warningDistanceM`.
- Exact polygon boundaries count as inside.
- `OUTSIDE -> APPROACHING` produces an approach transition and warning.
- `OUTSIDE -> INSIDE` and `APPROACHING -> INSIDE` produce entry transitions and entry warnings.
- `INSIDE -> APPROACHING` records an exit while leaving the current stable state as `APPROACHING`, without immediately sending a duplicate approach warning.
- `INSIDE -> OUTSIDE` records an exit.
- `APPROACHING -> OUTSIDE` resets state without generating a false warning/event.
- Unchanged state does not repeatedly generate duplicate transition warnings.
- Concurrent identical first samples are serialized so only one meaningful transition/warning pair is persisted.
- Inactive or expired risk-zone reconciliation does not generate a false exit when the Tourist remains geometrically inside.

### Unsupported-area behavior

- Current location may still be stored when the Tourist is outside every configured `CoverageRegion`.
- Unsupported locations return explicit mapped-coverage-unavailable state.
- Missing mapped coverage is never represented as evidence that the Tourist is safe.
- Manual browser verification from an unsupported location confirmed that the application remains usable and communicates the lack of mapped hazard coverage correctly.
- The Sikkim/Gangtok–Tsomgo dataset remains a pilot dataset rather than a hard-coded geographic limitation of the platform.

### Foreground Web location experience

- Added the Tourist dashboard location-safety panel.
- Location monitoring is explicit opt-in and does not start automatically.
- Browser `watchPosition` is used only while the Tourist has started monitoring.
- Monitoring can be stopped explicitly.
- Permission denial, unavailable positioning, timeout, unsupported coverage, mapped approach state, and mapped inside state have dedicated user-facing behavior.
- Unsupported coverage does not claim safety.
- Mapped `OUTSIDE` state also avoids guaranteeing safety.
- Relevant zone name, severity, category, boundary distance, advisory, and synthetic-data labeling are surfaced where applicable.
- Latest accuracy and capture information are shown to the Tourist.
- Added a development-only Playwright location harness without weakening the authenticated `/tourist` boundary.

### Privacy, retention, and deletion

- `CurrentLocation` remains latest-record-only.
- `TouristZoneState` stores state without copying precise coordinates.
- `GeofenceEvent` history is coordinate-free.
- Added configurable `GEOFENCE_EVENT_RETENTION_DAYS`.
- Default geofence-event retention is 30 days.
- Accepted retention range is 1–365 days.
- Added dry-run and explicit-apply retention cleanup commands.
- A controlled expired-event test proved that dry-run detects an eligible 31-day-old event, apply deletes exactly that expired event, and verification confirms it is removed.
- Account deletion now purges Stage 6 current-location, Tourist-zone-state, and geofence-event data before the account tombstone is finalized.
- Targeted logging review found no explicit location logging in Stage 6 API/UI location code.

### Stage 6 local verification

- API production build: passed;
- Web production build: passed;
- API lint: passed with zero warnings/errors;
- Web lint: passed;
- API unit tests: 44/44 passed;
- API E2E tests: 71/71 passed;
- Web Playwright E2E tests: 23/23 passed;
- disposable E2E database creation/migrations/cleanup: passed;
- all five current database migrations are applied, including `Stage6LocationAndGeofencing1788663600000`;
- TypeORM schema drift check: clean;
- dependency audit: 0 vulnerabilities;
- 30-day retention dry-run after controlled verification: 0 expired events remaining;
- real `.env` and `.env.local` files remain ignored and untracked;
- tracked and untracked non-ignored files passed the targeted high-confidence secret-pattern scan;
- Stage 6 location code passed the explicit logging check;
- `git diff --check` returned no whitespace errors; CRLF-to-LF messages are working-tree normalization notices only.

### Stage 6 remote verification

- implementation commit: `0b5a410` — `feat: implement Stage 6 location and geofencing`;
- full implementation commit SHA: `0b5a4103fdeef56b362c7f106c9d5bb782eb66cc`;
- implementation commit pushed successfully to `origin/main`;
- GitHub Actions CI run `34032698360` completed successfully for the exact Stage 6 implementation commit;
- remote CI verified the configured repository build, lint, automated-test, and CI gates;
- Stage 6 is therefore COMPLETE locally and remotely.

### Stage boundary

Stage 6 intentionally implements foreground browser location acquisition and the location/geofence state foundation. It does **not** yet implement the Core SOS workflow, full incident lifecycle/SOC operations, authenticated realtime delivery, responder workflow, native Android background location, or nationwide authoritative hazard coverage. Those capabilities belong to later Master Plan stages.

### Exact next step

Stage 7 — Core SOS is complete. The detailed completion checkpoint follows below.

---

## Stage 7 complete — 2026-09-06

**Stage 7 local and remote gates: PASSED.**

Stage 7 implemented the persistence-first Core SOS workflow defined by the Master Plan. The implementation passed local build, lint, automated-test, database/schema, security, manual-browser, commit, push, and remote GitHub Actions verification.

### Core SOS persistence

- Added the `Incident` domain and `Stage7CoreSos1788699000000` database migration.
- Core Stage 7 incident type is `SOS`.
- Initial incident states are `REPORTED` and `ACKNOWLEDGED`.
- SOS incidents are persisted in PostgreSQL before any delivery/realtime boundary is attempted.
- Incident location is stored as a PostGIS `Point` with SRID 4326 when available.
- Location snapshot metadata includes accuracy, capture time, and source.
- SOS can still be created when no location is available.
- Fresh SOS-submission location is preferred when available.
- When no fresh SOS location is supplied, the backend may fall back to the Tourist's latest `CurrentLocation`.
- Location capture timestamps more than five minutes in the future are rejected.
- Precise incident coordinates are not deliberately written to application logs.

### Idempotent emergency submission

- The client creates a UUID `clientRequestId` for each deliberate SOS attempt.
- `(tourist_user_id, client_request_id)` is unique in PostgreSQL.
- Repeating the same Tourist/client-request pair returns the existing incident instead of creating a duplicate.
- Per-Tourist SOS creation is serialized with a database lock.
- Concurrent retries for the same request ID create only one incident.
- A lost client response can therefore be retried using the same request ID without accidentally duplicating the emergency.
- Different Tourists may independently use the same client request ID.
- Post-persistence delivery failure does not roll back or erase an already-stored SOS.
- Stage 7 provides a persistence-first delivery abstraction; authenticated realtime delivery remains a later-stage capability.

### Tourist SOS Web experience

- Added the Tourist SOS dashboard experience.
- SOS activation requires a second deliberate confirmation before submission.
- Cancelling before any network attempt discards the unused request ID.
- After a network attempt, the same request ID is retained for a safe retry if the response may have been lost.
- Browser geolocation is requested for an SOS snapshot where available.
- Location failure never blocks emergency persistence.
- Tourist incident history is loaded from the authenticated backend.
- The Tourist can manually refresh persisted SOS status.
- `REPORTED` is presented as received by the platform and awaiting SOC acknowledgement.
- `ACKNOWLEDGED` is presented as acknowledged by the Safety Operations Center.
- The UI does not claim that SOC acknowledgement means an external responder was dispatched.
- Added development-only Stage 7 Playwright harnesses without weakening production authentication/authorization boundaries.

### SOC queue and acknowledgement

- Added authenticated SOC incident-queue access for `SOC_OPERATOR` and `SOC_SUPERVISOR`.
- Reported incidents are ordered ahead of acknowledged incidents.
- Added persisted acknowledgement operation.
- SOC acknowledgement is serialized using a database row lock.
- Repeated and concurrent acknowledgement are idempotent.
- Successful acknowledgement records:
  - `ACKNOWLEDGED` incident status;
  - acknowledgement timestamp;
  - authenticated acknowledging SOC application user.
- Successful acknowledgement writes one `INCIDENT_ACKNOWLEDGED` audit event containing the legitimate state transition.
- Unknown incident acknowledgement returns not found rather than creating synthetic state.

### Account-deletion interaction

- Unresolved SOS incidents are preserved when a Tourist account is self-deleted.
- The Tourist application account becomes a deletion tombstone while current profile PII, emergency contacts, current location, geofence state, and geofence-event data are removed according to the existing deletion design.
- A deleted Tourist cannot regain incident access through the self-service Tourist API.
- Preserving an existing emergency record prevents account deletion from silently erasing an unresolved operational incident.

### Tourist experience direction

Stage 7 manual UI review established a durable Tourist-product requirement now recorded in `PROJECT_MASTER_PLAN.md`:

- the Tourist experience should be action-first and low-cognitive-load;
- SOS/emergency actions, active warnings, essential status, and useful map/current-area context should be immediately accessible;
- a Tourist in an emergency should not need to search through dense information to perform the next necessary action;
- raw coordinates, UUIDs, location accuracy/source data, audit-style metadata, and detailed history should not dominate the main dashboard;
- technical/detail information should move to expandable or dedicated status/history interfaces where useful;
- the SOC workspace may remain more information-dense because operational users require richer detail.

The current Stage 7 interface is therefore a functional intermediate interface rather than the final Tourist-dashboard information architecture.

### Manual end-to-end verification

The real local authenticated workflow was manually verified:

`Tourist SOS -> PostgreSQL incident -> SOC queue -> SOC acknowledgement -> audit event -> Tourist refreshed status`

Manual verification confirmed:

- the Tourist deliberately triggered and confirmed a real SOS;
- a fresh browser location snapshot was persisted;
- the incident appeared in the authenticated real SOC queue;
- the SOC operator acknowledged the incident;
- PostgreSQL stored `ACKNOWLEDGED`, acknowledgement time, and acknowledging SOC user;
- one `INCIDENT_ACKNOWLEDGED` audit record stored the `REPORTED -> ACKNOWLEDGED` transition;
- after returning to the Tourist account, the same incident displayed `Acknowledged`;
- no UI state falsely claimed external responder dispatch or emergency-authority integration.

### Stage 7 local verification

- API production build: passed;
- Web production build: passed;
- API lint: passed with zero warnings/errors;
- Web lint: passed;
- API unit tests: 44/44 passed;
- API E2E tests: 89/89 passed across 10/10 suites;
- Web Playwright E2E tests: 29/29 passed;
- Stage 7 Web tests cover deliberate SOS confirmation, fresh-location attachment, location-failure fallback, lost-response idempotent retry, Tourist acknowledgement status, and SOC acknowledgement;
- disposable E2E database creation/migrations/cleanup: passed;
- all six current migrations are applied, including `Stage7CoreSos1788699000000`;
- TypeORM schema drift check: clean;
- dependency audit: 0 vulnerabilities;
- real environment files remain ignored and untracked;
- targeted high-confidence secret scan passed;
- targeted incident precise-location logging scan passed;
- `git diff --check` returned no whitespace errors; CRLF-to-LF messages are working-tree normalization notices only.

### Stage 7 remote verification

- implementation commit: `51f1f60` — `feat: implement Stage 7 core SOS`;
- full implementation commit SHA: `51f1f60af9b3ef8d5c03292581f4b8154e59666f`;
- implementation commit pushed successfully to `origin/main`;
- GitHub Actions CI run `34041761156` completed successfully for the exact Stage 7 implementation commit;
- remote CI verified the configured repository build, lint, automated-test, and CI gates;
- Stage 7 is therefore COMPLETE locally and remotely.

### Stage boundary

Stage 7 intentionally establishes the persistent Core SOS and initial SOC acknowledgement loop. It does **not** yet implement the full incident lifecycle, operational incident detail/map workflow, triage, responder assignment, responding/resolution/closure states, incident timeline, authenticated realtime updates, incident communication, or responder workflow. Those belong to later Master Plan stages.

### Exact next step

Begin Stage 8 — Incident Lifecycle and SOC according to `docs/PROJECT_MASTER_PLAN.md`.

---

## Stage 8 complete — 2026-09-08

**Stage 8 local and remote gates: PASSED.**

Stage 8 implements the full persisted incident lifecycle and authenticated Safety Operations Center incident workspace defined by the Master Plan. The local implementation has passed code review, build, lint, unit, integration/E2E, browser-E2E, database/schema, dependency, security/secret, provider-cleanup, and manual map verification gates.

Stage 8 has passed its local implementation gates and the exact pushed implementation commit has passed the remote GitHub Actions CI gate.

### Persisted incident lifecycle

- Expanded the incident lifecycle to:
  `REPORTED -> ACKNOWLEDGED -> TRIAGED -> ASSIGNED -> RESPONDING -> RESOLVED -> CLOSED`.
- Added the `Stage8IncidentLifecycleFoundation1788796800000` migration.
- Added persisted responder assignment, assignment time, resolution time, and closure time.
- Added database constraints that enforce valid status-dependent lifecycle fields and timestamp ordering.
- Added `IncidentStatusEvent` as the authoritative persisted lifecycle timeline.
- Existing Stage 7 `REPORTED` and `ACKNOWLEDGED` incidents are backfilled into lifecycle-event history by the Stage 8 migration.
- Incident lifecycle writes create the incident state change, lifecycle event, and operational audit record transactionally.
- Invalid state skipping is rejected.
- Lifecycle notes are validated and bounded.
- Responder assignment requires an active application user with the `RESPONDER` role.

### Concurrency, idempotency, and authoritative state

- Lifecycle mutations use database locking where required so competing operators cannot silently overwrite the same incident transition.
- Repeated identical lifecycle operations are handled idempotently where the persisted state/event proves the same operation already succeeded.
- Conflicting concurrent operations return conflict rather than manufacturing a second transition.
- Competing responder assignments produce one authoritative assignment.
- SOC incident detail reads use a PostgreSQL `REPEATABLE READ` transaction so the top-level incident state and lifecycle timeline are read from one stable database snapshot.
- A stale Web lifecycle action that receives HTTP 409 reloads authoritative backend state rather than automatically repeating the stale transition.
- A lost lifecycle response is presented as uncertain; the UI does not falsely claim that the operation failed.
- When a lifecycle mutation is confirmed but the subsequent detail refresh fails, the UI preserves the distinction between confirmed mutation and failed refresh.

### SOC incident read model and responder access

- Added authenticated SOC incident detail with:
  - current lifecycle state;
  - persisted incident/location snapshot;
  - acknowledgement data;
  - assignment data;
  - resolution/closure timestamps;
  - authoritative lifecycle timeline;
  - backend-derived `allowedNextActions`.
- Added authenticated active-responder listing for authorized SOC roles.
- Responder-option loading failure does not hide an otherwise successfully loaded authoritative incident detail.
- Assignment remains disabled when active-responder options cannot be loaded.

### SOC Web lifecycle workspace

- Added `/soc/incidents/[incidentId]`.
- Added incident-detail lifecycle controls for acknowledgement, triage, assignment, response start, resolution, and closure.
- Non-acknowledgement transitions require an operational note.
- Assignment requires explicit active-responder selection.
- The incident queue now represents all seven lifecycle states.
- Queue ordering prioritizes earlier lifecycle states while keeping chronological ordering within a state.
- The queue links into authoritative incident detail.
- Failed initial queue loading cannot masquerade as a confirmed empty incident queue.
- A lost quick-acknowledgement response is presented as uncertain and instructs the operator to refresh before retrying.
- Tourist incident-history wording was extended for later lifecycle states without claiming real-world responder arrival or external-agency dispatch.

### Google Maps Web provider decision

Stage 8 changed the Web operational-map provider from the earlier MapLibre/MapTiler direction to Google Maps JavaScript API.

- `/soc/map` is the single authenticated SOC operational-map route.
- The temporary Google comparison route was removed.
- MapLibre GL JS, its worker/assets/copy tooling, and MapTiler-specific Web code were removed.
- The Web package now uses `@googlemaps/js-api-loader` and Google Maps TypeScript definitions.
- `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` is documented in `apps/web/.env.example`.
- The real local browser key remains in ignored `apps/web/.env.local` and is not tracked.
- The current development map uses Google Maps JavaScript API and Google's demo map ID.
- Production Google billing, production browser-key restrictions, domain/referrer restrictions, quotas, monitoring, and any production map-ID setup remain a separate deployment configuration task.
- Stage 8 does not use Google Places/global search.
- The previous MapTiler key was revoked after MapTiler was removed from the project.
- A final source-only provider scan found no remaining MapLibre, MapTiler, old `/soc/map-google`, or provider-comparison references in the tracked Web source/configuration scope.

### Operational map behavior

- Persisted incidents with locations are plotted using Google Advanced Markers.
- All persisted incidents remain available in the accessible incident-record list, including incidents without coordinates.
- Marker status styling follows the seven persisted lifecycle states.
- Selecting/focusing an incident moves the Google map camera to the persisted snapshot.
- Incident map records link to authoritative incident detail.
- The map supports roadmap, satellite, hybrid, and terrain views.
- Operator `My location` uses an explicit one-shot browser geolocation request.
- Operator map positioning is not persisted by the map component and is not continuous tracking.
- Incident-location messaging explicitly identifies snapshots as potentially missing, stale, approximate, or unavailable.
- Missing markers or map coverage are never represented as evidence of safety.
- The Google basemap is treated only as geographic context; persisted backend incident data remains authoritative.

### Deterministic map and lifecycle browser testing

- Added development-only Stage 8 incident-detail and map Playwright harnesses without weakening production authentication boundaries.
- Interactive external Google Maps loading is disabled in the deterministic map harness so browser E2E does not depend on an external basemap/API call.
- Production `/soc/map` remains authentication-protected.
- Production `/soc/incidents/[incidentId]` remains authentication-protected.
- Stage 8 browser regressions cover:
  - complete lifecycle progression;
  - required operational notes;
  - responder selection;
  - timeline refresh;
  - conflict reload;
  - uncertain lost responses;
  - confirmed mutation plus failed refresh;
  - failed queue load versus confirmed empty queue;
  - uncertain quick acknowledgement;
  - responder-option failure degradation;
  - located and unlocated incidents;
  - failed map-data load versus confirmed empty map data;
  - map data refresh;
  - Tourist assigned-state safety wording.

### Safety and integrity boundaries

- Platform lifecycle states describe records inside this software platform.
- `ACKNOWLEDGED`, `ASSIGNED`, `RESPONDING`, `RESOLVED`, and `CLOSED` must not be presented as proof of:
  - external emergency-service dispatch;
  - physical responder arrival;
  - government/agency involvement;
  - real-world hazard removal;
  - personal safety.
- Stage 8 does not implement official emergency-authority integration.
- Stage 8 does not implement continuous Tourist or responder tracking.
- Persisted incident coordinates remain snapshots and may be unavailable or stale.

### Database and schema verification

- All seven current migrations are applied locally, including `Stage8IncidentLifecycleFoundation1788796800000`.
- Fresh disposable E2E databases successfully apply all seven migrations from zero.
- TypeORM schema drift verification reported the local schema up to date.
- Stage 8 lifecycle constraints and event-history schema were exercised through the API E2E suite.
- Disposable E2E database cleanup completed successfully after verification.

### Stage 8 final local verification

Final local gates passed after the last code-review fixes:

- root Web + API production build: passed;
- Web production build: passed;
- API production build: passed;
- Web ESLint: passed;
- API oxlint: passed with zero warnings/errors;
- API unit tests: 44/44 passed across 6/6 suites;
- API E2E tests: 98/98 passed across 11/11 suites;
- Web Playwright E2E tests: 44/44 passed;
- fresh disposable E2E database creation/migrations/cleanup: passed;
- all seven database migrations applied successfully;
- local TypeORM schema drift check: clean;
- dependency audit: 0 vulnerabilities;
- tracked Google Maps environment example contains only a safe placeholder;
- real local environment files remain ignored and untracked;
- final source-only obsolete-provider scan: no findings;
- final redacted high-confidence secret-pattern scan: no findings;
- `git diff --check`: no whitespace errors; CRLF-to-LF messages are working-tree normalization notices only.

### Manual Web map verification

The real authenticated local `/soc/map` workflow was manually exercised with Google Maps enabled.

Manual verification confirmed:

- the real SOC route renders the Google basemap;
- Google map controls and supported map modes are available;
- persisted incident markers render on the operational map;
- incident focus moves the map to the selected persisted location;
- one-shot operator `My location` works without becoming backend location persistence or continuous tracking;
- safety/integrity language remains visible around the operational-map workflow.

### Stage boundary

Stage 8 establishes the persisted incident lifecycle, operational SOC detail/timeline, responder assignment control, and Google Maps Web operational incident view.

Stage 8 intentionally does **not** yet implement:

- authenticated realtime incident delivery;
- Socket.IO user/incident/SOC rooms;
- realtime reconnection handling;
- incident chat/communication;
- proof of external-agency dispatch or responder arrival;
- native Android incident operations;
- continuous Tourist/responder tracking;
- production Google Maps billing/key/domain configuration.

Authenticated realtime remains Stage 9 and must continue to treat persisted backend state as authoritative.

### Stage 8 remote verification

- implementation commit: `4fc90f8` — `feat: implement Stage 8 incident lifecycle and SOC`;
- full implementation commit SHA: `4fc90f852887d4cb3f0d99fd7850446a99fb9b51`;
- implementation commit pushed successfully to `origin/main`;
- `origin/main` was verified at the exact implementation SHA;
- GitHub Actions CI run `34165060359` completed successfully for the exact Stage 8 implementation commit;
- the verified workflow was `CI`, triggered by the `push` event;
- remote CI verified the configured repository gates for the exact Stage 8 implementation commit;
- Stage 8 is therefore COMPLETE locally and remotely.

### Exact next step

Stage 8 is complete. The next planned implementation stage is Stage 9 — Authenticated Realtime according to `docs/PROJECT_MASTER_PLAN.md`. Do not treat realtime delivery as authoritative over persisted incident state.


---

## Stage 9 complete — 2026-09-09

**Stage 9 local and exact remote implementation gates: PASSED.**

Stage 9 implements authenticated Socket.IO delivery as a non-authoritative invalidation layer over the existing persisted incident domain. PostgreSQL and canonical authenticated HTTP APIs remain the source of truth.

The exact Stage 9 implementation commit has been committed, pushed to `origin/main`, and verified successfully by its exact GitHub Actions CI run.

### Authenticated realtime architecture

- Added NestJS Socket.IO/WebSocket integration and a configured Socket.IO adapter using the existing Web-origin policy.
- Socket handshakes accept only an access token for authentication; application user ID, role, status, and room authorization are derived server-side.
- Supabase provider identity verification now exposes validated token expiry for bounded socket authorization.
- Provider identity is resolved to the persisted application user before realtime access is granted.
- Only `ACTIVE` application users may establish authorized realtime sessions.
- Authorized sockets automatically join their server-derived `user:<applicationUserId>` room.
- `SOC_OPERATOR` and `SOC_SUPERVISOR` sockets additionally join the server-controlled `soc` room.
- Explicit incident-room subscriptions are authorized from persisted state:
  - SOC operators/supervisors may subscribe to existing incidents;
  - Tourists may subscribe only to their own incidents;
  - Responders may subscribe only when the persisted responder assignment authorizes them.
- Missing or unauthorized incident subscriptions return a generic denial and do not disclose another user's authorization state.
- Client-supplied user IDs, application roles, or arbitrary room names are not trusted.
- Realtime invalidation events are emitted only after incident persistence succeeds.
- Realtime publication failure does not roll back successfully persisted SOS or lifecycle state.
- Realtime payloads are intentionally minimal and cause clients to refetch canonical authenticated HTTP state.
- Socket.IO connection-state recovery is not enabled.
- Reconnection obtains a fresh provider access token and reloads canonical HTTP state rather than treating missed socket events as authoritative history.
- Authorized socket sessions are bounded to a maximum of five minutes or the earlier provider-token expiry.
- Expiring authorization emits `realtime:reauthenticate`; reconnect then re-verifies provider identity and current persisted account status, role, and assignment.
- Realtime delivery therefore improves responsiveness without becoming authoritative over incident state.

### Realtime Web integration

Authenticated realtime invalidation/refetch behavior is integrated into the Stage 9 Tourist and SOC workflows where it materially improves user experience:

- Tourist SOS state;
- SOC incident queue;
- SOC incident detail;
- SOC Google operational incident map;
- user-specific incident updates;
- SOC-wide incident updates;
- explicit incident-room updates;
- reconnect and forced-reauthentication handling.

Development-only Playwright seams provide deterministic realtime browser coverage without weakening production authentication boundaries.

### Emergency Contact ordering

Stage 9 also completes persistent Emergency Contact ordering required by the finalized Tourist contact workflow.

- Added migration `Stage9EmergencyContactOrdering1788883200000`.
- Added persisted non-negative contact `sort_order`.
- Existing contact records receive a deterministic order during migration.
- Added deterministic ordering/index support per Tourist.
- Added an authenticated reorder endpoint with server-side validation.
- Drag/keyboard reorder in the Web UI persists through the API and survives refresh.
- Emergency Contact storage continues to state explicitly that saving a contact does not automatically call, message, or notify that person.
- The API CORS policy now includes `PUT`, required by the authenticated reorder endpoint.

### Stage 9 authenticated UI refinement

The authenticated Tourist and SOC surfaces were refined while preserving existing security and safety boundaries.

Tourist surfaces now include:

- Tourist-first dashboard hierarchy with current location/safety state and SOS surfaced before incident history;
- compact persisted emergency-activity records with optional expanded history;
- explicit profile edit/save/cancel behavior;
- persisted Emergency Contact ordering and compact contact management;
- read-only account identity summary and explicit destructive-action confirmation modal;
- persistent desktop Emergency notice in the shared authenticated sidebar.

SOC surfaces now include:

- compact lifecycle queue with persisted-state filtering;
- clickable persisted summary metrics;
- synchronized lifecycle/location filtering across the Google operational map, accessible records, and selected incident;
- selected marker precedence without changing persisted coordinates;
- consistent marker/card/focus behavior;
- persisted-location snapshot wording;
- compact incident identity/facts/timeline presentation;
- backend-permitted next-action rail;
- sticky desktop operational action rail;
- persistent desktop Operational integrity notice in the shared authenticated sidebar.

These UI states describe platform records only. They do not prove external-agency dispatch, physical responder arrival, real-world hazard resolution, continuous tracking, or personal safety.

### Database and migration verification

The local database reports all eight current migrations applied:

1. `InitialGeospatialFoundation1788457740000`
2. `Stage3AccountFoundation1788519151628`
3. `Stage5GeospatialDomain1788631800000`
4. `Stage5OperationalAudit1788634500000`
5. `Stage6LocationAndGeofencing1788663600000`
6. `Stage7CoreSos1788699000000`
7. `Stage8IncidentLifecycleFoundation1788796800000`
8. `Stage9EmergencyContactOrdering1788883200000`

Fresh disposable API E2E verification successfully applied all eight migrations from zero and completed cleanup.

### Automated verification

Final Stage 9 verification completed after the approved UI state was frozen:

- root Web + API production build: passed;
- root Web + API lint: passed;
- root test gate: passed;
- API unit tests: 46/46 passed across 7/7 suites;
- API E2E tests: 109/109 passed across 12/12 suites;
- Web Playwright E2E tests: 45/45 passed;
- Stage 9 realtime browser behavior, including invalidation/refetch and forced reauthentication: passed;
- fresh disposable API E2E database migration from zero through all eight migrations: passed;
- live local migration status: all eight migrations applied;
- `git diff --check`: no whitespace errors; CRLF-to-LF messages are working-tree normalization notices only.

After the dependency-security remediation described below, the API production build, API lint, and all 46 API unit tests were run again successfully.

### Dependency security remediation

During the final Stage 9 security gate, `npm audit` reported seven high-severity advisories through NestJS's transitive `multer@2.2.0` dependency.

`@nestjs/platform-express@12.0.1` currently declares Multer `2.2.0`, so no compatible NestJS package update was available to remove the vulnerable resolution directly.

The repository now:

- pins `multer@2.3.0` as an explicit API runtime dependency;
- applies a root npm override for `multer@2.3.0`;
- resolves NestJS `@nestjs/platform-express@12.0.1` to the patched Multer version;
- records `multer@2.3.0` in both the lockfile and installed dependency tree.

Post-remediation verification:

- API build: passed;
- API lint: zero warnings/errors;
- API unit tests: 46/46 passed;
- resolved Multer version: `2.3.0`;
- `npm audit`: **0 vulnerabilities**.

The earlier `npm audit fix --force` recommendation was not used because it proposed a breaking NestJS downgrade.

### Security and provider review

Final source review found:

- no Stage 9 high-risk secret assignments in realtime source/test scopes;
- no obsolete MapTiler source references in application source;
- realtime authentication, expiry, room, incident-subscription, and forced-reauthentication paths present in the expected server/client scopes;
- local secret-bearing environment files remain excluded from source control;
- the revoked MapTiler credential is not required by the current application.

### Manual authenticated verification

The final authenticated local workflows were manually exercised.

Verified behavior includes:

- a Tourist SOS appearing in the SOC workflow through realtime invalidation/refetch;
- SOC acknowledgement updating the Tourist workflow through realtime invalidation/refetch;
- reconnect after a temporarily disconnected SOC session recovering canonical incident state;
- Google SOC operational marker selection, record selection, focus, filtering, and incident-detail navigation;
- profile edit/save/cancel and persisted refresh behavior;
- Emergency Contact reorder persistence after refresh;
- Account deletion confirmation modal presentation without performing deletion;
- SOC overview lifecycle filters;
- SOC operational-map lifecycle/location filters;
- incident-detail lifecycle workflow;
- desktop Tourist/SOC sticky sidebar notices.

Manual verification does not establish external emergency-authority integration, physical responder dispatch/arrival, real-world resolution, continuous tracking, or personal safety.

### Stage boundary

Stage 9 implements authenticated realtime invalidation/refetch behavior and the supporting authorized-room/reconnection model.

Stage 9 intentionally does **not** implement Stage 10 communication capabilities such as:

- incident text messaging;
- voice recording/upload/playback;
- incident conversation history.

Stage 10 must not begin until Stage 9 has been committed, pushed, and exact remote CI verification has succeeded.

### Stage 9 remote verification

- implementation commit: `8b9246d` — `feat: implement Stage 9 authenticated realtime`;
- full implementation commit SHA: `8b9246dcea267221b322b7a99b8fd8b9ae6a500f`;
- implementation commit pushed successfully to `origin/main`;
- local `HEAD` and `origin/main` were verified at the exact implementation SHA;
- GitHub Actions CI run `34359340574` completed successfully for the exact Stage 9 implementation commit;
- the verified workflow was `CI`, triggered by the `push` event;
- `Build, lint, and test` completed successfully;
- the CI run reported 45 passing browser tests;
- Stage 9 therefore passed its local and exact remote implementation gates.

### Stage boundary

Stage 9 is now marked **COMPLETE**.

The next planned implementation stage is Stage 10 — Incident Communication according to `docs/PROJECT_MASTER_PLAN.md`.

Do not begin Stage 10 until this Stage 9 completion documentation commit has also been pushed and its exact GitHub Actions CI run has succeeded.

---

## Post-Stage-9 Emergency Contact mobile-number bugfix — 2026-09-09

A focused bugfix was completed before Stage 10 to make international Emergency Contact mobile-number entry consistent and safer across country selections.

### Final behavior

- Emergency Contact telephone input is explicitly **Mobile number**.
- `libphonenumber-js/mobile` provides country-aware mobile formatting and validation.
- The country selector owns the international calling code.
- The editable field represents the national significant number rather than duplicating the calling code.
- National trunk prefixes that are not part of the international number are normalized from the editable value.
- Explicit international-number paste and accidentally repeated calling-code input are normalized where the selected country can be resolved safely.
- Country-aware formatting is applied while typing.
- A progressive example hint remains visible for the untyped remainder and stays aligned with entered digits.
- Saved contacts use readable international formatting while the API/database retain canonical E.164 values.
- No hard per-country typing-length clamp is imposed in the browser.
- Invalid, excessive-length, or non-mobile values may be typed but are rejected before persistence.
- The API independently applies the same mobile-only rule; browser validation is not treated as authoritative.
- Saving an Emergency Contact does not verify ownership/reachability and does not automatically call, message, or notify the contact.

### Validation coverage

Regression coverage verifies that:

- ordinary non-E.164 local-number input is rejected by the API;
- an E.164-shaped but invalid excessive-length mobile candidate is rejected;
- a valid general UK fixed-line number is rejected by the mobile-only Emergency Contact rule;
- existing valid mobile-number contact workflows continue to use canonical E.164 persistence.

The mobile-number library carries numbering-plan metadata. Normal dependency maintenance should keep that metadata current as international numbering plans evolve.

This bugfix is separate from Stage 10 Incident Communication and does not begin Stage 10 functionality.

---

## Stage 10A — Persisted Incident Text Communication complete locally — 2026-09-12

**Stage 10A local implementation gates: PASSED.**

Stage 10A implements persistent incident-linked text communication between Tourists and authorized Safety Operations users while preserving the Stage 9 rule that PostgreSQL and canonical authenticated HTTP APIs remain authoritative.

Stage 10 overall remains **IN PROGRESS** because Stage 10B private voice recording/upload/playback has not started.

### Persistence and data model

Database migration `1788969600000-Stage10IncidentMessagingFoundation` adds the Stage 10 incident-communication foundation.

The persisted model includes:

- incident-linked messages;
- incident-linked attachment metadata reserved for later media support;
- sender identity and persisted sender role;
- text, voice, and system message types;
- client-generated idempotency identifiers;
- creation timestamps and incident relationships.

The ninth project migration is applied to the normal local development database.

### Text-message API behavior

Stage 10A provides authenticated incident-message history and text-message creation under:

`/api/v1/incidents/:incidentId/messages`

Durable behavior includes:

- Tourist users may access only communication for their own incidents;
- authorized SOC users may access incident communication according to their persisted application role;
- responders are intentionally excluded from Stage 10A messaging endpoints;
- cross-Tourist access does not disclose another Tourist's messages;
- text messages are limited to 4,000 characters;
- `SYSTEM` messages remain backend-controlled;
- `VOICE` is structurally reserved for the later Stage 10B private-media flow.

### Idempotent message retry

Each client-created message uses a UUID `clientMessageId`.

The API enforces:

- same identifier + same stored content → existing message is returned;
- same identifier + different content → conflict response;
- a browser retry after an uncertain/lost response reuses the same message identifier rather than creating a duplicate.

This keeps message persistence authoritative even when the client cannot determine whether the first response was received.

### Incident lifecycle communication rules

Authorized conversation history remains readable after incident resolution and closure.

New communication is permitted through `RESOLVED`.

`CLOSED` incidents retain their history but are read-only and reject new communication.

These rules affect communication capability only; they do not alter the existing granular backend incident lifecycle.

### Realtime integration

Stage 10A extends the existing authenticated Stage 9 realtime invalidation model with `MESSAGE_CREATED`.

Message realtime behavior intentionally remains minimal:

- message content is not used as a second realtime source of truth;
- persisted PostgreSQL state and authenticated HTTP reads remain authoritative;
- realtime causes authorized clients to refetch canonical message history;
- message-created invalidation is delivered to the relevant Tourist user and authorized SOC scope;
- message-created invalidation is not sent through responder or general incident-room delivery paths that could expose communication timing to unauthorized participants.

Realtime delivery failure therefore does not roll back a successfully persisted message.

### Tourist communication experience

The approved Tourist dashboard now places the primary emergency workflow in a compact operational hierarchy:

1. Emergency SOS;
2. active-incident communication;
3. location monitoring.

The most recent active incident is selected automatically rather than requiring a conversation picker.

Its communication surface:

- displays the active incident reference and simplified Tourist-facing status;
- loads persisted incident history directly on the dashboard;
- presents received and sent messages as separate message bubbles;
- uses `Describe your situation` and `Send update` for additional Tourist context;
- preserves idempotent retry behavior when a response is uncertain;
- becomes read-only after closure.

The former per-incident `Open conversation` interaction was intentionally removed.

Tourist-facing lifecycle labels are simplified presentation only:

- `REPORTED` → `Received`;
- `ACKNOWLEDGED`, `TRIAGED`, `ASSIGNED`, `RESPONDING`, and `RESOLVED` → `In progress`;
- `CLOSED` → `Completed`.

The backend and SOC lifecycle remain granular.

### Emergency Activity

Tourist Emergency Activity is now a separate read-only history surface.

It provides compact persisted SOS records with expandable details while keeping the main dashboard focused on current emergency tasks.

Detailed historical incident presentation is intentionally separated from the active-incident communication workflow.

### SOC communication experience

SOC incident detail now includes a dedicated Incident Communication panel alongside the persisted lifecycle workflow.

The approved presentation includes:

- persisted Tourist/SOC message history;
- own messages aligned separately from received messages;
- authorized messaging while the incident remains communicable;
- read-only history after closure;
- no false implication that a stored message proves external-agency receipt, dispatch, physical responder arrival, or real-world action.

SOC incident facts and lifecycle remain backend-driven and granular.

### Concurrent interface refinement

During Stage 10A, the authenticated and public Web surfaces were also refined without changing their established security boundaries.

Approved refinements include:

- Tourist dashboard layout and spacing improvements;
- compact incident-message scrolling and composer presentation;
- Tourist location-monitoring presentation cleanup;
- SOC incident-detail layout and communication-column refinement;
- SOC message-list scrollbar and spacing refinement;
- removal of redundant operational-map/detail explanatory copy where the remaining interface already preserves the required safety meaning;
- public Home, Safety Guide, Emergency Guidance, navigation, and footer copy/layout refinement;
- continued explicit separation between platform workflow state and official emergency-service response.

These are presentation changes only and do not establish external emergency-authority integration.

### Browser regression coverage

Existing Playwright coverage was updated where manually approved UI changes intentionally replaced old presentation details.

The tests continue to verify the underlying safety and persistence behavior rather than preserving obsolete UI selectors such as:

- `Open conversation`;
- old expandable location-detail controls;
- old granular Tourist-facing lifecycle labels;
- deliberately removed duplicate SOC/map explanatory paragraphs.

Focused verification of the five affected browser specifications passed:

- **30/30 Playwright tests passed**.

The complete Web browser suite then passed:

- **49/49 Playwright tests passed**.

### Automated verification

Final local Stage 10A verification after the approved UI state was frozen:

- root Web + API production build: passed;
- root Web + API lint: passed;
- root test gate: passed;
- API unit tests: **46/46 passed across 7/7 suites**;
- API E2E tests: **120/120 passed across 13/13 suites**;
- focused affected Web Playwright tests: **30/30 passed**;
- complete Web Playwright tests: **49/49 passed**;
- `npm audit`: **0 vulnerabilities**;
- `git diff --check`: no whitespace errors; CRLF-to-LF messages are working-tree normalization notices only.

The API E2E suite completed its disposable database cleanup successfully.

### Manual verification

The final Stage 10A Web state was manually reviewed before completion.

Verified presentation/interaction areas include:

- Tourist active-incident communication;
- Tourist Emergency Activity;
- Tourist SOS/location dashboard arrangement;
- SOC operations overview;
- SOC operational map;
- SOC incident-detail facts/lifecycle/action/communication layout;
- message alignment and internal scrolling;
- Home page;
- Safety Guide;
- Emergency Guidance;
- shared public navigation and footer.

Manual verification confirms application presentation and interaction only. It does not establish external-agency dispatch, physical responder arrival, continuous tracking, real-world hazard resolution, emergency-contact notification, or personal safety.

### Stage 10A boundary

Stage 10A implements persisted **text** communication only.

It does **not** yet implement:

- voice recording;
- private voice-object upload;
- private media storage;
- authorized voice playback;
- voice transcription;
- responder messaging;
- SOC account/profile display-name infrastructure.

Stage 10B must use private object storage for voice media and must not transmit large base64 recordings through Socket.IO.

Server-side authorization must protect upload and playback access.

The next Stage 10 implementation work is **Stage 10B — private voice communication**.

Stage 10A must be committed, pushed, and exact remote CI-verified before Stage 10B begins.

---

## Stage 10B — Private Incident Voice Communication complete and remotely verified — 2026-09-13

**Stage 10B implementation, local verification, commit/push, and exact remote CI verification: PASSED.**

Stage 10B extends the persisted Stage 10 incident-communication model with private incident-linked voice recording, storage, authorized playback, two-way Tourist/SOC voice communication, and the final communication/dashboard refinements required for the approved Web experience.

Stage 10 is now **COMPLETE**.

Stage 10B implementation was committed as:

`4b1a4ccaff9dd006c1cdcf733a2a79d5631f3812` — `feat: complete Stage 10B incident communication`

The commit was pushed to `origin/main` and verified by GitHub Actions CI run `34754358679`.

That exact run completed successfully. Its `Build, lint, and test` job passed dependency audit, build, lint, unit tests, API E2E tests, and Web E2E tests.

### Private voice-media persistence

Database migration `1789056000000-Stage10VoiceIncidentCommunication` extends Stage 10 attachment persistence with voice-content integrity metadata.

The tenth project migration is applied to the normal local development database.

Persisted voice behavior includes:

- incident-linked voice attachment metadata;
- SHA-256 content hashes for voice idempotency/integrity handling;
- required positive voice duration metadata;
- existing Stage 10 incident/message relationships remain authoritative;
- private object-storage keys remain server-internal and are not exposed in message-history responses.

### Private object storage

Voice recordings use a manually provisioned private Supabase Storage bucket.

Current development configuration uses:

`incident-voice`

Security boundaries include:

- the bucket is private;
- browser/mobile clients never receive the server-only Supabase secret;
- `SUPABASE_SECRET_KEY` remains server-only;
- no public incident-media URL is generated;
- voice playback uses a short-lived signed URL after backend authorization;
- playback responses are marked for non-cacheable handling;
- the application does not auto-create the bucket;
- voice functionality fails in a controlled manner when private-media storage is not configured.

The application enforces stricter limits than the provider bucket configuration.

### Voice upload validation

New incident voice recordings are constrained to:

- maximum duration: **60 seconds**;
- maximum size: **5 MiB**;
- supported media families: WebM/Opus, Ogg/Opus, and MP4-compatible browser audio.

Validation is based on actual parsed media metadata/content rather than trusting only the uploaded filename or extension.

The backend derives the trusted stored extension and canonical MIME handling after validation.

### Voice idempotency and persistence ordering

Voice creation preserves the persistence-first Stage 10 design.

The upload flow:

1. authenticates and authorizes the incident/user;
2. validates and hashes the uploaded audio;
3. checks idempotent existing content;
4. rejects new communication for `CLOSED` incidents;
5. uploads to a randomized private object key outside the database transaction;
6. starts the database transaction only after remote upload succeeds;
7. locks/rechecks persistence state;
8. stores attachment metadata and the `VOICE` message atomically;
9. emits realtime invalidation only after successful persistence.

The implementation does not hold a database transaction open while performing remote object-storage upload.

If database persistence fails after upload, the service performs best-effort object cleanup.

Concurrent duplicate/idempotent losers also perform best-effort cleanup of the redundant uploaded object.

A process crash between remote upload and persistence may leave an orphaned private object; this is an accepted bounded failure mode for the current stage and can be addressed by later operational cleanup tooling.

### Voice authorization and playback

Voice communication uses the same incident-level authorization boundary as text communication.

Current behavior:

- Tourists may create/play voice communication only for their own incidents;
- `SOC_OPERATOR` and `SOC_SUPERVISOR` may create/play voice communication for authorized incidents;
- responders remain excluded from Stage 10 incident communication;
- `RESOLVED` incidents remain communicable;
- `CLOSED` incidents preserve voice history but are read-only;
- playback authorization is checked before issuing the short-lived signed URL;
- attachment incident ownership is verified defensively before playback;
- storage keys and content hashes are not exposed through ordinary message-history payloads.

Realtime remains invalidation/refetch only; voice media is not sent through Socket.IO.

### Browser recording and playback

The Web communication component now supports a compact voice workflow for Tourist and SOC users.

Implemented behavior includes:

- circular microphone control;
- browser recording;
- recording timer;
- pause/finalize workflow;
- discard and record-again controls;
- preview playback before sending;
- compact stored voice-message playback;
- playback progress/duration presentation;
- exclusive playback so starting another voice note stops the previous one;
- conversation-scoped bounded Blob caching;
- newly recorded local voice playback can reuse the local Blob instead of immediately re-downloading the stored object;
- stored private voice playback fetches the short-lived signed object and plays a local object URL rather than depending on direct signed-URL media-element behavior.

Firefox compatibility was verified using Ogg/Opus recording where supported rather than weakening backend media validation.

### Tourist conversation selection and pinning

The Tourist dashboard communication card now supports incident-specific historical conversation selection without merging incident histories.

Emergency Activity provides `View conversation` for each persisted incident.

Selection priority is:

1. explicit one-time incident navigation;
2. locally pinned incident;
3. newest non-closed incident.

Behavior includes:

- historical and active incidents can be opened in the same dashboard communication card;
- closed conversations remain visible and read-only;
- multiple active incidents can be selected independently;
- the pin stores only the selected incident identifier in browser local storage;
- invalid/unavailable saved identifiers fall safely back to an authorized current incident;
- pinning does not bypass server-side incident authorization;
- a newly submitted SOS immediately becomes the displayed conversation and clears the previous pin;
- the one-time incident query/anchor is consumed after navigation rather than forcing the same incident on every later refresh;
- ordinary Tourist-dashboard refresh intentionally returns page scroll to the top while preserving the pinned incident selection state.

### Tourist and SOC interface refinements

The final approved Stage 10B Web state also includes related presentation/interaction refinements without changing backend safety semantics.

Tourist refinements include:

- initial incident-message history opens at the latest message inside the internal conversation scroll region;
- location-monitoring result scrolls to the safety-status panel only after an explicit monitoring start/result transition;
- message history remains incident-specific;
- the Tourist message card preserves the approved compact outer container;
- voice bubbles have a stable compact width while ordinary text bubbles remain content-responsive;
- conversation pin interaction has a clear active dark-green state;
- public-header brand, Sign in, Create account, and navigation controls now provide visible hover/press/focus feedback.

SOC refinements include:

- two-way private voice communication;
- compact communication-card sizing;
- incident-facts visual hierarchy refinement;
- Operations Overview orders newest incidents first;
- Operational Map incident snapshots order newest incidents first;
- Operational Map filter controls are synchronized;
- Operational Map now shows only active lifecycle incidents and excludes `RESOLVED` and `CLOSED` incidents from markers, snapshots, counts, selections, legend entries, and filter choices.

The Operations Overview continues to retain lifecycle history rather than adopting the active-only map boundary.

### Safety language and communication boundary

Stage 10B does not claim that a text or voice message proves:

- official emergency-service receipt;
- external-agency dispatch;
- responder arrival;
- physical rescue;
- real-world hazard resolution;
- continuous tracking;
- emergency-contact notification;
- personal safety.

Incident communication remains information exchanged within the platform's authenticated workflow.

### Automated verification

Final local verification for the Stage 10B working tree includes:

- API production build: **passed**;
- API lint: **0 warnings / 0 errors**;
- root API unit-test gate: **72/72 tests passed across 10/10 suites**;
- API E2E gate after the final API Stage 10B implementation: **130/130 tests passed across 13/13 suites**;
- Web production build after the final Web refinements: **passed**;
- consolidated affected Web regression set: **28/28 Playwright tests passed**;
- complete Web Playwright suite: **52/52 tests passed**;
- dependency audit: **0 vulnerabilities**;
- database migration check: **10/10 project migrations applied**, including `Stage10VoiceIncidentCommunication1789056000000`;
- environment/secret boundary check: real local environment files remain ignored and untracked;
- `git diff --check`: no whitespace errors; the reported `apps/api/package.json` CRLF-to-LF message is a working-tree normalization notice only.

The API E2E disposable-database verification completed successfully during Stage 10B API validation.

### Manual verification

Stage 10B was manually exercised in the real local browser/provider development environment.

Verified behavior includes:

- Tourist text communication;
- Tourist voice recording, preview, send, and playback;
- SOC text communication;
- SOC voice recording, send, and playback;
- Firefox Ogg/Opus recording compatibility;
- private stored voice playback;
- resolved-incident communication;
- closed-incident read-only history;
- Tourist Emergency Activity historical conversation selection;
- conversation pin/unpin persistence;
- new SOS overriding an older pinned conversation;
- Tourist dashboard refresh/scroll behavior;
- Tourist foreground location result scrolling;
- SOC Operations Overview newest-first ordering;
- SOC Operational Map synchronized filtering;
- active-only Operational Map behavior;
- Tourist and SOC communication-card sizing/presentation;
- shared public-header interaction feedback.

Manual verification confirms application behavior only. It does not establish external emergency-authority integration or real-world responder action.

### Stage 10B boundary

Stage 10B implements private persisted voice communication and completes the planned Stage 10 incident-communication capability for the current Web platform.

It intentionally does **not** yet implement:

- automated voice transcription;
- AI interpretation of emergency voice;
- responder messaging;
- production media-retention/deletion automation;
- production orphan-object cleanup jobs;
- single-active-session enforcement across Web/Android;
- native Android incident voice communication.

Strict one-active-application-session-per-account enforcement is documented separately in the Master Plan for Stage 21 Security Hardening and is not implemented by Stage 10B.

Stage 10 is complete and remotely verified. The next implementation stage is Stage 11 — Triage Engine.

## Stage 11 — Triage Engine complete and remotely verified — 2026-09-15

Stage 11 implements deterministic, explainable, and auditable incident priority decisions across the API and SOC Web workflow.

### Priority model and rules

The platform now uses `CRITICAL`, `HIGH`, `MEDIUM`, `STANDARD`, and `UNKNOWN`.

`effectivePriority` is the active operator override when one exists; otherwise it is the deterministic `computedPriority`. The ruleset is versioned as `STAGE11_V1`.

Current rules are:

- no usable location -> `UNKNOWN`;
- outside confirmed platform coverage -> `UNKNOWN`;
- supported coverage with no active containing zone -> `STANDARD`;
- `LOW` -> `STANDARD`;
- `MODERATE` -> `MEDIUM`;
- `HIGH` -> `HIGH`;
- `EXTREME` -> `CRITICAL`;
- overlapping active zones use the highest applicable severity;
- nearby non-containing, inactive, expired, or invalid zones do not affect priority.

`STANDARD` means normal supported-coverage handling, not that the tourist is safe. `UNKNOWN` means deterministic context is insufficient, not that the tourist is safe.

### Explainability, reprioritization, and audit history

Priority state persists the computed/effective decision, ruleset version, evaluation time, structured reasons, advisory signals, and active override metadata.

Stage 11 adds immutable priority-decision history so automatic evaluation, override set, and override clear actions remain auditable separately from lifecycle history.

Priority is evaluated after SOS persistence and is dynamically recalculated when relevant operational risk-zone changes affect incident context. Priority realtime delivery remains invalidation/refetch so persisted HTTP state remains authoritative.

### Operator override and abuse signal

Authorized `SOC_OPERATOR` and `SOC_SUPERVISOR` users can apply or clear a priority override. Both actions require an operational reason. The computed decision remains preserved; clearing the override restores the current computed priority.

`REPEATED_SOS_BURST` is now emitted as an advisory review signal when the same account submits at least three distinct SOS incidents within ten minutes. It never blocks or suppresses SOS submission and never lowers incident priority.

### SOC Web workflow

Operations Overview preserves newest-first as its default queue order and now provides explicit priority filtering/sorting and semantic priority badges.

Incident detail presents effective/computed priority, ruleset, evaluation time, reasons, review signals, override controls, newest-first priority history, and lifecycle history as a separate audit stream.

The approved Stage 11 Web refinements also include queue scroll restoration when returning from incident detail, compact override controls, bounded internal history scrolling, transient success feedback, persistent error feedback, stable detail-card sizing, and sticky incident communication on desktop.

### Manual verification

Manual local verification confirmed:

- automatic `UNKNOWN` evaluation outside confirmed coverage;
- visible ruleset/reason/history;
- priority override set and clear;
- queue/detail state reflecting the override;
- restoration of computed priority after clear;
- independent automatic/set/clear priority history;
- lifecycle history remaining separate;
- priority filter/sort;
- queue-to-detail and browser-Back scroll restoration;
- approved SOC queue/detail presentation and sticky communication behavior.

Manual verification confirms application behavior only and does not establish external emergency-authority response or tourist safety.

### Automated verification

Final local Stage 11 verification:

- Web Playwright: **54/54 passed**;
- unit tests: **82/82 passed across 11/11 suites**;
- API E2E: **143/143 passed across 14/14 suites**;
- Web and API production builds: **passed**;
- Web ESLint: **passed**;
- API oxlint: **0 warnings / 0 errors**;
- dependency audit: **0 vulnerabilities**;
- database migrations: **11/11 applied**, including `Stage11IncidentPriorityFoundation1789142400000`;
- `git diff --check`: **passed**.

The final Web regression run exposed stale Stage 9/10 mocked SOC incident fixtures that predated the Stage 11 priority response contract plus an outdated Stage 11 reason-field selector. Those test-only fixtures/selectors were corrected, the five affected tests passed **5/5**, and the complete Web suite then passed **54/54**.

### Stage 11 boundary

Stage 11 completes the Master Plan scope for deterministic rules, all five priority levels, explainable reasons, dynamic reprioritization, operator override, advisory abuse signals, and auditable decisions.

Responder availability, reassignment, completion workflow, and expanded assignment history remain Stage 12 work.

Stage 11 is complete and has passed the full local verification gate and remote CI on `main`.

The next implementation stage is Stage 12 — Responder Workflow.

## Stage 12 — Responder Workflow complete — 2026-09-18

Stage 12 implements the planned responder workflow across persistence, API behavior, realtime delivery, SOC operations, Tourist visibility, incident feedback, and the approved Tourist safety-warning refinement.

### Responder workflow and persistence

Stage 12 adds responder profiles keyed by application user ID with explicit `AVAILABLE` / `UNAVAILABLE` availability and derived operational states including `ASSIGNED` and `RESPONDING`.

Responder assignment now persists both the current incident assignment snapshot and append-oriented responder-assignment history. Assignment, reassignment, response-start, and completion operations are transactional and auditable.

The lifecycle remains exactly:

`REPORTED -> ACKNOWLEDGED -> TRIAGED -> ASSIGNED -> RESPONDING -> RESOLVED -> CLOSED`

Reassignment does not fabricate lifecycle transitions. An incident already in `RESPONDING` remains in that lifecycle state when its responder changes, while the replacement responder receives a new assignment record and response-start state is recorded through assignment history.

Resolving an incident completes the active responder assignment. Multiple active incidents per responder remain supported, while each incident has at most one open assignment.

### SOC responder operations

SOC now has a global responder-management view and responder APIs exposing display/team information, availability, derived operational state, and assignability.

Incident detail and queue workflows support assignment, reassignment, response start, completion through resolution, and responder assignment history. Realtime assignment invalidation is delivered to the appropriate SOC, Tourist owner, assigned responder, and authorized incident-room audiences while persisted HTTP state remains authoritative.

Responder users remain excluded from incident messaging.

### Tourist responder visibility and completed-incident behavior

Tourist incident responses expose only minimal operational responder status: `ASSIGNED`, `RESPONDING`, or `COMPLETED`. Internal responder identity, assignment history, and SOC operational details are not exposed through the Tourist incident contract.

`RESOLVED` incident conversations remain visible but read-only while SOC retains the final `CLOSE` action.

Completed incident history can be explicitly opened from Emergency Activity. Completed conversations cannot be pinned; refresh returns the Dashboard to the current active workflow when one exists.

### Incident feedback

Stage 12 adds Tourist feedback for fully `CLOSED` incidents with a 1-5 rating and optional text comment.

Feedback appears automatically only for the latest relevant closed incident being followed. Older unanswered feedback does not resurface during normal Dashboard use, but explicitly opening that incident from Emergency Activity presents the feedback form.

Submitting or dismissing feedback permanently handles the prompt for that incident. Submitted feedback is not echoed back to the Tourist. SOC incident detail shows persisted feedback under lifecycle completion without replacing the existing next-action workflow.

Feedback submission and dismissal are ownership-checked, closed-incident-only operations with transactional concurrency protection and persisted dismissal state.

### Tourist safety and responsible-use warning

A fresh Tourist login session now shows a `Safety & Responsible Use` warning explaining that SOS is for genuine safety assistance, abusive or inappropriate use may restrict the account, and platform monitoring/coordination does not replace police, medical, fire, or rescue services.

The acknowledgement action is gated by an explicit checkbox. The warning is shown once per fresh login session, remains acknowledged across normal navigation/refresh in that session, and appears again after logout and a later login.

This is a session-level Web safety acknowledgement only. Stage 12 does not add backend acceptance history or policy-version persistence.

### E2E database safety hardening

The API E2E runner now verifies that tests execute only with `NODE_ENV=test`, against a local database whose name ends in `_test`.

Direct unsafe E2E execution is refused by the database guard, while the supported wrapper continues to create, migrate, use, and clean up the disposable `tourist_safety_test` database.

This hardening was added after identifying that legacy direct Jest execution could run destructive test cleanup against the development database.

### Manual verification

Manual local verification confirmed:

- responder availability and operational-state presentation;
- responder assignment, reassignment, response start, resolution, and final close;
- assignment history and SOC workflow parity;
- Tourist minimal responder-state visibility;
- resolved read-only communication behavior;
- completed-incident feedback presentation, submission, dismissal, and historical reopening;
- SOC feedback presentation;
- new SOS taking Dashboard priority over completed feedback;
- fresh-login safety warning, checkbox gating, session persistence, and reappearance after logout/login.

Manual verification confirms application behavior only. It does not establish external emergency-authority integration, dispatch, or real-world responder action.

### Automated verification

Final local Stage 12 verification:

- Web Playwright: **54/54 passed**;
- API unit tests: **82/82 passed across 11/11 suites**;
- API E2E: **149/149 passed across 14/14 suites**;
- Web and API production builds: **passed**;
- Web ESLint: **passed**;
- API oxlint: **0 warnings / 0 errors**;
- database migrations: **14/14 applied**, including the three Stage 12 migrations for responder workflow, incident feedback, and feedback dismissal;
- `git diff --check`: **passed**.

The full API regression initially exposed an older Stage 10 messaging fixture that created responder-role users without the new Stage 12 responder profiles. That test fixture was updated to provision responder profiles, after which the complete API E2E suite passed **149/149**.

The full Web regression initially exposed older Stage 8/10/11 mocked incident fixtures and expectations that predated the Stage 12 detail contract, feedback state, completed-incident pin behavior, and resolved read-only communication rule. Those test-only fixtures and assertions were aligned with the current contract, the affected focused suites passed, and the complete Web suite then passed **54/54**.

### Stage 12 boundary and current closure state

Stage 12 completes the local implementation scope for responder availability, assignment/reassignment, response-state progression, completion, assignment history, Tourist responder visibility, completed-incident feedback, realtime assignment invalidation, and the approved fresh-login safety warning.

No external responder-dispatch integration, emergency-authority integration, responder messaging, or native Android responder workflow is claimed by this stage.

Stage 12 is **complete**. Implementation commit `a415ce8` was pushed to `origin/main`, and GitHub Actions CI run `35286899233` completed successfully.

At Stage 12 closure, Stage 13 — Native Android Application was the next implementation stage. Stage 13 is now **IN PROGRESS**; the current checkpoint follows below.

---

## Stage 13 — Native Android Application in progress — 2026-09-20

**Status:** IN PROGRESS — the native Android foundation, authentication/session flow, safety-warning behavior, startup experience, Welcome screen, and launcher/system-splash branding are implemented and manually verified. Core Tourist safety functionality remains Stage 13 work.

### Native Android foundation

- Added the real native Android application under `apps/android`.
- Application ID/package is `com.shahilkhan001.touristsafety`.
- Android implementation uses Kotlin, Jetpack Compose, and Material 3.
- Current SDK configuration uses minimum SDK 26 and compile/target SDK 36.
- Android configuration is separated from tracked secrets through example/local configuration handling.
- The app communicates with the existing authenticated Tourist backend rather than creating a parallel Android-specific authorization model.
- Public Android registration remains Tourist-only; privileged SOC/responder roles cannot be selected by the Android client.

### Android authentication and session handling

- Integrated Supabase Auth for Android using PKCE-capable auth infrastructure.
- Added secure local session handling backed by Android Keystore-protected storage.
- Browser-owned signup verification and password-recovery flows do not silently authenticate the native application.
- Android receives an authenticated local application session only through an explicit supported authentication path.
- Implemented manual email/password sign-in.
- Implemented Tourist registration entry, browser email verification handoff, confirmation resend, wrong-email/change-email handling, password recovery, and sign-in return paths.
- Added common email-provider typo suggestions without rejecting valid uncommon/custom domains.
- Added password visibility controls and password-policy feedback consistent with the existing authentication requirements.
- Authentication messaging remains account-enumeration resistant where appropriate.
- Successful provider authentication is followed by authoritative application-account resolution through the backend.
- Android session restoration was manually verified after process/app restart.
- Sign-out clears the application session and returns to the signed-out Welcome/auth flow.
- Development-device connectivity uses ADB reverse tunnels for local services:
  - `tcp:3001 -> tcp:3001` for the Nest API;
  - `tcp:3000 -> tcp:3000` for the local Web/auth flow.
- Login was manually reverified successfully on the physical Android device after the latest Welcome/splash/icon changes.

### Safety and responsible-use warning

- Added a mandatory post-login safety/responsible-use warning before entering the Tourist workspace.
- The warning explains genuine safety/SOS use and states that Tourist Safety supports monitoring/coordination but does not replace police, medical, fire, rescue, or other emergency authorities.
- Acknowledgement is checkbox-gated and the dialog cannot be dismissed through back/outside interaction.
- Warning acknowledgement is persisted separately from the Supabase session as a per-account local UX acknowledgement.
- The local acknowledgement store keeps only a SHA-256 fingerprint of the account identifier rather than the raw account ID.
- The acknowledgement persists across normal app/process restart for the same authenticated session/account.
- Successful sign-out clears the acknowledgement so a fresh sign-in presents the warning again.
- Fresh authenticated entry also clears stale acknowledgement before presenting the newly authenticated session.
- Failed sign-out does not incorrectly clear the acknowledgement.
- Unit coverage verifies same-account persistence, account mismatch behavior, and clear behavior.
- Physical-device verification confirmed:
  - fresh login shows the warning;
  - acknowledgement hides it;
  - reopening the app in the same logged-in session keeps it hidden;
  - logout followed by a new login presents it again.

This acknowledgement is currently a UX safety-warning acknowledgement, not a substitute for versioned legal terms acceptance. Any future legal/terms acceptance requirement must use a separate versioned design.

### Startup, Welcome screen, and branding

- Restored the Android system splash to the normal Android SplashScreen behavior rather than trying to suppress the mandatory Android 12+ starting window.
- Removed the separate in-app custom splash stage so launch now transitions from the system splash into the actual application state.
- Removed the experimental native `ImageView` first-frame startup workaround.
- Removed the artificial approximately 1.1-second initial-session splash hold.
- The Tourist Welcome screen now uses the original scenic artwork as the full-screen application background.
- The scenic artwork was replaced with a clean version without the former baked-in centered logo/text.
- Welcome content uses the approved compact hierarchy over the scenic artwork:
  - small top-left Tourist Safety branding;
  - Tourist Access label;
  - `Travel with confidence.` heading;
  - concise Tourist safety-workspace description;
  - Sign in and Create account actions;
  - truthful emergency-authority disclaimer.
- The current Welcome composition is accepted for now; further cosmetic tuning is deferred unless a real usability issue appears.
- Replaced the default Android-template launcher icon with a Tourist Safety adaptive icon.
- Launcher artwork uses the shared shield/location-pin/mint-center brand mark on the midnight background.
- Removed the extra circular launcher halo after physical-device review.
- Added a dedicated monochrome adaptive-icon resource for themed launcher icons.
- The Android system splash mark now uses the same core shield/location geometry as the launcher icon for visual consistency.
- Physical-device review confirmed the current launcher icon/system splash combination is approved for now.

### Rotation/startup verification note

- Investigation confirmed `adb shell monkey` was changing the test device's system auto-rotate setting.
- App installation itself did not enable auto-rotate.
- Direct launch through `am start -W -n com.shahilkhan001.touristsafety/.MainActivity` preserves the rotation setting.
- Android verification therefore uses direct Activity launch rather than `monkey`.
- Latest physical-device launches confirmed `accelerometer_rotation = 0` and `user_rotation = 0`.

### Verification completed so far

- Focused Android unit tests pass after the current authentication, safety-warning, Welcome, splash, and launcher work.
- Full debug APK builds pass.
- APK installation/update on the physical Android device passes.
- Cold Activity launch through ADB passes.
- Real Android login against the local Supabase/backend development environment was reverified successfully.
- Safety-warning persistence behavior was manually verified on-device.
- Welcome-screen composition was manually reviewed on-device and accepted for now.
- Launcher icon and system splash branding were manually reviewed on-device and accepted for now.

### Stage 13 work still remaining

Stage 13 is **not complete**. The remaining native Tourist functionality includes the Android implementations of the planned Tourist capabilities, including:

- Tourist profile;
- emergency contacts;
- core authenticated Tourist workspace/dashboard;
- current-location acquisition and permission UX;
- map/current-area context;
- coverage and mapped-risk-zone presentation;
- geofence/warning/advisory experience;
- Core SOS submission with truthful persisted/transmitted/received state;
- Tourist incident status/history;
- responder-state visibility appropriate to the Tourist contract;
- incident text communication;
- private incident voice communication;
- completed-incident behavior/feedback where applicable;
- notification/privacy/device/session/account-management surfaces required by the native Tourist application;
- background/location behavior required by the Stage 13 native experience without silently enabling permanent tracking.

The Tourist Android experience must continue following the established action-first, low-cognitive-load product direction. Absence of mapped risk data must never be presented as proof that an area is safe, and SOS/emergency state wording must remain operationally truthful.

### Stage boundary

Stage 14 — Android Offline Reliability remains **NOT STARTED**.

Room/WorkManager offline SOS queuing, automatic retry/recovery, and the full offline-reliability gate belong to Stage 14 and should not be pulled forward merely to close Stage 13 UI/functionality work.

The current `apps/android` implementation is still local/untracked in Git at this checkpoint and has not yet been committed, pushed, or remotely CI-verified.

### Exact next step

Continue Stage 13 native Tourist functionality, beginning with the authenticated Tourist account experience already supported by backend APIs: **profile and emergency contacts**, then proceed into location/map/warnings and the emergency/incident workflow.

Do not begin Stage 14 until the Stage 13 native application scope is functionally complete and has passed its required local/device verification.

