import type { AuditLog, InventoryMovement, Payment, Session, TreasuryEntry } from './types';

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export type Pagination = { page: number; pageSize: number; total: number; pageCount: number };

export type PagedPayments = {
  payments: Array<Payment & { outstandingAmount: number; isOverdue?: boolean }>;
  pagination: Pagination;
  counts: { ALL: number; RECEIVABLE: number; PAYABLE: number };
};
export type PagedEntries = { entries: Array<TreasuryEntry & { isReversed: boolean }>; pagination: Pagination };
export type PagedSessions = {
  sessions: Session[];
  pagination: Pagination;
  counts: { ALL: number; OPEN: number; SETTLED: number };
};
export type PagedAuditLogs = { logs: AuditLog[]; pagination: Pagination };
export type PagedMovements = {
  movements: Array<InventoryMovement & { brandName?: string; batchCode?: string }>;
  pagination: Pagination;
};

export function paginate(total: number, page: number, pageSize: number): Pagination {
  const pageCount = Math.max(1, Math.ceil(total / pageSize));
  return { page: Math.min(Math.max(1, page), pageCount), pageSize, total, pageCount };
}
