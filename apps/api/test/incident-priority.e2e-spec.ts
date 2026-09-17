import type {
  INestApplication,
} from '@nestjs/common';
import {
  Test,
  type TestingModule,
} from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import {
  UserRole,
  UserStatus,
} from '../src/accounts/account.enums';
import { AppModule } from '../src/app.module';
import type {
  AuthProvider,
  VerifiedAuthIdentity,
} from '../src/auth/auth-provider';
import {
  AUTH_PROVIDER,
} from '../src/auth/auth.constants';
import { configureApplication } from '../src/configure-app';
import {
  GeographyService,
} from '../src/geography/geography.service';
import {
  RiskZoneCategory,
  RiskZoneSeverity,
} from '../src/geography/geography.enums';
import {
  IncidentDeliveryPublisher,
  type IncidentCreatedDelivery,
  type IncidentPriorityChangedDelivery,
} from '../src/incidents/incident-delivery.publisher';

const touristUserId =
  '91000000-0000-4000-8000-000000000001';

const touristAuthUserId =
  '91000000-0000-4000-8000-000000000002';

const operatorUserId =
  '91000000-0000-4000-8000-000000000003';

const operatorAuthUserId =
  '91000000-0000-4000-8000-000000000004';

const supervisorUserId =
  '91000000-0000-4000-8000-000000000005';

const supervisorAuthUserId =
  '91000000-0000-4000-8000-000000000006';

const coverageRegionId =
  '92000000-0000-4000-8000-000000000001';

const lowZoneId =
  '92000000-0000-4000-8000-000000000002';

const highZoneId =
  '92000000-0000-4000-8000-000000000003';

const extremeZoneId =
  '92000000-0000-4000-8000-000000000004';

const touristToken =
  'valid-stage11-tourist-token';

const operatorToken =
  'valid-stage11-operator-token';

const supervisorToken =
  'valid-stage11-supervisor-token';

interface PriorityReasonRow {
  code: string;
  message: string;
  riskZoneId?: string;
  riskZoneName?: string;
  riskZoneSeverity?: string;
}

interface IncidentPrioritySnapshotRow {
  computedPriority: string;
  effectivePriority: string;
  priorityReasons: PriorityReasonRow[];
  prioritySignals: Array<
    Record<string, unknown>
  >;
  priorityRulesetVersion: string | null;
  priorityEvaluatedAt: Date | null;
  priorityOverridePriority: string | null;
}

interface IncidentPriorityEventRow {
  eventType: string;
  trigger: string;
  actorUserId: string | null;
  computedPriority: string;
  effectivePriority: string;
  reasons: PriorityReasonRow[];
  signals: Array<
    Record<string, unknown>
  >;
  rulesetVersion: string | null;
  overridePriority: string | null;
  actionReason: string | null;
}

describe('Incident priority engine persistence (e2e)', () => {
  let app: INestApplication<App>;
  let dataSource: DataSource;
  let geographyService: GeographyService;

  const identities = new Map<
    string,
    VerifiedAuthIdentity
  >([
    [
      touristToken,
      {
        authUserId:
          touristAuthUserId,
        email:
          'stage11-tourist@example.com',
        authenticationMethods: [],
      },
    ],
    [
      operatorToken,
      {
        authUserId:
          operatorAuthUserId,
        email:
          'stage11-operator@example.com',
        authenticationMethods: [],
      },
    ],
    [
      supervisorToken,
      {
        authUserId:
          supervisorAuthUserId,
        email:
          'stage11-supervisor@example.com',
        authenticationMethods: [],
      },
    ],
  ]);

  const authProvider: AuthProvider = {
    verifyAccessToken: jest.fn(
      async (
        accessToken: string,
      ): Promise<VerifiedAuthIdentity> => {
        const identity =
          identities.get(accessToken);

        if (!identity) {
          throw new Error(
            'Unexpected token in Stage 11 priority test.',
          );
        }

        return identity;
      },
    ),
    deleteAuthUser: jest.fn(),
  };

  const publishIncidentCreated =
    jest.fn(
      async (
        _delivery:
          IncidentCreatedDelivery,
      ): Promise<void> => {},
    );

  const publishIncidentPriorityChanged =
    jest.fn(
      async (
        _delivery:
          IncidentPriorityChangedDelivery,
      ): Promise<void> => {},
    );

  const deliveryPublisher:
    IncidentDeliveryPublisher = {
      publishIncidentCreated,
      publishIncidentLifecycleChanged:
        jest.fn(
          async (): Promise<void> => {},
        ),
      publishIncidentMessageCreated:
        jest.fn(
          async (): Promise<void> => {},
        ),
      publishIncidentPriorityChanged,
      publishIncidentAssignmentChanged:
        jest.fn(
          async (): Promise<void> => {},
        ),
    };

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(
          AUTH_PROVIDER,
        )
        .useValue(authProvider)
        .overrideProvider(
          IncidentDeliveryPublisher,
        )
        .useValue(deliveryPublisher)
        .compile();

    app =
      moduleFixture.createNestApplication();

    configureApplication(app);

    await app.init();

    dataSource = app.get(DataSource);

    geographyService =
      app.get(GeographyService);
  });

  beforeEach(async () => {
    await dataSource.query(`
      TRUNCATE TABLE
        incident_priority_events,
        incident_status_events,
        incidents,
        geofence_events,
        tourist_zone_states,
        current_locations,
        audit_logs,
        risk_zones,
        coverage_regions,
        account_deletion_requests,
        emergency_contacts,
        tourist_profiles,
        users
      CASCADE
    `);

    jest.clearAllMocks();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  afterAll(async () => {
    await app.close();
  });

  async function insertApplicationUser(
    id: string,
    authUserId: string,
    role: UserRole,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO users (
          id,
          auth_user_id,
          role,
          status
        )
        VALUES ($1, $2, $3, $4)
      `,
      [
        id,
        authUserId,
        role,
        UserStatus.ACTIVE,
      ],
    );
  }

  async function insertTourist():
    Promise<void> {
    await insertApplicationUser(
      touristUserId,
      touristAuthUserId,
      UserRole.TOURIST,
    );
  }

  async function insertSocUsers():
    Promise<void> {
    await insertApplicationUser(
      operatorUserId,
      operatorAuthUserId,
      UserRole.SOC_OPERATOR,
    );

    await insertApplicationUser(
      supervisorUserId,
      supervisorAuthUserId,
      UserRole.SOC_SUPERVISOR,
    );
  }

  async function insertCoverageRegion():
    Promise<void> {
    await dataSource.query(
      `
        INSERT INTO coverage_regions (
          id,
          name,
          state,
          district,
          coverage_type,
          geometry,
          source_metadata,
          is_active
        )
        VALUES (
          $1,
          'Stage 11 Gangtok Coverage',
          'Sikkim',
          'Gangtok',
          'HAZARD_DATASET',
          ST_Multi(
            ST_MakeEnvelope(
              88.60,
              27.31,
              88.64,
              27.35,
              4326
            )
          ),
          '{"source":"synthetic-stage11-e2e"}'::jsonb,
          true
        )
      `,
      [coverageRegionId],
    );
  }

  async function insertRiskZone(
    id: string,
    name: string,
    severity: RiskZoneSeverity,
  ): Promise<void> {
    await dataSource.query(
      `
        INSERT INTO risk_zones (
          id,
          coverage_region_id,
          name,
          description,
          category,
          severity,
          geometry,
          warning_distance_m,
          advisory_text,
          source,
          source_reference,
          is_synthetic,
          is_active,
          valid_from,
          valid_until
        )
        VALUES (
          $1,
          $2,
          $3,
          'Synthetic Stage 11 priority test zone',
          $4,
          $5,
          ST_Multi(
            ST_MakeEnvelope(
              88.610,
              27.320,
              88.620,
              27.330,
              4326
            )
          ),
          1500,
          'Use caution in this synthetic test zone.',
          'Synthetic Stage 11 E2E fixture',
          'stage11-priority-e2e',
          true,
          true,
          null,
          null
        )
      `,
      [
        id,
        coverageRegionId,
        name,
        RiskZoneCategory.LANDSLIDE,
        severity,
      ],
    );
  }

  function submittedLocation(
    latitude: number,
    longitude: number,
  ) {
    return {
      latitude,
      longitude,
      accuracyM: 8.5,
      capturedAt:
        new Date(
          Date.now() - 60_000,
        ).toISOString(),
    };
  }

  function submitSos(
    clientRequestId: string,
    location?: ReturnType<
      typeof submittedLocation
    >,
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/sos')
      .set(
        'Authorization',
        `Bearer ${touristToken}`,
      )
      .send({
        clientRequestId,
        ...(location
          ? { location }
          : {}),
      });
  }

  function updatePriorityOverride(
    token: string,
    incidentId: string,
    body: unknown,
  ) {
    return request(app.getHttpServer())
      .patch(
        `/api/v1/soc/incidents/${incidentId}/priority-override`,
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
      )
      .send(body);
  }

  function getSocIncident(
    token: string,
    incidentId: string,
  ) {
    return request(app.getHttpServer())
      .get(
        `/api/v1/soc/incidents/${incidentId}`,
      )
      .set(
        'Authorization',
        `Bearer ${token}`,
      );
  }

  function managedRiskZoneBody(
    severity:
      | 'LOW'
      | 'MODERATE'
      | 'HIGH'
      | 'EXTREME' = 'HIGH',
  ) {
    return {
      coverageRegionId,
      name:
        'Stage 11 Managed Dynamic Zone',
      description:
        'Synthetic Stage 11 dynamic reprioritization zone.',
      category: 'LANDSLIDE',
      severity,
      geometry: {
        type: 'Polygon',
        coordinates: [
          [
            [88.610, 27.320],
            [88.620, 27.320],
            [88.620, 27.330],
            [88.610, 27.330],
            [88.610, 27.320],
          ],
        ],
      },
      warningDistanceM: 1500,
      advisoryText:
        'Synthetic Stage 11 dynamic reprioritization advisory.',
      source:
        'Synthetic Stage 11 E2E fixture',
      sourceReference:
        'incident-priority.e2e-spec.ts',
      isSynthetic: true,
      isActive: true,
    };
  }

  function createManagedRiskZone(
    severity:
      | 'LOW'
      | 'MODERATE'
      | 'HIGH'
      | 'EXTREME' = 'HIGH',
  ) {
    return request(app.getHttpServer())
      .post('/api/v1/soc/risk-zones')
      .set(
        'Authorization',
        `Bearer ${supervisorToken}`,
      )
      .send(
        managedRiskZoneBody(
          severity,
        ),
      );
  }

  function updateManagedRiskZone(
    riskZoneId: string,
    body: unknown,
  ) {
    return request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${riskZoneId}`,
      )
      .set(
        'Authorization',
        `Bearer ${supervisorToken}`,
      )
      .send(body);
  }

  function setManagedRiskZoneActive(
    riskZoneId: string,
    isActive: boolean,
  ) {
    return request(app.getHttpServer())
      .patch(
        `/api/v1/soc/risk-zones/${riskZoneId}/activation`,
      )
      .set(
        'Authorization',
        `Bearer ${supervisorToken}`,
      )
      .send({
        isActive,
      });
  }

  async function getPrioritySnapshot(
    incidentId: string,
  ): Promise<IncidentPrioritySnapshotRow> {
    const rows =
      await dataSource.query<
        IncidentPrioritySnapshotRow[]
      >(
        `
          SELECT
            computed_priority
              AS "computedPriority",
            effective_priority
              AS "effectivePriority",
            priority_reasons
              AS "priorityReasons",
            priority_signals
              AS "prioritySignals",
            priority_ruleset_version
              AS "priorityRulesetVersion",
            priority_evaluated_at
              AS "priorityEvaluatedAt",
            priority_override_priority
              AS "priorityOverridePriority"
          FROM incidents
          WHERE id = $1
        `,
        [incidentId],
      );

    expect(rows).toHaveLength(1);

    return rows[0];
  }

  async function getPriorityEvents(
    incidentId: string,
  ): Promise<IncidentPriorityEventRow[]> {
    return dataSource.query<
      IncidentPriorityEventRow[]
    >(
      `
        SELECT
          event_type
            AS "eventType",
          trigger,
          actor_user_id
            AS "actorUserId",
          computed_priority
            AS "computedPriority",
          effective_priority
            AS "effectivePriority",
          reasons,
          signals,
          ruleset_version
            AS "rulesetVersion",
          override_priority
            AS "overridePriority",
          action_reason
            AS "actionReason"
        FROM incident_priority_events
        WHERE incident_id = $1
        ORDER BY created_at ASC, id ASC
      `,
      [incidentId],
    );
  }

  it('persists UNKNOWN with an auditable reason when an SOS has no usable location',
    async () => {
      await insertTourist();

      const response =
        await submitSos(
          '93000000-0000-4000-8000-000000000001',
        ).expect(200);

      expect(response.body.created)
        .toBe(true);

      const incidentId =
        response.body.incident.id as string;

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot).toMatchObject({
        computedPriority: 'UNKNOWN',
        effectivePriority: 'UNKNOWN',
        prioritySignals: [],
        priorityRulesetVersion:
          'STAGE11_V1',
        priorityOverridePriority: null,
      });

      expect(
        snapshot.priorityEvaluatedAt,
      ).toBeInstanceOf(Date);

      expect(
        snapshot.priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'NO_USABLE_LOCATION',
        }),
      ]);

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(1);

      expect(events[0]).toMatchObject({
        eventType: 'EVALUATED',
        trigger: 'SOS_CREATED',
        actorUserId: null,
        computedPriority: 'UNKNOWN',
        effectivePriority: 'UNKNOWN',
        signals: [],
        rulesetVersion:
          'STAGE11_V1',
        overridePriority: null,
        actionReason: null,
      });

      expect(events[0].reasons)
        .toEqual([
          expect.objectContaining({
            code:
              'NO_USABLE_LOCATION',
          }),
        ]);

      expect(
        publishIncidentPriorityChanged,
      ).toHaveBeenCalledTimes(1);

      expect(
        publishIncidentPriorityChanged,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          incidentId,
          touristUserId,
          assignedResponderUserId:
            null,
          updatedAt:
            expect.any(String),
        }),
      );

      expect(
        publishIncidentCreated
          .mock.invocationCallOrder[0],
      ).toBeLessThan(
        publishIncidentPriorityChanged
          .mock.invocationCallOrder[0],
      );
    },
  );

  it('distinguishes supported coverage without a containing zone from an unsupported area',
    async () => {
      await insertTourist();
      await insertCoverageRegion();

      const standardResponse =
        await submitSos(
          '93000000-0000-4000-8000-000000000002',
          submittedLocation(
            27.340,
            88.630,
          ),
        ).expect(200);

      const unknownResponse =
        await submitSos(
          '93000000-0000-4000-8000-000000000003',
          submittedLocation(
            28.614,
            77.209,
          ),
        ).expect(200);

      const standard =
        await getPrioritySnapshot(
          standardResponse.body
            .incident.id,
        );

      expect(standard).toMatchObject({
        computedPriority:
          'STANDARD',
        effectivePriority:
          'STANDARD',
        priorityRulesetVersion:
          'STAGE11_V1',
      });

      expect(
        standard.priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
        }),
      ]);

      const unknown =
        await getPrioritySnapshot(
          unknownResponse.body
            .incident.id,
        );

      expect(unknown).toMatchObject({
        computedPriority: 'UNKNOWN',
        effectivePriority: 'UNKNOWN',
        priorityRulesetVersion:
          'STAGE11_V1',
      });

      expect(
        unknown.priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'OUTSIDE_PLATFORM_COVERAGE',
        }),
      ]);
    },
  );

  it('uses the highest valid containing risk zone and retains every contributing reason',
    async () => {
      await insertTourist();
      await insertCoverageRegion();

      await insertRiskZone(
        lowZoneId,
        'Stage 11 Low Zone',
        RiskZoneSeverity.LOW,
      );

      await insertRiskZone(
        highZoneId,
        'Stage 11 High Zone',
        RiskZoneSeverity.HIGH,
      );

      await insertRiskZone(
        extremeZoneId,
        'Stage 11 Extreme Zone',
        RiskZoneSeverity.EXTREME,
      );

      const response =
        await submitSos(
          '93000000-0000-4000-8000-000000000004',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      const incidentId =
        response.body.incident.id;

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot).toMatchObject({
        computedPriority:
          'CRITICAL',
        effectivePriority:
          'CRITICAL',
        priorityRulesetVersion:
          'STAGE11_V1',
      });

      expect(
        snapshot.priorityReasons.map(
          (reason) => ({
            code: reason.code,
            riskZoneId:
              reason.riskZoneId,
            riskZoneSeverity:
              reason.riskZoneSeverity,
          }),
        ),
      ).toEqual([
        {
          code:
            'INSIDE_EXTREME_RISK_ZONE',
          riskZoneId:
            extremeZoneId,
          riskZoneSeverity:
            'EXTREME',
        },
        {
          code:
            'INSIDE_HIGH_RISK_ZONE',
          riskZoneId:
            highZoneId,
          riskZoneSeverity:
            'HIGH',
        },
        {
          code:
            'INSIDE_LOW_RISK_ZONE',
          riskZoneId:
            lowZoneId,
          riskZoneSeverity:
            'LOW',
        },
      ]);

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(1);

      expect(events[0]).toMatchObject({
        eventType: 'EVALUATED',
        trigger: 'SOS_CREATED',
        computedPriority:
          'CRITICAL',
        effectivePriority:
          'CRITICAL',
      });

      expect(events[0].reasons)
        .toEqual(
          snapshot.priorityReasons,
        );
    },
  );

  it('does not create another priority evaluation for an idempotent SOS retry',
    async () => {
      await insertTourist();

      const requestId =
        '93000000-0000-4000-8000-000000000005';

      const first =
        await submitSos(
          requestId,
        ).expect(200);

      const second =
        await submitSos(
          requestId,
        ).expect(200);

      expect(first.body.created)
        .toBe(true);

      expect(second.body.created)
        .toBe(false);

      expect(
        second.body.incident.id,
      ).toBe(
        first.body.incident.id,
      );

      const events =
        await getPriorityEvents(
          first.body.incident.id,
        );

      expect(events).toHaveLength(1);

      expect(
        publishIncidentCreated,
      ).toHaveBeenCalledTimes(1);

      expect(
        publishIncidentPriorityChanged,
      ).toHaveBeenCalledTimes(1);
    },
  );

  it('keeps the SOS persisted when priority evaluation fails after emergency persistence',
    async () => {
      await insertTourist();

      jest.spyOn(
        geographyService,
        'evaluatePoint',
      ).mockRejectedValueOnce(
        new Error(
          'Simulated Stage 11 geography failure.',
        ),
      );

      const response =
        await submitSos(
          '93000000-0000-4000-8000-000000000006',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      expect(response.body.created)
        .toBe(true);

      const incidentId =
        response.body.incident.id;

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot).toEqual({
        computedPriority: 'UNKNOWN',
        effectivePriority: 'UNKNOWN',
        priorityReasons: [],
        prioritySignals: [],
        priorityRulesetVersion: null,
        priorityEvaluatedAt: null,
        priorityOverridePriority: null,
      });

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toEqual([]);

      expect(
        publishIncidentCreated,
      ).toHaveBeenCalledTimes(1);

      expect(
        publishIncidentPriorityChanged,
      ).not.toHaveBeenCalled();
    },
  );

  it('lets SOC operators set an auditable priority override and keeps exact retries idempotent',
    async () => {
      await insertTourist();
      await insertSocUsers();

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000007',
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      publishIncidentPriorityChanged
        .mockClear();

      const overridden =
        await updatePriorityOverride(
          operatorToken,
          incidentId,
          {
            priority: 'CRITICAL',
            reason:
              'Operator observed immediate life-safety escalation.',
          },
        ).expect(200);

      expect(overridden.body)
        .toMatchObject({
          changed: true,
          incident: {
            id: incidentId,
            priority: {
              computedPriority:
                'UNKNOWN',
              effectivePriority:
                'CRITICAL',
              override: {
                priority:
                  'CRITICAL',
                reason:
                  'Operator observed immediate life-safety escalation.',
                overriddenByUserId:
                  operatorUserId,
                overriddenAt:
                  expect.any(String),
              },
            },
          },
        });

      const repeated =
        await updatePriorityOverride(
          operatorToken,
          incidentId,
          {
            priority: 'CRITICAL',
            reason:
              'Operator observed immediate life-safety escalation.',
          },
        ).expect(200);

      expect(repeated.body.changed)
        .toBe(false);

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(2);

      expect(events[1]).toMatchObject({
        eventType: 'OVERRIDE_SET',
        trigger:
          'OPERATOR_OVERRIDE',
        actorUserId:
          operatorUserId,
        computedPriority:
          'UNKNOWN',
        effectivePriority:
          'CRITICAL',
        overridePriority:
          'CRITICAL',
        actionReason:
          'Operator observed immediate life-safety escalation.',
        rulesetVersion:
          'STAGE11_V1',
      });

      const auditRows =
        await dataSource.query<
          Array<{
            action: string;
            actorUserId: string;
          }>
        >(
          `
            SELECT
              action,
              actor_user_id
                AS "actorUserId"
            FROM audit_logs
            WHERE resource_id = $1
              AND action =
                'INCIDENT_PRIORITY_OVERRIDE_SET'
          `,
          [incidentId],
        );

      expect(auditRows).toEqual([
        {
          action:
            'INCIDENT_PRIORITY_OVERRIDE_SET',
          actorUserId:
            operatorUserId,
        },
      ]);

      expect(
        publishIncidentPriorityChanged,
      ).toHaveBeenCalledTimes(1);
    },
  );

  it('lets a SOC supervisor clear an override and restores the computed priority',
    async () => {
      await insertTourist();
      await insertSocUsers();
      await insertCoverageRegion();

      await insertRiskZone(
        highZoneId,
        'Stage 11 High Zone',
        RiskZoneSeverity.HIGH,
      );

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000008',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      await updatePriorityOverride(
        operatorToken,
        incidentId,
        {
          priority: 'CRITICAL',
          reason:
            'Escalated while validating incoming field report.',
        },
      ).expect(200);

      const cleared =
        await updatePriorityOverride(
          supervisorToken,
          incidentId,
          {
            priority: null,
            reason:
              'Field report reviewed; restore deterministic priority.',
          },
        ).expect(200);

      expect(cleared.body)
        .toMatchObject({
          changed: true,
          incident: {
            id: incidentId,
            priority: {
              computedPriority:
                'HIGH',
              effectivePriority:
                'HIGH',
              override: null,
            },
          },
        });

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot)
        .toMatchObject({
          computedPriority:
            'HIGH',
          effectivePriority:
            'HIGH',
          priorityOverridePriority:
            null,
        });

      const detail =
        await getSocIncident(
          supervisorToken,
          incidentId,
        ).expect(200);

      expect(
        detail.body.priorityHistory,
      ).toHaveLength(3);

      expect(
        detail.body.priorityHistory.map(
          (event: {
            eventType: string;
          }) => event.eventType,
        ),
      ).toEqual([
        'EVALUATED',
        'OVERRIDE_SET',
        'OVERRIDE_CLEARED',
      ]);

      expect(
        detail.body.priorityHistory[2],
      ).toMatchObject({
        eventType:
          'OVERRIDE_CLEARED',
        trigger:
          'OVERRIDE_CLEARED',
        actorUserId:
          supervisorUserId,
        computedPriority:
          'HIGH',
        effectivePriority:
          'HIGH',
        overridePriority:
          null,
        actionReason:
          'Field report reviewed; restore deterministic priority.',
      });

      const auditRows =
        await dataSource.query<
          Array<{
            action: string;
          }>
        >(
          `
            SELECT action
            FROM audit_logs
            WHERE resource_id = $1
              AND action IN (
                'INCIDENT_PRIORITY_OVERRIDE_SET',
                'INCIDENT_PRIORITY_OVERRIDE_CLEARED'
              )
            ORDER BY created_at ASC, id ASC
          `,
          [incidentId],
        );

      expect(
        auditRows.map(
          (row) => row.action,
        ),
      ).toEqual([
        'INCIDENT_PRIORITY_OVERRIDE_SET',
        'INCIDENT_PRIORITY_OVERRIDE_CLEARED',
      ]);
    },
  );

  it('allows an operator override even when automatic evaluation previously failed',
    async () => {
      await insertTourist();
      await insertSocUsers();

      jest.spyOn(
        geographyService,
        'evaluatePoint',
      ).mockRejectedValueOnce(
        new Error(
          'Simulated evaluation failure before override.',
        ),
      );

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000009',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      const overridden =
        await updatePriorityOverride(
          operatorToken,
          incidentId,
          {
            priority: 'HIGH',
            reason:
              'Manual operational review while automatic evaluation is unavailable.',
          },
        ).expect(200);

      expect(overridden.body)
        .toMatchObject({
          changed: true,
          incident: {
            priority: {
              computedPriority:
                'UNKNOWN',
              effectivePriority:
                'HIGH',
              rulesetVersion:
                null,
              evaluatedAt:
                null,
              override: {
                priority: 'HIGH',
                overriddenByUserId:
                  operatorUserId,
              },
            },
          },
        });

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(1);

      expect(events[0])
        .toMatchObject({
          eventType: 'OVERRIDE_SET',
          trigger:
            'OPERATOR_OVERRIDE',
          actorUserId:
            operatorUserId,
          computedPriority:
            'UNKNOWN',
          effectivePriority:
            'HIGH',
          rulesetVersion: null,
          overridePriority:
            'HIGH',
        });
    },
  );

  it('rejects invalid overrides and does not allow Tourist accounts to override priority',
    async () => {
      await insertTourist();
      await insertSocUsers();

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000010',
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      await updatePriorityOverride(
        operatorToken,
        incidentId,
        {
          priority:
            'NOT_A_PRIORITY',
          reason:
            'Invalid priority test.',
        },
      ).expect(400);

      await updatePriorityOverride(
        operatorToken,
        incidentId,
        {
          priority: 'HIGH',
          reason: '   ',
        },
      ).expect(400);

      await updatePriorityOverride(
        touristToken,
        incidentId,
        {
          priority: 'HIGH',
          reason:
            'Tourist must not override operational priority.',
        },
      ).expect(403);

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(1);

      expect(events[0].eventType)
        .toBe('EVALUATED');
    },
  );

  it('dynamically reprioritizes an open incident when its containing risk zone changes',
    async () => {
      await insertTourist();
      await insertSocUsers();
      await insertCoverageRegion();

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000011',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      const initial =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(initial).toMatchObject({
        computedPriority:
          'STANDARD',
        effectivePriority:
          'STANDARD',
      });

      publishIncidentPriorityChanged
        .mockClear();

      const zone =
        await createManagedRiskZone(
          'HIGH',
        ).expect(201);

      const afterCreate =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(afterCreate).toMatchObject({
        computedPriority: 'HIGH',
        effectivePriority: 'HIGH',
      });

      expect(
        afterCreate.priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'INSIDE_HIGH_RISK_ZONE',
          riskZoneId:
            zone.body.id,
          riskZoneSeverity:
            'HIGH',
        }),
      ]);

      await updateManagedRiskZone(
        zone.body.id,
        {
          severity: 'EXTREME',
        },
      ).expect(200);

      const afterSeverityChange =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(
        afterSeverityChange,
      ).toMatchObject({
        computedPriority:
          'CRITICAL',
        effectivePriority:
          'CRITICAL',
      });

      expect(
        afterSeverityChange
          .priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'INSIDE_EXTREME_RISK_ZONE',
          riskZoneId:
            zone.body.id,
          riskZoneSeverity:
            'EXTREME',
        }),
      ]);

      await setManagedRiskZoneActive(
        zone.body.id,
        false,
      ).expect(200);

      const afterDeactivation =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(
        afterDeactivation,
      ).toMatchObject({
        computedPriority:
          'STANDARD',
        effectivePriority:
          'STANDARD',
      });

      expect(
        afterDeactivation
          .priorityReasons,
      ).toEqual([
        expect.objectContaining({
          code:
            'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
        }),
      ]);

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(
        events.map(
          (event) => ({
            trigger:
              event.trigger,
            computedPriority:
              event.computedPriority,
            effectivePriority:
              event.effectivePriority,
          }),
        ),
      ).toEqual([
        {
          trigger:
            'SOS_CREATED',
          computedPriority:
            'STANDARD',
          effectivePriority:
            'STANDARD',
        },
        {
          trigger:
            'RISK_ZONE_CHANGED',
          computedPriority:
            'HIGH',
          effectivePriority:
            'HIGH',
        },
        {
          trigger:
            'RISK_ZONE_CHANGED',
          computedPriority:
            'CRITICAL',
          effectivePriority:
            'CRITICAL',
        },
        {
          trigger:
            'RISK_ZONE_CHANGED',
          computedPriority:
            'STANDARD',
          effectivePriority:
            'STANDARD',
        },
      ]);

      expect(
        publishIncidentPriorityChanged,
      ).toHaveBeenCalledTimes(3);
    },
  );

  it('does not create priority history or realtime noise when a risk-zone change does not alter the decision',
    async () => {
      await insertTourist();
      await insertSocUsers();
      await insertCoverageRegion();

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000012',
          submittedLocation(
            27.340,
            88.630,
          ),
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      const before =
        await getPriorityEvents(
          incidentId,
        );

      expect(before).toHaveLength(1);
      expect(
        before[0].computedPriority,
      ).toBe('STANDARD');

      publishIncidentPriorityChanged
        .mockClear();

      await createManagedRiskZone(
        'EXTREME',
      ).expect(201);

      const after =
        await getPriorityEvents(
          incidentId,
        );

      expect(after).toHaveLength(1);

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot).toMatchObject({
        computedPriority:
          'STANDARD',
        effectivePriority:
          'STANDARD',
      });

      expect(
        publishIncidentPriorityChanged,
      ).not.toHaveBeenCalled();
    },
  );

  it('keeps a committed risk-zone mutation when incident reprioritization fails',
    async () => {
      await insertTourist();
      await insertSocUsers();
      await insertCoverageRegion();

      const created =
        await submitSos(
          '93000000-0000-4000-8000-000000000013',
          submittedLocation(
            27.325,
            88.615,
          ),
        ).expect(200);

      const incidentId =
        created.body.incident.id as string;

      jest.spyOn(
        geographyService,
        'evaluatePoint',
      ).mockRejectedValueOnce(
        new Error(
          'Simulated dynamic reprioritization failure.',
        ),
      );

      const zone =
        await createManagedRiskZone(
          'HIGH',
        ).expect(201);

      const zoneRows =
        await dataSource.query<
          Array<{
            id: string;
            severity: string;
            isActive: boolean;
          }>
        >(
          `
            SELECT
              id,
              severity,
              is_active
                AS "isActive"
            FROM risk_zones
            WHERE id = $1
          `,
          [zone.body.id],
        );

      expect(zoneRows).toEqual([
        {
          id: zone.body.id,
          severity: 'HIGH',
          isActive: true,
        },
      ]);

      const snapshot =
        await getPrioritySnapshot(
          incidentId,
        );

      expect(snapshot).toMatchObject({
        computedPriority:
          'STANDARD',
        effectivePriority:
          'STANDARD',
      });

      const events =
        await getPriorityEvents(
          incidentId,
        );

      expect(events).toHaveLength(1);

      expect(events[0]).toMatchObject({
        trigger: 'SOS_CREATED',
        computedPriority:
          'STANDARD',
      });
    },
  );

  it('adds an informational repeated-SOS review signal without changing deterministic priority',
    async () => {
      await insertTourist();

      const first =
        await submitSos(
          '93000000-0000-4000-8000-000000000014',
        ).expect(200);

      const second =
        await submitSos(
          '93000000-0000-4000-8000-000000000015',
        ).expect(200);

      const thirdRequestId =
        '93000000-0000-4000-8000-000000000016';

      const third =
        await submitSos(
          thirdRequestId,
        ).expect(200);

      const firstSnapshot =
        await getPrioritySnapshot(
          first.body.incident.id,
        );

      const secondSnapshot =
        await getPrioritySnapshot(
          second.body.incident.id,
        );

      const thirdSnapshot =
        await getPrioritySnapshot(
          third.body.incident.id,
        );

      expect(
        firstSnapshot.prioritySignals,
      ).toEqual([]);

      expect(
        secondSnapshot.prioritySignals,
      ).toEqual([]);

      expect(thirdSnapshot)
        .toMatchObject({
          computedPriority:
            'UNKNOWN',
          effectivePriority:
            'UNKNOWN',
        });

      expect(
        thirdSnapshot.prioritySignals,
      ).toEqual([
        expect.objectContaining({
          code:
            'REPEATED_SOS_BURST',
          observedIncidentCount: 3,
          threshold: 3,
          windowMinutes: 10,
          observedAt:
            expect.any(String),
        }),
      ]);

      expect(
        thirdSnapshot
          .prioritySignals[0]
          .message,
      ).toEqual(
        expect.stringContaining(
          'does not reduce or suppress incident priority',
        ),
      );

      const thirdEventsBeforeRetry =
        await getPriorityEvents(
          third.body.incident.id,
        );

      expect(
        thirdEventsBeforeRetry,
      ).toHaveLength(1);

      expect(
        thirdEventsBeforeRetry[0]
          .signals,
      ).toEqual(
        thirdSnapshot.prioritySignals,
      );

      const retry =
        await submitSos(
          thirdRequestId,
        ).expect(200);

      expect(retry.body.created)
        .toBe(false);

      expect(
        retry.body.incident.id,
      ).toBe(
        third.body.incident.id,
      );

      const incidentCountRows =
        await dataSource.query<
          Array<{
            count: string;
          }>
        >(
          `
            SELECT
              count(*)::text
                AS count
            FROM incidents
            WHERE tourist_user_id = $1
          `,
          [touristUserId],
        );

      expect(
        incidentCountRows[0].count,
      ).toBe('3');

      const thirdEventsAfterRetry =
        await getPriorityEvents(
          third.body.incident.id,
        );

      expect(
        thirdEventsAfterRetry,
      ).toHaveLength(1);

      expect(
        thirdEventsAfterRetry[0]
          .signals,
      ).toEqual(
        thirdSnapshot.prioritySignals,
      );
    },
  );
});
