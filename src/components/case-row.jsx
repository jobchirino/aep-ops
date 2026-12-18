// src/components/case-row.jsx
import Link from 'next/link';
import { AlertTriangle, ArrowUpRight, CalendarClock } from 'lucide-react';
import {
  CASE_STAGE_BY_VALUE,
  CLOSED_STAGES,
} from '@/lib/case-stages';
import {
  CASE_CATEGORY_BY_VALUE,
  CASE_SUBCATEGORY_BY_VALUE,
} from '@/lib/case-categories';
import {
  SAR_STATUS_BY_VALUE,
  SAR_STATUS_FALLBACK,
} from '@/lib/sar-statuses';
import { formatFollowUpDateTime, formatShortDateTime } from '@/lib/datetime';
import AgentSelect from '@/components/agent-select';
import NcSmsButton from '@/components/nc-sms-button';

const CATEGORY_STYLES = {
  NO_RENOVABLE: {
    className:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
  },
  NO_COMISIONABLE: {
    className:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  },
  CLOVER_REENROLL: {
    className:
      'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:ring-violet-500/30',
  },
  CANCELADO: {
    className:
      'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  },
  ENTRANTE: {
    className:
      'bg-cyan-50 text-cyan-700 ring-cyan-200 dark:bg-cyan-500/10 dark:text-cyan-300 dark:ring-cyan-500/30',
  },
  SAR: {
    className:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  },
  SAE: {
    className:
      'bg-sky-50 text-sky-700 ring-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:ring-sky-500/30',
  },
};

export function StageBadge({ stage }) {
  const stageInfo = CASE_STAGE_BY_VALUE[stage] ?? {
    label: stage,
    className:
      'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${stageInfo.className}`}
    >
      {stageInfo.label}
    </span>
  );
}

function CategoryBadge({ aepCase }) {
  const category = CASE_CATEGORY_BY_VALUE[aepCase.category];
  const subcategory = aepCase.subcategory
    ? CASE_SUBCATEGORY_BY_VALUE[aepCase.subcategory]
    : null;
  const style = CATEGORY_STYLES[aepCase.category] || CATEGORY_STYLES.CANCELADO;
  const sarStatusInfo = aepCase.sarStatus
    ? SAR_STATUS_BY_VALUE[aepCase.sarStatus] || SAR_STATUS_FALLBACK
    : SAR_STATUS_FALLBACK;

  return (
    <div className="mt-1 flex flex-wrap items-center gap-1">
      <span
        className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${style.className}`}
      >
        {category?.label || aepCase.category}
      </span>
      {subcategory ? (
        <span className="inline-flex items-center rounded-full bg-zinc-100 px-1.5 py-0.5 text-[9px] font-medium text-zinc-500 ring-1 ring-inset ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:ring-zinc-700">
          {subcategory.label}
        </span>
      ) : null}
      {aepCase.category === 'SAR' ? (
        <span
          className={`inline-flex items-center rounded-full px-1.5 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${sarStatusInfo.className}`}
        >
          SAR · {sarStatusInfo.label}
        </span>
      ) : null}
      {aepCase.radiusStatusManual ? (
        <span className="inline-flex items-center rounded-full bg-orange-50 px-1.5 py-0.5 text-[9px] font-semibold text-orange-700 ring-1 ring-inset ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30">
          Radius · Cancelado manual
        </span>
      ) : null}
    </div>
  );
}

export default function CaseRow({
  aepCase,
  agents,
  now,
  endOfToday,
  showCategory = false,
  showAepAttempt = false,
}) {
  const client = aepCase.client;
  const lastEvent = aepCase.timeline?.[0];
  const aepAttemptStage = aepCase.aepStage
    ? CASE_STAGE_BY_VALUE[aepCase.aepStage]
    : null;
  const phone = client?.phone || client?.cell || null;
  const isClosed = CLOSED_STAGES.includes(aepCase.stage);
  const followUp =
    !isClosed && aepCase.nextFollowUpAt ? new Date(aepCase.nextFollowUpAt) : null;
  const followUpStatus = followUp
    ? followUp < now
      ? 'overdue'
      : followUp <= endOfToday
        ? 'today'
        : 'future'
    : 'none';
  const followUpLabel = followUp ? formatFollowUpDateTime(followUp) : '';
  const followUpClassName =
    followUpStatus === 'overdue'
      ? 'text-red-600 dark:text-red-400'
      : followUpStatus === 'today'
        ? 'text-amber-700 dark:text-amber-300'
        : followUpStatus === 'future'
          ? 'text-zinc-500 dark:text-zinc-400'
          : 'italic text-zinc-400 dark:text-zinc-500';

  return (
    <tr className="align-top transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30">
      <td className="px-4 py-3">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            {client?.fullName || 'Cliente sin nombre'}
          </p>
          <StageBadge stage={aepCase.stage} />
        </div>
        {showCategory ? <CategoryBadge aepCase={aepCase} /> : null}
        {showAepAttempt && aepAttemptStage ? (
          <div className="mt-1">
            {aepCase.aepCaseId ? (
              <Link
                href={`/cases/${aepCase.aepCaseId}`}
                title="Ver caso AEP"
                className="inline-flex items-center rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 transition hover:bg-indigo-100 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30"
              >
                Intentado en AEP · {aepAttemptStage.label}
              </Link>
            ) : (
              <span className="inline-flex items-center rounded-full bg-indigo-50 px-1.5 py-0.5 text-[9px] font-semibold text-indigo-700 ring-1 ring-inset ring-indigo-200 dark:bg-indigo-500/10 dark:text-indigo-300 dark:ring-indigo-500/30">
                Intentado en AEP · {aepAttemptStage.label}
              </span>
            )}
          </div>
        ) : null}
        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
          {client?.state || 'Sin estado'} · {phone || 'Sin teléfono'}
        </p>
        <p className={`mt-0.5 flex items-center gap-1 text-[11px] font-medium ${followUpClassName}`}>
          <CalendarClock className="h-3 w-3 shrink-0" />
          {isClosed
            ? 'Caso cerrado'
            : followUp
              ? followUpStatus === 'overdue'
                ? `Vencido · ${followUpLabel}`
                : followUpStatus === 'today'
                  ? `Hoy · ${followUpLabel}`
                  : `Seguimiento · ${followUpLabel}`
              : 'Sin seguimiento'}
        </p>
        {aepCase.lockedByUser ? (
          <span className="mt-1 inline-flex items-center rounded-full bg-amber-50 px-1.5 py-0.5 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30">
            📞 {aepCase.lockedByUser.name} está trabajando este caso ahora
          </span>
        ) : null}
        {client?.radiusUrl ? (
          <a
            href={client.radiusUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-0.5 text-[11px] font-medium text-sky-600 transition hover:text-sky-700 hover:underline dark:text-sky-400 dark:hover:text-sky-300"
          >
            Abrir en Radius
            <ArrowUpRight className="h-3 w-3" />
          </a>
        ) : (
          <span className="mt-1 inline-block text-[11px] text-zinc-400 dark:text-zinc-500">
            Sin link de Radius
          </span>
        )}
      </td>

      <td className="px-4 py-3">
        <p className="max-w-[220px] truncate text-xs font-medium text-zinc-800 dark:text-zinc-100">
          {aepCase.currentPlanName || 'Sin plan registrado'}
        </p>
        <p className="mt-0.5 text-[11px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
          {aepCase.currentCarrier || 'Aseguradora sin definir'}
        </p>
        {aepCase.eligibleHorizonCsnp ? (
          <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-orange-100 px-2 py-0.5 text-[10px] font-semibold text-orange-700 ring-1 ring-inset ring-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:ring-orange-500/30">
            <AlertTriangle className="h-3 w-3" />
            Horizon CSNP
          </span>
        ) : null}
      </td>

      <td className="px-4 py-3">
        <AgentSelect
          caseId={aepCase.id}
          assignedToId={aepCase.assignedTo?.id || ''}
          agents={agents}
          compact
        />
      </td>

      <td className="px-4 py-3">
        {lastEvent ? (
          <div className="max-w-[260px]">
            <p
              className="line-clamp-2 text-xs leading-relaxed text-zinc-600 dark:text-zinc-300"
              title={lastEvent.content}
            >
              {lastEvent.content}
            </p>
            <p className="mt-1 text-[10px] text-zinc-400 dark:text-zinc-500">
              {lastEvent.user?.name || 'Sistema'} · {formatShortDateTime(lastEvent.createdAt)}
            </p>
          </div>
        ) : (
          <span className="text-xs italic text-zinc-400 dark:text-zinc-500">Sin notas aún</span>
        )}
      </td>

      <td className="px-4 py-3">
        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:justify-end">
          <NcSmsButton caseId={aepCase.id} />
          <Link
            href={`/cases/${aepCase.id}`}
            className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Abrir Caso
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </td>
    </tr>
  );
}
