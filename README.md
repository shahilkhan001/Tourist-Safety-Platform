# Tourist Safety Platform

<p align="center">
  <strong>A full-stack tourist safety and incident-response platform with Web, Backend, and Native Android applications.</strong>
</p>

<p align="center">
  <em>Building technology to help tourists access safety information, report emergencies, and stay connected with incident-response workflows.</em>
</p>

---

## About the Project

The **Tourist Safety Platform** is an actively developed public-interest software project inspired by Smart India Hackathon problem statement **SIH25002**:

**Smart Tourist Safety Monitoring & Incident Response System using AI, Geo-Fencing, and Blockchain-based Digital ID**

The project aims to address practical tourist-safety challenges through an integrated platform consisting of:

- A responsive Web application for tourists.
- A native Android application for tourists.
- A shared backend and REST API.
- A Safety Operations Center (SOC) for authorized operational personnel.
- Geospatial safety and incident-management capabilities.

The platform is designed to help tourists access safety-related information and report emergencies while providing authorized operators with tools to manage incidents and coordinate response workflows.

The project is currently under active development. Its initial target is a realistic, small-scale demonstration and pilot rather than a claim of national emergency-service capacity.

## Why This Project Matters

Tourists visiting unfamiliar destinations may face challenges such as:

- Limited awareness of nearby hazards and risk zones.
- Difficulty communicating their situation during an emergency.
- Lack of a centralized way to report and track incidents.
- Connectivity limitations in remote tourist destinations.
- Fragmented communication between tourists and operational personnel.

This project explores how a unified software platform can support these needs through location-aware safety features, persistent incident reporting, operational workflows, and mobile access.

The initial pilot geography is planned around **Gangtok and the Gangtok–Tsomgo tourist corridor in Sikkim, India**, while the architecture is designed to be geographically extensible.

## Project Applications

### 1. Tourist Web Application

A responsive interface for tourist-facing account and safety workflows.

Implemented foundations include:

- Account registration and authentication.
- Tourist profile management.
- Emergency contact management.
- Safety-oriented dashboard and application navigation.
- Integration with authenticated backend APIs.
- SOS and incident-related backend capabilities.

Additional tourist-facing capabilities are being developed according to the project roadmap.

### 2. Native Android Application

A native Android application built with **Kotlin and Jetpack Compose**, intended to bring the tourist experience to Android devices.

Current implementation includes:

- Authentication and account-entry foundation.
- Secure session handling.
- Native authenticated application shell.
- Dashboard and navigation drawer.
- Profile management.
- Emergency contact management.
- Backend API integration foundation.

**Stage 13 — Native Android Application is currently in progress.**

The Android application is being developed to integrate with the same backend and application workflows rather than becoming a separate, disconnected implementation.

Offline SOS reliability, background synchronization, and other advanced mobile capabilities remain future implementation stages.

### 3. Safety Operations Center

A dedicated operational interface for authorized personnel.

The backend and operational implementation include foundations for:

- Incident and SOS management.
- Incident lifecycle tracking.
- Operational triage and prioritization.
- Responder workflow.
- Authenticated realtime communication.
- Incident-linked communication workflows.
- Role-based operational access.

The SOC is intended to support operational visibility and coordination. It does not represent an integration with official emergency dispatch infrastructure.

## Core Platform Capabilities

The following describes the implementation scope and current development direction.

| Capability | Current status |
|---|---|
| Repository and engineering foundation | Complete |
| PostgreSQL and PostGIS foundation | Complete |
| Authentication and account lifecycle foundation | Complete |
| Tourist Web application shell | Complete |
| Coverage and geospatial engine | Complete |
| Tourist location and geofencing | Complete |
| Core SOS backend workflow | Complete |
| Incident lifecycle and SOC foundation | Complete |
| Authenticated realtime | Complete |
| Incident communication | Complete |
| Triage engine | Complete |
| Responder workflow | Complete |
| Native Android application | In progress |
| Android offline reliability | Planned |
| Push notifications | Planned |
| Major incident and disaster mode | Planned |
| AI-assisted workflows | Planned |
| Digital Tourist Identity | Planned |
| Blockchain identity anchoring | Planned |
| Advanced offline research | Planned |
| Security hardening and resilience testing | Planned |
| Production-demo deployment | Planned |

For detailed implementation progress, see [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).

For the complete product scope and staged roadmap, see [`docs/PROJECT_MASTER_PLAN.md`](docs/PROJECT_MASTER_PLAN.md).

## SOS and Incident Management

A central design principle is that an emergency report must not depend solely on a transient realtime event.

The intended architecture follows:

**SOS → Persistent Incident → Realtime Operational Notification**

The backend implementation includes a persistent SOS and incident foundation, with idempotent request handling and incident lifecycle management.

The platform distinguishes meaningful operational states, including:

- Reported.
- Acknowledged.
- Triaged.
- Assigned.
- Responding.
- Resolved.
- Closed.

The application must not claim that assistance is on its way unless the corresponding operational state supports that message.

## Technology Stack

The project uses the following technology direction:

| Layer | Technology |
|---|---|
| Web application | Next.js, TypeScript |
| Web UI | React, Tailwind CSS |
| Backend | NestJS, TypeScript |
| Database | PostgreSQL |
| Geospatial database | PostGIS |
| ORM and migrations | TypeORM |
| Authentication | Supabase Auth integration |
| Realtime | Socket.IO |
| Native Android | Kotlin, Jetpack Compose |
| Android networking | Ktor |
| Android offline roadmap | Room, WorkManager |
| Maps roadmap | MapLibre |
| Push notification roadmap | Firebase Cloud Messaging |
| API documentation | OpenAPI |
| Web testing | Playwright |
| Backend testing | Jest and integration tests |
| CI | GitHub Actions |

Some technologies listed above belong to future implementation stages and should not be interpreted as already integrated into every application workflow.

## Architecture

The project is maintained as a monorepo:

```text
Tourist-Safety-Platform/
├── apps/
│   ├── web/              # Tourist and operational Web application
│   ├── api/              # NestJS backend and REST API
│   └── android/          # Native Android application
├── docs/
│   ├── PROJECT_MASTER_PLAN.md
│   └── PROJECT_STATUS.md
├── infra/                # Local infrastructure configuration
├── .github/
│   └── workflows/        # CI workflows
├── package.json
├── package-lock.json
├── .gitignore
└── README.md
```

The architecture separates user interfaces, backend business logic, persistence, authentication, and operational workflows to support maintainability and future extension.

## Security and Privacy Principles

Security and privacy are important design requirements because the platform handles safety-related information.

The project is being designed around principles including:

- Server-side authorization and role enforcement.
- Authenticated API and realtime access.
- Separation of tourist and operational permissions.
- Secure session and token handling.
- Protection against unauthorized resource access.
- Purpose-specific and permission-based location handling.
- Minimization of sensitive personal information.
- Private handling of incident-related media.
- Auditable operational workflows.
- Secure configuration and secret management.

The project is intended to use OWASP ASVS and OWASP MASVS/MASTG as security engineering references.

## AI and Blockchain: Future Scope

AI and blockchain are part of the broader project vision, but they are not prerequisites for core emergency workflows.

### AI assistance

Potential future capabilities include:

- Voice transcription.
- Incident summarization.
- Translation assistance.
- Incident category suggestions.
- Severity suggestions.
- Duplicate-event assistance.

AI must remain assistive rather than authoritative. It must not independently reject SOS reports, suppress emergencies, dispatch responders, or close incidents.

### Digital Tourist Identity and blockchain

The project plans to introduce its own project-issued Digital Tourist Identity.

Blockchain has a deliberately narrow proposed role: tamper-evident integrity verification of that identity.

The proposed design does not place tourist personal information, precise locations, SOS information, or incident history on a public blockchain.

These capabilities remain future roadmap items.

## Development Roadmap

The project follows a staged engineering approach:

**WORKING → CORRECT → SECURE → TESTED → POLISHED → ADVANCED**

Current development stage:

**Stage 13 — Native Android Application (IN PROGRESS)**

Upcoming stages include:

1. Android offline reliability.
2. Push notifications.
3. Major incident and disaster operations.
4. AI assistance.
5. Digital Tourist Identity.
6. Blockchain anchoring.
7. Advanced offline research.
8. Security hardening.
9. Load and resilience testing.
10. Production-demo deployment.
11. Final documentation and portfolio handover.

The detailed roadmap and completion criteria are maintained in [`docs/PROJECT_MASTER_PLAN.md`](docs/PROJECT_MASTER_PLAN.md).

## Development Setup

### Prerequisites

- Node.js version specified in `.nvmrc`.
- npm compatible with the root `package.json` requirements.
- Docker for local PostgreSQL/PostGIS infrastructure.
- Android Studio for native Android development.
- Git.

### Clone the repository

```bash
git clone https://github.com/shahilkhan001/Tourist-Safety-Platform.git
cd Tourist-Safety-Platform
```

### Install dependencies

```bash
npm ci
```

### Configure local environment

Use the committed example environment files as references:

- `infra/.env.example`
- `apps/api/.env.example`

Create the required local environment files and configure your own development credentials.

**Never commit real credentials, API keys, access tokens, passwords, or private configuration files.**

### Start local infrastructure and applications

Follow the current setup instructions and configuration requirements in the project documentation and application-specific package scripts.

The Android application is developed and run through Android Studio.

Because this project is actively evolving, setup instructions may change as new stages are completed.

## Testing and Continuous Integration

The repository includes a GitHub Actions CI workflow for the engineering foundation.

The backend and Web application have build and test workflows, and the project uses automated checks as part of its staged implementation process.

The intended engineering gate is:

**IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT**

See the current project status document for the implementation and verification state of individual stages.

## Contributing

Technical feedback, bug reports, and ideas that improve tourist safety, accessibility, reliability, privacy, and security are welcome. Code contributions can be enabled once the repository license and contribution guidelines are established.

Before contributing:

1. Review the project scope in `docs/PROJECT_MASTER_PLAN.md`.
2. Review current progress in `docs/PROJECT_STATUS.md`.
3. Understand the existing architecture and implementation conventions.
4. Avoid introducing credentials, private user information, or sensitive operational data.
5. Discuss substantial architectural or product changes before implementing them.


## Project Background

This project originates from Smart India Hackathon problem statement **SIH25002**, under the Travel & Tourism theme.

The current repository is a new implementation with its own architecture and Git history. The earlier capstone implementation is preserved separately as historical/reference material.

The rebuilt platform is being developed independently rather than relying on the legacy implementation as its production foundation.

## Important Disclaimer

This repository represents an independently developed software-engineering project and demonstration platform.

It is **not an official emergency-response service** and does not claim authorized integration with police, NDRF, SDRF, hospitals, ambulance services, government agencies, or official emergency dispatch systems.

The platform must not be treated as a replacement for official emergency services.

## License

**No open-source license has been selected yet.**

Until a license is added, the repository should not be treated as granting general permission to use, modify, or redistribute its code.
