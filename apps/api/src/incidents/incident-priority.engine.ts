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

export const INCIDENT_PRIORITY_RULESET_VERSION =
  'STAGE11_V1';

export type IncidentPriorityReasonCode =
  | 'NO_USABLE_LOCATION'
  | 'OUTSIDE_PLATFORM_COVERAGE'
  | 'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE'
  | 'INSIDE_LOW_RISK_ZONE'
  | 'INSIDE_MODERATE_RISK_ZONE'
  | 'INSIDE_HIGH_RISK_ZONE'
  | 'INSIDE_EXTREME_RISK_ZONE';

export interface IncidentPriorityReason {
  code: IncidentPriorityReasonCode;
  message: string;
  riskZoneId: string | null;
  riskZoneName: string | null;
  riskZoneSeverity: RiskZoneSeverity | null;
}

export interface IncidentPriorityDecision {
  computedPriority: IncidentPriority;
  reasons: IncidentPriorityReason[];
  rulesetVersion: string;
}

const SEVERITY_PRIORITY: Record<
  RiskZoneSeverity,
  IncidentPriority
> = {
  [RiskZoneSeverity.LOW]:
    IncidentPriority.STANDARD,
  [RiskZoneSeverity.MODERATE]:
    IncidentPriority.MEDIUM,
  [RiskZoneSeverity.HIGH]:
    IncidentPriority.HIGH,
  [RiskZoneSeverity.EXTREME]:
    IncidentPriority.CRITICAL,
};

const PRIORITY_RANK: Record<
  IncidentPriority,
  number
> = {
  [IncidentPriority.UNKNOWN]: 0,
  [IncidentPriority.STANDARD]: 1,
  [IncidentPriority.MEDIUM]: 2,
  [IncidentPriority.HIGH]: 3,
  [IncidentPriority.CRITICAL]: 4,
};

const SEVERITY_REASON_CODE: Record<
  RiskZoneSeverity,
  IncidentPriorityReasonCode
> = {
  [RiskZoneSeverity.LOW]:
    'INSIDE_LOW_RISK_ZONE',
  [RiskZoneSeverity.MODERATE]:
    'INSIDE_MODERATE_RISK_ZONE',
  [RiskZoneSeverity.HIGH]:
    'INSIDE_HIGH_RISK_ZONE',
  [RiskZoneSeverity.EXTREME]:
    'INSIDE_EXTREME_RISK_ZONE',
};

function riskZoneReason(
  zone: RiskZoneEvaluation,
): IncidentPriorityReason {
  return {
    code:
      SEVERITY_REASON_CODE[zone.severity],
    message:
      `Incident location is inside the active ${zone.severity.toLowerCase()} risk zone "${zone.name}".`,
    riskZoneId: zone.id,
    riskZoneName: zone.name,
    riskZoneSeverity: zone.severity,
  };
}

function compareContainingZones(
  left: RiskZoneEvaluation,
  right: RiskZoneEvaluation,
): number {
  const priorityDifference =
    PRIORITY_RANK[
      SEVERITY_PRIORITY[right.severity]
    ] -
    PRIORITY_RANK[
      SEVERITY_PRIORITY[left.severity]
    ];

  if (priorityDifference !== 0) {
    return priorityDifference;
  }

  const nameDifference =
    left.name.localeCompare(right.name);

  if (nameDifference !== 0) {
    return nameDifference;
  }

  return left.id.localeCompare(right.id);
}

export function evaluateIncidentPriority(
  geography:
    | PointGeographyEvaluation
    | null,
): IncidentPriorityDecision {
  if (!geography) {
    return {
      computedPriority:
        IncidentPriority.UNKNOWN,
      reasons: [
        {
          code: 'NO_USABLE_LOCATION',
          message:
            'Incident priority cannot be geographically evaluated because no usable incident location is available.',
          riskZoneId: null,
          riskZoneName: null,
          riskZoneSeverity: null,
        },
      ],
      rulesetVersion:
        INCIDENT_PRIORITY_RULESET_VERSION,
    };
  }

  if (!geography.coverage.available) {
    return {
      computedPriority:
        IncidentPriority.UNKNOWN,
      reasons: [
        {
          code:
            'OUTSIDE_PLATFORM_COVERAGE',
          message:
            'Incident location is outside confirmed platform coverage, so geographic priority remains unknown.',
          riskZoneId: null,
          riskZoneName: null,
          riskZoneSeverity: null,
        },
      ],
      rulesetVersion:
        INCIDENT_PRIORITY_RULESET_VERSION,
    };
  }

  const containingZones =
    geography.nearbyZones
      .filter(
        (zone) =>
          zone.inside &&
          zone.isValid,
      )
      .sort(compareContainingZones);

  if (containingZones.length === 0) {
    return {
      computedPriority:
        IncidentPriority.STANDARD,
      reasons: [
        {
          code:
            'SUPPORTED_COVERAGE_NO_CONTAINING_ACTIVE_RISK_ZONE',
          message:
            'Incident location is within confirmed platform coverage and is not inside a currently valid mapped risk zone.',
          riskZoneId: null,
          riskZoneName: null,
          riskZoneSeverity: null,
        },
      ],
      rulesetVersion:
        INCIDENT_PRIORITY_RULESET_VERSION,
    };
  }

  const computedPriority =
    containingZones.reduce(
      (highest, zone) => {
        const candidate =
          SEVERITY_PRIORITY[
            zone.severity
          ];

        return PRIORITY_RANK[candidate] >
          PRIORITY_RANK[highest]
          ? candidate
          : highest;
      },
      IncidentPriority.STANDARD,
    );

  return {
    computedPriority,
    reasons:
      containingZones.map(
        riskZoneReason,
      ),
    rulesetVersion:
      INCIDENT_PRIORITY_RULESET_VERSION,
  };
}
