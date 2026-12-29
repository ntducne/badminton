import { NextResponse } from 'next/server';
import { z } from 'zod';
import { LABELS } from './labels';
import { DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from './pagination';
import { USERNAME_PATTERN } from './username';

const id = z.string().trim().min(1).max(200);
const money = z.coerce.number().int().min(0).max(1_000_000_000);
const positiveMoney = z.coerce.number().int().positive().max(1_000_000_000);
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Ngày phải có định dạng YYYY-MM-DD');
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Giờ phải có định dạng HH:mm');
const shortText = z.string().trim().min(1).max(160);
const optionalNote = z.string().trim().max(1000).optional();
const phoneNumber = z.string().trim().regex(/^\d{8,15}$/, 'Số điện thoại phải từ 8 đến 15 chữ số');
const gender = z.enum(['MALE', 'FEMALE']);
const version = z.coerce.number().int().min(0);
const reason = z.string().trim().min(1).max(1000);
const paymentMethod = z.enum(['CASH', 'BANK_TRANSFER']);

export const loginSchema = z.strictObject({
  login: z.string().trim().toLowerCase().min(1).max(160),
  password: z.string().min(1).max(128),
});

export const createSessionSchema = z.strictObject({
  quarterId: id.optional(),
  venueId: id.optional(),
  venueName: shortText.optional(),
  sessionDate: date,
  startTime: time,
  endTime: time,
  targetPlayers: z.coerce.number().int().min(1).max(100).optional(),
  guestSurcharge: money.optional(),
  guestFemaleSurcharge: money.optional(),
  hourlyRate: positiveMoney.optional(),
  courtNumbers: z.string().trim().min(1).max(300).optional(),
}).refine((value) => value.endTime > value.startTime, {
  message: 'Giờ kết thúc phải sau giờ bắt đầu',
  path: ['endTime'],
});

const courtSchema = z.strictObject({
  id,
  sessionId: id,
  courtName: shortText,
  hours: z.number().positive().max(24),
  hourlyRate: money,
  totalCost: money,
});

const shuttleUsageSchema = z.strictObject({
  id,
  sessionId: id,
  batchId: id,
  brandName: shortText,
  ballsUsed: z.number().int().positive().max(1000),
  pricePerBall: money,
  totalCost: money,
});

const drinkAssignmentSchema = z.strictObject({
  participantId: id,
  participantName: shortText,
  quantity: z.number().positive().max(100),
  amount: money.optional(),
});

const sessionDrinkSchema = z.strictObject({
  id,
  sessionId: id,
  drinkItemId: id.optional(),
  drinkName: shortText,
  isShared: z.boolean(),
  quantity: z.number().positive().max(1000),
  unitPrice: money,
  totalCost: money,
  payerUserId: id.optional(),
  payerName: shortText.optional(),
  assignedParticipants: z.array(drinkAssignmentSchema).max(200).optional(),
});

const expenseSchema = z.strictObject({
  id,
  sessionId: id,
  category: z.enum(['COURT', 'SHUTTLE', 'DRINK', 'OTHER']),
  title: shortText,
  amount: money,
  notes: optionalNote,
  splitParticipantIds: z.array(id).max(200),
});

const advanceSchema = z.strictObject({
  id,
  sessionId: id,
  expenseId: id.optional(),
  category: z.enum(['COURT', 'SHUTTLE', 'DRINK', 'OTHER']).optional(),
  userId: id,
  userName: shortText,
  amount: positiveMoney,
  refundStatus: z.enum(['UNREFUNDED', 'PARTIAL', 'REFUNDED']),
  refundedAmount: money,
  notes: optionalNote,
  createdAt: z.string().datetime(),
});

export const updateSessionSchema = z.strictObject({
  venueId: id.optional(),
  venueName: shortText.optional(),
  schedulePlanId: id.optional(),
  sessionDate: date.optional(),
  startTime: time.optional(),
  endTime: time.optional(),
  targetPlayers: z.number().int().min(1).max(100).optional(),
  guestSurcharge: money.optional(),
  guestFemaleSurcharge: money.optional(),
  courts: z.array(courtSchema).max(20).optional(),
  shuttleUsages: z.array(shuttleUsageSchema).max(100).optional(),
  drinks: z.array(sessionDrinkSchema).max(200).optional(),
  expenses: z.array(expenseSchema).max(200).optional(),
  advances: z.array(advanceSchema).max(200).optional(),
  pricing: z.strictObject({
    memberMale: money,
    memberFemale: money,
    guestMale: money,
    guestFemale: money,
  }).nullable().optional(),
  maleSurcharge: money.optional(),
  prepaidPerMember: money.nullable().optional(),
  collections: z.array(z.strictObject({
    id: id.optional(),
    fromParticipantId: id,
    collectedByUserId: id,
    amount: positiveMoney,
    method: z.enum(['CASH', 'BANK_TRANSFER']),
  })).max(200).optional(),
  payers: z.array(z.strictObject({ participantId: id, paidByParticipantId: id.nullable() })).max(200).optional(),
  genders: z.array(z.strictObject({ participantId: id, gender })).max(200).optional(),
}).refine(
  (value) => !value.startTime || !value.endTime || value.endTime > value.startTime,
  { message: 'Giờ kết thúc phải sau giờ bắt đầu', path: ['endTime'] }
);

export const attendanceSchema = z.strictObject({
  participantId: id.optional(),
  status: z.enum(['ATTENDING', 'ABSENT']),
});

export const guestSchema = z.strictObject({
  name: shortText,
  phone: z.string().trim().regex(/^\d{8,15}$/, 'Số điện thoại không hợp lệ').optional().or(z.literal('')),
  gender,
  paidByParticipantId: id.optional(),
});

export const settleSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('SETTLE'), notes: optionalNote }),
  z.strictObject({ action: z.literal('REOPEN'), notes: z.string().trim().min(1).max(1000) }),
]);

export const statusTransitionSchema = z.strictObject({
  status: z.enum(['OPEN', 'LOCKED', 'CANCELLED']),
  reason: optionalNote,
});

export const shuttleBatchSchema = z.strictObject({
  quarterId: id.optional(),
  brandName: shortText,
  tubeQuantity: z.coerce.number().int().min(1).max(1000),
  ballsPerTube: z.coerce.number().int().min(1).max(100),
  pricePerTube: positiveMoney,
  payerUserId: id.optional(),
  payerName: shortText.optional(),
  isPaidFromTreasury: z.boolean().optional().default(false),
  notes: optionalNote,
});

export const inventoryActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('DAMAGED'),
    batchId: id,
    quantity: z.coerce.number().int().positive().max(10_000),
    reason: z.string().trim().min(1).max(500),
    version: z.coerce.number().int().min(0),
  }),
  z.strictObject({
    action: z.literal('ADJUSTMENT'),
    batchId: id,
    newRemaining: z.coerce.number().int().min(0).max(1_000_000),
    reason: z.string().trim().min(1).max(500),
    version: z.coerce.number().int().min(0),
  }),
]);

export const quarterConfigSchema = z.strictObject({
  version: z.coerce.number().int().min(0),
  absenceDeadlineHours: z.coerce.number().int().min(0).max(168),
  defaultGuestSurcharge: money,
  defaultGuestFemaleSurcharge: money.optional(),
  defaultTargetPlayers: z.coerce.number().int().min(1).max(100),
  roundingUnit: z.coerce.number().int().min(1).max(100_000),
  cancellationFeePolicy: z.enum(['NONE', 'ACTUAL_COST']),
  memberJoinPolicy: z.literal('PRORATED_BY_SESSION'),
  balanceCarryPolicy: z.enum(['SETTLE_NOW', 'CARRY_FORWARD']),
  name: shortText.optional(),
  startDate: date.optional(),
  endDate: date.optional(),
  startingBalance: money.optional(),
  daysOff: z.array(date).max(200).optional(),
  maleSurcharge: money.optional(),
});

export const quarterSettlementSchema = z.discriminatedUnion('action', [
  z.strictObject({ action: z.literal('SETTLE'), notes: optionalNote }),
  z.strictObject({ action: z.literal('REOPEN'), reason: z.string().trim().min(1).max(1000) }),
  z.strictObject({ action: z.literal('CLOSE') }),
]);

export const drinkSchema = z.strictObject({
  name: shortText,
  unitPrice: positiveMoney,
  isSharedPitcher: z.boolean().optional().default(false),
});

export const vietQrQuerySchema = z.object({
  paymentId: id.optional(),
  sessionId: id.optional(),
  payerParticipantId: id.optional(),
  amount: z.coerce.number().int().positive().max(100_000_000).optional(),
  description: z.string().trim().min(1).max(80).default('Tien cau long'),
}).refine((value) => Boolean(value.sessionId) === Boolean(value.payerParticipantId), {
  message: 'Dữ liệu không hợp lệ',
  path: ['payerParticipantId'],
});

export const paymentActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('CONFIRM'),
    amount: positiveMoney,
    method: paymentMethod,
    reference: z.string().trim().max(160).optional(),
    collectedByUserId: id.optional(),
  }),
  z.strictObject({
    action: z.literal('REFUND'),
    amount: positiveMoney,
    method: paymentMethod,
    reference: z.string().trim().max(160).optional(),
  }),
  z.strictObject({
    action: z.literal('SET_PAYER'),
    paidByParticipantId: id.nullable(),
  }),
  z.strictObject({
    action: z.literal('CANCEL_COLLECTION'),
  }),
]);

export const treasuryActionSchema = z.discriminatedUnion('action', [
  z.strictObject({
    action: z.literal('ADJUSTMENT'),
    quarterId: id,
    amount: positiveMoney,
    direction: z.enum(['IN', 'OUT']),
    description: shortText,
  }),
  z.strictObject({
    action: z.literal('REVERSE'),
    entryId: id,
    description: reason,
  }),
]);

const joinQuarterSchema = z.strictObject({
  quarterId: id,
  userId: id,
  fixedCourtFee: money.optional(),
  paidAmount: money.optional(),
  notes: optionalNote,
});

const newMemberSchema = z.strictObject({
  quarterId: id.optional(),
  name: shortText,
  phone: phoneNumber,
  gender: gender.optional(),
  fixedCourtFee: money.optional(),
  paidAmount: money.optional(),
  bankName: z.string().trim().max(100).optional(),
  bankAccount: z.string().trim().max(50).optional(),
  notes: optionalNote,
});

export const createMemberSchema = z.union([joinQuarterSchema, newMemberSchema]);

export const updateMemberSchema = z.strictObject({
  name: shortText.optional(),
  phone: phoneNumber.optional(),
  gender: gender.optional(),
  fixedCourtFee: money.optional(),
  paidAmount: money.optional(),
  bankName: z.string().trim().max(100).optional(),
  bankAccount: z.string().trim().max(50).optional(),
  notes: optionalNote,
});

export const createQuarterSchema = z.strictObject({
  year: z.coerce.number().int().min(2000).max(2100),
  quarterNumber: z.coerce.number().int().min(1).max(4),
  name: shortText.optional(),
  startDate: date.optional(),
  endDate: date.optional(),
  startingBalance: money.optional(),
  copyMembersFromQuarterId: id.optional(),
});

const scheduleFields = {
  venueId: id,
  dayOfWeek: z.number().int().min(0).max(6),
  startTime: time,
  endTime: time,
  numberOfCourts: z.number().int().min(1).max(20),
  courtNumbers: z.string().trim().min(1).max(300),
  targetPlayers: z.number().int().min(1).max(100),
  estimatedHourlyPrice: money,
};

export const createScheduleSchema = z.strictObject({
  ...scheduleFields,
  isActive: z.boolean().default(true),
}).refine((value) => value.endTime > value.startTime, {
  message: 'Giờ kết thúc phải sau giờ bắt đầu',
  path: ['endTime'],
});

export const updateScheduleSchema = z.strictObject({ ...scheduleFields, isActive: z.boolean() }).partial();

export const generateSessionsSchema = z.strictObject({ dryRun: z.boolean().default(false) });

const venueFields = {
  name: shortText,
  address: z.string().trim().max(300).optional(),
  phone: z.string().trim().max(30).optional(),
  googleMapUrl: z.string().trim().max(500).optional(),
  defaultHourlyRate: money,
  notes: optionalNote,
  courts: z.array(z.strictObject({
    id: id.optional(),
    courtNumber: shortText,
    hourlyRate: money.optional(),
  })).max(50),
};

export const createVenueSchema = z.strictObject({ ...venueFields, courts: venueFields.courts.default([]) });
export const updateVenueSchema = z.strictObject(venueFields).partial();

const spendFields = {
  quarterId: id.optional(),
  amount: positiveMoney,
  isPaidFromTreasury: z.boolean(),
  payerUserId: id.optional(),
  payerName: shortText.optional(),
  notes: optionalNote,
};

export const courtRentalSchema = z.strictObject({
  ...spendFields,
  venueId: id,
  periodStart: date,
  periodEnd: date,
}).refine((value) => value.periodEnd >= value.periodStart, {
  message: 'Dữ liệu không hợp lệ',
  path: ['periodEnd'],
});

export const updateCourtRentalSchema = z.strictObject({
  version,
  notes: optionalNote,
  periodStart: date.optional(),
  periodEnd: date.optional(),
});

export const generalExpenseSchema = z.strictObject({ ...spendFields, title: shortText });

export const updateGeneralExpenseSchema = z.strictObject({
  version,
  title: shortText.optional(),
  notes: optionalNote,
});

export const cancelRecordSchema = z.strictObject({ version, reason });

const profileFields = {
  name: shortText,
  phone: phoneNumber.optional().or(z.literal('')),
  username: z.string().trim().toLowerCase().regex(USERNAME_PATTERN, LABELS.usernameInvalid).optional().or(z.literal('')),
  email: z.string().trim().toLowerCase().email().max(160).optional().or(z.literal('')),
  gender: gender.optional(),
  bankName: z.string().trim().max(100).optional(),
  bankAccount: z.string().trim().max(50).optional(),
};

export const createUserSchema = z.strictObject({
  ...profileFields,
  role: z.enum(['ADMIN', 'OWNER', 'USER']).default('USER'),
});

export const updateUserSchema = z.strictObject({
  ...profileFields,
  name: shortText.optional(),
  isActive: z.boolean().optional(),
});

export const roleSchema = z.strictObject({ role: z.enum(['ADMIN', 'OWNER', 'USER']) });

export const resetPasswordSchema = z.strictObject({});

export const changePasswordSchema = z.strictObject({
  currentPassword: z.string().min(1).max(128),
  newPassword: z.string().min(6).max(128),
});

export const updateDrinkSchema = z.strictObject({
  name: shortText.optional(),
  unitPrice: positiveMoney.optional(),
  isSharedPitcher: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

export const updateShuttleBatchSchema = z.strictObject({
  version,
  brandName: shortText.optional(),
  notes: optionalNote,
});

export const ledgerQuerySchema = z.object({
  quarterId: id.optional(),
  sessionId: id.optional(),
  type: z.string().trim().min(1).max(40).optional(),
  direction: z.enum(['IN', 'OUT', 'RECEIVABLE', 'PAYABLE']).optional(),
  status: z.string().trim().min(1).max(20).optional(),
  from: date.optional(),
  to: date.optional(),
  userId: id.optional(),
  onBehalf: z.enum(['PAID_FOR_OTHERS', 'COLLECTED_FOR_FUND']).optional(),
});

const pageFields = {
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(MAX_PAGE_SIZE).default(DEFAULT_PAGE_SIZE),
};

export const pageQuerySchema = z.object(pageFields);

export const pagedPaymentsQuerySchema = ledgerQuerySchema.extend({
  ...pageFields,
  active: z.enum(['true', 'false']).optional(),
});

export const pagedEntriesQuerySchema = ledgerQuerySchema.extend({ ...pageFields, quarterId: id });

export const pagedSessionsQuerySchema = z.object({
  ...pageFields,
  quarterId: id.optional(),
  status: z.enum(['OPEN', 'SETTLED']).optional(),
  q: z.string().trim().max(100).optional(),
});

export const pagedAuditQuerySchema = z.object({
  ...pageFields,
  entityType: z.string().max(200).optional(),
  entityId: z.string().max(200).optional(),
});

export const collectSchema = z.strictObject({
  payments: z.array(z.strictObject({ paymentId: z.string().trim().min(1).max(300), version })).min(1).max(100),
  method: paymentMethod,
  collectedByUserId: id.optional(),
  reference: z.string().trim().max(160).optional(),
});

export function parseQuery<T>(url: string, schema: z.ZodType<T>): T {
  const params = Object.fromEntries([...new URL(url).searchParams].filter(([, value]) => value !== ''));
  const result = schema.safeParse(params);
  if (!result.success) throw new RequestValidationError(result.error.issues);
  return result.data;
}

export class RequestValidationError extends Error {
  constructor(public readonly issues: z.core.$ZodIssue[]) {
    super('Dữ liệu không hợp lệ');
    this.name = 'RequestValidationError';
  }
}

export async function parseJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    throw new RequestValidationError([{ code: 'custom', path: [], message: 'JSON không hợp lệ', input: undefined }]);
  }
  const result = schema.safeParse(body);
  if (!result.success) throw new RequestValidationError(result.error.issues);
  return result.data;
}

export async function parseOptionalJsonBody<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const text = await request.text();
  return parseJsonBody(new Request(request.url, { method: 'POST', body: text || '{}' }), schema);
}

export function validationErrorResponse(error: RequestValidationError) {
  return NextResponse.json({
    error: error.message,
    code: 'VALIDATION_ERROR',
    issues: error.issues.map((issue) => ({ path: issue.path.join('.'), message: issue.message })),
  }, { status: 400 });
}
