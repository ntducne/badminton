'use client';

import React, { useCallback, useRef, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Pagination, Table, TableBody, TableCell, TableColumn, TableHeader, TableRow } from '@heroui/react';
import { Panel } from '@/components/ui';
import { RowBones, TableBones } from '@/components/skeletons/base';
import { iconButtonClass } from './styles';
import type { Pagination as PageInfo } from '@/lib/pagination';

export interface DataColumn<T> {
  key: string;
  label: string;
  align?: 'start' | 'end';
  className?: string;
  render: (row: T) => React.ReactNode;
}

function useMediaQuery(query: string): boolean | null {
  const subscribe = useCallback((onChange: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', onChange);
    return () => media.removeEventListener('change', onChange);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches, () => null);
}

export function DataTable<T>({ label, columns, rows, rowKey, rowHref, rowClassName, minWidth = 1024, embedded, pageInfo, onPageChange, loading, children }: {
  label: string;
  columns: DataColumn<T>[];
  rows: T[];
  rowKey: (row: T) => string;
  rowHref?: (row: T) => string;
  rowClassName?: (row: T) => string | undefined;
  minWidth?: number;
  embedded?: boolean;
  pageInfo?: PageInfo;
  onPageChange?: (page: number) => void;
  loading?: boolean;
  children: (rows: T[]) => React.ReactNode;
}) {
  const wide = useMediaQuery(`(min-width: ${minWidth}px)`);
  const topRef = useRef<HTMLDivElement>(null);
  const cellPadding = columns.length > 8 ? 'px-2' : 'px-3';

  const wideFallbackClass = minWidth === 1440 ? 'hidden min-[1440px]:block' : 'hidden lg:block';
  const rowsFallbackClass = minWidth === 1440 ? 'min-[1440px]:hidden' : 'lg:hidden';

  const changePage = (next: number) => {
    onPageChange?.(next);
    topRef.current?.scrollIntoView({ block: 'start' });
  };

  const pagination = pageInfo && pageInfo.pageCount > 1 && (
    <div className="flex min-w-0 justify-center">
      <Pagination
        showControls
        siblings={wide ? 1 : 0}
        size="sm"
        radius="sm"
        disableAnimation
        disableCursorAnimation
        page={pageInfo.page}
        total={pageInfo.pageCount}
        onChange={changePage}
        classNames={{
          base: 'm-0 max-w-full overflow-visible p-1',
          wrapper: 'max-w-full flex-wrap justify-center gap-1 shadow-none',
          item: `${iconButtonClass} bg-surface text-ink shadow-none tabular-nums data-[active=true]:bg-accent data-[active=true]:text-on-accent`,
          prev: `${iconButtonClass} bg-surface text-ink shadow-none`,
          next: `${iconButtonClass} bg-surface text-ink shadow-none`,
        }}
      />
    </div>
  );

  const table = (
    <Table
      removeWrapper
      aria-label={label}
      classNames={{
        base: `max-w-full overflow-x-auto ${embedded ? 'rounded-b-lg' : 'rounded-lg'}`,
        th: `h-9 ${cellPadding} first:pl-3.5 last:pr-3.5 bg-subtle text-muted text-xs font-semibold whitespace-normal rounded-none first:rounded-none last:rounded-none`,
        td: `${cellPadding} py-1.5 first:pl-3.5 last:pr-3.5 h-10 text-sm text-ink tabular-nums border-b border-line group-last/tr:border-b-0 ${rowHref ? 'static [&>*]:static' : ''}`,
      }}
    >
      <TableHeader>
        {columns.map((column) => (
          <TableColumn key={column.key} align={column.align ?? 'start'} className={column.className}>
            {column.label}
          </TableColumn>
        ))}
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow
            key={rowKey(row)}
            className={`${rowHref ? 'relative cursor-pointer hover:bg-subtle focus-within:bg-subtle' : ''} ${rowClassName?.(row) ?? ''}`}
          >
            {columns.map((column, index) => (
              <TableCell key={column.key} className={column.className}>
                {rowHref && index === 0 ? (
                  <Link href={rowHref(row)} className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:outline-offset-[-2px] focus-visible:after:outline-accent">{column.render(row)}</Link>
                ) : column.render(row)}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
  const rowCount = Math.min(rows.length, 5);
  const wideBody = loading ? <TableBones columns={columns.length} rows={rowCount} /> : table;
  const narrowBody = () => loading ? (
    embedded ? <RowBones rows={rowCount} /> : <Panel flush><RowBones rows={rowCount} /></Panel>
  ) : children(rows);
  const wideList = embedded ? wideBody : <Panel flush>{wideBody}</Panel>;

  return (
    <div ref={topRef} className="min-w-0 scroll-mt-18 space-y-2.5" aria-busy={loading}>
      {wide === null ? (
        <>
          <div className={rowsFallbackClass}>{narrowBody()}</div>
          <div className={wideFallbackClass}>{wideList}</div>
        </>
      ) : wide ? wideList : narrowBody()}
      {pagination}
    </div>
  );
}
