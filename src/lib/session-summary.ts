import {
  calculateSessionFinances, DEFAULT_GUEST_FEMALE_SURCHARGE, DEFAULT_GUEST_SURCHARGE, DEFAULT_MALE_SURCHARGE, prepaidFor, priceFor,
} from './calculations';
import { onBehalfSection } from './on-behalf';
import { isManager, type Actor } from './policy';
import type { Payment, Session, SessionParticipant } from './types';

export type GroupStatus = 'UNPAID' | 'PARTIAL' | 'PAID';

export function payerKey(participant: SessionParticipant): string {
  return participant.paidByParticipantId || participant.id;
}

export function buildSessionSummary(session: Session, payments: Payment[], actor: Actor) {
  const isPreview = !session.isSettled;
  const calculation = calculateSessionFinances(session);
  const isCancelled = session.status === 'CANCELLED';
  const participants = isPreview && !isCancelled ? calculation.participants : session.participants;
  const byId = new Map(participants.map((item) => [item.id, item]));
  const receivables = new Map(
    payments
      .filter((payment) => !isPreview && payment.direction === 'RECEIVABLE'
        && payment.status !== 'CANCELLED' && payment.participantId
        && payment.settlementId === session.currentSettlementId)
      .map((payment) => [payment.participantId!, payment])
  );

  const rows = participants.map((participant) => {
    const payment = receivables.get(participant.id);
    const extras = (participant.drinkFeeShare || 0) + (participant.otherFeeShare || 0);
    const attending = !isCancelled && participant.attendanceStatus === 'ATTENDING';
    const inUse = calculation.pricingInUse;
    const price = !attending ? 0
      : inUse ? priceFor(inUse, participant) ?? 0
      : participant.totalCost - extras;
    const prepaid = inUse && !participant.isGuest && participant.attendanceStatus !== 'ABSENT_VALID'
      ? prepaidFor(session, participant)
      : 0;
    const deduction = attending ? Math.min(price, prepaid) : 0;
    return {
      key: payerKey(participant),
      participantId: participant.id,
      userId: participant.userId,
      userName: participant.userName,
      isGuest: participant.isGuest,
      gender: participant.gender ?? null,
      attendanceStatus: participant.attendanceStatus,
      price,
      prepaid,
      deduction,
      isPriced: !(isPreview && attending && inUse && !participant.gender),
      extras,
      amount: participant.totalCost,
      advancedAmount: participant.totalAdvanced || 0,
      paidAmount: Math.max(0, participant.totalPaid || 0),
      outstandingAmount: Math.max(0, participant.netSettlement || 0),
      refundDueAmount: Math.max(0, -(participant.netSettlement || 0)),
      paymentId: payment?.id ?? null,
      paymentVersion: payment ? payment.version || 0 : null,
    };
  }).filter((row) => row.attendanceStatus === 'ATTENDING'
    || row.amount > 0 || row.paidAmount > 0 || row.outstandingAmount > 0 || row.refundDueAmount > 0);

  const groups = [...new Set(rows.map((row) => row.key))].map((key) => {
    const members = rows.filter((row) => row.key === key);
    const sum = (field: 'amount' | 'paidAmount' | 'outstandingAmount' | 'refundDueAmount') =>
      members.reduce((total, row) => total + row[field], 0);
    const outstandingAmount = sum('outstandingAmount');
    const paidAmount = sum('paidAmount');
    const settled = outstandingAmount === 0 && members.every((row) => row.isPriced);
    const status: GroupStatus = settled ? 'PAID' : paidAmount > 0 ? 'PARTIAL' : 'UNPAID';
    const payer = byId.get(key);
    return {
      payerParticipantId: key,
      payerUserId: payer?.userId ?? null,
      payerName: payer?.userName ?? members[0].userName,
      members: members.map((row) => ({ ...row, key: undefined })),
      total: sum('amount'),
      paidAmount,
      outstandingAmount,
      refundDueAmount: sum('refundDueAmount'),
      status,
      payments: members
        .filter((row) => row.paymentId)
        .map((row) => ({ paymentId: row.paymentId!, version: row.paymentVersion! })),
    };
  });

  const missingGender = isPreview && !isCancelled
    ? participants
      .filter((item) => item.attendanceStatus === 'ATTENDING' && !item.gender)
      .map((item) => ({ participantId: item.id, userName: item.userName }))
    : [];
  const charged = participants.reduce(
    (sum, item) => sum + (item.totalCost || 0) + (item.isGuest ? 0 : item.courtFeeShare || 0), 0
  );
  const cost = isPreview ? calculation.totalExpense : session.totalExpense;
  const paid = groups.filter((group) => group.status === 'PAID');
  const unpaid = groups.filter((group) => group.status !== 'PAID');
  const own = (userId: string | null | undefined) => userId === actor.id;
  const visible = isManager(actor) ? groups : groups.filter(
    (group) => own(group.payerUserId) || group.members.some((member) => own(member.userId))
  );

  return {
    session: {
      id: session.id,
      sessionCode: session.sessionCode,
      sessionDate: session.sessionDate,
      startTime: session.startTime,
      endTime: session.endTime,
      venueName: session.venueName,
      status: session.status,
    },
    isPreview,
    shuttles: {
      items: session.shuttleUsages.map((usage) => ({
        brandName: usage.brandName,
        ballsUsed: usage.ballsUsed,
        pricePerBall: usage.pricePerBall,
        totalCost: usage.totalCost,
      })),
      totalBalls: session.shuttleUsages.reduce((sum, usage) => sum + usage.ballsUsed, 0),
      totalCost: session.shuttleUsages.reduce((sum, usage) => sum + usage.totalCost, 0),
    },
    pricing: calculation.pricingInUse ? {
      computed: calculation.computedPricing,
      inUse: calculation.pricingInUse,
      overridden: calculation.pricingOverridden,
      maleSurcharge: session.maleSurcharge ?? DEFAULT_MALE_SURCHARGE,
      guestSurcharge: session.guestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
      guestFemaleSurcharge: session.guestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE,
      prepaidPerMember: session.prepaidPerMember ?? null,
      code: session.prepaidPerMember === undefined && session.participants.some(
        (item) => !item.isGuest && item.attendanceStatus === 'ATTENDING' && item.prepaidDefault === undefined
      ) ? 'NO_PREPAID_DEFAULT' : null,
    } : null,
    onBehalf: onBehalfSection(session, participants, payments, actor),
    totals: { cost, charged, difference: charged - cost },
    missingGender: missingGender.filter(
      (item) => isManager(actor) || own(byId.get(item.participantId)?.userId)
    ),
    groups: visible,
    counts: {
      paidGroups: paid.length,
      unpaidGroups: unpaid.length,
      paidAmount: groups.reduce((sum, group) => sum + group.paidAmount, 0),
      outstandingAmount: groups.reduce((sum, group) => sum + group.outstandingAmount, 0),
    },
  };
}
