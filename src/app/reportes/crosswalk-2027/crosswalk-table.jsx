'use client';

// src/app/reportes/crosswalk-2027/crosswalk-table.jsx
import { useMemo, useState } from 'react';
import { ExternalLink, Search } from 'lucide-react';
import {
  CROSSWALK_ACTIONS,
  RADIUS_STATUS_GROUPS,
  radiusStatusMeta,
  statusMeta,
} from '@/lib/crosswalk';

const inputClasses =
  'rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs text-zinc-700 shadow-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20';

function ActionBadge({ action }) {
  const meta = CROSSWALK_ACTIONS[action] || CROSSWALK_ACTIONS.none;

  return (
    <span
      className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.tone}`}
    >
      {meta.label}
    </span>
  );
}

function StatusBadges({ statuses }) {
  return (
    <div className="flex flex-wrap gap-1">
      {statuses.map((status) => {
        const meta = statusMeta(status);

        return (
          <span
            key={status}
            title={meta.description}
            className={`inline-flex rounded-full px-1.5 py-0.5 text-[9px] font-semibold ring-1 ring-inset ${meta.tone}`}
          >
            {meta.shortLabel}
          </span>
        );
      })}
    </div>
  );
}

function AepCell({ row }) {
  if (!row.hasAep) {
    return (
      <span className="inline-flex rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-500">
        Sin caso AEP
      </span>
    );
  }

  const stageLabel = row.stage
    ? row.stage.replaceAll('_', ' ').toLowerCase()
    : 'sin etapa';

  return (
    <div className="space-y-0.5">
      <p className="text-[11px] font-medium text-zinc-700">
        {row.category || 'AEP'} · {stageLabel}
      </p>
      <p className="text-[10px] text-zinc-400">
        {row.assignedTo || 'Sin agente'}
      </p>
      {row.targetPlan ? (
        <p className="text-[10px] text-emerald-700">Target: {row.targetPlan}</p>
      ) : null}
    </div>
  );
}

function RadiusStatusCell({ row }) {
  const meta = radiusStatusMeta(row.radiusStatus, row.radiusStatusMatched);

  return (
    <div className="space-y-1">
      <span
        title={meta.description}
        className={`inline-flex whitespace-nowrap rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${meta.tone}`}
      >
        {meta.label}
      </span>
      {row.radiusStatusEffective ? (
        <p className="text-[9px] text-zinc-400">
          Efectivo: {row.radiusStatusEffective}
        </p>
      ) : null}
      {!row.radiusStatusMatched && row.radiusLatestPlanName ? (
        <p className="max-w-[190px] text-[9px] leading-snug text-violet-600">
          Radius: {row.radiusLatestPlanName}
        </p>
      ) : null}
    </div>
  );
}

export default function CrosswalkTable({ rows }) {
  const [query, setQuery] = useState('');
  const [action, setAction] = useState('all');
  const [aepFilter, setAepFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');

  const states = useMemo(
    () =>
      [...new Set(rows.map((row) => row.state).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'es')
      ),
    [rows]
  );

  const statusCounts = useMemo(() => {
    const counts = {
      all: rows.length,
      active: 0,
      inactive: 0,
      process: 0,
      unknown: 0,
    };

    for (const row of rows) {
      const group = row.radiusStatusGroup || 'unknown';
      counts[group] = (counts[group] || 0) + 1;
    }

    return counts;
  }, [rows]);

  const hasFilters =
    query !== '' ||
    action !== 'all' ||
    aepFilter !== 'all' ||
    stateFilter !== 'all' ||
    statusFilter !== 'all';

  function clearFilters() {
    setQuery('');
    setAction('all');
    setAepFilter('all');
    setStateFilter('all');
    setStatusFilter('all');
  }

  const filteredRows = useMemo(() => {
    const term = query.trim().toLowerCase();

    return rows.filter((row) => {
      if (action !== 'all' && row.action !== action) return false;
      if (aepFilter === 'aep' && !row.hasAep) return false;
      if (aepFilter === 'no-aep' && row.hasAep) return false;
      if (stateFilter !== 'all' && row.state !== stateFilter) return false;
      if (
        statusFilter !== 'all' &&
        (row.radiusStatusGroup || 'unknown') !== statusFilter
      ) {
        return false;
      }

      if (!term) return true;

      return [
        row.name,
        row.state,
        row.planId,
        row.planName,
        row.previousPlanName,
        row.crosswalkPlanName,
        row.radiusStatus,
        row.radiusStatusEffective,
        row.radiusLatestPlanName,
        row.targetPlan,
        row.category,
        row.stage,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(term));
    });
  }, [rows, query, action, aepFilter, stateFilter, statusFilter]);

  return (
    <section className="report-section overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm">
      <div className="border-b border-zinc-200 px-4 py-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-zinc-900">
              Detalle de clientes afectados
            </h2>
            <p className="mt-0.5 text-[11px] text-zinc-500">
              Plan actual, status de Radius, cruce con el crosswalk y acción recomendada.
            </p>
          </div>

          <div className="no-print flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Buscar cliente, plan o status…"
                aria-label="Buscar cliente, plan o status"
                className={`${inputClasses} w-full pl-8 sm:w-56`}
              />
            </div>

            <select
              value={action}
              onChange={(event) => setAction(event.target.value)}
              aria-label="Filtrar por acción"
              className={inputClasses}
            >
              <option value="all">Todas las acciones</option>
              <option value="change">Cambiar plan</option>
              <option value="check">Chequear área</option>
              <option value="inform">Informar</option>
            </select>

            <select
              value={aepFilter}
              onChange={(event) => setAepFilter(event.target.value)}
              aria-label="Filtrar por caso AEP"
              className={inputClasses}
            >
              <option value="all">Con y sin AEP</option>
              <option value="aep">Con caso AEP</option>
              <option value="no-aep">Sin caso AEP</option>
            </select>

            <select
              value={stateFilter}
              onChange={(event) => setStateFilter(event.target.value)}
              aria-label="Filtrar por estado"
              className={inputClasses}
            >
              <option value="all">Todos los estados</option>
              {states.map((state) => (
                <option key={state} value={state}>
                  {state}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="no-print mt-3 flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStatusFilter('all')}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
              statusFilter === 'all'
                ? 'border-zinc-900 bg-zinc-900 text-white'
                : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'
            }`}
          >
            Todos
            <span className="tabular-nums">{statusCounts.all}</span>
          </button>
          {Object.entries(RADIUS_STATUS_GROUPS).map(([key, meta]) => (
            <button
              key={key}
              type="button"
              onClick={() => setStatusFilter(key)}
              title={meta.description}
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[10px] font-semibold transition ${
                statusFilter === key
                  ? 'border-zinc-900 bg-zinc-900 text-white'
                  : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300'
              }`}
            >
              {meta.label}
              <span className="tabular-nums">{statusCounts[key] || 0}</span>
            </button>
          ))}
        </div>

        <div className="mt-2 flex items-center justify-between gap-2">
          <p className="text-[10px] text-zinc-400">
            Mostrando {filteredRows.length} de {rows.length} clientes.
          </p>
          {hasFilters ? (
            <button
              type="button"
              onClick={clearFilters}
              className="no-print text-[10px] font-semibold text-sky-700 transition hover:text-sky-900"
            >
              Limpiar filtros
            </button>
          ) : null}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[1250px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50 text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
              <th className="px-4 py-2.5">Cliente</th>
              <th className="px-3 py-2.5">Plan actual</th>
              <th className="px-3 py-2.5">Status Radius</th>
              <th className="px-3 py-2.5">Cruce con crosswalk</th>
              <th className="px-3 py-2.5">Acción</th>
              <th className="px-3 py-2.5">Caso AEP</th>
              <th className="px-3 py-2.5">Radius</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100">
            {filteredRows.map((row) => (
              <tr key={row.id} className="align-top">
                <td className="px-4 py-3">
                  <p className="font-semibold text-zinc-800">{row.name}</p>
                  <p className="mt-0.5 text-[10px] text-zinc-400">
                    {row.state || 'Sin estado'}
                  </p>
                </td>

                <td className="px-3 py-3">
                  <p className="font-mono text-[10px] font-semibold text-zinc-700">
                    {row.planId || '—'}
                  </p>
                  <p className="mt-0.5 max-w-[240px] text-[11px] text-zinc-500">
                    {row.planName || '—'}
                  </p>
                </td>

                <td className="px-3 py-3">
                  <RadiusStatusCell row={row} />
                </td>

                <td className="px-3 py-3">
                  <p className="max-w-[260px] text-[11px] text-zinc-600">
                    {row.previousPlanName || row.crosswalkPlanName || '—'}
                  </p>
                  {row.crosswalkPlanName &&
                  !/^(TERMINATED|NEW)$/i.test(row.crosswalkPlanName) &&
                  row.crosswalkPlanName !== row.previousPlanName ? (
                    <p className="mt-0.5 max-w-[260px] text-[10px] text-zinc-400">
                      → {row.crosswalkPlanName}
                    </p>
                  ) : null}
                  <div className="mt-1">
                    <StatusBadges statuses={row.statuses} />
                  </div>
                </td>

                <td className="px-3 py-3">
                  <ActionBadge action={row.action} />
                </td>

                <td className="px-3 py-3">
                  <AepCell row={row} />
                </td>

                <td className="px-3 py-3">
                  {row.radiusUrl ? (
                    <a
                      href={row.radiusUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 whitespace-nowrap rounded-lg border border-sky-200 bg-sky-50 px-2 py-1.5 text-[10px] font-semibold text-sky-700 transition hover:border-sky-300 hover:bg-sky-100"
                    >
                      Abrir Radius
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : (
                    <span className="text-[10px] text-zinc-400">Sin link</span>
                  )}
                </td>
              </tr>
            ))}

            {filteredRows.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-10 text-center text-xs text-zinc-400">
                  No hay clientes con esos filtros.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </div>
    </section>
  );
}
