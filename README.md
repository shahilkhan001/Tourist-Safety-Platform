# Tourist Safety Platform

A new full-stack rebuild of a tourist safety and incident-response platform inspired by Smart India Hackathon problem statement **SIH25002**:

**Smart Tourist Safety Monitoring & Incident Response System using AI, Geo-Fencing, and Blockchain-based Digital ID**

The project is being rebuilt from scratch as a professional software-engineering portfolio project with a responsive Web application, native Android application, shared backend, geospatial safety features, Safety Operations Center, AI-assisted workflows, and verifiable project-issued Digital Tourist Identity.

> **Current status:** Architecture and requirements planning are complete. The new repository and documentation foundation are being established. Application implementation has not started yet.

---

## Project Objective

The goal is to build a fully functional small-scale system demonstrating how software can assist tourists through:

- hazard and risk-zone awareness;
- geofence-based approach, entry, and exit warnings;
- persistent SOS reporting;
- incident reporting and tracking;
- text and voice emergency communication;
- operational triage and prioritization;
- responder coordination;
- major-incident and disaster organization;
- Android offline/degraded-connectivity support;
- project-issued Digital Tourist Identity;
- AI-assisted incident processing;
- blockchain-based identity-integrity verification;
- privacy-conscious location handling.

The initial deployment is intended for realistic small-scale demonstration rather than national emergency-service capacity.

---

## Primary Interfaces

### Tourist Application

Planned for both responsive Web and native Android.

Key capabilities include:

- account registration and authentication;
- tourist profile;
- emergency contacts;
- Digital Tourist Identity and QR;
- location-aware safety monitoring;
- nearby risk zones;
- geofence warnings;
- safety advisories;
- SOS;
- incident reporting;
- incident-linked text communication;
- voice-note communication;
- incident status tracking;
- notifications;
- privacy controls;
- self-service account deletion;
- Android offline SOS queue and retry.

### Safety Operations Center

A dedicated operational interface for authorized personnel.

Planned capabilities include:

- live incident queue;
- SOS monitoring;
- priority and triage;
- operational map;
- incident detail and timeline;
- tourist communication;
- responder assignment;
- risk-zone management;
- advisory publishing;
- major-incident/disaster grouping;
- communication-loss indicators;
- abuse/suspicious-activity signals;
- Digital ID verification;
- audit history;
- operational summaries.

---

## User Roles

The planned role model includes:

- `TOURIST`
- `SOC_OPERATOR`
- `SOC_SUPERVISOR`
- `RESPONDER`

Public registration will create only `TOURIST` accounts.

Operational roles will be provisioned through controlled administrative workflows and enforced by the backend.

---

## Geographic Strategy

The platform is designed to be geographically extensible rather than hard-coded for one state.

The initial pilot geography will focus on:

**Gangtok urban area and the Gangtok–Tsomgo tourist corridor, Sikkim, India**

The system will still remain usable outside mapped coverage areas.

If risk-zone data is unavailable for a user's location, the application will report that mapped hazard information is unavailable rather than incorrectly declaring the location safe.

---

## Geofencing

Risk zones will be persistent geospatial records managed by authorized operations personnel.

The backend will evaluate states such as:

- `OUTSIDE`
- `APPROACHING`
- `INSIDE`

and meaningful transitions such as:

- approach started;
- zone entered;
- zone exited.

The system will distinguish distance to a hazard boundary from the actual area covered by a hazard geometry.

Duplicate alerts from repeated GPS updates will be suppressed through geofence-state tracking.

---

## SOS and Incident Management

SOS will be database-first rather than existing only as a transient realtime event.

Conceptually:

**SOS → persistent incident → realtime SOC notification**

Important design requirements include:

- idempotent SOS requests;
- best available location;
- persistence even when realtime delivery fails;
- operator acknowledgement;
- incident lifecycle;
- text and voice communication;
- dynamic triage;
- responder assignment;
- audit history.

Primary incident lifecycle:

**REPORTED → ACKNOWLEDGED → TRIAGED → ASSIGNED → RESPONDING → RESOLVED → CLOSED**

The UI will distinguish actual operational states and will not claim that help is on the way unless the system has a supporting operator/responder action.

---

## Triage and Disaster Operations

Incidents will not be handled purely on a first-come-first-served basis.

Planned priority states include:

- `CRITICAL`
- `HIGH`
- `MEDIUM`
- `STANDARD`
- `UNKNOWN`

Priority will be explainable, dynamic, and auditable.

Signals may include:

- trapped people;
- injuries;
- number of people affected;
- worsening conditions;
- severe hazard-zone context;
- communication loss.

Related incidents may be grouped into a `MajorIncident` for disaster-oriented operational views while preserving every individual incident record.

---

## Android and Offline Support

The mobile application is planned as a native Android application using **Kotlin and Jetpack Compose**.

Offline/degraded-connectivity design includes:

- local SOS persistence;
- location capture where available;
- Room-based queueing;
- WorkManager retries;
- idempotent server synchronization;
- clear distinction between locally saved and successfully transmitted SOS requests.

Advanced concepts such as SMS fallback and Bluetooth/BLE peer relay remain future research features and are not part of the initial required implementation.

---

## Digital Tourist Identity

The platform will issue its own project-specific Digital Tourist Identity.

It is **not a government identity document** and will not claim Aadhaar, passport, or government KYC verification.

The initial project will enforce uniqueness for applicable account credentials such as normalized email and verified phone numbers where supported.

Stronger one-person-one-account assurance would require legitimate future identity-verification infrastructure.

---

## Blockchain

Blockchain has one deliberately narrow role:

**tamper-evident integrity verification of the project-issued Digital Tourist Identity.**

Only non-personal verification material such as a cryptographic fingerprint will be anchored.

The platform will not store tourist names, contact details, precise locations, SOS data, incident history, or voice recordings on a public blockchain.

Core platform functionality must continue working if blockchain infrastructure is unavailable.

---

## AI

AI will be assistive rather than authoritative.

Planned uses include:

- voice transcription;
- incident summarization;
- translation;
- category suggestion;
- severity suggestion;
- duplicate-event assistance.

AI will not independently:

- reject an SOS;
- suppress an emergency;
- dispatch responders;
- close incidents;
- make irreversible operational decisions.

Core emergency workflows must remain functional if the AI provider is unavailable.

---

## Planned Architecture

Current technical direction:

- **Web:** Next.js + TypeScript
- **UI:** Tailwind CSS + accessible component primitives
- **Backend:** NestJS + TypeScript
- **Database:** PostgreSQL + PostGIS
- **Managed platform candidate:** Supabase
- **Realtime:** authenticated Socket.IO
- **Android:** Kotlin + Jetpack Compose
- **Android offline:** Room + WorkManager
- **Maps:** MapLibre
- **Push notifications:** Firebase Cloud Messaging
- **AI:** provider abstraction, initially evaluating Gemini
- **Blockchain:** Solidity + Hardhat + ethers on an EVM testnet
- **API documentation:** OpenAPI
- **Web E2E:** Playwright
- **Backend tests:** Jest and integration tests
- **Load/resilience testing:** k6 or equivalent

Provider pricing, free-tier limits, inactivity rules, and billing requirements will be rechecked before adoption.

---

## Planned Repository Structure

The target monorepo will contain:

- `apps/web` — Next.js Web application
- `apps/api` — NestJS backend
- `apps/android` — native Android application
- `packages/contracts` — shared contracts where useful
- `packages/config` — shared configuration where useful
- `blockchain` — Digital ID anchoring implementation
- `docs` — architecture, requirements, security, API, and project handover documentation

The structure may evolve where tooling requires it.

---

## Documentation

The authoritative project scope and implementation roadmap is maintained in:

`docs/PROJECT_MASTER_PLAN.md`

Current implementation progress and handover context is maintained in:

`docs/PROJECT_STATUS.md`

The Master Plan is intended to remain stable while the Project Status document evolves throughout development.

---

## Development Principles

The project follows:

**WORKING → CORRECT → SECURE → TESTED → POLISHED → ADVANCED**

Each implementation stage should pass:

**IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT**

before major functionality is built on top of it.

The project intentionally avoids premature infrastructure complexity.

---

## Security and Privacy

Core principles include:

- server-side authorization;
- role-based access control;
- authenticated realtime connections;
- IDOR/BOLA protection;
- location minimization;
- private incident media;
- safe upload handling;
- secure session/token handling;
- audit logging;
- secret management;
- self-service account deletion;
- emergency-aware abuse controls;
- AI data minimization;
- no PII on public blockchain.

Security testing will use OWASP ASVS and OWASP MASVS/MASTG principles as engineering references.

---

## Account Deletion

Tourists will have the ability to initiate permanent account deletion directly from the Web or Android application without contacting an administrator.

An active SOS or unresolved emergency must never disappear merely because the associated user requests account deletion.

Minimum operational incident information may temporarily remain until the active case is completed and the configured retention/anonymization process applies.

---

## Current Development Stage

**Stage 0 — Repository and Documentation**

Current work:

- new repository created;
- new Git history established;
- GitHub repository created privately;
- Project Master Plan created;
- Project Status document created;
- repository ignore rules being established;
- initial README being established.

Application code has not yet been generated.

The next major stage is:

**Stage 1 — Engineering Foundation**

---

## Legacy Project

The earlier capstone implementation is preserved separately in the legacy repository:

`Tourist-Safety-Application`

It is retained as historical/reference material only.

The new project does not import the legacy Git history and is being implemented independently.

---

## Disclaimer

This repository represents a software-engineering project and demonstration platform.

It is **not currently an official emergency-response service** and does not claim integration with police, NDRF, SDRF, hospitals, ambulance services, government agencies, or emergency dispatch systems unless such integrations are explicitly implemented and authorized in the future.

The project must not be relied upon as a replacement for official emergency services.

---

## Roadmap

The complete staged implementation roadmap is documented in:

`docs/PROJECT_MASTER_PLAN.md`

It covers repository foundation, authentication, PostGIS, geofencing, SOS, SOC operations, realtime communication, native Android development, offline reliability, notifications, disaster operations, AI, Digital Tourist Identity, blockchain anchoring, security hardening, load testing, deployment, and final portfolio documentation.

---

## License

A license has not yet been selected.

The repository is currently private while the rebuild is under active development.
