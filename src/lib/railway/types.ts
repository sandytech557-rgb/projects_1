export type CoachType = '3A' | '3E' | '2A' | '1A' | 'SL';
export type BerthType = 'LB' | 'MB' | 'UB' | 'SL' | 'SU' | 'CABIN' | 'COUPE';

export type VacancyStatusColor = 'GREEN' | 'YELLOW' | 'RED' | 'BLUE';

export interface PnrDetails {
  pnr: string;
  passengerName: string | null;
  trainNumber: string;
  trainName: string;
  journeyDate: string;
  boardingStation: string;
  destinationStation: string;
  coachNumber: string;
  coachType: CoachType;
  berthNumber: number;
  racNumber: number | null;
  bookingStatus: string;
  currentStatus: string;
  chartStatus: 'Chart Not Prepared' | 'Chart Prepared' | 'Final Chart Prepared';
  isRac: boolean;
  isOfficiallyAllotted: boolean;
  dataSource: 'authorized_api' | 'demo';
  lastUpdatedAt: string;
}

export interface ReportedVacancy {
  coachNumber: string;
  coachType: CoachType;
  berthNumber: number;
  berthType: BerthType;
  statusColor: VacancyStatusColor;
  verificationStatus: 'officially_reported_vacant' | 'pending_verification' | 'officially_allotted';
  source: string;
  reportedAt: string;
  fromStation: string;
  toStation: string;
}

export interface BerthLayoutItem {
  berthNumber: number;
  berthType: BerthType;
  bay: number;
}
