# Tourist Safety Platform — Project Status

**Repository:** `shahilkhan001/Tourist-Safety-Platform`
**GitHub:** `https://github.com/shahilkhan001/Tourist-Safety-Platform`
**Visibility:** Private
**Branch:** `main`
**Current Phase:** Phase C — New Rebuild Repository
**Current Stage:** Stage 1 — Engineering Foundation
**Last Updated:** 2026-09-02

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

Current initial files:

- `.gitignore`
- `README.md`
- `docs/PROJECT_MASTER_PLAN.md`
- `docs/PROJECT_STATUS.md`

Current state:

- `PROJECT_MASTER_PLAN.md` is populated and structurally validated;
- `PROJECT_STATUS.md` is populated;
- `README.md` contains the initial professional project overview;
- `.gitignore` contains the initial shared repository ignore rules;
- all four initial Stage 0 files have passed structural verification.

No application code has been generated yet.

---

## 20. Implementation Roadmap Status

Master Plan stages:

- Stage 0 — Repository and Documentation: COMPLETE
- Stage 1 — Engineering Foundation: READY TO START
- Stage 2 — PostgreSQL/PostGIS Foundation: NOT STARTED
- Stage 3 — Authentication and Account Lifecycle: NOT STARTED
- Stage 4 — Web Application Shell: NOT STARTED
- Stage 5 — Coverage and Geospatial Engine: NOT STARTED
- Stage 6 — Tourist Location and Geofencing: NOT STARTED
- Stage 7 — Core SOS: NOT STARTED
- Stage 8 — Incident Lifecycle and SOC: NOT STARTED
- Stage 9 — Authenticated Realtime: NOT STARTED
- Stage 10 — Incident Communication: NOT STARTED
- Stage 11 — Triage Engine: NOT STARTED
- Stage 12 — Responder Workflow: NOT STARTED
- Stage 13 — Native Android Application: NOT STARTED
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

Stage 0 repository creation, documentation, structural validation, pre-commit review, secret scan, first commit, GitHub push, and local/remote verification are complete.

Stage 0 has no remaining work.

---

## 21. Working Method

Development instructions should remain controlled.

Preferred terminal workflow:

- use Git Bash;
- inspect before assuming;
- provide one to three related commands at a time;
- use `&&` for logically related commands where appropriate;
- stop on failure;
- review complete terminal output before continuing;
- never request or paste secret values into chat;
- never stage secrets;
- do not install unnecessary tools early.

Large project files should preferably be generated through Git Bash commands rather than manual editor copy/paste.

---

## 22. Current Known Issues

No application implementation issues exist yet because application development has not started.

Current documentation issue resolved:

- the first Master Plan paste caused Markdown formatting loss after Section 104;
- Sections 104–140 were repaired;
- automated validation confirmed 140 numbered Master Plan sections.

---

## 23. Exact Next Step

Stage 0 is complete.

Verified foundation state:

- local branch: `main`;
- remote tracking branch: `origin/main`;
- foundation commit: `b1535915d90732cfadbee65c3387a28e8faedb78`;
- local and remote commit hashes matched after push;
- working tree was clean after verification.

Current stage:

**Stage 1 — Engineering Foundation**

Exact next action:

**Inspect the local development-tool versions and then design/bootstrap the monorepo foundation without adding application features prematurely.**

Stage 1 will establish the Web/API engineering baseline, TypeScript configuration, package/workspace structure, linting, formatting, testing foundation, environment conventions, CI direction, structured errors/logging, and health endpoint.

Do not restart the legacy audit or redesign the agreed architecture unless a concrete implementation constraint requires reconsideration.
