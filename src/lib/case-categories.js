// src/lib/case-categories.js
export const CASE_CATEGORIES = [
  { value: 'NO_RENOVABLE', label: 'No renovable' },
  { value: 'NO_COMISIONABLE', label: 'No comisionable' },
  { value: 'CLOVER_REENROLL', label: 'Clover ReEnroll' },
  { value: 'CANCELADO', label: 'Cancelado' },
  { value: 'ENTRANTE', label: 'Entrante / Cambio de plan' },
];

export const SEP_CATEGORIES = [
  { value: 'NO_RENOVABLE', label: 'No renovable' },
  { value: 'SAR', label: 'SAR · Reducción de área' },
  { value: 'SAE', label: 'SAE · Expansión de área' },
];

export const CASE_SUBCATEGORIES = [
  { value: 'TERMINATED', label: 'Terminated' },
  { value: 'CONSOLIDATED', label: 'Consolidated' },
  { value: 'MIXED', label: 'Terminated + Consolidated' },
  { value: 'AREA_REDUCTION', label: 'SAR' },
  { value: 'AREA_EXPANSION', label: 'SAE' },
];

export const CASE_CATEGORY_BY_VALUE = Object.fromEntries(
  [...CASE_CATEGORIES, ...SEP_CATEGORIES].map((category) => [
    category.value,
    category,
  ])
);

export const SEP_CATEGORY_BY_VALUE = Object.fromEntries(
  SEP_CATEGORIES.map((category) => [category.value, category])
);

export const CASE_SUBCATEGORY_BY_VALUE = Object.fromEntries(
  CASE_SUBCATEGORIES.map((subcategory) => [subcategory.value, subcategory])
);

// Las aplicaciones Entrantes / Cambio de plan no cuentan para la meta de 50.
export const GOAL_EXCLUDED_CATEGORY = 'ENTRANTE';
