import { BerthLayoutItem, BerthType, CoachType } from './types';

function generateStandard72Layout(): BerthLayoutItem[] {
  // Standard LHB/ICF 3A & SL: 9 bays of 8 berths = 72 berths
  const pattern: BerthType[] = ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'];
  const items: BerthLayoutItem[] = [];
  for (let i = 1; i <= 72; i++) {
    items.push({
      berthNumber: i,
      berthType: pattern[(i - 1) % 8],
      bay: Math.ceil(i / 8),
    });
  }
  return items;
}

function generate3E83Layout(): BerthLayoutItem[] {
  // 3AC Economy (3E): 83 berths
  const pattern: BerthType[] = ['LB', 'MB', 'UB', 'LB', 'MB', 'UB', 'SL', 'SU'];
  const items: BerthLayoutItem[] = [];
  for (let i = 1; i <= 83; i++) {
    items.push({
      berthNumber: i,
      berthType: pattern[(i - 1) % 8],
      bay: Math.ceil(i / 8),
    });
  }
  return items;
}

function generate2A46Layout(): BerthLayoutItem[] {
  // 2AC: 46 berths (6 per bay: LB, UB, LB, UB, SL, SU; last bay partial)
  const pattern: BerthType[] = ['LB', 'UB', 'LB', 'UB', 'SL', 'SU'];
  const items: BerthLayoutItem[] = [];
  for (let i = 1; i <= 46; i++) {
    items.push({
      berthNumber: i,
      berthType: pattern[(i - 1) % 6],
      bay: Math.ceil(i / 6),
    });
  }
  return items;
}

function generate1A24Layout(): BerthLayoutItem[] {
  // 1AC: 24 berths (LB, UB in cabins/coupes)
  const items: BerthLayoutItem[] = [];
  for (let i = 1; i <= 24; i++) {
    items.push({
      berthNumber: i,
      berthType: i % 2 === 1 ? 'LB' : 'UB',
      bay: Math.ceil(i / 4),
    });
  }
  return items;
}

export function getCoachLayout(coachType: CoachType): BerthLayoutItem[] {
  switch (coachType) {
    case '3A':
    case 'SL':
      return generateStandard72Layout();
    case '3E':
      return generate3E83Layout();
    case '2A':
      return generate2A46Layout();
    case '1A':
      return generate1A24Layout();
    default:
      return generateStandard72Layout();
  }
}

export function getCoachOrderDistance(coachA: string, coachB: string): number {
  if (coachA === coachB) return 0;
  const numA = parseInt(coachA.replace(/\D/g, ''), 10);
  const numB = parseInt(coachB.replace(/\D/g, ''), 10);
  const prefixA = coachA.replace(/\d/g, '');
  const prefixB = coachB.replace(/\d/g, '');
  if (prefixA === prefixB && !isNaN(numA) && !isNaN(numB)) {
    return Math.abs(numA - numB);
  }
  return 10; // Different coach class/prefix
}
