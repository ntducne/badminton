import { calculateSessionFinances } from './calculations';
import type { QuarterMember, Session, SessionCourt, SessionParticipant, User } from './types';

export function durationHours(startTime: string, endTime: string): number {
  const minutes = (value: string) => {
    const [hours, mins] = value.split(':').map(Number);
    return hours * 60 + mins;
  };
  return Math.max(0.25, Number(((minutes(endTime) - minutes(startTime)) / 60).toFixed(2)));
}

export function courtNames(courtNumbers: string, numberOfCourts?: number): string[] {
  const names = courtNumbers.split(',').map((name) => name.trim()).filter(Boolean);
  if (numberOfCourts === undefined) return names;
  return Array.from({ length: numberOfCourts }, (_, index) => names[index] ?? `Sân ${index + 1}`);
}

export function buildCourts(
  sessionId: string, names: string[], startTime: string, endTime: string, hourlyRate: number
): SessionCourt[] {
  const hours = durationHours(startTime, endTime);
  return names.map((courtName, index) => ({
    id: `sc-${crypto.randomUUID()}-${index}`,
    sessionId,
    courtName,
    hours,
    hourlyRate,
    totalCost: Math.round(hours * hourlyRate),
  }));
}

export function newParticipant(sessionId: string, patch: Partial<SessionParticipant> & { userName: string }): SessionParticipant {
  return {
    id: `p-${crypto.randomUUID()}`,
    sessionId,
    isGuest: false,
    attendanceStatus: 'ATTENDING',
    courtFeeShare: 0,
    shuttleFeeShare: 0,
    drinkFeeShare: 0,
    otherFeeShare: 0,
    guestSurcharge: 0,
    totalCost: 0,
    totalAdvanced: 0,
    totalPaid: 0,
    debtAmount: 0,
    netSettlement: 0,
    paymentStatus: 'PAID',
    ...patch,
  };
}

export function buildSession(input: {
  quarterId: string;
  venueId: string;
  venueName: string;
  sessionCode: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  targetPlayers: number;
  guestSurcharge: number;
  guestFemaleSurcharge: number;
  hourlyRate: number;
  courtNames: string[];
  members: QuarterMember[];
  genders?: Map<string, User['gender']>;
  maleSurcharge?: number;
  schedulePlanId?: string;
}): Session {
  const id = `session-${crypto.randomUUID()}`;
  const courts = buildCourts(id, input.courtNames, input.startTime, input.endTime, input.hourlyRate);
  const totalCourtFee = courts.reduce((sum, court) => sum + court.totalCost, 0);
  const now = new Date().toISOString();
  return {
    id,
    quarterId: input.quarterId,
    venueId: input.venueId,
    venueName: input.venueName,
    ...(input.schedulePlanId
      ? { schedulePlanId: input.schedulePlanId, scheduleDate: input.sessionDate, scheduleSyncedVersion: 0 }
      : {}),
    sessionCode: input.sessionCode,
    sessionDate: input.sessionDate,
    startTime: input.startTime,
    endTime: input.endTime,
    status: 'OPEN',
    version: 0,
    settlementVersion: 0,
    targetPlayers: input.targetPlayers,
    guestSurcharge: input.guestSurcharge,
    guestFemaleSurcharge: input.guestFemaleSurcharge,
    ...(input.maleSurcharge !== undefined ? { maleSurcharge: input.maleSurcharge } : {}),
    totalCourtFee,
    totalShuttleFee: 0,
    totalDrinkFee: 0,
    totalOtherFee: 0,
    totalExpense: totalCourtFee,
    totalGuestRevenue: 0,
    isSettled: false,
    courts,
    participants: input.members.map((member) => {
      const gender = input.genders?.get(member.userId);
      return newParticipant(id, {
        userId: member.userId, userName: member.userName, userPhone: member.userPhone,
        ...(gender ? { gender } : {}),
      });
    }),
    shuttleUsages: [],
    drinks: [],
    expenses: [],
    advances: [],
    createdAt: now,
    updatedAt: now,
  };
}

export function nextSessionCode(existingCodes: string[]): string {
  const highest = existingCodes.reduce((max, code) => Math.max(max, Number(/^B-(\d+)$/.exec(code)?.[1] || 0)), 0);
  return `B-${Math.max(highest, existingCodes.length) + 1}`;
}

export function withCalculation(session: Session) {
  const calculation = calculateSessionFinances(session);
  const next: Session = {
    ...session,
    participants: calculation.participants,
    totalCourtFee: calculation.totalCourtFee,
    totalShuttleFee: calculation.totalShuttleFee,
    totalDrinkFee: calculation.totalDrinkFee,
    totalOtherFee: calculation.totalOtherFee,
    totalExpense: calculation.totalExpense,
    totalGuestRevenue: calculation.totalGuestRevenue,
  };
  return { session: next, calculation };
}
