// src/lib/case-stages.js
export const CASE_STAGES = [
  {
    value: 'SIN_CONTACTAR',
    label: 'Sin contactar',
    className:
      'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  },
  {
    value: 'EN_SEGUIMIENTO',
    label: 'En seguimiento',
    className:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
  },
  {
    value: 'PUNTOS_COMPLETOS',
    label: 'Puntos completos',
    className:
      'bg-teal-50 text-teal-700 ring-teal-200 dark:bg-teal-500/10 dark:text-teal-300 dark:ring-teal-500/30',
  },
  {
    value: 'BUSCANDO_PLAN',
    label: 'Buscando plan',
    className:
      'bg-indigo-50 text-indigo-700 ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30',
  },
  {
    value: 'ESPERANDO_FIRMA',
    label: 'Esperando firma',
    className:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  },
  {
    value: 'CERRADO_DOCS_ENVIADOS',
    label: 'Cerrado · Docs enviados',
    className:
      'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30',
  },
  {
    value: 'DESCARTADO',
    label: 'Descartado',
    className:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
  },
];

export const CASE_STAGE_BY_VALUE = Object.fromEntries(
  CASE_STAGES.map((stage) => [stage.value, stage])
);

export const CLOSED_STAGES = ['DESCARTADO', 'CERRADO_DOCS_ENVIADOS'];
