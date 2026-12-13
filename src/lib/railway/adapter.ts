import { PnrDetails, ReportedVacancy } from './types';

export interface IRailwayProvider {
  readonly mode: 'authorized_api' | 'demo';
  getPnrStatus(pnr: string): Promise<PnrDetails>;
  getTrainVacancies(trainNumber: string, journeyDate: string): Promise<ReportedVacancy[]>;
  healthCheck(): Promise<{ ok: boolean; mode: 'authorized_api' | 'demo'; message: string }>;
}

export class RailwayUnavailableError extends Error {
  constructor(
    message = 'Railway vacancy information is temporarily unavailable. Please check again later.'
  ) {
    super(message);
    this.name = 'RailwayUnavailableError';
  }
}

class AuthorizedRailwayProvider implements IRailwayProvider {
  readonly mode = 'authorized_api' as const;
  private baseUrl: string;
  private apiKey: string;
  private timeoutMs: number;

  constructor(baseUrl: string, apiKey: string, timeoutMs = 8000) {
    this.baseUrl = baseUrl.replace(/\/$/, '');
    this.apiKey = apiKey;
    this.timeoutMs = timeoutMs;
  }

  private async fetchAuthorized<T>(endpoint: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);
    try {
      const res = await fetch(`${this.baseUrl}${endpoint}`, {
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
        },
        signal: controller.signal,
      });
      if (!res.ok) {
        throw new RailwayUnavailableError();
      }
      return (await res.json()) as T;
    } catch {
      throw new RailwayUnavailableError();
    } finally {
      clearTimeout(timer);
    }
  }

  async getPnrStatus(pnr: string): Promise<PnrDetails> {
    const data = await this.fetchAuthorized<PnrDetails>(`/pnr/${encodeURIComponent(pnr)}`);
    return { ...data, dataSource: 'authorized_api' };
  }

  async getTrainVacancies(trainNumber: string, journeyDate: string): Promise<ReportedVacancy[]> {
    return this.fetchAuthorized<ReportedVacancy[]>(
      `/vacancies?train=${encodeURIComponent(trainNumber)}&date=${encodeURIComponent(journeyDate)}`
    );
  }

  async healthCheck() {
    try {
      await this.fetchAuthorized('/health');
      return { ok: true, mode: this.mode, message: 'Authorized Railway API connected' };
    } catch {
      return {
        ok: false,
        mode: this.mode,
        message: 'Railway vacancy information is temporarily unavailable.',
      };
    }
  }
}

class DemoRailwayProvider implements IRailwayProvider {
  readonly mode = 'demo' as const;

  async getPnrStatus(pnr: string): Promise<PnrDetails> {
    const now = new Date().toISOString();
    const today = new Date().toISOString().slice(0, 10);

    // Deterministic demo scenarios based on last digit
    const lastDigit = parseInt(pnr.slice(-1), 10);
    if (lastDigit === 0) {
      return {
        pnr,
        passengerName: 'Aarav Sharma (Demo)',
        trainNumber: '12952',
        trainName: 'Mumbai Rajdhani Express',
        journeyDate: today,
        boardingStation: 'NDLS',
        destinationStation: 'MMCT',
        coachNumber: 'B4',
        coachType: '3A',
        berthNumber: 15,
        racNumber: null,
        bookingStatus: 'RAC 14 / B4',
        currentStatus: 'CNF / B4 / 15',
        chartStatus: 'Final Chart Prepared',
        isRac: false,
        isOfficiallyAllotted: true,
        dataSource: 'demo',
        lastUpdatedAt: now,
      };
    }

    return {
      pnr,
      passengerName: 'Priya Nair (Demo)',
      trainNumber: '12302',
      trainName: 'Howrah Rajdhani Express',
      journeyDate: today,
      boardingStation: 'NDLS',
      destinationStation: 'HWH',
      coachNumber: 'B4',
      coachType: '3A',
      berthNumber: 23,
      racNumber: 12,
      bookingStatus: 'RAC 18',
      currentStatus: 'RAC 12 / B4 / 23 (SL)',
      chartStatus: 'Chart Prepared',
      isRac: true,
      isOfficiallyAllotted: false,
      dataSource: 'demo',
      lastUpdatedAt: now,
    };
  }

  async getTrainVacancies(trainNumber: string, _journeyDate: string): Promise<ReportedVacancy[]> {
    const now = new Date().toISOString();
    return [
      {
        coachNumber: 'B4',
        coachType: '3A',
        berthNumber: 21,
        berthType: 'UB',
        statusColor: 'GREEN',
        verificationStatus: 'officially_reported_vacant',
        source: `Official TTE/Chart Vacancy Feed (Demo - Train ${trainNumber})`,
        reportedAt: now,
        fromStation: 'CNB',
        toStation: 'HWH',
      },
      {
        coachNumber: 'B4',
        coachType: '3A',
        berthNumber: 34,
        berthType: 'LB',
        statusColor: 'YELLOW',
        verificationStatus: 'pending_verification',
        source: `Pending Chart Sync (Demo - Train ${trainNumber})`,
        reportedAt: now,
        fromStation: 'PRYJ',
        toStation: 'HWH',
      },
      {
        coachNumber: 'B5',
        coachType: '3A',
        berthNumber: 12,
        berthType: 'LB',
        statusColor: 'GREEN',
        verificationStatus: 'officially_reported_vacant',
        source: `Official TTE/Chart Vacancy Feed (Demo - Train ${trainNumber})`,
        reportedAt: now,
        fromStation: 'CNB',
        toStation: 'DDU',
      },
    ];
  }

  async healthCheck() {
    return {
      ok: true,
      mode: this.mode,
      message: 'Demo Mode active (Configure RAILWAY_API_BASE_URL & RAILWAY_API_KEY for live data)',
    };
  }
}

export function getRailwayProvider(): IRailwayProvider {
  const baseUrl = process.env.RAILWAY_API_BASE_URL;
  const apiKey = process.env.RAILWAY_API_KEY;
  if (baseUrl && apiKey) {
    const timeout = parseInt(process.env.RAILWAY_API_TIMEOUT_MS || '8000', 10);
    return new AuthorizedRailwayProvider(baseUrl, apiKey, timeout);
  }
  return new DemoRailwayProvider();
}
