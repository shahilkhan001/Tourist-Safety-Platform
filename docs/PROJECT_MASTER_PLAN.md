# Tourist Safety Platform — Project Master Plan

**Repository:** `shahilkhan001/Tourist-Safety-Platform`
**Project Type:** Full-stack Web + Native Android + Backend/API + Geospatial + AI + Blockchain
**Status:** Active Rebuild
**Document Role:** Authoritative project scope, architecture, requirements, and implementation roadmap
**Version:** 1.0

---

## 1. Purpose of This Document

This document defines the Tourist Safety Platform from the beginning of the rebuild through final deployment.

It is the primary source of truth for:

- product scope;
- functional requirements;
- non-functional requirements;
- system architecture;
- user roles;
- security and privacy principles;
- data model;
- API boundaries;
- realtime behaviour;
- geospatial and geofencing behaviour;
- SOS and incident-management workflows;
- Safety Operations Center workflows;
- Android and offline behaviour;
- notification strategy;
- AI responsibilities;
- blockchain responsibilities;
- testing requirements;
- deployment strategy;
- implementation order;
- project completion criteria;
- future expansion boundaries.

Implementation progress is tracked separately in:

`docs/PROJECT_STATUS.md`

This Master Plan should remain comparatively stable.

Routine implementation progress must not be added here. Update this document only when an actual requirement, architectural decision, feature scope, or implementation strategy changes.

No secrets, credentials, API keys, private keys, passwords, production connection strings, or private user data may ever be placed in this document.

---

## 2. Project Background

The project originates from Smart India Hackathon problem statement **SIH25002**:

**Smart Tourist Safety Monitoring & Incident Response System using AI, Geo-Fencing, and Blockchain-based Digital ID**

Nodal Ministry:

**Ministry of Development of North Eastern Region (MDoNER)**

Theme:

**Travel & Tourism**

Category:

**Software**

The previous capstone implementation is preserved separately in the legacy repository:

`Tourist-Safety-Application`

The rebuilt platform is a completely new implementation with:

- a new repository;
- new Git history;
- new architecture;
- new deployments;
- new security model;
- new database design;
- new Web interface;
- new Android application;
- new backend;
- rewritten geospatial logic;
- rewritten SOS and incident workflows;
- rewritten AI integration;
- rewritten blockchain integration;
- professional testing and documentation.

The legacy project is reference material only and is not the production foundation.

---

## 3. Project Vision

Build a credible, fully functional, small-scale tourist safety platform demonstrating how technology can assist with:

1. hazard awareness and prevention;
2. geofence-based safety warnings;
3. location-aware tourist assistance;
4. persistent SOS reporting;
5. incident communication;
6. emergency triage and prioritization;
7. responder coordination;
8. disaster-scale incident organization;
9. degraded-connectivity and offline support;
10. project-issued Digital Tourist Identity;
11. privacy-conscious location handling;
12. AI-assisted safety operations;
13. tamper-evident identity verification through blockchain.

The first complete version is intentionally designed for small-scale real usage and demonstration.

A realistic initial usage range may be:

- a few simultaneous users;
- 10–20 users;
- approximately 20–40 users.

The architecture should remain extensible to significantly larger deployments later, but the current project must not introduce unnecessary distributed infrastructure merely to simulate national scale.

---

## 4. Engineering Priority

Development follows this order:

**WORKING → CORRECT → SECURE → TESTED → POLISHED → ADVANCED**

Advanced functionality must not be built on top of an unstable foundation.

Examples:

- Blockchain is not implemented before Digital Identity works without blockchain.
- AI is not implemented before incidents work without AI.
- Android offline retry is not implemented before online SOS works correctly.
- Disaster clustering is not implemented before individual incident handling is reliable.
- Realtime must never replace database persistence.
- Background location is not introduced before foreground location and permissions work correctly.

---

## 5. Product Scope

The platform contains two primary user-facing systems.

### 5.1 Tourist Application

Available through:

- responsive Web application;
- native Android application.

Primary responsibilities:

- public account registration;
- authentication;
- tourist profile;
- emergency contacts;
- project Digital Tourist Identity;
- location permissions;
- safety monitoring;
- map and current-location experience;
- nearby hazard/risk-zone awareness;
- geofence approach warnings;
- geofence entry warnings;
- geofence exit notifications;
- safety advisories;
- SOS;
- manual incident reporting;
- structured emergency information;
- text communication;
- voice-note communication;
- incident status tracking;
- notifications;
- privacy controls;
- session/device management;
- self-service account deletion;
- Android offline/degraded-connectivity behaviour.

### 5.1.1 Tourist Experience Principle

The Tourist-facing Web and Android experiences must be **action-first and low-cognitive-load**, especially during emergency or safety-critical use.

The primary Tourist experience should prioritize:

- immediate SOS/emergency actions;
- active warnings and advisories;
- essential incident/SOS status;
- map and current-area context;
- the next action the Tourist may need to take.

A Tourist should not need to search through dense operational or technical information to perform a safety-critical action.

Technical or diagnostic details such as:

- raw latitude/longitude;
- internal UUIDs;
- location accuracy;
- location-source metadata;
- audit-style metadata;
- detailed event/history records;

must not dominate the main Tourist dashboard. Where useful, these should be available through expandable details, dedicated status/history views, or other secondary interfaces.

The SOC workspace may intentionally be more information-dense because operational users require richer incident context.

This information hierarchy must not weaken truthful safety-state wording, accessibility, privacy, or the ability to inspect relevant details when needed.

### 5.2 Safety Operations Center

A professional operational interface replacing the weak legacy admin dashboard.

Primary responsibilities:

- operational incident queue;
- SOS monitoring;
- priority and triage management;
- incident detail;
- operational map;
- authorized tourist context;
- text and voice incident communication;
- responder assignment;
- incident lifecycle management;
- risk-zone management;
- safety-advisory management;
- major-incident/disaster management;
- abuse/suspicious-activity signals;
- Digital ID verification;
- operational audit history;
- basic analytics and status summaries.

---

## 6. User Roles

### 6.1 TOURIST

Publicly registered account.

A tourist may access only their own permitted information and tourist functionality.

### 6.2 SOC_OPERATOR

Operational staff account.

Can:

- receive incidents;
- acknowledge incidents;
- triage incidents;
- communicate with tourists;
- view operational maps;
- update permitted incident states;
- assign responders where authorized;
- view information necessary for incident handling.

### 6.3 SOC_SUPERVISOR

Higher-privilege operational account.

Can additionally:

- manage operators;
- manage risk zones;
- publish advisories;
- review abuse signals;
- review audit records;
- manage operational configuration;
- oversee major incidents;
- perform privileged operational actions.

### 6.4 RESPONDER

Restricted operational account.

Can access only information required for incidents assigned to that responder or team.

Public registration must never permit users to select privileged roles.

Public registration always creates:

`TOURIST`

---

## 7. Initial Scale Philosophy

The initial system is intended to be fully functional at small scale.

The project does not initially require:

- Kubernetes;
- Kafka;
- service mesh;
- multiple backend microservices;
- Redis clusters;
- expensive high-availability infrastructure;
- nationwide realtime capacity.

A modular backend, managed PostgreSQL/PostGIS, object storage, authenticated realtime, and a native Android client are sufficient for the first complete version.

The software design should still make future scaling possible without requiring a complete rewrite.

---

## 8. Identity and Account Rules

The initial project does not implement:

- Aadhaar verification;
- passport verification;
- government KYC;
- official Digital India identity verification;
- government identity-provider integration.

The platform must not claim that its Digital Tourist Identity proves government identity.

For the initial project:

- normalized email must be unique where applicable;
- verified phone numbers must be unique when phone verification is enabled;
- authentication identity must be unique;
- Digital Tourist ID must be unique.

Uniqueness must be enforced at database/authentication level where appropriate.

Frontend checks alone are insufficient.

The platform cannot guarantee that one physical human cannot create multiple accounts using entirely different credentials.

Stronger one-person-one-account enforcement is a future production capability requiring legitimate identity-verification infrastructure.

---

## 9. Email and Phone Verification

Email verification should be part of the complete authentication flow.

Phone verification may be added when a suitable free or low-cost provider is available.

The project must not adopt a paid SMS/OTP provider without explicitly evaluating and documenting:

- free allowance;
- pricing;
- credit-card requirements;
- regional availability;
- delivery limitations.

The initial project may rely on verified email if free phone verification is not practical.

---

### 9.1 Stale Unconfirmed Authentication Identity Cleanup

Creating a public signup may create a hosted authentication identity before email confirmation is completed. Presence in the authentication provider must not by itself be treated as an active Tourist application account.

Unconfirmed authentication identities that never complete registration must be eligible for automatic cleanup after a **configurable grace period**.

Cleanup must be conservative and server-controlled. An identity may be automatically removed only when all applicable checks establish that:

- its email remains unconfirmed;
- it is older than the configured grace period;
- it has no corresponding application user/account;
- it has not completed Tourist bootstrap;
- it is not associated with an active privileged-account invitation or other protected operational workflow.

The grace period must be configuration rather than a hard-coded business constant so deployment policy can be adjusted without source changes.

The cleanup mechanism should run as a scheduled backend/administrative maintenance process using server-only provider administration credentials. It must never expose provider administrative credentials to the browser or Android client.

Confirmed users and identities that already have application accounts must never be removed by this stale-registration cleanup process.

Privileged SOC invitation identities require their own lifecycle rules and must not be treated as ordinary abandoned Tourist signups.

Cleanup execution should produce appropriate structured operational logging/audit information without recording authentication secrets.

The scheduled cleanup job is deferred from the Stage 4 application-shell work and should be implemented during later account-lifecycle/security hardening.

---

## 10. Self-Service Account Deletion

Self-service account deletion is a **P0 requirement**.

Tourists must be able to initiate permanent account deletion directly from:

- the Web application;
- the Android application.

They must not have to contact an administrator.

Deletion requires:

- recent authentication;
- clear explanation;
- explicit final confirmation.

Deletion should remove or revoke, as applicable:

- login access;
- active sessions;
- profile;
- emergency contacts;
- device registrations;
- push tokens;
- preferences;
- unnecessary notification history;
- unnecessary stored personal media;
- off-chain Digital Tourist Identity.

---

## 11. Active Emergency Account-Deletion Rule

Deleting an account must never silently erase an active rescue incident.

If an active SOS or unresolved incident exists:

- account authentication may be disabled;
- unnecessary account data may be removed;
- minimum operational information required to continue the incident may remain temporarily;
- the incident remains visible to authorized operations personnel;
- remaining personal data later follows retention and anonymization rules.

Account deletion must never cause an active emergency to disappear from the SOC.

---

## 12. Operational Account Lifecycle

SOC Operator, SOC Supervisor, and Responder accounts are not ordinary publicly registered accounts.

They should be created and managed through controlled administrative workflows.

Their lifecycle may include:

- provisioning;
- activation;
- role changes;
- deactivation;
- access revocation.

Historical audit records associated with legitimate operational actions must remain traceable even if an operational account is later deactivated.

---

### 12.1 SOC Workspace and Privileged-Account Provisioning

The platform has two primary authenticated application workspaces rather than three separate applications:

- the **Tourist workspace**, used by `TOURIST`;
- the **Safety Operations Center (SOC) workspace**, used by `SOC_OPERATOR` and `SOC_SUPERVISOR`.

`SOC_SUPERVISOR` is the administrative role inside the SOC workspace. A Supervisor may access permitted operator functionality plus higher-privilege administrative capabilities such as staff-account management, invitation management, operator disablement, higher-risk configuration, and audit information.

Public account registration must continue to create only `TOURIST`.

Tourist authentication is shared across supported Tourist clients. The same Tourist identity may authenticate through the web application and the native Android Tourist application, with both clients using the same authentication provider, backend authorization rules, and application data.

SOC credentials do not grant access to the Tourist application. If a future SOC mobile experience is required, it must be designed explicitly rather than exposing Tourist-mobile functionality to privileged operational accounts.

Privileged operational accounts are **invite-only** after the initial trusted bootstrap.

The platform must never use a permanent shared "admin code", reusable secret registration code, default administrator password, or client-selected privileged role.

An operations invitation must instead be:

- unique;
- generated with cryptographically strong randomness;
- bound to the intended account/email where appropriate;
- single-use;
- time-limited/expiring;
- revocable before acceptance;
- stored server-side using a non-reversible representation such as a secure token hash where practical;
- associated server-side with the role being granted.

The invited user must not choose or modify the privileged role during activation. The backend invitation record determines whether the resulting account is `SOC_OPERATOR` or, when explicitly authorized, `SOC_SUPERVISOR`.

A typical operations activation flow is:

`Supervisor creates invitation → backend records role + expiring token → invitee opens operations activation flow → identity is verified/created → backend validates and consumes invitation → privileged application account is provisioned → invitation becomes unusable`

After activation, the invitation token is no longer required for ordinary login. Operations users authenticate through the normal operations login flow, while backend PostgreSQL application-role and account-status checks remain authoritative.

SOC Operator and SOC Supervisor accounts should require MFA before production operational use. High-risk actions should also support recent-authentication requirements where appropriate.

The first `SOC_SUPERVISOR` for a fresh deployment must be provisioned through a trusted out-of-band bootstrap mechanism available only to the deployment/project owner. There must be no default supervisor credentials and no public first-admin registration endpoint.

After the first Supervisor exists, controlled SOC administration may allow a Supervisor to:

- invite `SOC_OPERATOR` accounts;
- revoke unused invitations;
- disable or manage operator accounts;
- inspect relevant staff-account audit history.

Creating or elevating another `SOC_SUPERVISOR` must use stronger safeguards than ordinary operator invitation, including explicit authorization, audit logging, and recent authentication/MFA where appropriate.

Every privileged-account creation, invitation, acceptance, role change, disablement, and other sensitive staff-account action must produce an appropriate audit event.

During development, directly creating a hosted authentication identity and provisioning its corresponding local PostgreSQL role may be used only as a controlled testing/bootstrap technique. It is not the finished production provisioning workflow.

The SOC invitation-management UI/API is not required merely to complete the Stage 4 shell. It should be implemented with the later SOC operational-administration work while preserving these rules.

## 13. Geographic Scope

The platform architecture is geographically extensible.

The application must not contain Sikkim-specific business logic.

Users should still be able to use the core platform when located elsewhere in India.

### 13.1 Initial Pilot Geography

The initial meaningful geospatial dataset and demonstration scenarios will focus on:

**Gangtok urban area and the Gangtok–Tsomgo tourist corridor, Sikkim, India**

This was selected because it provides a meaningful tourism, mountain-risk, geofencing, and North-East India context aligned with the original problem statement.

### 13.2 Future Geography

Additional areas should be added through:

- data;
- configuration;
- administrative risk-zone management;

rather than application rewrites.

---

## 14. Unsupported or Unmapped Areas

If a tourist is located in an area for which the platform has no mapped hazard dataset, the application must remain usable.

Example:

A tourist logs in from Maharajganj, Uttar Pradesh.

The system should still provide:

- authentication;
- profile;
- Digital ID;
- location acquisition where permitted;
- SOS;
- incident reporting;
- communication;
- notifications;
- incident status tracking.

For hazard information it should state clearly:

> No mapped risk-zone information is currently available for this area.

It must never interpret lack of risk-zone data as proof that the area is safe.

---

## 15. Coverage Regions

The platform should model geographic data coverage explicitly.

A `CoverageRegion` may include:

- ID;
- name;
- state;
- district;
- geometry;
- coverage type;
- source metadata;
- last-updated timestamp;
- active status.

This distinguishes:

**No matching risk zone in an area where data exists**

from:

**No mapped hazard dataset available for this area**

---

## 16. Risk Zones

Risk zones are persistent backend-managed geographic entities.

A `RiskZone` should support fields such as:

- ID;
- name;
- description;
- category;
- severity;
- PostGIS geometry;
- warning distance;
- advisory text;
- source;
- source reference;
- synthetic/demo flag;
- active state;
- validity period;
- creator;
- timestamps.

Possible categories include:

- LANDSLIDE;
- FLOOD;
- ROAD_CLOSURE;
- RESTRICTED_AREA;
- HIGH_ALTITUDE;
- SEVERE_WEATHER;
- CROWD;
- OTHER.

Real-world zones must have defensible sources where presented as real.

Synthetic development/demo zones must be clearly marked as synthetic.

---

## 17. Risk-Zone Management

Authorized SOC personnel should be able to:

- create zones;
- edit zones;
- activate zones;
- deactivate zones;
- define severity;
- define warning distance;
- define advisory text;
- define validity period;
- associate source information;
- view geometry on an operational map.

Risk zones should not be permanently hard-coded into frontend source files.

---

## 18. Geofencing

Geofence evaluation must be authoritative on the backend.

The client may provide immediate UX assistance, but core geospatial evaluation must not depend solely on frontend calculations.

The system should determine a tourist's relationship to relevant zones:

- OUTSIDE;
- APPROACHING;
- INSIDE.

Meaningful transition events may include:

- APPROACH_STARTED;
- ENTERED;
- EXITED;
- WARNING_SENT.

---

## 19. Geofence User Experience

A tourist approaching a hazard zone may receive a warning such as:

> High-risk area ahead. You are approximately 700 m from the mapped hazard boundary.

When entering:

> You have entered a high-risk zone.

After leaving:

> You are now outside the mapped high-risk boundary.

Final UI language must be concise, accessible, and must not imply certainty beyond the available data.

---

## 20. Geofence Distance and Area

The system should distinguish:

- distance between the tourist and hazard boundary;
- actual geographic area represented by the risk-zone geometry.

It must not inaccurately present an arbitrary warning radius as the actual size of an irregular hazard zone.

The platform may display:

- distance to boundary;
- zone area;
- severity;
- hazard category;
- current advisory.

---

## 21. Geofence Duplicate-Warning Prevention

Continuous GPS updates must not generate repeated identical warnings.

Example:

`OUTSIDE → APPROACHING → INSIDE → EXITED`

Warnings should be generated on meaningful transitions rather than every coordinate update.

State tracking may use a `TouristZoneState` model plus immutable `GeofenceEvent` records.

---

## 22. Location Model

Location information must be minimized and purpose-specific.

The system distinguishes:

### 22.1 CurrentLocation

The latest operational position for a tourist/device.

May include:

- geographic point;
- accuracy;
- captured timestamp;
- received timestamp;
- source.

A newer current position normally replaces the previous one.

### 22.2 LocationObservation

Short-lived location samples where required for:

- geofencing;
- active monitoring;
- an emergency;
- short operational trails.

These should not automatically become permanent travel history.

### 22.3 IncidentLocationSnapshot

A location associated with an SOS or incident is preserved as incident context.

The tourist's current location and the incident's original location are separate concepts.

---

## 23. Location Privacy

The platform must not become a permanent tourist-surveillance system.

Location use must be:

- disclosed;
- purpose-specific;
- minimized;
- permission-based;
- role-restricted;
- retained only as long as justified.

The Android application must visibly communicate when background safety monitoring is active.

Creating an account alone must never silently enable indefinite background tracking.

---

## 24. Location Permission Behaviour

The platform should gracefully handle:

- precise permission granted;
- approximate permission granted where applicable;
- permission denied;
- location services disabled;
- stale location;
- low accuracy;
- unavailable GPS.

The UI should explain what functionality is limited when location permission is unavailable.

SOS must still allow the tourist to report an emergency even if a fresh location cannot be obtained.

---

## 25. SOS

SOS is a safety-critical workflow.

A dedicated endpoint should be used, conceptually:

`POST /api/v1/sos`

The initial SOS request should remain intentionally small.

Minimum useful information may include:

- client-generated request ID;
- best available location;
- accuracy;
- capture timestamp.

Optional immediate information may include:

- people affected;
- trapped status;
- known injuries;
- short text.

Additional questions must never delay initial SOS creation.

---

## 26. Persistent SOS Rule

SOS must be database-first.

Correct conceptual flow:

`SOS → persistent incident → realtime notification`

Not:

`SOS → Socket.IO broadcast only`

If realtime delivery fails but persistence succeeds, the emergency still exists and can be recovered by SOC users.

---

## 27. SOS Confirmation Language

After successful backend persistence the application may say:

> SOS received by the platform.

It must not automatically say:

> Help is on the way.

unless an actual operator/responder action supports that statement.

The user experience must distinguish:

- SOS saved locally;
- SOS transmitted;
- SOS received by platform;
- operator acknowledged;
- responder assigned;
- responder responding;
- incident resolved.

---

## 28. SOS Idempotency

Android retries must not create duplicate emergency incidents.

A client-generated request ID should allow the backend to recognize repeated delivery attempts for the same SOS.

Conceptually:

`same user + same clientRequestId = same incident`

This is mandatory for offline and unreliable-network support.

---

## 29. Structured Emergency Information

After SOS creation, the tourist may optionally provide fast structured information such as:

- What happened?
- Is anyone injured?
- How many people need help?
- Is anyone trapped?
- Can you move?
- Is the situation worsening?
- Is water/fire/debris increasing?
- Are additional people nearby?

These answers assist triage but never block initial emergency reporting.

---

## 30. Hazard, Incident, and Safety Signal

The system must distinguish three concepts.

### Hazard

Something about a location or environment.

Examples:

- flood area;
- landslide zone;
- severe-weather zone.

### Incident

Something that happened.

Examples:

- SOS;
- accident;
- injury;
- stranded tourist;
- missing tourist.

### Safety Signal

Information suggesting additional attention may be required.

Examples:

- repeated SOS;
- communication loss;
- suspicious location;
- possible duplicate;
- severe-zone entry.

These concepts must not be stored as one generic alert object.

---

## 31. Incident Lifecycle

Primary lifecycle:

`REPORTED → ACKNOWLEDGED → TRIAGED → ASSIGNED → RESPONDING → RESOLVED → CLOSED`

Exceptional outcomes may include:

- CANCELLED;
- DUPLICATE;
- FALSE_ALARM.

The backend must enforce valid state transitions.

Every meaningful transition should record:

- incident;
- previous state;
- new state;
- actor;
- timestamp;
- reason or note.

Historical events should be append-oriented rather than silently overwritten.

---

## 32. Incident Reporting

Tourists should also be able to report non-SOS incidents.

Examples may include:

- accident;
- unsafe location;
- stranded tourist;
- medical issue;
- suspicious situation;
- infrastructure problem;
- other safety concern.

Non-SOS reports may collect more information before submission because they are not as time-critical as SOS.

---

## 33. Incident Communication

Each active incident should support contextual communication.

### 33.1 Text

Tourists and authorized SOC users can exchange incident-linked text messages.

### 33.2 Voice Notes

Tourists can record and upload voice notes containing additional emergency information.

Voice files should be stored in private object storage.

They must not be transmitted as giant base64 Socket.IO payloads.

### 33.3 Future Media

The model should remain extensible to:

- images;
- video;
- documents.

Core completion prioritizes text and voice.

---

## 34. Original Evidence Preservation

Original tourist information must remain available.

For voice:

`Original recording + AI transcript + AI summary`

AI-generated information must never replace the original evidence.

---

## 35. Triage and Priority

The SOC must not handle emergencies only on a first-come-first-served basis.

The platform should support deterministic, auditable triage.

Possible priority classes:

- CRITICAL;
- HIGH;
- MEDIUM;
- STANDARD;
- UNKNOWN.

Possible signals include:

- trapped person;
- severe injury;
- multiple affected people;
- severe hazard-zone context;
- inability to move;
- worsening conditions;
- communication loss;
- responder availability;
- major-incident context.

---

## 36. Unknown Priority

Lack of information must not automatically mean low priority.

A tourist who cannot respond may have:

- lost connectivity;
- damaged their device;
- depleted battery;
- become physically unable to communicate.

UNKNOWN should remain an operationally visible state requiring attention.

---

## 37. Dynamic Priority

Priority may change throughout an incident.

Example:

A MEDIUM incident may become CRITICAL when the tourist reports rising flood water and inability to evacuate.

Every priority change should be:

- explainable;
- recorded;
- attributable.

---

## 38. Operator Priority Override

Authorized SOC personnel may override a computed priority.

The override should record:

- operator identity;
- previous priority;
- new priority;
- reason;
- timestamp.

Tourists must not directly submit an authoritative priority value.

They provide facts; the system and authorized operators determine operational priority.

---

## 39. Abuse and False-SOS Handling

The platform should detect and expose possible abuse indicators such as:

- rapid repeated SOS;
- likely duplicates;
- repeated confirmed false alarms;
- automated request flooding;
- suspicious location inconsistencies.

An abuse signal must not automatically erase or silently suppress a possible emergency.

The SOC may simultaneously display:

**Emergency Priority: HIGH**

and:

**Abuse Risk: ELEVATED**

Operators retain context for safe triage.

---

## 40. Rate Limiting

Normal APIs may use conventional rate limits.

SOS requires emergency-aware protection.

The design must distinguish:

- legitimate network retry;
- accidental repeated submission;
- malicious flooding.

A rate limit must not create a situation where a genuine emergency becomes silently impossible to report.

---

## 41. Major Incident / Disaster Mode

The platform should support grouping many related individual incidents into a larger operational event.

Example:

`MajorIncident: Flood — Region F12`

A Major Incident may summarize:

- number of SOS incidents;
- total affected people reported;
- trapped people;
- injury reports;
- priority distribution;
- responder availability;
- geographic clusters;
- communication-loss cases.

Individual SOS records must remain independent and must not disappear when grouped.

---

## 42. Geographic Incident Clustering

The platform may suggest grouping incidents using combinations of:

- geographic proximity;
- time window;
- hazard category;
- shared risk zone;
- known major-event context.

Initially, operators may confirm or manage groupings manually.

More advanced automated suggestions may be introduced later.

---

## 43. Disaster Queue Experience

During a major event, the SOC should make large numbers of requests manageable.

Useful operational views may include:

- critical incidents;
- high-priority incidents;
- unknown-priority incidents;
- unacknowledged SOS;
- communication lost;
- responder unassigned;
- geographic clusters;
- grouped major incidents.

The goal is to help a small operations team understand many reports efficiently.

---

## 44. Responder Workflow

Responder functionality should support:

- responder/team profile;
- availability;
- assignment;
- reassignment;
- assignment acceptance where implemented;
- responding status;
- completion;
- assignment history.

Possible states:

- AVAILABLE;
- ASSIGNED;
- RESPONDING;
- UNAVAILABLE.

Tourists should see responder status only when corresponding operational records actually exist.

---

## 45. Communication-Loss Detection

For active emergencies the SOC should distinguish:

- CONNECTED;
- DEGRADED;
- LOST;
- UNKNOWN.

Relevant signals may include:

- last device contact;
- last location update;
- last tourist message;
- last server acknowledgement;
- battery percentage where available;
- network condition where available.

Communication loss on a CRITICAL/HIGH incident should be operationally prominent.

---

## 46. Android Application

The mobile application should be a real native Android application.

Recommended technology:

**Kotlin + Jetpack Compose**

It should use the same backend and data model as the Web application.

Core Android functionality should eventually include:

- registration/login;
- profile;
- Digital ID;
- map;
- current location;
- nearby hazards;
- geofence warnings;
- SOS;
- incident reporting;
- incident status;
- text communication;
- voice recording;
- notifications;
- emergency contacts;
- privacy settings.

---

## 47. Android Offline Behaviour

Android should support useful degraded-connectivity behaviour.

The application may locally queue:

- SOS;
- timestamp;
- coordinates;
- accuracy;
- structured emergency information;
- text messages;
- pending media metadata where appropriate.

When connectivity returns:

`Room → WorkManager → API → idempotent backend processing`

---

## 48. GPS Without Internet

Where device hardware and environment permit, GPS location may still be available without internet access.

The application should distinguish:

- location acquired locally;
- SOS saved locally;
- SOS transmitted;
- server acknowledgement received.

It must never falsely imply that an offline SOS reached the SOC when no network path existed.

---

## 49. Physical Offline Limitation

If a phone has:

- no mobile data;
- no Wi-Fi;
- no usable cellular/SMS path;
- no satellite path;
- no supported peer relay;

then ordinary application software cannot transmit an SOS to a remote backend at that moment.

The application must communicate this honestly.

It may:

- save the emergency locally;
- preserve timestamps/location;
- retry automatically when connectivity becomes available.

---

## 50. Advanced Offline Research

After core Android offline retry works reliably, the project may evaluate:

- SMS fallback;
- Bluetooth/BLE peer relay;
- nearby-device emergency relaying.

These remain advanced or experimental unless actually implemented and verified.

They are not required for core completion unless explicitly promoted into scope later.

---

## 51. Notifications

The platform should support notifications for:

- risk-zone approach;
- risk-zone entry;
- SOS acknowledgement;
- incident status updates;
- responder assignment;
- safety advisories;
- major safety alerts.

Android push should initially use Firebase Cloud Messaging unless implementation-time constraints justify another provider.

Push notifications are delivery mechanisms.

Backend state remains the source of truth.

---

## 52. Safety Advisories

Authorized SOC personnel should be able to create and publish advisories.

Advisories may target:

- a risk zone;
- a coverage region;
- a custom geometry;
- all applicable users.

Possible data:

- title;
- body;
- severity;
- scope;
- publication time;
- expiry;
- creator;
- status.

---

## 53. Digital Tourist Identity

The system issues a project-specific Digital Tourist Identity.

It is **not a government ID**.

Possible states:

- PENDING;
- ACTIVE;
- EXPIRED;
- REVOKED.

The Digital ID may provide:

- project reference number;
- QR code;
- issue date;
- expiry;
- status;
- blockchain integrity status when available.

---

## 54. Public Digital-ID Verification

A QR code should allow controlled verification.

The public verification response must expose minimal information.

It should communicate states such as:

- ACTIVE;
- EXPIRED;
- REVOKED;
- INVALID;
- INTEGRITY_MISMATCH where applicable.

The verification page must not expose private tourist profile information unnecessarily.

---

## 55. Blockchain Purpose

Blockchain has one narrow, defensible purpose:

**tamper-evident integrity verification of the project-issued Digital Tourist Identity.**

Conceptual flow:

`Digital Identity → canonical representation → cryptographic hash → blockchain anchor → later integrity verification`

Blockchain helps answer:

> Does the current off-chain Digital Tourist Identity record still match the fingerprint that was anchored?

It does not answer:

> Has the Government of India verified this person's real-world identity?

---

## 56. Blockchain Data Restrictions

The following must never be placed directly on a public blockchain:

- name;
- email;
- phone;
- Aadhaar;
- passport;
- physical address;
- precise location;
- SOS details;
- incident history;
- voice recordings;
- medical/emergency information.

Only minimal non-personal verification material should be anchored.

---

## 57. Blockchain Independence

Blockchain must not be required for:

- registration;
- login;
- geofencing;
- SOS;
- incident management;
- SOC operation;
- notifications.

If blockchain RPC infrastructure is unavailable:

- core platform functionality continues;
- identity anchoring may remain pending;
- anchoring can retry later.

---

## 58. AI Role

AI is assistive and non-authoritative.

Strong candidate uses include:

- voice transcription;
- incident summarization;
- translation;
- incident-category suggestion;
- severity suggestion;
- duplicate-event suggestion;
- operator assistance.

AI must never independently:

- reject SOS;
- suppress emergency reports;
- close incidents;
- dispatch responders;
- make irreversible operational decisions.

---

## 59. AI Triage Assistance

AI may provide a recommendation such as:

- suggested category;
- suggested severity;
- extracted emergency facts;
- short summary.

The original evidence and deterministic/system triage information remain available.

AI output must be labeled as advisory assistance.

---

## 60. AI Privacy

AI provider credentials must remain server-side.

Before sending sensitive information to an external AI provider, the backend should minimize or redact information where appropriate.

Free/demo AI tiers should primarily use synthetic/demo incident data unless the provider's current privacy terms are deliberately assessed for sensitive information.

---

## 61. Core Data Model

Expected domain entities include, when their stage requires them:

### Identity and Accounts

- User
- TouristProfile
- EmergencyContact
- Device
- ConsentRecord
- AccountDeletionRequest

### Geography and Location

- CoverageRegion
- RiskZone
- TouristZoneState
- GeofenceEvent
- CurrentLocation
- LocationObservation

### Incidents

- Incident
- IncidentStatusEvent
- IncidentLocationSnapshot
- IncidentMessage
- Attachment
- IncidentContactState
- TriageAssessment
- AbuseSignal

### Major Operations

- MajorIncident
- MajorIncidentMember

### Responders

- ResponderProfile
- ResponderAssignment

### Communication

- Notification
- SafetyAdvisory

### Digital Identity

- DigitalIdentity
- BlockchainAnchor

### Security and Operations

- AuditLog

Entities should be introduced incrementally when needed rather than creating every future table on day one.

---

## 62. Incident Core Fields

The `Incident` model may include:

- ID;
- public/reference number;
- reporter user ID;
- type;
- source;
- status;
- priority;
- location;
- location accuracy;
- description;
- hazard category;
- people affected;
- people injured;
- people trapped;
- mobility status;
- associated Major Incident;
- client request ID;
- creation timestamp;
- acknowledgement timestamp;
- resolution timestamp;
- closure timestamp.

Exact fields may evolve during schema implementation.

---

## 63. Triage Assessment

A `TriageAssessment` may record:

- incident;
- assigned priority;
- assessment source;
- contributing signals;
- explanation;
- creation timestamp;
- reviewing operator;
- review timestamp.

Assessment sources may include:

- SYSTEM_RULES;
- OPERATOR;
- AI_ASSISTED.

The system should prefer explainable reasons rather than opaque risk scores.

---

## 64. Incident Messages

An `IncidentMessage` may represent:

- TEXT;
- VOICE;
- SYSTEM.

Possible fields include:

- incident;
- sender;
- type;
- text;
- attachment;
- timestamp.

Messages must be authorized by incident membership/operational permissions.

---

## 65. Attachments

Attachments may support:

- voice;
- image;
- video;
- document.

Initial priority is voice.

Possible metadata:

- incident ID;
- uploader;
- storage key;
- media type;
- MIME type;
- size;
- creation timestamp;
- deletion timestamp.

Sensitive files belong in private object storage rather than PostgreSQL binary columns.

---

## 66. API Architecture

Primary API prefix:

`/api/v1`

Expected groups may include:

- `/auth`
- `/me`
- `/devices`
- `/location`
- `/coverage`
- `/risk-zones`
- `/advisories`
- `/sos`
- `/incidents`
- `/incidents/:id/messages`
- `/notifications`
- `/digital-id`
- `/verify`
- `/ops/incidents`
- `/ops/major-incidents`
- `/ops/responders`
- `/ops/risk-zones`
- `/ops/advisories`
- `/ops/users`
- `/ops/audit`
- `/ops/abuse-signals`

Exact route design may evolve.

The API should be documented with OpenAPI.

---

## 67. Dedicated SOS API

SOS should receive its own intentionally simple API contract rather than relying only on a generic incident-creation endpoint.

This allows:

- tighter validation;
- focused idempotency;
- stronger tests;
- simpler Android offline retry;
- clear operational semantics.

---

## 68. Realtime Architecture

Realtime should use authenticated backend-managed connections.

Possible authorized rooms include:

- `user:{userId}`
- `incident:{incidentId}`
- `soc`
- `major-incident:{id}`

Possible events include:

- incident.created;
- incident.acknowledged;
- incident.updated;
- incident.priority_changed;
- incident.message;
- incident.responder_assigned;
- risk.approaching;
- risk.entered;
- major_incident.updated.

The client must never be trusted to choose another user's identity or join unauthorized rooms.

Realtime augments persistent state.

It never replaces database persistence.

---

## 69. Web Architecture

Recommended Web stack:

**Next.js + TypeScript**

Responsibilities:

- public project/landing pages;
- Tourist Web portal;
- Safety Operations Center interface.

The system should use a professional responsive application structure rather than large single-page components with giant inline style objects.

---

## 70. UI Architecture

Recommended UI foundation:

**Tailwind CSS + accessible component primitives**

Requirements include:

- responsive layouts;
- semantic HTML;
- keyboard access;
- visible focus;
- accessible forms;
- accessible validation;
- loading states;
- empty states;
- error states;
- reduced-motion support where appropriate;
- suitable touch targets;
- accessible SOS interaction.

---

## 71. Backend Architecture

Recommended backend:

**NestJS + TypeScript**

Responsibilities include:

- API;
- validation;
- authorization;
- SOS;
- incidents;
- state transitions;
- geofencing;
- triage;
- realtime;
- SOC operations;
- audit logging;
- notification orchestration;
- AI orchestration;
- Digital ID;
- blockchain adapter.

The backend should remain modular rather than being split prematurely into many microservices.

---

## 72. Database Architecture

Recommended database:

**PostgreSQL + PostGIS**

Reasons include:

- relational incident lifecycle;
- event history;
- assignments;
- auditability;
- transactions;
- spatial geometries;
- point-in-polygon;
- distance calculations;
- spatial indexing;
- mature SQL tooling.

---

## 73. Managed Platform

Initial managed platform candidate:

**Supabase**

Potential responsibilities:

- PostgreSQL/PostGIS;
- managed authentication;
- object storage.

Application business logic remains primarily in the NestJS API.

The project should not become a thin frontend directly exposing operational database tables.

---

## 74. Maps

Current Web mapping decision:

- Google Maps JavaScript API is the Web mapping provider for the authenticated SOC operational incident map;
- the Web application no longer depends on MapLibre GL JS or MapTiler;
- persisted backend incident state remains authoritative; the basemap provides geographic context only;
- incidents without a persisted location snapshot must remain operationally visible outside the plotted-marker layer;
- Stage 8 does not require Google Places/global place search;
- operator browser geolocation on the SOC map is one-shot, operator-initiated positioning and must not be represented as continuous Tourist or responder tracking.

The Stage 8 Web provider decision does not lock the future Android map provider. The Android mapping SDK/provider must be selected during the Android implementation stage after rechecking background-location requirements, maintenance cost, current provider terms, pricing, quotas, and backend compatibility.

Local Google Maps development uses `NEXT_PUBLIC_GOOGLE_MAPS_API_KEY` from an ignored environment file. The current development implementation may use Google's demo map ID where appropriate.

Production Google Maps deployment requires a separate production-ready configuration, including:

- an appropriately restricted browser key;
- HTTP referrer/domain restrictions;
- API restrictions limited to required Google Maps APIs;
- current billing-account configuration where required by Google;
- quota and usage monitoring;
- budget alerts where useful.

Provider terms, quotas, pricing, free usage allocations, and billing requirements must be rechecked immediately before production deployment.

The project must not abuse public OpenStreetMap tile infrastructure.

---

## 75. Android Technical Foundation

Recommended Android stack includes:

- Kotlin;
- Jetpack Compose;
- Room;
- WorkManager;
- secure local storage;
- Android location APIs;
- network monitoring;
- Firebase Cloud Messaging;
- an Android mapping SDK/provider selected during the Android implementation stage.

Android should use the same backend contract as the Web client.

The Stage 8 Web adoption of Google Maps JavaScript API does not by itself require the Android client to use the same map SDK. The Android choice must be made from the Android client's location, offline, background-work, maintenance, pricing, and platform requirements.

---

## 76. Authentication Architecture

Initial candidate:

**Supabase Auth with backend-enforced application authorization**

Requirements:

- public tourist registration;
- verified email flow;
- login/logout;
- session handling;
- password reset where appropriate;
- server-controlled roles;
- no client-controlled admin role;
- operational-account provisioning;
- account deletion integration.

The backend remains responsible for application-level authorization.

---

## 77. Web Session Security

The Web architecture should avoid insecure long-term storage of sensitive auth tokens in normal browser storage where a safer session strategy is available.

Production session handling should use secure mechanisms appropriate to the final Next.js/Supabase integration.

Security attributes should include appropriate use of:

- Secure;
- HttpOnly where applicable;
- SameSite;
- session expiration.

---

## 78. Android Credential Security

Authentication material on Android should use platform-secure storage backed by Android Keystore facilities where appropriate.

Credentials must not be stored in insecure plaintext files or ordinary unprotected preferences.

---

## 79. Server-Side Authorization

Authentication answers:

> Who is this user?

Authorization answers:

> Is this user allowed to perform this action?

Every sensitive backend route must enforce authorization.

Examples:

- Tourist A may read Tourist A's incident.
- Tourist A may not read Tourist B's incident.
- Tourist may not create operational users.
- Tourist may not manage risk zones.
- SOC Operator may perform only permitted operational actions.
- SOC Supervisor may perform higher-privilege actions.

IDOR/BOLA protection is a core test requirement.

---

## 80. SOC Authentication Security

SOC accounts should use stronger protection than ordinary tourist accounts.

MFA should be required for SOC Operator and SOC Supervisor accounts once the operational interface is implemented.

Sensitive sessions should have appropriate expiration and reauthentication requirements.

---

## 81. Realtime Security

The authenticated server determines:

- user identity;
- role;
- allowed rooms;
- allowed events.

The client must never be trusted when claiming:

- another user ID;
- another role;
- incident ownership;
- room membership.

A tourist must not be able to:

- receive another tourist's location;
- read another tourist's messages;
- spoof another user's SOS;
- join another incident room;
- receive another user's notifications.

---

## 82. Media Security

Incident media must use private storage.

Upload controls should include:

- allowed media types;
- maximum file size;
- content/type validation;
- randomized storage keys;
- ownership metadata;
- incident authorization;
- short-lived access where useful.

A filename extension alone must never be trusted as proof of content type.

---

## 83. Data Classification

Suggested data classifications:

### Public

Examples:

- published risk zones where intended;
- public advisories;
- public project information.

### Internal

Examples:

- operational configuration;
- coverage metadata not intended for public exposure.

### Personal

Examples:

- name;
- email;
- phone;
- emergency contacts.

### Highly Sensitive Operational

Examples:

- precise location;
- SOS details;
- voice recordings;
- incident messages;
- injury/trapped information.

### Security-Sensitive

Examples:

- sessions;
- tokens;
- device credentials.

### Secrets

Examples:

- database credentials;
- service-role keys;
- AI API keys;
- blockchain signer keys.

---

## 84. Privacy Principles

The project should follow:

- data minimization;
- purpose limitation;
- least privilege;
- user transparency;
- user control;
- secure deletion;
- limited retention;
- separation of public and sensitive data.

The project should be engineered with modern Indian data-protection expectations in mind while avoiding unsupported legal-compliance claims.

---

## 85. Proposed Retention Principles

Retention should be configurable.

Initial project defaults may use principles such as:

- CurrentLocation: latest operational record only;
- normal raw location observations: short-lived;
- geofence events: limited retention;
- notifications: limited retention;
- incident data: retained for a defined operational/demo period;
- media: shorter retention where possible;
- emergency contacts: until user removal/account deletion;
- device tokens: until invalid/logout/deletion;
- audit/security logs: longer where justified.

Exact periods should be finalized during implementation.

Security-log retention must not be used as an excuse to store unnecessary precise tourist location history.

---

## 86. Logging

Structured logs may include:

- request ID;
- route;
- response status;
- duration;
- internal/pseudonymous user identifier;
- security event;
- timestamp.

Logs should avoid casually recording:

- passwords;
- access tokens;
- refresh tokens;
- API keys;
- database credentials;
- full voice transcripts;
- complete incident messages;
- precise coordinates unless operationally necessary.

---

## 87. Audit Logging

Sensitive operational actions should be auditable.

Examples include:

- incident acknowledgement;
- priority changes;
- responder assignment;
- incident closure;
- zone creation;
- zone modification;
- advisory publication;
- operator creation;
- role change;
- account deactivation;
- Digital ID verification.

An audit record should identify:

- who;
- did what;
- to which resource;
- when;
- relevant reason/context.

---

## 88. Secrets

Secrets must only exist in suitable local/deployment secret configuration.

Never commit:

- `.env` secret values;
- API keys;
- database passwords;
- Supabase privileged keys;
- Firebase private credentials;
- AI provider keys;
- blockchain private keys;
- SMTP credentials.

Environment-variable names may be documented.

Values must never be placed in GitHub documentation.

---

## 89. AI Security Boundary

AI output must not directly execute privileged operations.

Prompt injection inside tourist-provided text or transcripts must never cause an AI model to autonomously:

- change incident state;
- assign responders;
- delete accounts;
- change roles;
- suppress SOS;
- manage risk zones.

AI tools receive only the minimum authority required for advisory processing.

---

## 90. Location Spoofing

GPS/device location must be treated as reported device data rather than cryptographic proof of physical presence.

Impossible or suspicious movement may generate a safety/abuse signal.

Example:

`Gangtok → Delhi in 30 seconds`

This may indicate:

- mock location;
- bad sensor data;
- emulator;
- malicious activity.

It must not automatically cancel an SOS.

---

## 91. Offline Android Security

Offline support means sensitive information may temporarily exist on the device.

Queued data may include:

- SOS;
- coordinates;
- messages;
- upload metadata.

Sensitive local data should use appropriate Android security protections.

Successfully synchronized temporary records should be cleaned up when no longer needed.

---

## 92. Blockchain Security

The blockchain signer private key must remain server-side.

It must never appear:

- in Web JavaScript;
- in Android code;
- in Git;
- in README;
- in public environment variables.

Blockchain transactions should be isolated behind an adapter/service boundary.

---

## 93. Security Standards

Web/API security should use OWASP ASVS principles as an engineering checklist.

Android/mobile security should use OWASP MASVS/MASTG principles.

These standards guide testing and design; the project should not falsely claim external certification.

---

## 94. Threat Model

Important threats include:

- account takeover;
- role escalation;
- IDOR/BOLA;
- WebSocket impersonation;
- location leakage;
- SOS replay;
- SOS flooding;
- fake GPS;
- malicious file uploads;
- oversized uploads;
- SOC insider misuse;
- token theft;
- secret leakage;
- dependency compromise;
- AI data leakage;
- AI prompt injection;
- device theft;
- database compromise;
- blockchain signer theft;
- audit tampering;
- service outage;
- realtime outage;
- disaster request surge.

Each relevant implementation stage should include tests/controls for applicable threats.

---

## 95. Testing Strategy

### Unit Tests

Examples:

- input validation;
- permissions;
- incident-state transitions;
- triage rules;
- geofence transitions;
- Digital ID states;
- hashing/canonicalization.

### Integration/API Tests

Examples:

- registration/login;
- authorization;
- duplicate registration;
- SOS;
- idempotent retries;
- incidents;
- risk zones;
- SOC actions;
- account deletion;
- Digital ID verification.

### Geospatial Tests

Examples:

- point inside polygon;
- point outside polygon;
- distance to boundary;
- warning threshold;
- invalid geometry;
- inactive zone;
- expired zone.

### Web E2E

Examples:

- tourist registration/login;
- profile;
- geofence warning;
- SOS;
- incident communication;
- operator acknowledgement;
- responder assignment;
- account deletion;
- Digital ID verification.

### Android Tests

Examples:

- ViewModels;
- repositories;
- Compose UI;
- location state;
- offline queue;
- WorkManager retry;
- idempotent synchronization.

### Security Tests

Explicit threat-model verification.

### Load/Resilience Tests

Small realistic usage plus synthetic stress tests.

---

## 96. Load and Resilience Philosophy

The system does not need hundreds of real users initially.

Realistic early operation may involve:

- one-digit active users;
- 10–20 users;
- approximately 20–40 users.

Testing may still simulate:

- multiple simultaneous location updates;
- concurrent SOS requests;
- retry storms;
- Socket.IO reconnects;
- AI outage;
- storage outage;
- realtime outage.

The goal is to expose obvious architectural problems without purchasing unnecessary enterprise infrastructure.

---

## 97. Free-Tier Infrastructure Policy

The project should prefer free or low-cost development/demo infrastructure.

Before adopting a provider, research current:

- free-tier limits;
- inactivity rules;
- storage limits;
- bandwidth limits;
- realtime limits;
- API limits;
- credit-card requirements;
- trial expiration;
- regional restrictions.

If a service requires payment or a credit card, this must be disclosed before configuration.

Free-tier demo hosting must not be described as guaranteed emergency-grade infrastructure.

---

## 98. Initial Deployment Direction

Initial provider candidates may include:

### Web

Vercel.

### Backend

Suitable Node.js hosting with WebSocket support and an acceptable free/developer tier.

### Database/Auth/Storage

Supabase.

### Maps

Google Maps JavaScript API for the Web operational map, with the Android mapping provider selected separately during Android implementation.

### Android Push

Firebase Cloud Messaging.

### AI

Gemini or another appropriate provider behind an abstraction.

### Blockchain

EVM testnet such as Sepolia.

All provider choices must be revalidated against current terms before implementation.

---

## 99. Environment Separation

Where practical, distinguish:

- development;
- test;
- preview;
- production/demo.

Automated tests must not trigger:

- real emergency alerts;
- real responder dispatch;
- real sensitive emails;
- real external emergency integrations.

---

## 100. Demo Data

The project should provide reproducible demo/seed data.

Demo records must not use real private tourist information.

Synthetic risk zones must be marked clearly when they do not represent sourced real-world hazard information.

---

## 101. Accessibility

The Web application should provide:

- semantic HTML;
- keyboard navigation;
- labels;
- visible focus states;
- adequate contrast;
- accessible validation;
- appropriate ARIA usage;
- reduced-motion consideration;
- suitable touch targets;
- screen-reader-friendly state changes;
- accessible SOS interaction.

The Android application should follow equivalent accessibility principles using Compose.

---

## 102. Product Language

The UI must avoid misleading safety claims.

Acceptable states include:

- SOS saved locally;
- SOS transmitted;
- SOS received by platform;
- operator acknowledged;
- responder assigned;
- responder responding;
- incident resolved.

Avoid unsupported statements such as:

- help is on the way;
- police have been notified;
- government identity verified;
- AI has confirmed danger;
- rescue services are dispatched;

unless the underlying system genuinely supports the claim.

---

## 103. Public Disclaimer

The project/demo must clearly state that it is a software-engineering project and is not an official emergency-response service unless real authorized integrations are added in the future.

It must not claim official integration with:

- police;
- NDRF;
- SDRF;
- government departments;
- hospitals;
- ambulance providers;
- emergency dispatch systems;

unless such integration is actually implemented and authorized.

---

## 104. Repository Structure

Target monorepo:

```text
Tourist-Safety-Platform/
│
├── apps/
│   ├── web/
│   ├── api/
│   └── android/
│
├── packages/
│   ├── contracts/
│   └── config/
│
├── blockchain/
│
├── docs/
│   ├── PROJECT_MASTER_PLAN.md
│   ├── PROJECT_STATUS.md
│   ├── architecture/
│   ├── requirements/
│   ├── security/
│   └── api/
│
├── README.md
└── .gitignore
```

The exact structure may evolve where tooling requires it.

---

## 105. Stage 0 — Repository and Documentation

Tasks:

- create new local repository;
- create new GitHub repository;
- use fresh Git history;
- preserve legacy repository separately;
- create Master Plan;
- create Project Status;
- establish README foundation;
- establish `.gitignore`.

Exit condition:

Clean repository and documented development direction.

---

## 106. Stage 1 — Engineering Foundation

Tasks:

- establish monorepo foundation;
- initialize Web;
- initialize API;
- establish TypeScript configuration;
- lint;
- formatting;
- environment handling;
- CI;
- testing foundation;
- structured errors;
- logging foundation;
- health endpoint.

Exit condition:

Web/API build, lint, and tests succeed with no tracked secrets.

---

## 107. Stage 2 — PostgreSQL/PostGIS Foundation

Tasks:

- configure database;
- enable PostGIS;
- establish migrations;
- initial schema;
- indexes;
- test database strategy;
- seed strategy.

Initial entities should include only what early stages require.

Exit condition:

Clean migration from an empty database and basic spatial queries verified.

---

## 108. Stage 3 — Authentication and Account Lifecycle

Tasks:

- tourist registration;
- email verification;
- login;
- logout;
- session handling;
- role enforcement;
- profile;
- emergency contacts;
- password/reset flows as supported;
- self-service account deletion.

Durable Emergency Contact rules:

- Emergency Contact telephone details are mobile-number only.
- Web and API validation must use country-aware mobile numbering metadata rather than hardcoded per-country digit lengths.
- The country selector owns the international calling code; the editable field represents the remaining national significant number.
- Persisted mobile numbers use canonical E.164 form.
- Human-facing input and saved-contact views may apply country-aware formatting without changing the canonical stored value.
- The input may remain permissive while typing, but an invalid, excessive-length, or non-mobile number must not be persisted.
- Saving an Emergency Contact does not prove that the number is owned, reachable, verified, called, messaged, or notified.

Security tests include:

- duplicate email;
- duplicate phone where applicable;
- privileged-role self-registration;
- unauthorized SOC access;
- deleted-account access;
- IDOR.

Exit condition:

Authentication and authorization tests pass.

---

## 109. Stage 4 — Web Application Shell

Tasks:

- public pages;
- authentication screens;
- Tourist application shell;
- SOC shell;
- responsive layout;
- navigation;
- loading states;
- error states;
- empty states;
- accessibility foundation.

No fake operational statistics should be displayed.

---

## 110. Stage 5 — Coverage and Geospatial Engine

Tasks:

- CoverageRegion;
- RiskZone;
- PostGIS geometry;
- spatial indexes;
- nearby-zone query;
- point-in-polygon;
- distance to boundary;
- severity;
- validity periods;
- SOC risk-zone management;
- Sikkim pilot dataset.

Exit condition:

Given coordinates, backend can correctly determine:

- coverage availability;
- nearby zones;
- inside/outside;
- distance;
- severity;
- zone validity.

---

## 111. Stage 6 — Tourist Location and Geofencing

Tasks:

- browser geolocation;
- authenticated location API;
- CurrentLocation;
- risk evaluation;
- OUTSIDE/APPROACHING/INSIDE state;
- approach warning;
- entry warning;
- exit event;
- duplicate-warning prevention;
- unsupported-area behaviour.

Test example:

User logs in from Maharajganj where no coverage dataset exists.

The application remains functional and must not report the area as safe merely because no zones are mapped.

---

## 112. Stage 7 — Core SOS

Tasks:

- SOS UI;
- accidental-activation protection;
- best available location;
- client request ID;
- persistent incident creation;
- SOC queue visibility;
- acknowledgement flow.

Critical tests:

- database success + realtime failure still preserves incident;
- retry with same client request ID does not duplicate incident.

---

## 113. Stage 8 — Incident Lifecycle and SOC

Tasks:

- incident queue;
- operational map;
- incident detail;
- acknowledgement;
- triage;
- assignment;
- responding;
- resolution;
- closure;
- timeline;
- audit events.

Backend controls allowed state transitions.

Durable Stage 8 implementation rules:

- the authoritative lifecycle is persisted in PostgreSQL rather than inferred from frontend state;
- lifecycle transitions and their audit/history records must be committed transactionally;
- conflicting concurrent lifecycle actions must not silently overwrite authoritative state;
- SOC incident detail must expose the authoritative timeline and only backend-permitted next actions;
- the operational Web map uses Google Maps JavaScript API;
- incident records without coordinates must remain visible to operators even when no marker can be plotted;
- map markers represent persisted location snapshots, not continuous Tourist or responder tracking;
- platform lifecycle states do not prove external-agency dispatch, physical responder arrival, real-world resolution, or personal safety;
- authenticated realtime delivery remains Stage 9 and must not become authoritative over persisted incident state.

---

## 114. Stage 9 — Authenticated Realtime

Tasks:

- authenticated Socket.IO handshake;
- authorized rooms;
- user events;
- incident events;
- SOC events;
- reconnection handling;
- impersonation tests.

Realtime should be added only where it improves user experience.

Persistent backend state remains authoritative.

Durable Stage 9 implementation rules:

- Socket.IO connections must authenticate with a provider access token during the handshake; client-supplied application user IDs, roles, or room grants are never authoritative.
- Provider identity is verified server-side and then resolved to the current persisted application user. Application status and role remain database-authoritative.
- Only `ACTIVE` application users may establish an authorized realtime session.
- Every authorized socket joins its server-derived `user:<applicationUserId>` room.
- `SOC_OPERATOR` and `SOC_SUPERVISOR` sockets additionally join the server-controlled `soc` room.
- Explicit `incident:<incidentId>` subscriptions are authorized against persisted incident state: SOC users may subscribe to existing incidents, Tourists only to their own incidents, and Responders only when persisted assignment authorizes them.
- Realtime delivery is an invalidation/refresh mechanism, not a second source of application state. HTTP responses and persisted PostgreSQL state remain authoritative.
- Incident creation and lifecycle persistence must complete before realtime delivery is attempted. Realtime delivery failure must not roll back successfully persisted incident state.
- Reconnection must obtain a fresh provider session token and refetch canonical HTTP state; missed socket events are not replayed as authoritative history.
- Socket.IO connection-state recovery is intentionally not enabled for Stage 9.
- Long-lived realtime authorization is bounded. A socket must reauthenticate no later than five minutes after authorization, or earlier when its provider token expires.
- Forced reauthentication emits `realtime:reauthenticate`, disconnects the stale authorization session, and requires the reconnect path to re-check provider identity plus current database role/status/assignment.
- Changes to role, account status, or responder assignment may therefore remain effective on an already-authorized socket only until the bounded authorization session expires; they must never be trusted indefinitely.
- Realtime payloads should contain only the minimum information needed to invalidate/refetch authorized state.
- Realtime behavior must not be presented as proof of external-agency dispatch, physical responder arrival, continuous tracking, real-world resolution, or personal safety.

---

## 115. Stage 10 — Incident Communication

Tasks:

- text messaging;
- private voice recording;
- voice upload;
- incident-linked messages;
- authorized playback;
- conversation history.

Stage 10 is implemented in two controlled parts.

### 115.1 Stage 10A — Persisted Text Communication

Durable implementation rules:

- Tourist and authorized SOC users may exchange incident-linked text messages.
- Responders are not Stage 10A message participants.
- PostgreSQL persistence and authenticated HTTP APIs remain authoritative.
- Realtime remains an invalidation/refetch mechanism and does not become a second message store.
- Text messages are limited to 4,000 characters.
- Client-generated UUID `clientMessageId` values provide idempotent retry behavior.
- Reusing the same client message identifier with the same content returns the existing stored message.
- Reusing the same client message identifier with different content is a conflict.
- `SYSTEM` messages are backend-controlled.
- `VOICE` remains structurally reserved for Stage 10B.
- Authorized conversation history remains readable after an incident is resolved or closed.
- New communication is allowed through `RESOLVED`.
- `CLOSED` incidents are read-only.
- The shared incident-message API is scoped under `/api/v1/incidents/:incidentId/messages`.
- Cross-tourist message access must never disclose another Tourist's incident communication.
- Authorized SOC users may access incident communication according to their persisted application role.
- `MESSAGE_CREATED` realtime delivery carries only invalidation information.
- Message-created invalidation is delivered only to the relevant Tourist user and authorized SOC scope.
- Message-created invalidation must not be broadcast through responder or general incident-room paths that could disclose communication timing to unauthorized participants.

### 115.2 Stage 10B — Private Voice Communication

Stage 10B will add:

- Tourist voice recording;
- private voice upload;
- incident-linked voice-message metadata;
- authenticated and authorized playback.

Voice media must use private object storage rather than large Socket.IO base64 payloads.

Object paths, upload metadata, and playback authorization must be enforced server-side rather than trusted from the client.

---

## 116. Stage 11 — Triage Engine

Tasks:

- deterministic rules;
- CRITICAL/HIGH/MEDIUM/STANDARD/UNKNOWN;
- priority reasons;
- dynamic reprioritization;
- operator override;
- abuse signals.

Exit condition:

Priority decisions are explainable and auditable.

---

## 117. Stage 12 — Responder Workflow

Tasks:

- ResponderProfile;
- availability;
- assignment;
- reassignment;
- responding state;
- completion;
- assignment history.

Tourist-facing responder status must correspond to actual operational state.

---

## 118. Stage 13 — Native Android Application

Tasks:

- Kotlin project;
- Jetpack Compose;
- authentication;
- profile;
- emergency contacts;
- map;
- location;
- risk warnings;
- SOS;
- incidents;
- text communication;
- voice recording;
- status tracking.

The Android app uses the same backend as Web.

---

## 119. Stage 14 — Android Offline Reliability

Tasks:

- Room;
- WorkManager;
- network monitoring;
- queued SOS;
- queued communication where appropriate;
- automatic retries;
- idempotent synchronization;
- cached safety information.

Critical scenario:

`network unavailable → SOS saved locally → network returns → one server incident created → acknowledgement received`

---

## 120. Stage 15 — Push Notifications

Tasks:

- FCM configuration;
- device registration;
- risk warnings;
- SOS acknowledgement;
- incident updates;
- responder assignment;
- advisories.

Critical application state must never depend exclusively on push delivery.

---

## 121. Stage 16 — Major Incident / Disaster Mode

Tasks:

- MajorIncident;
- incident grouping;
- map clustering;
- summary statistics;
- priority views;
- uncontacted incidents;
- responder status;
- mass advisories.

Initial grouping may be operator-confirmed.

Advanced grouping suggestions can use location/time/hazard information.

---

## 122. Stage 17 — AI Assistance

Tasks may include:

- voice transcription;
- incident summarization;
- translation;
- category suggestion;
- severity suggestion;
- duplicate-event suggestion.

Exit condition:

AI outage does not break core emergency workflows.

---

## 123. Stage 18 — Digital Tourist Identity

Tasks:

- project Digital ID;
- unique public reference;
- QR;
- verification endpoint;
- expiry;
- revocation;
- deletion integration.

Exit condition:

Digital ID verification works fully without blockchain.

---

## 124. Stage 19 — Blockchain Anchoring

Tasks:

- canonical identity representation;
- cryptographic hash;
- Solidity contract where necessary;
- Hardhat tooling;
- EVM testnet;
- transaction metadata;
- integrity comparison;
- retry/failure handling.

Critical tests:

- modified off-chain identity causes integrity mismatch;
- blockchain outage does not break core platform.

---

## 125. Stage 20 — Advanced Offline Research

Evaluate only after core Android offline behaviour is proven:

- SMS fallback;
- Bluetooth/BLE emergency relay;
- nearby-device relaying.

Do not advertise these as platform features until implemented and tested.

---

## 126. Stage 21 — Security Hardening

Perform full security review covering:

- authentication;
- strict single-active-session enforcement;
- authorization;
- IDOR/BOLA;
- SQL injection;
- malicious geometry;
- upload attacks;
- WebSocket spoofing;
- SOS replay;
- rate-limit bypass;
- location privacy;
- account deletion;
- Android local storage;
- secret scanning;
- dependency vulnerabilities;
- AI boundary;
- blockchain signer handling.

Single-active-session security requirement:

- one application account may have only one active application session at a time, regardless of browser, device, network, or physical location;
- when an account already has a valid active application session, a second login attempt must be rejected rather than silently replacing the first session;
- the original valid session remains authoritative until it is explicitly signed out, invalidated for a security reason, or expires according to the defined session policy;
- normal sign-out must release the active-session lock immediately;
- abandoned, crashed, or lost clients must not permanently lock an account, so inactivity/absolute expiry and a safe recovery path must be defined;
- enforcement must use a server-verifiable session identity, such as the authenticated provider `session_id`, rather than IP address, browser fingerprint, or geolocation;
- application session state must be persisted and checked server-side so protected HTTP APIs do not trust a client merely because its provider token is otherwise valid;
- realtime authorization must also reject or disconnect sessions that are no longer the account's authoritative active application session;
- Web and Android must follow the same rule so an account already active on one client cannot simultaneously become active on another;
- session-token refresh must preserve the same logical active session rather than being mistaken for a second login;
- password reset, account deletion, administrative security actions, and other appropriate credential-recovery events must invalidate or reconcile the active application session safely;
- concurrent login races must be resolved atomically so two near-simultaneous login attempts cannot both become active;
- audit/security metadata may record session start, end, client type, and other justified security context, but physical location must not be the enforcement key;
- tests must cover first login, rejected second login, concurrent login race, sign-out and subsequent login, inactivity/expiry recovery, token refresh, revoked/invalidation behavior, HTTP authorization, realtime authorization, and Web/Android cross-client enforcement.

This requirement is intentionally deferred to Stage 21 rather than being retrofitted into the earlier authentication or incident-communication stages.

---

## 127. Stage 22 — Load and Resilience Testing

Test realistic small-scale operation.

Examples:

- 20–40 users;
- simultaneous location updates;
- concurrent SOS requests;
- repeated offline retries;
- reconnect storms;
- AI unavailable;
- object storage unavailable;
- realtime unavailable.

Higher synthetic loads may be tested locally when useful.

---

## 128. Stage 23 — Production-Demo Deployment

Deploy:

- Web;
- API;
- PostgreSQL/PostGIS;
- object storage;
- Android build;
- notifications;
- AI where enabled;
- blockchain testnet integration where enabled.

Deployment success alone is insufficient.

Complete end-to-end verification must be performed against the deployed system.

---

## 129. Stage 24 — Final Documentation and Portfolio Handover

Final documentation should include:

- professional README;
- architecture overview;
- diagrams;
- screenshots;
- local setup;
- environment-variable reference;
- API documentation;
- Android setup;
- testing strategy;
- deployment guide;
- security/privacy design;
- AI design;
- blockchain design;
- limitations;
- project-status handover.

Only after the project is genuinely ready should:

- portfolio;
- resume;
- Upwork;
- Fiverr;

be updated to represent the rebuilt system.

---

## 130. Stage Completion Gate

Every implementation stage follows:

**IMPLEMENT → BUILD → LINT → TEST → SECURITY CHECK → MANUAL VERIFICATION → COMMIT → NEXT STAGE**

If a stage fails, fix it before adding major functionality on top.

---

## 131. Git Workflow Principles

Before destructive or structural Git operations:

- inspect repository state;
- understand current branch;
- inspect remotes;
- avoid staging secrets;
- verify changes before commits.

Commits should represent meaningful stable progress.

Do not commit known broken generated files merely to save progress.

The legacy repository history must remain separate from the new project.

---

## 132. Development Workflow

Terminal instructions should remain controlled and verifiable.

For command-based work:

- inspect before assuming;
- prefer one to three logically related safe commands;
- stop when a command fails;
- inspect complete output before proceeding;
- use `&&` for related commands where appropriate;
- avoid destructive operations without verification.

Do not install tools/services merely because they might be needed later.

---

## 133. Free/Low-Cost Development Rule

The project should remain usable with free or low-cost infrastructure during development and portfolio demonstration.

Before adopting paid infrastructure:

- explain why it is needed;
- identify free alternatives;
- disclose credit-card requirements;
- disclose trial expiration;
- disclose usage limits.

Enterprise infrastructure is a future production decision, not a requirement for the initial fully functional platform.

---

## 134. Definition of Done

The project is complete only when, at minimum:

- clean new Git history is maintained;
- Web application is deployed;
- API is deployed;
- PostgreSQL/PostGIS is persistent;
- authentication works;
- email verification works;
- roles are server-enforced;
- self-service account deletion works;
- Tourist interface works;
- SOC interface works;
- Sikkim pilot coverage works;
- unsupported-area behaviour works correctly;
- risk zones can be managed;
- geofence approach warnings work;
- geofence entry warnings work;
- geofence exit handling works;
- SOS is persistent;
- SOS retry is idempotent;
- incident reporting works;
- incident lifecycle works;
- incident text communication works;
- voice-note communication works;
- triage/priority works;
- operator override works;
- responder assignment works;
- authenticated realtime works;
- Android application works;
- Android offline SOS/retry works;
- notifications work;
- Major Incident/disaster workflow works;
- useful AI assistance works without controlling emergency decisions;
- Digital Tourist ID works;
- blockchain integrity anchoring works without being a core dependency;
- critical tests pass;
- security tests pass;
- no secrets are committed;
- documentation is professional;
- limitations are documented honestly.

SMS/peer-relay functionality is not required for core completion unless later explicitly promoted into scope.

---

## 135. Future Production / Government Expansion

A future real-world deployment may add:

- official identity verification;
- government KYC;
- institutional operator provisioning;
- police integration;
- NDRF/SDRF integration;
- hospital/ambulance integration;
- emergency dispatch integration;
- multi-region operations;
- nationwide coverage data;
- larger realtime infrastructure;
- higher-availability deployment;
- enterprise observability;
- enterprise security monitoring;
- formal disaster-recovery procedures;
- production-grade SLAs;
- organization-specific retention policies;
- legal/compliance review;
- enterprise AI agreements;
- SMS/emergency communications;
- satellite communication;
- production blockchain infrastructure if justified.

These are future deployment concerns and must not be falsely represented as features of the initial portfolio project.

---

## 136. Branding

Repository name:

**Tourist Safety Platform**

The final user-facing product/brand name may be selected later.

Legacy branding such as:

- Net2Vision;
- Guardian Angel;

must not be copied automatically.

Branding should be decided deliberately during product/UI design.

---

## 137. Master Plan Change Policy

Routine implementation progress belongs in:

`docs/PROJECT_STATUS.md`

Do not modify this Master Plan merely because a development stage was completed.

Update this document only when:

- scope changes;
- a locked requirement changes;
- architecture changes;
- a planned feature is added or removed;
- a technical constraint requires deliberate redesign;
- an experimental capability becomes a required capability.

Significant plan changes should be reflected truthfully in Git history.

---

## 138. Project Status Handover Policy

`docs/PROJECT_STATUS.md` should periodically record:

- repository;
- branch;
- recent meaningful commit;
- completed stages;
- current stage;
- implemented functionality;
- current architecture state;
- database state;
- Web/API/Android status;
- build/lint/test results;
- deployment status;
- known issues;
- unresolved decisions;
- deviations from this Master Plan;
- exact next action.

It should contain enough context for development to continue in a new ChatGPT conversation without repeating the legacy audit or restarting planning.

No secrets may be included.

---

## 139. Continuity Prompt

When development progress should be recorded, use this instruction:

> Update `docs/PROJECT_STATUS.md` with all meaningful progress, decisions, completed work, current repository state, known issues, and the exact next step since the last status update. Keep it concise but sufficient for a new chat to continue without repeating earlier work. Do not change `PROJECT_MASTER_PLAN.md` unless I explicitly ask.

---

## 140. Final Principle

The objective is not to pretend that a small portfolio deployment can replace official disaster-management infrastructure.

The objective is to build a technically sound, secure, testable, fully functional small-scale Tourist Safety Platform demonstrating:

- preventive safety awareness;
- meaningful geofencing;
- reliable SOS handling;
- operational incident management;
- disaster-aware prioritization;
- native mobile capability;
- degraded-connectivity resilience;
- responsible AI assistance;
- privacy-conscious engineering;
- credible blockchain-based integrity verification;
- professional full-stack software engineering.

The project should demonstrate real engineering value without exaggerating functionality that does not exist.
