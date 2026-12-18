// src/lib/sar-statuses.js
// Clasificación adicional exclusiva para casos con categoría SAR.
export const SAR_STATUSES = [
  {
    value: 'AFECTADO',
    label: 'Afectado',
    className:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
  },
  {
    value: 'NO_AFECTADO',
    label: 'No afectado',
    className:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
];

export const SAR_STATUS_BY_VALUE = Object.fromEntries(
  SAR_STATUSES.map((status) => [status.value, status])
);

export const SAR_UNCLASSIFIED = 'SIN_CLASIFICAR';

export const SAR_STATUS_FALLBACK = {
  value: '',
  label: 'Sin clasificar',
  className:
    'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
};

export const SAR_FILTER_OPTIONS = [
  { value: '', label: 'Todos' },
  ...SAR_STATUSES.map(({ value, label }) => ({ value, label })),
  { value: SAR_UNCLASSIFIED, label: 'Sin clasificar' },
];

export const SAR_FILTER_VALUES = new Set(
  SAR_FILTER_OPTIONS.map((option) => option.value).filter(Boolean)
);
