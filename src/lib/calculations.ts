import { Session, SessionParticipant, SessionPricing } from './types';

export const DEFAULT_MALE_SURCHARGE = 10_000;
export const DEFAULT_GUEST_SURCHARGE = 10_000;
export const DEFAULT_GUEST_FEMALE_SURCHARGE = 5_000;

export function computePrices(
  total: number,
  attendees: Pick<SessionParticipant, 'gender' | 'isGuest'>[],
  maleSurcharge: number,
  guestMaleSurcharge: number,
  guestFemaleSurcharge: number
): SessionPricing {
  const males = attendees.filter((item) => item.gender === 'MALE').length;
  const guestMales = attendees.filter((item) => item.isGuest && item.gender === 'MALE').length;
  const guestFemales = attendees.filter((item) => item.isGuest && item.gender !== 'MALE').length;
  const surcharges = males * maleSurcharge + guestMales * guestMaleSurcharge + guestFemales * guestFemaleSurcharge;
  const base = attendees.length > 0
    ? Math.max(0, (total - surcharges) / attendees.length)
    : 0;
  const rounded = Math.ceil(base / 500) * 500;
  const price = (extra: number) => (total > 0 ? rounded + extra : 0);
  return {
    memberFemale: price(0),
    memberMale: price(maleSurcharge),
    guestFemale: price(guestFemaleSurcharge),
    guestMale: price(maleSurcharge + guestMaleSurcharge),
  };
}

export function prepaidFor(
  session: Pick<Session, 'prepaidPerMember'>,
  participant: Pick<SessionParticipant, 'isGuest' | 'prepaidDefault'>
): number {
  return participant.isGuest ? 0 : session.prepaidPerMember ?? participant.prepaidDefault ?? 0;
}

export function priceFor(
  pricing: SessionPricing,
  participant: Pick<SessionParticipant, 'gender' | 'isGuest'>
): number | null {
  if (!participant.gender) return null;
  const male = participant.gender === 'MALE';
  if (participant.isGuest) return male ? pricing.guestMale : pricing.guestFemale;
  return male ? pricing.memberMale : pricing.memberFemale;
}

/**
 * Làm tròn lên đến hàng nghìn đồng (theo nghiệp vụ: làm tròn lên để bảo toàn quỹ)
 */
export function ceilToThousand(amount: number): number {
  if (amount <= 0) return 0;
  return Math.ceil(amount / 1000) * 1000;
}

const MONEY_LOCALE = 'en-US';

/**
 * Định dạng tiền tệ VNĐ chuẩn
 */
export function formatMoney(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || isNaN(amount)) return '0 ₫';
  return `${amount.toLocaleString(MONEY_LOCALE, { maximumFractionDigits: 0 })}\u00a0₫`;
}

export function formatMoneyThousand(amount: number): string {
  return (amount / 1_000).toLocaleString(MONEY_LOCALE, { maximumFractionDigits: 1 });
}

/**
 * Định dạng tiền tệ rút gọn (VD: 56k, 1.2 tr)
 */
export function formatMoneyShort(amount: number | null | undefined): string {
  if (!amount || isNaN(amount)) return '0';
  if (Math.abs(amount) >= 1_000_000) {
    return `${(amount / 1_000_000).toLocaleString(MONEY_LOCALE, { maximumFractionDigits: 2 })} tr`;
  }
  return `${Math.round(amount / 1_000).toLocaleString(MONEY_LOCALE)}k`;
}

/**
 * Kiểm tra xem thời điểm hiện tại có trước deadline 6 tiếng hay không
 */
export function checkIsBeforeDeadline(sessionDateStr: string, startTimeStr: string, deadlineHours = 6): boolean {
  try {
    const sessionStart = new Date(`${sessionDateStr}T${startTimeStr}:00+07:00`);
    const now = new Date();
    const diffMs = sessionStart.getTime() - now.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    return diffHours >= deadlineHours;
  } catch {
    return false;
  }
}

/** Chọn buổi sắp diễn ra gần nhất; nếu không còn lịch tương lai thì trả về buổi mới nhất. */
export function getNextSession(sessions: Session[], now = new Date()): Session | null {
  const timestamp = (session: Session) =>
    new Date(`${session.sessionDate}T${session.startTime}:00+07:00`).getTime();
  const upcoming = sessions
    .filter((session) => timestamp(session) >= now.getTime())
    .sort((a, b) => timestamp(a) - timestamp(b));

  if (upcoming[0]) return upcoming[0];
  return [...sessions].sort((a, b) => timestamp(b) - timestamp(a))[0] ?? null;
}

/**
 * Động cơ tính toán tài chính chi tiết cho một buổi đánh
 */
export function calculateSessionFinances(session: Session) {
  // 1. Lọc danh sách người thực tế tham gia chơi
  const activeParticipants = session.participants.filter(
    (p) => p.attendanceStatus === 'ATTENDING'
  );
  const activeCount = activeParticipants.length;

  // 2. Tiền sân:
  const totalCourtFee = session.courts.reduce((sum, c) => sum + (c.totalCost || 0), 0);
  const courtLiableParticipants = session.participants.filter(
    (p) => p.attendanceStatus === 'ATTENDING' || (!p.isGuest && p.attendanceStatus === 'ABSENT_LATE')
  );
  const courtFeePerPerson = courtLiableParticipants.length > 0
    ? ceilToThousand(totalCourtFee / courtLiableParticipants.length)
    : 0;

  // 3. Tiền cầu:
  const totalShuttleFee = session.shuttleUsages.reduce((sum, u) => sum + (u.totalCost || 0), 0);
  const shuttleFeePerPerson = activeCount > 0 ? ceilToThousand(totalShuttleFee / activeCount) : 0;

  const attendingIds = new Set(activeParticipants.map((p) => p.id));
  const recipientsFor = (assignedIds: string[]) => {
    const remaining = [...new Set(assignedIds)].filter((id) => attendingIds.has(id));
    return remaining.length > 0 ? remaining : [...attendingIds];
  };

  // 4. Tiền nước:
  let totalDrinkFee = 0;
  const drinkShareMap: Record<string, number> = {};

  for (const drink of session.drinks) {
    totalDrinkFee += drink.totalCost || 0;
    if (drink.assignedParticipants && drink.assignedParticipants.length > 0) {
      let unclaimed = 0;
      for (const share of drink.assignedParticipants) {
        if (!attendingIds.has(share.participantId)) {
          unclaimed += share.amount;
          continue;
        }
        drinkShareMap[share.participantId] = (drinkShareMap[share.participantId] || 0) + share.amount;
      }
      const recipients = recipientsFor(drink.assignedParticipants.map((share) => share.participantId));
      if (unclaimed > 0 && recipients.length > 0) {
        const perRecipient = ceilToThousand(unclaimed / recipients.length);
        for (const pid of recipients) {
          drinkShareMap[pid] = (drinkShareMap[pid] || 0) + perRecipient;
        }
      }
    }
  }

  // 5. Chi phí khác:
  let totalOtherFee = 0;
  const otherShareMap: Record<string, number> = {};

  for (const exp of session.expenses) {
    if (exp.category === 'OTHER') {
      totalOtherFee += exp.amount || 0;
      const splitIds = exp.splitParticipantIds || [];
      const recipients = splitIds.length > 0 ? recipientsFor(splitIds) : [];
      if (recipients.length > 0) {
        const perPerson = ceilToThousand(exp.amount / recipients.length);
        for (const pid of recipients) {
          otherShareMap[pid] = (otherShareMap[pid] || 0) + perPerson;
        }
      }
    }
  }

  // 6. Tính toán cho từng người:
  let totalGuestRevenue = 0;
  const priced = Boolean(session.pricing) || session.participants.some((p) => p.gender);
  const sharedExtras = session.drinks.reduce((sum, drink) => {
    const assigned = (drink.assignedParticipants || []).reduce((total, share) => total + share.amount, 0);
    return sum + Math.max(0, (drink.totalCost || 0) - assigned);
  }, 0) + session.expenses
    .filter((exp) => exp.category === 'OTHER' && !(exp.splitParticipantIds || []).length)
    .reduce((sum, exp) => sum + (exp.amount || 0), 0);
  const lateCourtFees = session.participants
    .filter((p) => !p.isGuest && p.attendanceStatus === 'ABSENT_LATE')
    .reduce((sum, p) => sum + prepaidFor(session, p), 0);
  const extraPerPerson = !priced && activeCount > 0 ? ceilToThousand(sharedExtras / activeCount) : 0;
  const computedPricing = priced
    ? computePrices(
      Math.max(0, totalCourtFee + totalShuttleFee + sharedExtras - lateCourtFees),
      activeParticipants,
      session.maleSurcharge ?? DEFAULT_MALE_SURCHARGE,
      session.guestSurcharge ?? DEFAULT_GUEST_SURCHARGE,
      session.guestFemaleSurcharge ?? DEFAULT_GUEST_FEMALE_SURCHARGE
    )
    : null;
  const pricing = priced ? session.pricing ?? computedPricing : null;

  const updatedParticipants: SessionParticipant[] = session.participants.map((p) => {
    if (p.attendanceStatus !== 'ATTENDING') {
      // Người nghỉ buổi
      const lateCourtShare = !p.isGuest && p.attendanceStatus === 'ABSENT_LATE'
        ? (pricing ? prepaidFor(session, p) : courtFeePerPerson)
        : 0;
      return {
        ...p,
        courtFeeShare: lateCourtShare,
        shuttleFeeShare: 0,
        drinkFeeShare: 0,
        otherFeeShare: 0,
        guestSurcharge: 0,
        totalCost: 0,
        debtAmount: 0,
        netSettlement: 0 - (p.totalAdvanced || 0) - (p.totalPaid || 0) + (p.totalReimbursed || 0),
        paymentStatus: (p.totalPaid || 0) > (p.totalReimbursed || 0) ? 'OVERPAID' : 'PAID',
      };
    }

    const shuttleShare = pricing ? 0 : shuttleFeePerPerson;
    const drinkShare = drinkShareMap[p.id] || 0;
    const otherShare = (otherShareMap[p.id] || 0) + extraPerPerson;
    const guestSurcharge = !pricing && p.isGuest ? session.guestSurcharge || 0 : 0;
    const price = pricing ? priceFor(pricing, p) ?? 0 : 0;
    const courtShare = pricing ? Math.min(price, prepaidFor(session, p)) : courtFeePerPerson;
    const base = pricing ? price - courtShare : 0;

    // Tổng chi phí buổi của người này
    let totalCost = 0;
    if (pricing) {
      totalCost = base + drinkShare + otherShare;
      if (p.isGuest) totalGuestRevenue += totalCost;
    } else if (p.isGuest) {
      // Guest: Sân + Cầu + Nước + Chi phí khác + Phụ thu guest
      totalCost = courtShare + shuttleShare + drinkShare + otherShare + guestSurcharge;
      totalGuestRevenue += totalCost;
    } else {
      // Thành viên cố định: Đã đóng tiền sân quý, tại buổi chỉ thanh toán Cầu + Nước + Khác
      totalCost = shuttleShare + drinkShare + otherShare;
    }

    // Net phải nộp hoặc nhận: TotalCost - Tiền đã ứng - Tiền đã trả
    const netSettlement = totalCost - (p.totalAdvanced || 0) - (p.totalPaid || 0)
      + (p.totalReimbursed || 0);
    const debtAmount = netSettlement > 0 ? netSettlement : 0;

    let paymentStatus: SessionParticipant['paymentStatus'] = 'UNPAID';
    if (netSettlement <= 0) {
      paymentStatus = netSettlement < 0 ? 'OVERPAID' : 'PAID';
    } else if (p.totalPaid > 0) {
      paymentStatus = 'PARTIAL';
    }

    return {
      ...p,
      courtFeeShare: courtShare,
      shuttleFeeShare: shuttleShare,
      drinkFeeShare: drinkShare,
      otherFeeShare: otherShare,
      guestSurcharge,
      totalCost,
      debtAmount,
      netSettlement,
      paymentStatus,
    };
  });

  const totalExpense = totalCourtFee + totalShuttleFee + totalDrinkFee + totalOtherFee;

  // Tính số lượng tuyển guest:
  const attendingMembers = activeParticipants.filter((p) => !p.isGuest).length;
  const existingGuests = activeParticipants.filter((p) => p.isGuest).length;
  const targetPlayers = session.targetPlayers || 8;
  const neededGuests = Math.max(0, targetPlayers - attendingMembers - existingGuests);
  const totalAttending = attendingMembers + existingGuests;

  let playerStatusText = 'Đủ người';
  if (totalAttending < targetPlayers) {
    playerStatusText = `Thiếu ${targetPlayers - totalAttending} người`;
  } else if (totalAttending > targetPlayers) {
    playerStatusText = `Dư ${totalAttending - targetPlayers} người`;
  }

  const totalCharged = updatedParticipants.reduce(
    (sum, p) => sum + (p.totalCost || 0) + (p.isGuest ? 0 : p.courtFeeShare || 0), 0
  );
  const missingGender = pricing
    ? activeParticipants.filter((p) => !p.gender).map((p) => ({ participantId: p.id, userName: p.userName }))
    : [];

  return {
    computedPricing,
    pricingInUse: pricing,
    pricingOverridden: Boolean(session.pricing),
    totalCharged,
    difference: totalCharged - totalExpense,
    missingGender,
    totalCourtFee,
    totalShuttleFee,
    totalDrinkFee,
    totalOtherFee,
    totalExpense,
    totalGuestRevenue,
    courtFeePerPerson,
    shuttleFeePerPerson,
    activeCount,
    attendingMembers,
    existingGuests,
    neededGuests,
    playerStatusText,
    participants: updatedParticipants,
  };
}
