// src/lib/crosswalk.js
// Helpers y definiciones del Plan Crosswalk 2027.

export const CROSSWALK_STATUS_META = {
  'Terminated/Non-renewed Contract': {
    shortLabel: 'Terminated',
    action: 'change',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200',
    description: 'El plan no se renueva para 2027. El cliente debe cambiar de plan.',
  },
  'Consolidated Renewal Plan': {
    shortLabel: 'Consolidated',
    action: 'change',
    tone: 'bg-orange-50 text-orange-700 ring-orange-200',
    description:
      'El plan se consolida en otro. Hay que verificar el plan nuevo y cambiar al cliente.',
  },
  'Renewal Plan with SAR': {
    shortLabel: 'SAR',
    action: 'check',
    tone: 'bg-amber-50 text-amber-700 ring-amber-200',
    description:
      'Renueva, pero con reducción de área de servicio. Hay que verificar si el cliente queda fuera del área; si quedó fuera, debe cambiar.',
  },
  'Renewal Plan with SAE': {
    shortLabel: 'SAE',
    action: 'inform',
    tone: 'bg-sky-50 text-sky-700 ring-sky-200',
    description:
      'Renueva con expansión de área de servicio. Solo se informa; no obliga a cambiar.',
  },
  'Renewal Plan': {
    shortLabel: 'Renewal',
    action: 'none',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    description: 'El plan continúa igual para 2027. No requiere acción.',
  },
  'New Plan': {
    shortLabel: 'New Plan',
    action: 'none',
    tone: 'bg-violet-50 text-violet-700 ring-violet-200',
    description: 'Es un plan nuevo para 2027, no un plan que desaparezca.',
  },
  'Initial Contract': {
    shortLabel: 'Initial',
    action: 'none',
    tone: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
    description: 'Contrato inicial de 2027. No requiere acción por desaparición.',
  },
};

export const RADIUS_STATUS_GROUPS = {
  active: {
    label: 'Activos',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    description: 'Póliza vigente en Radius para el plan actual.',
  },
  inactive: {
    label: 'No activos',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200',
    description: 'Póliza terminada, cancelada o vencida.',
  },
  process: {
    label: 'En proceso',
    tone: 'bg-sky-50 text-sky-700 ring-sky-200',
    description: 'Solicitud enviada o pendiente; todavía no está vigente.',
  },
  unknown: {
    label: 'Sin dato',
    tone: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
    description: 'Radius no trae status o el plan del crosswalk no coincide.',
  },
};

export const RADIUS_STATUS_META = {
  Active: {
    label: 'Active',
    group: 'active',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    description: 'La póliza del plan actual está vigente en Radius.',
  },
  Termed: {
    label: 'Termed',
    group: 'inactive',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200',
    description: 'La póliza del plan actual terminó.',
  },
  Canceled: {
    label: 'Canceled',
    group: 'inactive',
    tone: 'bg-orange-50 text-orange-700 ring-orange-200',
    description: 'La póliza del plan actual fue cancelada.',
  },
  Lapsed: {
    label: 'Lapsed',
    group: 'inactive',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200',
    description: 'La póliza del plan actual venció por falta de pago.',
  },
  Submitted: {
    label: 'Submitted',
    group: 'process',
    tone: 'bg-sky-50 text-sky-700 ring-sky-200',
    description: 'La solicitud fue enviada, pero todavía no está vigente.',
  },
  Pending: {
    label: 'Pending',
    group: 'process',
    tone: 'bg-amber-50 text-amber-700 ring-amber-200',
    description: 'La solicitud está pendiente de aprobación o efectividad.',
  },
  'Sin status': {
    label: 'Sin status',
    group: 'unknown',
    tone: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
    description: 'La póliza del plan actual no trae status en Radius.',
  },
  'No coincide': {
    label: 'No coincide',
    group: 'unknown',
    tone: 'bg-violet-50 text-violet-700 ring-violet-200',
    description:
      'El plan del crosswalk no aparece en las pólizas exportadas de Radius. Requiere revisión.',
  },
};

export function radiusStatusMeta(status, matched = true) {
  if (!matched) return RADIUS_STATUS_META['No coincide'];

  const value = String(status || '').trim();

  if (!value) return RADIUS_STATUS_META['Sin status'];

  const key = Object.keys(RADIUS_STATUS_META).find(
    (candidate) => candidate.toLowerCase() === value.toLowerCase()
  );

  return (
    RADIUS_STATUS_META[key] || {
      label: value,
      group: 'unknown',
      tone: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
      description: 'Status no reconocido.',
    }
  );
}

export function radiusStatusGroup(status, matched = true) {
  return radiusStatusMeta(status, matched).group;
}

export const CROSSWALK_ACTIONS = {
  change: {
    label: 'Cambiar plan',
    tone: 'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
    barClassName: 'bg-rose-500',
    description: 'El plan actual no continúa. Hay que asignar uno nuevo.',
  },
  check: {
    label: 'Chequear área',
    tone: 'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
    barClassName: 'bg-amber-500',
    description:
      'Plan SAR: revisar si la reducción de área excluye al cliente. Si lo excluye, cambiar el plan.',
  },
  inform: {
    label: 'Informar',
    tone: 'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
    barClassName: 'bg-sky-500',
    description:
      'Plan SAE: el cliente puede continuar, pero conviene informarle del cambio de área.',
  },
  none: {
    label: 'Sin acción',
    tone: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
    barClassName: 'bg-emerald-500',
    description: 'El plan continúa igual; no hay que cambiar ni informar.',
  },
};

export function normalizePlanKey(contract, plan) {
  const contractText = String(contract || '').trim().toUpperCase();
  let planText = String(plan || '').trim().toUpperCase();

  if (
    !contractText ||
    !planText ||
    contractText === 'TERMINATED' ||
    contractText === 'NEW' ||
    planText === 'TERMINATED' ||
    planText === 'NEW'
  ) {
    return null;
  }

  if (/^\d+$/.test(planText)) {
    planText = planText.padStart(3, '0');
  }

  return `${contractText}-${planText}`;
}

export function planKeyFromText(value) {
  const text = String(value || '').toUpperCase();
  const match = text.match(/([A-Z]\d{4})\s*[|\- ]*\s*(\d{1,3})(?:-\d{3})?/);

  return match ? normalizePlanKey(match[1], match[2]) : null;
}

export function latestPolicy(rawPoliciesJson) {
  const policies = Array.isArray(rawPoliciesJson) ? rawPoliciesJson : [];

  if (policies.length === 0) return null;

  return [...policies].sort((left, right) => {
    const leftDate = Date.parse(left.effective || '');
    const rightDate = Date.parse(right.effective || '');
    const leftValue = Number.isNaN(leftDate) ? Number.NEGATIVE_INFINITY : leftDate;
    const rightValue = Number.isNaN(rightDate) ? Number.NEGATIVE_INFINITY : rightDate;

    return leftValue - rightValue;
  })[policies.length - 1];
}

export function actionForStatuses(statuses = []) {
  if (
    statuses.some(
      (status) =>
        status.includes('Terminated') || status.includes('Consolidated')
    )
  ) {
    return 'change';
  }

  if (statuses.some((status) => status.includes('with SAR'))) {
    return 'check';
  }

  if (statuses.some((status) => status.includes('with SAE'))) {
    return 'inform';
  }

  return 'none';
}

export function statusMeta(status) {
  return (
    CROSSWALK_STATUS_META[status] || {
      shortLabel: status,
      action: 'none',
      tone: 'bg-zinc-100 text-zinc-600 ring-zinc-200',
      description: 'Status no reconocido.',
    }
  );
}
