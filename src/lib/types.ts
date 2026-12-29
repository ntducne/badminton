export type Role = 'ADMIN' | 'OWNER' | 'USER';

export type Gender = 'MALE' | 'FEMALE';

export interface SessionPricing {
  memberMale: number;
  memberFemale: number;
  guestMale: number;
  guestFemale: number;
}

export interface SessionCollection {
  id: string;
  fromParticipantId: string;
  collectedByUserId: string;
  collectedByName: string;
  amount: number;
  method: PaymentMethod;
  appliedPaymentId?: string;
}

export type QuarterStatus = 'PLANNING' | 'ACTIVE' | 'SETTLED' | 'CLOSED';

export type SessionStatus = 'DRAFT' | 'OPEN' | 'LOCKED' | 'SETTLED' | 'REOPENED' | 'CANCELLED';

export type SettlementStatus = 'POSTED' | 'REVERSED';

export type TreasuryEntryType =
  | 'QUARTER_FEE'
  | 'GUEST_PAYMENT'
  | 'MEMBER_PAYMENT'
  | 'COURT_EXPENSE'
  | 'SHUTTLE_PURCHASE'
  | 'ADVANCE_REFUND'
  | 'MEMBER_REFUND'
  | 'ADJUSTMENT'
  | 'OTHER_EXPENSE'
  | 'REVERSAL';

export type TreasuryDirection = 'IN' | 'OUT';
export type TreasuryEntryStatus = 'PENDING' | 'POSTED' | 'REVERSED';
export type PaymentDirection = 'RECEIVABLE' | 'PAYABLE';
export type PaymentRecordStatus = 'PENDING' | 'PARTIAL' | 'PAID' | 'REFUNDED' | 'CANCELLED';

export type InventoryMovementType = 'PURCHASE' | 'SESSION_USAGE' | 'DAMAGED' | 'ADJUSTMENT' | 'REVERSAL';

export type AttendanceStatus = 'ATTENDING' | 'ABSENT_VALID' | 'ABSENT_LATE' | 'NOT_CONFIRMED';

export type PaymentStatus = 'UNPAID' | 'PARTIAL' | 'PAID' | 'OVERPAID' | 'REFUNDED';

export type RefundStatus = 'UNREFUNDED' | 'PARTIAL' | 'REFUNDED';

export type ExpenseCategory = 'COURT' | 'SHUTTLE' | 'DRINK' | 'OTHER';

export type PaymentType = 'QUARTER_FEE' | 'SESSION_FEE' | 'GUEST_FEE' | 'DEBT_PAYMENT' | 'OTHER_INCOME';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

export interface User {
  id: string;
  name: string;
  phone: string;
  username?: string;
  email?: string;
  password?: string;
  role: Role;
  gender?: Gender;
  avatarUrl?: string;
  bankName?: string;
  bankAccount?: string;
  isActive: boolean;
  passwordChangedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Quarter {
  id: string;
  name: string;
  year: number;
  quarterNumber: number;
  startDate: string;
  endDate: string;
  status: QuarterStatus;
  version?: number;
  defaultGuestSurcharge: number;
  defaultGuestFemaleSurcharge?: number;
  defaultTargetPlayers: number;
  absenceDeadlineHours?: number;
  courtFeePolicy?: 'LIABLE_MEMBERS_AND_GUESTS';
  roundingUnit?: number;
  cancellationFeePolicy?: 'NONE' | 'ACTUAL_COST';
  memberJoinPolicy?: 'PRORATED_BY_SESSION';
  balanceCarryPolicy?: 'SETTLE_NOW' | 'CARRY_FORWARD';
  autoTransferBalance: boolean;
  startingBalance: number;
  currentBalance: number;
  settlementVersion?: number;
  currentSettlementId?: string;
  settledAt?: string;
  settledByUserId?: string;
  notes?: string;
  daysOff?: string[];
  maleSurcharge?: number;
  createdAt: string;
}

export type QuarterRow = Quarter & { sessionCount: number; memberCount: number };

export interface QuarterMember {
  id: string;
  quarterId: string;
  userId: string;
  userName: string;
  userPhone: string;
  fixedCourtFee: number;
  paidAmount: number;
  paymentStatus: PaymentStatus;
  joinedDate: string;
  leftDate?: string;
  refundAmount: number;
  isActive: boolean;
  notes?: string;
}

export interface VenueCourt {
  id: string;
  courtNumber: string;
  hourlyRate?: number;
}

export interface Venue {
  id: string;
  name: string;
  address?: string;
  phone?: string;
  googleMapUrl?: string;
  defaultHourlyRate: number;
  notes?: string;
  courts: VenueCourt[];
  createdAt: string;
}

export interface SchedulePlan {
  id: string;
  quarterId: string;
  venueId: string;
  venueName: string;
  dayOfWeek: number; // 0=Chủ nhật, 1=Thứ 2, ..., 6=Thứ 7
  startTime: string; // "18:00"
  endTime: string; // "20:00"
  numberOfCourts: number;
  courtNumbers: string;
  targetPlayers: number;
  estimatedHourlyPrice: number;
  isActive: boolean;
}

export interface SessionCourt {
  id: string;
  sessionId: string;
  courtName: string;
  hours: number;
  hourlyRate: number;
  totalCost: number;
}

export interface SessionParticipant {
  id: string;
  sessionId: string;
  userId?: string;
  userName: string;
  userPhone?: string;
  isGuest: boolean;
  gender?: Gender;
  paidByParticipantId?: string;
  prepaidDefault?: number;
  attendanceStatus: AttendanceStatus;
  confirmedAt?: string;
  confirmedBy?: string;
  courtFeeShare: number;
  shuttleFeeShare: number;
  drinkFeeShare: number;
  otherFeeShare: number;
  guestSurcharge: number;
  totalCost: number;
  totalAdvanced: number;
  totalReimbursed?: number;
  totalPaid: number;
  debtAmount: number;
  netSettlement: number; // >0: phải nộp thêm; <0: nhóm nợ hoàn trả
  paymentStatus: PaymentStatus;
  paymentId?: string;
}

export interface ShuttlecockBatch {
  id: string;
  brandName: string;
  batchCode: string;
  tubeQuantity: number;
  ballsPerTube: number;
  totalBalls: number;
  remainingBalls: number;
  pricePerTube: number;
  pricePerBall: number;
  purchaseDate: string;
  payerUserId?: string;
  payerName?: string;
  isPaidFromTreasury: boolean;
  notes?: string;
  version?: number;
  cancelledAt?: string;
  cancelReason?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface ShuttlecockUsage {
  id: string;
  sessionId: string;
  batchId: string;
  brandName: string;
  ballsUsed: number;
  pricePerBall: number;
  totalCost: number;
}

export interface DrinkItem {
  id: string;
  name: string;
  isSharedPitcher: boolean;
  unitPrice: number;
  isActive: boolean;
}

export interface SessionDrink {
  id: string;
  sessionId: string;
  drinkItemId?: string;
  drinkName: string;
  isShared: boolean;
  quantity: number;
  unitPrice: number;
  totalCost: number;
  payerUserId?: string;
  payerName?: string;
  assignedParticipants?: {
    participantId: string;
    participantName: string;
    quantity: number;
    amount: number;
  }[];
}

export interface SessionExpense {
  id: string;
  sessionId: string;
  category: ExpenseCategory;
  title: string;
  amount: number;
  notes?: string;
  splitParticipantIds: string[];
}

export interface ExpenseAdvance {
  id: string;
  sessionId: string;
  expenseId?: string;
  category?: ExpenseCategory;
  userId: string;
  userName: string;
  amount: number;
  refundStatus: RefundStatus;
  refundedAmount: number;
  notes?: string;
  createdAt: string;
}

export interface Session {
  id: string;
  quarterId: string;
  venueId: string;
  venueName: string;
  schedulePlanId?: string;
  scheduleDate?: string;
  scheduleSyncedVersion?: number;
  sessionCode: string;
  sessionDate: string; // "YYYY-MM-DD"
  startTime: string;
  endTime: string;
  status: SessionStatus;
  version?: number;
  settlementVersion?: number;
  currentSettlementId?: string;
  targetPlayers: number;
  guestSurcharge: number;
  guestFemaleSurcharge?: number;
  pricing?: SessionPricing;
  maleSurcharge?: number;
  prepaidPerMember?: number;
  collections?: SessionCollection[];
  totalCourtFee: number;
  totalShuttleFee: number;
  totalDrinkFee: number;
  totalOtherFee: number;
  totalExpense: number;
  totalGuestRevenue: number;
  isSettled: boolean;
  settledAt?: string;
  settledByUserId?: string;
  settledByName?: string;
  settlementNotes?: string;
  reopenedAt?: string;
  reopenedByUserId?: string;
  courts: SessionCourt[];
  participants: SessionParticipant[];
  shuttleUsages: ShuttlecockUsage[];
  drinks: SessionDrink[];
  expenses: SessionExpense[];
  advances: ExpenseAdvance[];
  createdAt: string;
  updatedAt: string;
}

export interface SessionSettlement {
  id: string;
  sessionId: string;
  quarterId: string;
  version: number;
  status: SettlementStatus;
  calculation: SessionCalculation;
  notes?: string;
  settledByUserId: string;
  settledByName: string;
  settledAt: string;
  reversedAt?: string;
  reversedByUserId?: string;
  reversedByName?: string;
  reversalReason?: string;
}

export interface InventoryMovement {
  id: string;
  batchId: string;
  sessionId?: string;
  settlementId?: string;
  usageId?: string;
  type: InventoryMovementType;
  quantity: number;
  unitCost: number;
  reversesMovementId?: string;
  reason?: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface TreasuryEntry {
  id: string;
  quarterId: string;
  sessionId?: string;
  settlementId?: string;
  paymentId?: string;
  sourceId?: string;
  amount: number;
  direction: TreasuryDirection;
  type: TreasuryEntryType;
  status: TreasuryEntryStatus;
  description: string;
  reversesEntryId?: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface Payment {
  id: string;
  payerType: 'MEMBER' | 'GUEST';
  payerId?: string;
  payerName: string;
  participantId?: string;
  sessionId?: string;
  settlementId?: string;
  quarterId?: string;
  quarterSettlementId?: string;
  type?: PaymentType;
  quarterMemberId?: string;
  supersededBySettlementId?: string;
  carryOverId?: string;
  paidById?: string;
  paidByName?: string;
  sourcePaymentId?: string;
  collectedByUserId?: string;
  collectedByName?: string;
  collectedAmount?: number;
  sourceQuarterId?: string;
  direction: PaymentDirection;
  expectedAmount: number;
  paidAmount: number;
  refundedAmount: number;
  method?: PaymentMethod;
  status: PaymentRecordStatus;
  reference?: string;
  confirmedBy?: string;
  confirmedAt?: string;
  cancelledAt?: string;
  cancelledReason?: string;
  createdAt: string;
  updatedAt: string;
  dueAt?: string;
  version?: number;
}

export interface PaymentEvent {
  id: string;
  paymentId: string;
  action: 'CONFIRM' | 'REFUND';
  amount: number;
  method: PaymentMethod;
  reference?: string;
  confirmedBy: string;
  confirmedByName: string;
  createdAt: string;
}

export interface PaymentTransaction {
  id: string;
  sessionId?: string;
  quarterId?: string;
  participantId?: string;
  userId?: string;
  payerName: string;
  amount: number;
  type: PaymentType;
  method: PaymentMethod;
  billImageUrl?: string;
  confirmedByUserId?: string;
  confirmedByName?: string;
  confirmedAt?: string;
  notes?: string;
  createdAt: string;
}

export interface TreasuryLog {
  id: string;
  quarterId?: string;
  sessionId?: string;
  amount: number;
  balanceAfter: number;
  type: string;
  description: string;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
}

export interface AuditLog {
  id: string;
  entityType: string;
  entityId: string;
  action: string;
  oldData?: unknown;
  newData?: unknown;
  userId: string;
  userName: string;
  requestId?: string;
  reason?: string;
  createdAt: string;
}

export interface QuarterSettlementLine {
  quarterMemberId: string;
  userId: string;
  userName: string;
  joinedDate: string;
  leftDate?: string;
  liableSessionCount: number;
  attendedCount: number;
  absentValidCount: number;
  absentLateCount: number;
  actualCourtObligation: number;
  quarterFeePaid: number;
  additionalPaid: number;
  finalBalance: number;
  paymentId?: string;
  details: Array<{
    sessionId: string;
    sessionCode: string;
    sessionDate: string;
    attendanceStatus: AttendanceStatus;
    courtFeeShare: number;
  }>;
}

export interface QuarterSettlement {
  id: string;
  quarterId: string;
  version: number;
  status: 'POSTED' | 'REVERSED';
  lines: QuarterSettlementLine[];
  totalObligation: number;
  totalQuarterFeesPaid: number;
  totalReceivable: number;
  totalPayable: number;
  settledByUserId: string;
  settledByName: string;
  settledAt: string;
  notes?: string;
  reversedAt?: string;
  reversalReason?: string;
}

export interface MemberReport {
  id: string;
  userId: string;
  name: string;
  phone: string;
  role: Role;
  gender?: Gender;
  bankAccount?: string;
  bankName?: string;
  attendedCount: number;
  absentValidCount: number;
  absentLateCount: number;
  fixedCourtFee: number;
  paidCourtFee: number;
  estimatedQuarterRefund: number;
  actualQuarterObligation?: number;
  quarterBalance?: number;
  totalSessionDebt: number | null;
  totalAdvanced: number | null;
  netDebt: number | null;
  isMe: boolean;
}

export interface TreasurySummary {
  quarterName: string;
  startingBalance: number;
  totalMemberPaid: number;
  totalGuestRevenue: number;
  totalSessionsExpense: number;
  totalAdvancedByMembers: number;
  currentFundBalance: number;
  totalIncome: number;
  totalExpense: number;
  totalReceivable: number;
  totalPayable: number;
  incomeByType: Partial<Record<TreasuryEntryType, number>>;
  expenseByType: Partial<Record<TreasuryEntryType, number>>;
  recentLogs: TreasuryEntry[];
}

export type SpendStatus = 'ACTIVE' | 'CANCELLED';

export interface SpendRecord {
  id: string;
  quarterId: string;
  amount: number;
  isPaidFromTreasury: boolean;
  payerUserId?: string;
  payerName?: string;
  paymentId?: string;
  treasuryEntryId?: string;
  notes?: string;
  status: SpendStatus;
  version: number;
  createdByUserId: string;
  createdByName: string;
  createdAt: string;
  updatedAt: string;
  cancelledAt?: string;
  cancelReason?: string;
}

export interface CourtRental extends SpendRecord {
  venueId: string;
  venueName: string;
  periodStart: string;
  periodEnd: string;
}

export interface GeneralExpense extends SpendRecord {
  title: string;
}

export type QuarterCarryOverStatus = 'PENDING_TRANSFER' | 'TRANSFERRED' | 'CANCELLED';

export interface QuarterCarryOver {
  id: string;
  sourceQuarterId: string;
  quarterSettlementId: string;
  userId: string;
  userName: string;
  amount: number;
  status: QuarterCarryOverStatus;
  targetQuarterId?: string;
  paymentId?: string;
  createdAt: string;
}

export type SessionCalculation = ReturnType<typeof import('./calculations').calculateSessionFinances>;
