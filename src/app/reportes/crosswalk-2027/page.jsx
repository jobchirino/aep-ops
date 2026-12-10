// src/app/reportes/crosswalk-2027/page.jsx
import Image from 'next/image';
import Link from 'next/link';
import { ArrowLeft, Download, Info } from 'lucide-react';
import { getCrosswalkAudit } from '@/lib/crosswalk-audit';
import {
  CROSSWALK_ACTIONS,
  CROSSWALK_STATUS_META,
  RADIUS_STATUS_META,
  radiusStatusMeta,
} from '@/lib/crosswalk';
import { APP_TIME_ZONE } from '@/lib/datetime';
import PrintButton from '../print-button';
import CrosswalkTable from './crosswalk-table';

export const metadata = {
  title: 'Crosswalk 2027 · Qué hacer',
  description: 'Cruce de planes actuales con el Plan Crosswalk 2027.',
};

export const instant = false;

const RADIUS_STATUS_SNAPSHOT = '01/12/2026';

function formatReportDate() {
  return new Intl.DateTimeFormat('es-US', {
    timeZone: APP_TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date());
}

export default async function CrosswalkReportPage() {
  const { rows, counts } = await getCrosswalkAudit();

  const actionMatrix = ['change', 'check', 'inform'].map((action) => {
    const actionRows = rows.filter((row) => row.action === action);

    return {
      action,
      active: actionRows.filter((row) => row.radiusStatusGroup === 'active').length,
      withAep: actionRows.filter((row) => row.hasAep).length,
      withoutAep: actionRows.filter((row) => !row.hasAep).length,
      total: actionRows.length,
    };
  });

  const radiusStatusCounts = {};
  for (const row of rows) {
    const meta = radiusStatusMeta(row.radiusStatus, row.radiusStatusMatched);
    radiusStatusCounts[meta.label] = (radiusStatusCounts[meta.label] || 0) + 1;
  }

  const statusCounts = {};
  for (const row of rows) {
    for (const status of row.statuses) {
      statusCounts[status] = (statusCounts[status] || 0) + 1;
    }
  }

  return (
    <main className="report-page mx-auto max-w-6xl space-y-5 bg-white px-4 py-6 text-zinc-900 sm:px-8 sm:py-10">
      <header className="flex flex-col gap-4 border-b border-zinc-200 pb-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-zinc-200 bg-white p-1 shadow-sm">
            <Image
              src="/img/logo.png"
              alt="Medicare Ops"
              width={1545}
              height={1999}
              priority
              className="h-full w-full object-contain"
            />
          </span>
          <div>
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-rose-600">
              Medicare Ops · Plan Crosswalk
            </p>
            <h1 className="mt-0.5 text-2xl font-semibold tracking-tight text-zinc-950">
              Qué hacer con cada cliente
            </h1>
            <p className="mt-1 text-sm text-zinc-500">
              Cruce de plan actual y status de Radius con el crosswalk · Datos al{' '}
              {formatReportDate()}
            </p>
          </div>
        </div>

        <div className="no-print flex items-center gap-2">
          <Link
            href="/reportes"
            className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-xs font-semibold text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-800"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Reporte general
          </Link>
          <PrintButton />
        </div>
      </header>

      <section className="report-section grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Total afectados" value={counts.total} />
        <KpiCard label="Cambiar plan" value={counts.change} tone="text-rose-700" />
        <KpiCard label="Chequear área" value={counts.check} tone="text-amber-700" />
        <KpiCard label="Informar" value={counts.inform} tone="text-sky-700" />
        <KpiCard label="Con caso AEP" value={counts.withAep} tone="text-emerald-700" />
        <KpiCard label="Sin caso AEP" value={counts.withoutAep} tone="text-zinc-600" />
      </section>

      <section className="report-section rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Estado en Radius
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Status de la póliza actual. Snapshot de Radius al {RADIUS_STATUS_SNAPSHOT}.
            </p>
          </div>
          <span className="text-[10px] font-medium text-zinc-400">
            Activo = status Active
          </span>
        </div>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SmallStatusMetric
            label="Activos"
            value={counts.active}
            group="active"
          />
          <SmallStatusMetric
            label="No activos"
            value={counts.inactive}
            group="inactive"
          />
          <SmallStatusMetric
            label="En proceso"
            value={counts.process}
            group="process"
          />
          <SmallStatusMetric
            label="Sin dato"
            value={counts.unknown}
            group="unknown"
          />
          <SmallStatusMetric
            label="Activos con AEP"
            value={counts.activeWithAep}
            group="active"
          />
          <SmallStatusMetric
            label="Activos sin AEP"
            value={counts.activeWithoutAep}
            group="active"
          />
        </div>
      </section>

      <section className="report-section grid gap-3 md:grid-cols-3">
        <ActionCard
          action="change"
          count={counts.change}
          activeCount={counts.activeChange}
          extra="Terminated y Consolidated"
        />
        <ActionCard
          action="check"
          count={counts.check}
          activeCount={counts.activeCheck}
          extra="SAR: revisar si el cliente queda fuera del área"
        />
        <ActionCard
          action="inform"
          count={counts.inform}
          activeCount={counts.activeInform}
          extra="SAE: solo informar"
        />
      </section>

      <section className="report-section grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="text-sm font-semibold text-zinc-900">
            Matriz por acción
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Dónde está el trabajo: con AEP vs. solo base de datos.
          </p>

          <table className="mt-3 w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-zinc-200 text-[10px] uppercase tracking-wide text-zinc-400">
                <th className="py-2">Acción</th>
                <th className="py-2 text-right">Activos</th>
                <th className="py-2 text-right">Con AEP</th>
                <th className="py-2 text-right">Sin AEP</th>
                <th className="py-2 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {actionMatrix.map((item) => {
                const meta = CROSSWALK_ACTIONS[item.action];

                return (
                  <tr key={item.action}>
                    <td className="py-2">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.tone}`}
                      >
                        {meta.label}
                      </span>
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums text-emerald-700">
                      {item.active}
                    </td>
                    <td className="py-2 text-right tabular-nums text-zinc-700">
                      {item.withAep}
                    </td>
                    <td className="py-2 text-right tabular-nums text-zinc-500">
                      {item.withoutAep}
                    </td>
                    <td className="py-2 text-right font-semibold tabular-nums text-zinc-900">
                      {item.total}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-xl bg-zinc-50 p-3 text-center">
            <SmallMetric label="AEP abiertos" value={counts.aepOpen} />
            <SmallMetric label="AEP cerrados" value={counts.aepClosed} />
            <SmallMetric label="AEP descartados" value={counts.aepDiscarded} />
          </div>
        </div>

        <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="flex items-center gap-1.5 text-sm font-semibold text-zinc-900">
            <Info className="h-3.5 w-3.5 text-zinc-400" />
            Leyenda de status
          </h2>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Significado y acción recomendada para cada status del crosswalk.
          </p>

          <div className="mt-3 space-y-2.5">
            {Object.entries(CROSSWALK_STATUS_META).map(([status, meta]) => {
              const actionMeta = CROSSWALK_ACTIONS[meta.action] || CROSSWALK_ACTIONS.none;

              return (
                <div key={status} className="border-b border-zinc-100 pb-2.5 last:border-0 last:pb-0">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${meta.tone}`}
                    >
                      {meta.shortLabel}
                    </span>
                    <span className="text-[10px] font-medium text-zinc-500">
                      {actionMeta.label}
                    </span>
                  </div>
                  <p className="mt-1 text-[10px] leading-relaxed text-zinc-500">
                    {meta.description}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      <section className="report-section rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-zinc-900">
          Status de Radius
        </h2>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Status de la póliza que coincide con el plan actual del crosswalk.
          No es el status comercial del cliente.
        </p>

        <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {Object.entries(RADIUS_STATUS_META).map(([status, meta]) => (
            <div
              key={status}
              className="rounded-xl border border-zinc-100 bg-zinc-50/60 p-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex rounded-full px-2 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${meta.tone}`}
                >
                  {meta.label}
                </span>
                <span className="text-xs font-semibold tabular-nums text-zinc-600">
                  {radiusStatusCounts[meta.label] || 0}
                </span>
              </div>
              <p className="mt-1.5 text-[10px] leading-relaxed text-zinc-500">
                {meta.description}
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="report-section rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
        <h2 className="text-sm font-semibold text-zinc-900">
          Status detectados en nuestros clientes
        </h2>
        <p className="mt-0.5 text-[11px] text-zinc-500">
          Cantidad de clientes por status del crosswalk. Un cliente puede tener más de un status.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {Object.entries(CROSSWALK_STATUS_META).map(([status, meta]) => {
            const count = statusCounts[status] || 0;

            if (count === 0) return null;

            return (
              <span
                key={status}
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[10px] font-semibold ring-1 ring-inset ${meta.tone}`}
              >
                {meta.shortLabel}
                <span className="tabular-nums">{count}</span>
              </span>
            );
          })}
        </div>
      </section>

      <CrosswalkTable rows={rows} />

      <footer className="report-section flex flex-col gap-2 border-t border-zinc-200 pt-3 text-[10px] text-zinc-400 sm:flex-row sm:items-center sm:justify-between">
        <p>
          Cruce por contrato-plan. Los clientes sin AEP usan su póliza más reciente de
          Radius. El status de la póliza actual viene del snapshot de Radius al{' '}
          {RADIUS_STATUS_SNAPSHOT}. El crosswalk no incluye estado; verifica el área de
          servicio para los casos SAR.
        </p>
        <p className="no-print inline-flex items-center gap-1">
          <Download className="h-3 w-3" />
          Usa «Descargar PDF» y elige «Guardar como PDF».
        </p>
      </footer>
    </main>
  );
}

function KpiCard({ label, value, tone = 'text-zinc-950' }) {
  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-sm">
      <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400">{label}</p>
      <p className={`mt-1 text-2xl font-semibold leading-none tabular-nums ${tone}`}>
        {value}
      </p>
    </div>
  );
}

function ActionCard({ action, count, activeCount, extra }) {
  const meta = CROSSWALK_ACTIONS[action];

  return (
    <div className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <span
          className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.tone}`}
        >
          {meta.label}
        </span>
        <span className="text-2xl font-semibold tabular-nums text-zinc-900">{count}</span>
      </div>
      <p className="mt-2 text-[11px] leading-relaxed text-zinc-500">{meta.description}</p>
      <p className="mt-1.5 text-[10px] font-medium text-zinc-400">
        <span className="font-semibold text-emerald-700">{activeCount} activos</span>
        {' · '}
        {extra}
      </p>
    </div>
  );
}

function SmallStatusMetric({ label, value, group }) {
  const tone =
    {
      active: 'text-emerald-700',
      inactive: 'text-rose-700',
      process: 'text-sky-700',
      unknown: 'text-zinc-600',
    }[group] || 'text-zinc-900';

  return (
    <div className="rounded-xl border border-zinc-200 bg-white p-3">
      <p className="text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
        {label}
      </p>
      <p className={`mt-1 text-xl font-semibold leading-none tabular-nums ${tone}`}>
        {value}
      </p>
    </div>
  );
}

function SmallMetric({ label, value }) {
  return (
    <div>
      <p className="text-lg font-semibold tabular-nums text-zinc-900">{value}</p>
      <p className="text-[9px] font-medium uppercase tracking-wide text-zinc-400">{label}</p>
    </div>
  );
}
