import {
  RiskZoneSeverity,
} from '../geography/geography.enums';
import type {
  PointGeographyEvaluation,
  RiskZoneEvaluation,
} from '../geography/geography.types';
import {
  IncidentPriority,
} from './incident.enums';
import {
  evaluateIncidentPriority,
  INCIDENT_PRIORITY_RULESET_VERSION,
} from './incident-priority.engine';

function zone(
  overrides: Partial<RiskZoneEvaluation> & {
    id: string;
    name: string;
    severity: RiskZoneSeverity;
  },
): RiskZoneEvaluation {
  return {
    id: overrides.id,
    coverageRegionId:
      overrides.coverageRegionId ??
      '11111111-1111-4111-8111-111111111111',
    name: overrides.name,
    description:
      overrides.description ?? null,
    category:
      overrides.category ?? 'OTHER',
    severity: overrides.severity,
    inside: overrides.inside ?? true,
    distanceToBoundaryM:
      overrides.distanceToBoundaryM ?? 0,
    warningDistanceM:
      overrides.warningDistanceM ?? null,
    advisoryText:
      overrides.advisoryText ?? null,
    source: overrides.source ?? null,
    sourceReference:
      overrides.sourceReference ?? null,
    isSynthetic:
      overrides.isSynthetic ?? true,
    validFrom:
      overrides.validFrom ?? null,
    validUntil:
      overrides.validUntil ?? null,
    isValid: overrides.isValid ?? true,
  };
}

function geography(
  nearbyZones: RiskZoneEvaluation[] = [],
): PointGeographyEvaluation {
  return {
    point: {
      latitude: 27,
      longitude: 88,
    },
    evaluatedAt:
      '2026-09-14T00:00:00.000Z',
    coverage: {
      available: true,
      regions: [
        {
          id:
            '22222222-2222-4222-8222-222222222222',
          name: 'Synthetic coverage',
          state: null,
          district: null,
          coverageType: 'DEMO',
        },
      ],
    },
    nearbyZones,
  };
}

describe('evaluateIncidentPriority', () => {
  it('returns UNKNOWN when no usable location evaluation exists', () => {
    const decision =
      evaluateIncidentPriority(null);

    expect(decision).toEqual({
      computedPriority:
        IncidentPriority.UNKNOWN,
      reasons: [
        expect.objectContaining({
          code: 'NO_USABLE_LOCATION',
          riskZoneId: null,
        }),
      ],
      rulesetVersion:
        INCIDENT_PRIORITY_RULESET_VERSION,
    });
  });

  it('returns UNKNOWN outside confirmed platform coverage', () => {
    const evaluation = geography();
    evaluation.coverage = {
      available: false,
      regions: [],
    };

    const decision =
      evaluateIncidentPriority(
        evaluation,
      );

    expect(decision.computedPriority)
      .toBe(IncidentPriority.UNKNOWN);
    expect(decision.reasons[0]?.code)
      .toBe(
        'OUTSIDE_PLATFORM_COVERAGE',
      );
  });

  it('returns STANDARD in supported coverage with no containing valid mapped risk zone', () => {
    const decision =
      evaluateIncidentPriority(
        geography(),
      );

    expect(decision.computedPriority)
      .toBe(IncidentPriority.STANDARD);
    expect(decision.reasons[0]?.code)
      .toBe(
        'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
      );
  });

  it.each([
    [
      RiskZoneSeverity.LOW,
      IncidentPriority.STANDARD,
      'INSIDE_LOW_RISK_ZONE',
    ],
    [
      RiskZoneSeverity.MODERATE,
      IncidentPriority.MEDIUM,
      'INSIDE_MODERATE_RISK_ZONE',
    ],
    [
      RiskZoneSeverity.HIGH,
      IncidentPriority.HIGH,
      'INSIDE_HIGH_RISK_ZONE',
    ],
    [
      RiskZoneSeverity.EXTREME,
      IncidentPriority.CRITICAL,
      'INSIDE_EXTREME_RISK_ZONE',
    ],
  ] as const)(
    'maps containing %s risk zones to %s',
    (
      severity,
      expectedPriority,
      expectedReason,
    ) => {
      const decision =
        evaluateIncidentPriority(
          geography([
            zone({
              id:
                '33333333-3333-4333-8333-333333333333',
              name: `${severity} zone`,
              severity,
            }),
          ]),
        );

      expect(
        decision.computedPriority,
      ).toBe(expectedPriority);
      expect(
        decision.reasons[0]?.code,
      ).toBe(expectedReason);
    },
  );

  it('uses the highest valid containing zone while retaining all contributing reasons', () => {
    const decision =
      evaluateIncidentPriority(
        geography([
          zone({
            id:
              '44444444-4444-4444-8444-444444444444',
            name: 'Low zone',
            severity:
              RiskZoneSeverity.LOW,
          }),
          zone({
            id:
              '55555555-5555-4555-8555-555555555555',
            name: 'Extreme zone',
            severity:
              RiskZoneSeverity.EXTREME,
          }),
          zone({
            id:
              '66666666-6666-4666-8666-666666666666',
            name: 'High zone',
            severity:
              RiskZoneSeverity.HIGH,
          }),
        ]),
      );

    expect(decision.computedPriority)
      .toBe(IncidentPriority.CRITICAL);

    expect(
      decision.reasons.map(
        (reason) =>
          reason.riskZoneSeverity,
      ),
    ).toEqual([
      RiskZoneSeverity.EXTREME,
      RiskZoneSeverity.HIGH,
      RiskZoneSeverity.LOW,
    ]);
  });

  it('ignores nearby zones that do not contain the incident location', () => {
    const decision =
      evaluateIncidentPriority(
        geography([
          zone({
            id:
              '77777777-7777-4777-8777-777777777777',
            name: 'Nearby extreme zone',
            severity:
              RiskZoneSeverity.EXTREME,
            inside: false,
          }),
        ]),
      );

    expect(decision.computedPriority)
      .toBe(IncidentPriority.STANDARD);
    expect(decision.reasons[0]?.code)
      .toBe(
        'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
      );
  });

  it('ignores zones that are not valid at evaluation time', () => {
    const decision =
      evaluateIncidentPriority(
        geography([
          zone({
            id:
              '88888888-8888-4888-8888-888888888888',
            name: 'Expired extreme zone',
            severity:
              RiskZoneSeverity.EXTREME,
            isValid: false,
          }),
        ]),
      );

    expect(decision.computedPriority)
      .toBe(IncidentPriority.STANDARD);
    expect(decision.reasons[0]?.code)
      .toBe(
        'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
      );
  });
});
