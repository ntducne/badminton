'use client';

import React from 'react';
import { Alert as HeroAlert, Card, Chip } from '@heroui/react';
import { metricsGridClass, pageHeaderClass, sectionHeaderClass } from './styles';

export type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';

const iconToneClasses: Record<Tone, string> = {
  neutral: 'bg-subtle text-ink',
  accent: 'bg-accent-soft text-accent',
  success: 'bg-success-soft text-success',
  warning: 'bg-warning-soft text-warning',
  danger: 'bg-danger-soft text-danger',
};

const alertToneClasses: Record<Tone, string> = {
  neutral: '!bg-subtle text-ink',
  accent: '!bg-accent-soft text-accent',
  success: '!bg-success-soft text-success',
  warning: '!bg-warning-soft text-warning',
  danger: '!bg-danger-soft text-danger',
};

const cx = (...classes: Array<string | undefined | false>) => classes.filter(Boolean).join(' ');

export interface PageHeaderProps {
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  toolbar?: React.ReactNode;
  badge?: React.ReactNode;
  className?: string;
}

export function PageHeader({ title, description, actions, toolbar, badge, className }: PageHeaderProps) {
  return (
    <div className={cx(pageHeaderClass, className)}>
      <div className="min-w-0 sm:grow">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-[22px] leading-tight font-semibold tracking-tight text-ink [overflow-wrap:anywhere] lg:text-2xl">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-sm leading-snug text-muted [overflow-wrap:anywhere]">{description}</p>}
      </div>
      {(toolbar || actions) && (
        <div className="flex min-w-0 flex-wrap items-center gap-2 sm:max-w-[64%] sm:shrink-0 sm:justify-end">
          {toolbar}
          {actions}
        </div>
      )}
    </div>
  );
}

export function SectionHeader({ icon, title, children }: {
  icon?: React.ReactNode;
  title: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <div className={sectionHeaderClass}>
      <div className="flex min-w-0 items-center gap-2">
        {icon}
        <h2 className="text-base leading-tight font-semibold text-ink [overflow-wrap:anywhere]">{title}</h2>
      </div>
      {children && <div className="flex min-w-0 flex-wrap items-center gap-2 md:justify-end">{children}</div>}
    </div>
  );
}

export interface StatCardProps {
  label: React.ReactNode;
  value: React.ReactNode;
  hint?: React.ReactNode;
  icon?: React.ReactNode;
  tone?: Tone;
  className?: string;
}

export function StatCard({ label, value, hint, icon, tone = 'neutral', className }: StatCardProps) {
  return (
    <Card
      shadow="none"
      className={cx(
        'bg-surface text-ink rounded-lg p-3.5 flex flex-col justify-between gap-2 min-w-0',
        className
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-medium text-muted leading-snug">{label}</span>
        {icon && (
          <span
            className={cx(
              'w-7 h-7 rounded-lg flex items-center justify-center shrink-0',
              iconToneClasses[tone]
            )}
          >
            {icon}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <div className="text-xl font-semibold text-ink tracking-tight tabular-nums leading-tight [overflow-wrap:anywhere]">
          {value}
        </div>
        {hint && <div className="text-xs text-muted mt-1 leading-snug">{hint}</div>}
      </div>
    </Card>
  );
}

export function MetricStrip({ children }: { children: React.ReactNode }) {
  return <Panel><dl className={metricsGridClass}>{children}</dl></Panel>;
}

export function Metric({ label, value, hint, icon }: Pick<StatCardProps, 'label' | 'value' | 'hint' | 'icon'>) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="flex items-center gap-1.5 text-xs font-medium leading-snug text-muted">
        {icon && <span className="shrink-0">{icon}</span>}
        <span>{label}</span>
      </dt>
      <dd className="text-lg font-semibold leading-tight tracking-tight text-ink tabular-nums [overflow-wrap:anywhere] lg:text-xl">{value}</dd>
      {hint && <dd className="text-xs leading-snug text-muted tabular-nums [overflow-wrap:anywhere]">{hint}</dd>}
    </div>
  );
}

export interface PanelProps {
  title?: React.ReactNode;
  actions?: React.ReactNode;
  children: React.ReactNode;
  flush?: boolean;
  className?: string;
}

export function Panel({ title, actions, children, flush = false, className }: PanelProps) {
  return (
    <Card
      as="section"
      shadow="none"
      className={cx('bg-surface text-ink rounded-lg overflow-visible min-w-0', className)}
    >
      {(title || actions) && (
        <div className={`${sectionHeaderClass} px-3.5 py-2.5 border-b border-line`}>
          {title && <h2 className="text-base leading-tight font-semibold text-ink [overflow-wrap:anywhere]">{title}</h2>}
          {actions && <div className="flex min-w-0 flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      <div className={flush ? 'min-w-0' : 'min-w-0 p-3.5 sm:p-4'}>{children}</div>
    </Card>
  );
}

export interface DataRowProps {
  leading?: React.ReactNode;
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  trailing?: React.ReactNode;
  className?: string;
}

export function DataRow({ leading, title, subtitle, trailing, className }: DataRowProps) {
  return (
    <div className={cx('flex items-center justify-between gap-3 px-3.5 py-2 min-h-11 min-w-0', className)}>
      <div className="flex items-center gap-3 min-w-0 flex-1">
        {leading && <div className="shrink-0">{leading}</div>}
        <div className="min-w-0 flex-1">
          <div className="text-sm font-medium text-ink [overflow-wrap:anywhere]">{title}</div>
          {subtitle && <div className="text-xs text-muted mt-0.5 leading-snug">{subtitle}</div>}
        </div>
      </div>
      {trailing && <div className="shrink-0 text-right tabular-nums">{trailing}</div>}
    </div>
  );
}

export interface StatusBadgeProps {
  tone: Tone;
  children: React.ReactNode;
  icon?: React.ReactNode;
  className?: string;
}

export function StatusBadge({ tone, children, icon, className }: StatusBadgeProps) {
  return (
    <Chip
      size="sm"
      startContent={icon ? <span className="shrink-0 flex items-center">{icon}</span> : undefined}
      classNames={{
        base: cx(
          'h-auto max-w-full gap-1 px-2 py-0.5 rounded-lg text-xs font-medium',
          iconToneClasses[tone],
          className
        ),
        content: 'min-w-0 whitespace-normal px-0 [overflow-wrap:anywhere]',
      }}
    >
      {children}
    </Chip>
  );
}

export interface EmptyStateProps {
  icon?: React.ReactNode;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}

export function EmptyState({ icon, children, action, className }: EmptyStateProps) {
  return (
    <div
      className={cx(
        'flex flex-col items-center justify-center text-center gap-2.5 px-4 py-7 bg-surface rounded-lg text-sm text-muted',
        className
      )}
    >
      {icon && (
        <span className="w-9 h-9 rounded-lg bg-subtle text-muted flex items-center justify-center shrink-0">
          {icon}
        </span>
      )}
      <div className="max-w-sm space-y-1">{children}</div>
      {action && <div className="pt-1">{action}</div>}
    </div>
  );
}

export interface AlertProps {
  tone: Tone;
  children: React.ReactNode;
  className?: string;
}

export function Alert({ tone, children, className }: AlertProps) {
  return (
    <HeroAlert
      role={tone === 'danger' ? 'alert' : 'status'}
      hideIcon
      radius="none"
      classNames={{
        base: cx(
          'flex-grow-0 px-3.5 py-2.5 rounded-lg text-sm leading-snug',
          alertToneClasses[tone],
          className
        ),
        mainWrapper: 'ms-0 min-h-0 min-w-0',
        description: '[overflow-wrap:anywhere]',
      }}
    >
      <div className="flex items-start gap-2.5 w-full">{children}</div>
    </HeroAlert>
  );
}
