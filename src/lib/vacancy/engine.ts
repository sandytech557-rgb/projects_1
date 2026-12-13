import { getCoachOrderDistance } from '@/lib/railway/layouts';
import { BerthType, ReportedVacancy, VacancyStatusColor } from '@/lib/railway/types';

const MAX_FRESHNESS_MINUTES = 30;

export interface RankedVacancy extends ReportedVacancy {
  coachDistance: number;
  berthDistance: number;
  preferenceMatch: boolean;
  isFresh: boolean;
  score: number;
}

export interface VacancyDetectionResult {
  overallStatus: VacancyStatusColor;
  statusLabel: string;
  nearestVacancy: RankedVacancy | null;
  rankedVacancies: RankedVacancy[];
  lastCheckedAt: string;
}

export function isVacancyFresh(reportedAt: string, nowMs = Date.now()): boolean {
  const reportedMs = new Date(reportedAt).getTime();
  if (isNaN(reportedMs)) return false;
  return nowMs - reportedMs <= MAX_FRESHNESS_MINUTES * 60 * 1000;
}

export function detectNearestVacancies(params: {
  passengerCoach: string;
  passengerBerth: number;
  isOfficiallyAllotted: boolean;
  vacancies: ReportedVacancy[];
  preferredBerthTypes?: BerthType[];
  sameCoachOnly?: boolean;
  nowMs?: number;
}): VacancyDetectionResult {
  const nowMs = params.nowMs ?? Date.now();
  const lastCheckedAt = new Date(nowMs).toISOString();

  if (params.isOfficiallyAllotted) {
    return {
      overallStatus: 'BLUE',
      statusLabel: 'Berth officially allotted',
      nearestVacancy: null,
      rankedVacancies: [],
      lastCheckedAt,
    };
  }

  const preferredSet = new Set(params.preferredBerthTypes ?? []);

  const ranked: RankedVacancy[] = params.vacancies
    .map((v) => {
      const coachDistance = getCoachOrderDistance(params.passengerCoach, v.coachNumber);
      const berthDistance =
        coachDistance === 0 ? Math.abs(v.berthNumber - params.passengerBerth) : 100 + v.berthNumber;
      const preferenceMatch = preferredSet.has(v.berthType);
      const isFresh = isVacancyFresh(v.reportedAt, nowMs);

      // Downgrade stale GREEN to YELLOW so stale data is never shown as live
      const effectiveColor: VacancyStatusColor =
        v.statusColor === 'GREEN' && !isFresh ? 'YELLOW' : v.statusColor;

      // Lower score = better match
      let score = coachDistance * 1000 + berthDistance * 10;
      if (effectiveColor === 'GREEN') score -= 500;
      if (preferenceMatch) score -= 50;

      return {
        ...v,
        statusColor: effectiveColor,
        coachDistance,
        berthDistance,
        preferenceMatch,
        isFresh,
        score,
      };
    })
    .filter((v) => (params.sameCoachOnly ? v.coachDistance === 0 : true))
    .sort((a, b) => a.score - b.score);

  const greenVacancies = ranked.filter((v) => v.statusColor === 'GREEN');
  const yellowVacancies = ranked.filter((v) => v.statusColor === 'YELLOW');

  if (greenVacancies.length > 0) {
    return {
      overallStatus: 'GREEN',
      statusLabel: 'Officially reported vacant',
      nearestVacancy: greenVacancies[0],
      rankedVacancies: ranked,
      lastCheckedAt,
    };
  }

  if (yellowVacancies.length > 0) {
    return {
      overallStatus: 'YELLOW',
      statusLabel: 'Information pending verification',
      nearestVacancy: yellowVacancies[0],
      rankedVacancies: ranked,
      lastCheckedAt,
    };
  }

  return {
    overallStatus: 'RED',
    statusLabel: 'No vacancy currently reported',
    nearestVacancy: null,
    rankedVacancies: [],
    lastCheckedAt,
  };
}
