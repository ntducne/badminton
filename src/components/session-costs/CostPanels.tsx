'use client';

import React from 'react';
import Link from 'next/link';
import { addToast, Button } from '@heroui/react';
import { Coffee, Package, Pencil, Plus, Receipt, Trash2, Users } from 'lucide-react';
import { flatButtonClass, iconSize, quietIconButtonClass } from '@/components/styles';
import type { Confirm } from '@/components/confirm';
import { DataRow, Panel } from '@/components/ui';
import { formatMoney } from '@/lib/calculations';
import { LABELS } from '@/lib/labels';
import type { ExpenseAdvance, Session, SessionCalculation } from '@/lib/types';
import { categoryLabels } from './AdvanceForm';
import {
  participantOfUser, removeAdvance, removeDrink, removeExpense, removeShuttle, type CostChange,
} from './costs';
import { useSaveCosts } from './useSaveCosts';

const panelTitle = (Icon: typeof Coffee, text: string) => (
  <span className="inline-flex items-center gap-2 whitespace-normal">
    <Icon size={iconSize} className="text-muted shrink-0" />
    <span>{text}</span>
  </span>
);

export function CostPanels({ session, calculation, canEdit, confirm, onChanged }: {
  session: Session;
  calculation: SessionCalculation | null;
  canEdit: boolean;
  confirm: Confirm;
  onChanged: () => Promise<void>;
}) {
  const { saving, save } = useSaveCosts(session.id);

  const drinks = session.drinks || [];
  const others = (session.expenses || []).filter((expense) => expense.category === 'OTHER');
  const usages = session.shuttleUsages || [];
  const advances = session.advances || [];

  const costHref = (kind: 'drink' | 'expense' | 'shuttle' | 'advance', itemId = 'new') =>
    `/sessions/${session.id}/costs/${kind}/${encodeURIComponent(itemId)}`;

  const handleRemove = async (name: string, change: (current: Session) => CostChange) => {
    const { confirmed } = await confirm({ message: `${LABELS.remove} ${name}?`, tone: 'danger' });
    if (!confirmed) return;
    const failure = await save(change);
    if (failure) {
      addToast({ title: failure, color: 'danger' });
      return;
    }
    await onChanged();
  };

  const rowActions = (editHref: string, onRemove: () => void) => canEdit && (
    <div className="flex justify-end gap-1">
      <Button
        as={Link}
        href={editHref}
        isIconOnly
        variant="light"
        isDisabled={saving}
        aria-label={LABELS.edit}
        className={quietIconButtonClass}
      >
        <Pencil size={iconSize} />
      </Button>
      <Button
        isIconOnly
        variant="light"
        isDisabled={saving}
        onPress={onRemove}
        aria-label={LABELS.remove}
        className={`${quietIconButtonClass} text-danger! hover:bg-danger-soft`}
      >
        <Trash2 size={iconSize} />
      </Button>
    </div>
  );

  const actions = (total: number | null, addHref: string) => (
    <>
      {total !== null && <span className="text-sm font-semibold text-ink tabular-nums">{formatMoney(total)}</span>}
      {canEdit && (
        <Button
          as={Link}
          href={addHref}
          size="sm"
          variant="flat"
          isDisabled={saving}
          startContent={<Plus size={iconSize} />}
          className={flatButtonClass}
        >
          {LABELS.add}
        </Button>
      )}
    </>
  );

  const usedBy = (ids: string[]) => {
    const names = ids.map((id) => session.participants.find((item) => item.id === id)?.userName).filter(Boolean);
    return `${LABELS.usedBy}: ${names.length > 0 ? names.join(', ') : LABELS.all}`;
  };

  const paidBy = (itemId: string) => {
    const names = advances.filter((advance) => advance.expenseId === itemId).map((advance) => advance.userName);
    return names.length > 0 ? `${LABELS.advancer}: ${names.join(', ')}` : '';
  };

  const itemRow = ({ id, title, detail, total, ids, payer, editHref, onRemove }: {
    id: string;
    title: string;
    detail?: string;
    total: number;
    ids: string[];
    payer?: string;
    editHref: string;
    onRemove: () => void;
  }) => (
    <DataRow
      key={id}
      title={title}
      subtitle={
        <span className="block space-y-0.5 [overflow-wrap:anywhere]">
          {detail && <span className="block tabular-nums">{detail}</span>}
          <span className="block">{usedBy(ids)}</span>
          {payer && <span className="block">Người mua: {payer}</span>}
          {paidBy(id) && <span className="block">{paidBy(id)}</span>}
        </span>
      }
      trailing={
        <div className="flex flex-col items-end gap-0.5">
          <span className="text-sm font-semibold text-ink">{formatMoney(total)}</span>
          {rowActions(editHref, onRemove)}
        </div>
      }
    />
  );

  const advanceDetail = (advance: ExpenseAdvance) => {
    const drink = drinks.find((item) => item.id === advance.expenseId);
    const expense = (session.expenses || []).find((item) => item.id === advance.expenseId);
    const category = advance.category ?? (drink ? 'DRINK' : expense?.category);
    const name = drink?.drinkName ?? expense?.title ?? advance.notes;
    return [category ? categoryLabels[category] : '', name].filter(Boolean).join(' · ');
  };

  return (
    <>
      <Panel
        flush
        title={panelTitle(Package, 'Cầu Lông & Trừ Kho')}
        actions={actions(session.totalShuttleFee, costHref('shuttle'))}
      >
        {usages.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-muted">
            Chưa ghi nhận tiêu hao cầu trong buổi này.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {usages.map((u) => (
              <DataRow
                key={u.id}
                title={u.brandName}
                subtitle={
                  <span className="tabular-nums">
                    Đã dùng: <strong className="font-semibold text-ink">{u.ballsUsed} quả</strong> • Đơn giá: {formatMoney(u.pricePerBall)} / quả
                  </span>
                }
                trailing={
                  <div className="flex flex-col items-end gap-0.5">
                    <span className="text-sm font-semibold text-ink">{formatMoney(u.totalCost)}</span>
                    {rowActions(costHref('shuttle', u.id), () => handleRemove(u.brandName, (current) => removeShuttle(current, u.id)))}
                  </div>
                }
              />
            ))}
          </div>
        )}
        {!calculation?.pricingInUse && (
          <p className="border-t border-line px-3.5 py-2.5 text-xs text-muted tabular-nums">
            Chia đều cho {calculation?.activeCount} người chơi (~{formatMoney(calculation?.shuttleFeePerPerson)} / người).
          </p>
        )}
      </Panel>

      <Panel
        flush
        title={panelTitle(Coffee, 'Nước Uống')}
        actions={actions(session.totalDrinkFee, costHref('drink'))}
      >
        {drinks.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-muted">
            Không có chi phí nước uống phát sinh.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {drinks.map((drink) => itemRow({
              id: drink.id,
              title: drink.drinkName,
              detail: `${drink.quantity.toLocaleString('en-US')} x ${formatMoney(drink.unitPrice)}`,
              total: drink.totalCost,
              ids: (drink.assignedParticipants || []).map((share) => share.participantId),
              payer: drink.payerName,
              editHref: costHref('drink', drink.id),
              onRemove: () => handleRemove(drink.drinkName, (current) => removeDrink(current, drink.id)),
            }))}
          </div>
        )}
      </Panel>

      <Panel
        flush
        title={panelTitle(Receipt, LABELS.otherCosts)}
        actions={actions(others.reduce((sum, expense) => sum + expense.amount, 0), costHref('expense'))}
      >
        <div className="divide-y divide-line">
          {others.map((expense) => itemRow({
            id: expense.id,
            title: expense.title,
            total: expense.amount,
            ids: expense.splitParticipantIds || [],
            editHref: costHref('expense', expense.id),
            onRemove: () => handleRemove(expense.title, (current) => removeExpense(current, expense.id)),
          }))}
        </div>
      </Panel>

      <Panel
        flush
        title={panelTitle(Users, 'Thành Viên Ứng Tiền')}
        actions={
          <>
            {!canEdit && <span className="text-xs text-muted font-medium">Nhóm nợ hoàn trả</span>}
            {canEdit && actions(null, costHref('advance'))}
          </>
        }
      >
        {advances.length === 0 ? (
          <p className="px-3.5 py-3 text-sm text-muted">
            Không có thành viên nào ứng tiền trong buổi này.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {advances.map((advance) => {
              const name = participantOfUser(session.participants, advance.userId)?.userName ?? advance.userName;
              return (
                <DataRow
                  key={advance.id}
                  title={name}
                  subtitle={<span className="[overflow-wrap:anywhere]">{advanceDetail(advance) || 'Ứng chi phí buổi'}</span>}
                  trailing={
                    <div className="flex flex-col items-end gap-0.5">
                      <span className="text-sm font-semibold text-success">+{formatMoney(advance.amount)}</span>
                      {!advance.expenseId && rowActions(
                        costHref('advance', advance.id),
                        () => handleRemove(name, (current) => removeAdvance(current, advance.id))
                      )}
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </Panel>
    </>
  );
}
