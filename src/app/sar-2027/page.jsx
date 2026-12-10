// src/app/sar-2027/page.jsx
import Image from 'next/image';
import { ExternalLink, MapPin, ShieldAlert } from 'lucide-react';
import { getCrosswalkAudit } from '@/lib/crosswalk-audit';

export const metadata = {
  title: 'SAR 2027 · Revisión de área',
  description: 'Clientes SAR activos para revisión de área de servicio.',
};

export const instant = false;

const SNAPSHOT = '01/12/2026';

function locationLabel(row) {
  const parts = [row.city, row.state, row.zip].filter(Boolean);
  return parts.length ? parts.join(', ') : 'Sin ubicación';
}

function stageLabel(row, includeMissingTarget = false) {
  if (!row.hasAep) return 'Sin caso AEP';

  const parts = [];

  if (row.stage) parts.push(row.stage.replaceAll('_', ' ').toLowerCase());
  if (row.assignedTo) parts.push(row.assignedTo);
  if (includeMissingTarget && !row.targetPlanName && !row.targetPlanId) {
    parts.push('sin target');
  }

  return parts.join(' · ') || 'Caso AEP';
}

function targetPlanLabel(row) {
  return row.targetPlanName || row.targetPlanId || '—';
}

function RadiusButton({ row }) {
  if (!row.radiusUrl) {
    return <span className="text-[10px] text-zinc-400">Sin link</span>;
  }

  return (
    <a
      href={row.radiusUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-9 items-center justify-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-100"
    >
      Abrir Radius
      <ExternalLink className="h-3 w-3" />
    </a>
  );
}

function SummaryCard({ label, value, tone }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">
        {label}
      </p>
      <p className={`mt-1 text-2xl font-semibold leading-none tabular-nums ${tone}`}>
        {value}
      </p>
    </div>
  );
}

function ClientHeader({ row, hideLocation = false }) {
  return (
    <div className="min-w-0">
      <p className="break-words text-sm font-semibold text-zinc-900">{row.name}</p>
      {hideLocation ? null : (
        <p className="mt-0.5 flex items-start gap-1 text-[10px] text-zinc-500">
          <MapPin className="mt-0.5 h-3 w-3 shrink-0" />
          <span>{locationLabel(row)}</span>
        </p>
      )}
    </div>
  );
}

function CurrentPlan({ row }) {
  return (
    <div className="min-w-0">
      <p className="font-mono text-[10px] font-semibold text-zinc-700">
        {row.planId || row.planKey}
      </p>
      <p className="mt-0.5 break-words text-[11px] leading-snug text-zinc-600">
        {row.planName || '—'}
      </p>
    </div>
  );
}

export default async function SarReviewPage() {
  const { rows } = await getCrosswalkAudit();
  const sarRows = rows.filter(
    (row) => row.action === 'check' && row.radiusStatusGroup === 'active'
  );
  const assigned = sarRows
    .filter((row) => row.targetPlanName || row.targetPlanId)
    .sort((left, right) => left.name.localeCompare(right.name, 'es'));
  const pending = sarRows
    .filter((row) => !row.targetPlanName && !row.targetPlanId)
    .sort((left, right) => {
      const leftLocation = `${left.state || ''} ${left.name}`;
      const rightLocation = `${right.state || ''} ${right.name}`;
      return leftLocation.localeCompare(rightLocation, 'es');
    });

  return (
    <main className="min-h-screen bg-zinc-50 px-3 py-5 text-zinc-900 sm:px-6 sm:py-8">
      <div className="mx-auto max-w-5xl space-y-4">
        <header className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white p-1">
              <Image
                src="/img/logo.png"
                alt="Medicare Ops"
                width={1545}
                height={1999}
                priority
                className="h-full w-full object-contain"
              />
            </span>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-600">
                Medicare Ops · SAR
              </p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-zinc-950 sm:text-2xl">
                Clientes SAR activos
              </h1>
              <p className="mt-1 text-xs leading-relaxed text-zinc-500 sm:text-sm">
                Revisión de área de servicio para clientes con póliza activa.
              </p>
            </div>
          </div>
        </header>

        <section className="grid grid-cols-3 gap-2 sm:gap-3">
          <SummaryCard label="SAR activos" value={sarRows.length} tone="text-zinc-950" />
          <SummaryCard
            label="Pendientes"
            value={pending.length}
            tone="text-amber-700"
          />
          <SummaryCard
            label="Con plan nuevo"
            value={assigned.length}
            tone="text-emerald-700"
          />
        </section>

        <section className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-amber-900 shadow-sm">
          <div className="flex items-start gap-2">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="space-y-1 text-[11px] leading-relaxed">
              <p className="font-semibold">Antes de llamar</p>
              <p>
                El status viene del snapshot de Radius al {SNAPSHOT}. Verifica el
                estatus actual y valida el área por ciudad/ZIP antes de prometer un
                cambio.
              </p>
              <p>
                No hay condado cargado en estos clientes y algunos ZIP vienen mal
                formateados en Radius.
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Ya tienen plan nuevo
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Verificar que el enrollment haya quedado completo.
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                {assigned.length} clientes
              </span>
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[760px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-2.5">Cliente</th>
                  <th className="px-3 py-2.5">Plan actual</th>
                  <th className="px-3 py-2.5">Plan nuevo</th>
                  <th className="px-3 py-2.5">Efectivo</th>
                  <th className="px-3 py-2.5">AEP</th>
                  <th className="px-3 py-2.5">Radius</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {assigned.map((row) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-3">
                      <ClientHeader row={row} />
                    </td>
                    <td className="px-3 py-3">
                      <CurrentPlan row={row} />
                    </td>
                    <td className="px-3 py-3">
                      <p className="break-words text-[11px] font-medium text-emerald-700">
                        {targetPlanLabel(row)}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[11px] text-zinc-500">
                      {row.targetEffDate || '—'}
                    </td>
                    <td className="px-3 py-3 text-[11px] text-zinc-500">
                      {stageLabel(row)}
                    </td>
                    <td className="px-3 py-3">
                      <RadiusButton row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-3 md:hidden">
            {assigned.map((row) => (
              <article
                key={row.id}
                className="rounded-xl border border-emerald-100 bg-emerald-50/40 p-3"
              >
                <ClientHeader row={row} />
                <div className="mt-2 rounded-lg bg-white/80 p-2">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
                    Plan actual
                  </p>
                  <CurrentPlan row={row} />
                </div>
                <div className="mt-2 rounded-lg border border-emerald-200 bg-white p-2">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-emerald-600">
                    Plan nuevo asignado
                  </p>
                  <p className="mt-0.5 break-words text-[11px] font-medium text-emerald-800">
                    {targetPlanLabel(row)}
                  </p>
                  <p className="mt-1 text-[10px] text-zinc-500">
                    Efectivo: {row.targetEffDate || '—'}
                  </p>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-zinc-500">{stageLabel(row)}</p>
                  <RadiusButton row={row} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-zinc-200 bg-white shadow-sm">
          <div className="border-b border-zinc-200 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-semibold text-zinc-900">
                  Pendientes de revisar área
                </h2>
                <p className="mt-0.5 text-[11px] text-zinc-500">
                  Validar si el cliente queda dentro del área 2027 del plan.
                </p>
              </div>
              <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                {pending.length} clientes
              </span>
            </div>
          </div>

          <div className="hidden overflow-x-auto md:block">
            <table className="w-full min-w-[850px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                  <th className="px-4 py-2.5">#</th>
                  <th className="px-3 py-2.5">Cliente</th>
                  <th className="px-3 py-2.5">Ubicación</th>
                  <th className="px-3 py-2.5">Plan actual</th>
                  <th className="px-3 py-2.5">AEP / agente</th>
                  <th className="px-3 py-2.5">Radius</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100">
                {pending.map((row, index) => (
                  <tr key={row.id} className="align-top">
                    <td className="px-4 py-3 tabular-nums text-zinc-400">
                      {index + 1}
                    </td>
                    <td className="px-3 py-3">
                      <ClientHeader row={row} hideLocation />
                    </td>
                    <td className="px-3 py-3 text-[11px] text-zinc-500">
                      {locationLabel(row)}
                    </td>
                    <td className="px-3 py-3">
                      <CurrentPlan row={row} />
                    </td>
                    <td className="px-3 py-3 text-[11px] text-zinc-500">
                      {stageLabel(row, true)}
                    </td>
                    <td className="px-3 py-3">
                      <RadiusButton row={row} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-3 md:hidden">
            {pending.map((row, index) => (
              <article key={row.id} className="rounded-xl border border-zinc-200 p-3">
                <div className="flex items-start justify-between gap-2">
                  <ClientHeader row={row} />
                  <span className="shrink-0 rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-semibold text-amber-700 ring-1 ring-inset ring-amber-200">
                    #{index + 1}
                  </span>
                </div>
                <div className="mt-2 rounded-lg bg-zinc-50 p-2">
                  <p className="text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
                    Plan actual
                  </p>
                  <CurrentPlan row={row} />
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10px] text-zinc-500">
                    {stageLabel(row, true)}
                  </p>
                  <RadiusButton row={row} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <footer className="px-1 pb-4 text-[10px] leading-relaxed text-zinc-400">
          Fuente: Plan Crosswalk 2027 y snapshot de pólizas de Radius al{' '}
          {SNAPSHOT}. Esta lista es de trabajo: el SAR requiere validación de área
          antes de cambiar un plan.
        </footer>
      </div>
    </main>
  );
}
