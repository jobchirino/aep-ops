// src/lib/cancellation-review-statuses.js
export const DEFAULT_CANCELLATION_REVIEW_STATUS = 'SIN_VERIFICAR';

export const CANCELLATION_REVIEW_STATUSES = [
  {
    value: 'SIN_VERIFICAR',
    label: 'Sin verificar',
    requiresNote: false,
    className:
      'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  },
  {
    value: 'PASSED_AWAY',
    label: 'Passed away',
    requiresNote: false,
    className:
      'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:ring-slate-500/30',
  },
  {
    value: 'POSIBLE_RECUPERACION',
    label: 'Posible recuperación',
    requiresNote: true,
    className:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
  },
  {
    value: 'CANCELADO_SIN_POSIBLE_RECUPERACION',
    label: 'Cancelado sin posible recuperación',
    requiresNote: true,
    className:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
  },
];

export const CANCELLATION_REVIEW_STATUS_BY_VALUE = Object.fromEntries(
  CANCELLATION_REVIEW_STATUSES.map((status) => [status.value, status])
);
