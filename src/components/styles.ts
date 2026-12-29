export const controlSizeClass = 'h-11 min-h-11 md:h-9 md:min-h-9';
export const iconSize = 16;
export const fieldLabelClass = 'text-xs font-semibold text-ink';

const fieldSurfaceClass = 'min-w-0 rounded-lg border border-line bg-surface shadow-none data-[hover=true]:border-muted/60';
const fieldFocusClass = 'focus-within:border-accent! focus-within:ring-1 focus-within:ring-accent group-data-[invalid=true]:border-danger!';
const fieldTextClass = 'text-sm text-ink placeholder:text-muted tabular-nums';

export const inputClassNames = {
  inputWrapper: `${fieldSurfaceClass} ${fieldFocusClass} ${controlSizeClass}`,
  input: fieldTextClass,
  label: fieldLabelClass,
  description: 'text-xs text-muted',
};

export const textareaClassNames = {
  ...inputClassNames,
  inputWrapper: `${fieldSurfaceClass} ${fieldFocusClass} min-h-11 py-2`,
};

export const dateClassNames = {
  ...inputClassNames,
  segment: 'text-ink data-[placeholder=true]:text-muted',
};

export const popoverClass = 'bg-surface border border-line rounded-lg shadow-none';

export const selectClassNames = {
  trigger: `${fieldSurfaceClass} ${controlSizeClass} data-[focus=true]:border-accent! data-[open=true]:border-accent! group-data-[invalid=true]:border-danger!`,
  label: fieldLabelClass,
  value: 'text-sm text-ink group-data-[has-value=true]:text-ink truncate',
  description: 'text-xs text-muted',
  popoverContent: popoverClass,
  clearButton: 'w-11 h-11 md:w-8 md:h-8 flex items-center justify-center',
};

export const buttonClass = `${controlSizeClass} rounded-lg gap-2 px-3 text-sm font-semibold`;
export const primaryButtonClass = `${buttonClass} bg-accent text-on-accent`;
export const flatButtonClass = `${buttonClass} bg-subtle text-ink`;
export const quietButtonClass = `${buttonClass} bg-transparent text-muted hover:bg-subtle hover:text-ink`;
export const iconButtonClass = `${controlSizeClass} min-w-11 w-11 md:min-w-9 md:w-9 p-0 rounded-lg`;
export const quietIconButtonClass = `${iconButtonClass} text-muted hover:bg-subtle hover:text-ink`;

export const pageHeaderClass = 'flex min-w-0 flex-col gap-2.5 sm:flex-row sm:items-start sm:justify-between sm:gap-4';
export const sectionHeaderClass = 'flex min-w-0 flex-wrap items-center justify-between gap-x-3 gap-y-2';
export const metricsGridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 md:grid-cols-4';
export const mainClass = 'min-w-0 space-y-4';

export const sessionRowClass = 'grid min-h-11 grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-1.5 px-3.5 py-2.5 sm:flex sm:items-center';
export const homeFeatureClass = 'grid min-w-0 divide-y divide-line lg:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] lg:divide-y-0';
export const quarterScheduleClass = 'grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]';
export const quarterConfigGridClass = 'grid grid-cols-2 gap-x-4 gap-y-3 lg:grid-cols-3 xl:grid-cols-4';

export const memberRowClass = 'min-w-0 space-y-2 px-3.5 py-2.5';
export const memberRowGridClass = 'grid min-w-0 grid-cols-3 gap-x-2 text-xs leading-snug tabular-nums [overflow-wrap:anywhere]';
