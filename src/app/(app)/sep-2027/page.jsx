// src/app/(app)/sep-2027/page.jsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Ban,
  ChevronLeft,
  ChevronRight,
  Info,
  MapPin,
  RefreshCw,
  Users,
} from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { getDashboardData } from '@/lib/dashboard';
import { getAgents } from '@/lib/users';
import {
  CASE_STAGES,
  CASE_STAGE_BY_VALUE,
} from '@/lib/case-stages';
import {
  CASE_SUBCATEGORIES,
  CASE_SUBCATEGORY_BY_VALUE,
  SEP_CATEGORIES,
  SEP_CATEGORY_BY_VALUE,
} from '@/lib/case-categories';
import { SAR_FILTER_VALUES } from '@/lib/sar-statuses';
import { getTodayRangeUtc } from '@/lib/datetime';
import CaseRow from '@/components/case-row';
import CaseFilters from '../case-filters';
import CaseSearch from '../case-search';

export const instant = false;

const PAGE_SIZE = 50;

const CATEGORY_CARDS = [
  {
    category: 'NO_RENOVABLE',
    label: 'No renovables',
    Icon: RefreshCw,
    iconClassName: 'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
  },
  {
    category: 'SAR',
    label: 'SAR',
    Icon: MapPin,
    iconClassName: 'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
  },
  {
    category: 'SAE',
    label: 'SAE',
    Icon: Info,
    iconClassName: 'bg-sky-50 text-sky-600 dark:bg-sky-500/10 dark:text-sky-300',
  },
];

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function SepDashboardPage({ searchParams }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  const params = (await searchParams) || {};
  const stageParam = firstValue(params.stage);
  const agentParam = firstValue(params.agent);
  const categoryParam = firstValue(params.category);
  const subcategoryParam = firstValue(params.subcategory);
  const queryParam = firstValue(params.q);
  const pageParam = firstValue(params.page);
  const activeParam = firstValue(params.active);
  const sarParam = firstValue(params.sar);

  const activeOnly = activeParam === '1';
  const stage = CASE_STAGE_BY_VALUE[stageParam] ? stageParam : '';
  const agent = ['all', 'mine', 'unassigned'].includes(agentParam)
    ? agentParam
    : 'all';
  const category = SEP_CATEGORY_BY_VALUE[categoryParam] ? categoryParam : '';
  const sarStatus =
    category === 'SAR' && SAR_FILTER_VALUES.has(sarParam) ? sarParam : '';
  const subcategory = CASE_SUBCATEGORY_BY_VALUE[subcategoryParam]
    ? subcategoryParam
    : '';
  const searchTerm =
    typeof queryParam === 'string' ? queryParam.trim().slice(0, 80) : '';

  const [{ cases, stats, totalCases }, agents] = await Promise.all([
    getDashboardData({
      campaign: 'SEP_2027',
      stage,
      agent,
      category,
      subcategory,
      activeOnly,
      sarStatus,
      excludeAepConclusive: true,
      userId: user.id,
      searchTerm,
    }),
    getAgents(),
  ]);

  const countByCategory = (categoryValue) => {
    if (categoryValue === 'NO_RENOVABLE') return stats.noRenovable;
    if (categoryValue === 'SAR') return stats.sar;
    if (categoryValue === 'SAE') return stats.sae;
    return 0;
  };

  const categoryHref = (nextCategory) => {
    const nextParams = new URLSearchParams();
    const targetCategory = nextCategory === category ? '' : nextCategory;

    if (targetCategory) nextParams.set('category', targetCategory);
    if (targetCategory === 'SAR' && sarStatus) nextParams.set('sar', sarStatus);
    if (subcategory) nextParams.set('subcategory', subcategory);
    if (activeOnly) nextParams.set('active', '1');
    if (stage) nextParams.set('stage', stage);
    if (agent !== 'all') nextParams.set('agent', agent);
    if (searchTerm) nextParams.set('q', searchTerm);

    const query = nextParams.toString();
    return query ? `/sep-2027?${query}` : '/sep-2027';
  };

  const activeHref = (nextActive) => {
    const nextParams = new URLSearchParams();

    if (nextActive) nextParams.set('active', '1');
    if (category) nextParams.set('category', category);
    if (category === 'SAR' && sarStatus) nextParams.set('sar', sarStatus);
    if (subcategory) nextParams.set('subcategory', subcategory);
    if (stage) nextParams.set('stage', stage);
    if (agent !== 'all') nextParams.set('agent', agent);
    if (searchTerm) nextParams.set('q', searchTerm);

    const query = nextParams.toString();
    return query ? `/sep-2027?${query}` : '/sep-2027';
  };

  const requestedPage = Number.parseInt(String(pageParam || '1'), 10);
  const totalPages = Math.max(1, Math.ceil(cases.length / PAGE_SIZE));
  const currentPage = Math.min(
    Math.max(Number.isNaN(requestedPage) ? 1 : requestedPage, 1),
    totalPages
  );
  const startIndex = (currentPage - 1) * PAGE_SIZE;
  const visibleCases = cases.slice(startIndex, startIndex + PAGE_SIZE);
  const showingFrom = cases.length ? startIndex + 1 : 0;
  const showingTo = Math.min(startIndex + PAGE_SIZE, cases.length);

  function pageHref(nextPage) {
    const nextParams = new URLSearchParams();

    if (category) nextParams.set('category', category);
    if (category === 'SAR' && sarStatus) nextParams.set('sar', sarStatus);
    if (subcategory) nextParams.set('subcategory', subcategory);
    if (activeOnly) nextParams.set('active', '1');
    if (stage) nextParams.set('stage', stage);
    if (agent !== 'all') nextParams.set('agent', agent);
    if (searchTerm) nextParams.set('q', searchTerm);
    if (nextPage > 1) nextParams.set('page', String(nextPage));

    const query = nextParams.toString();
    return query ? `/sep-2027?${query}` : '/sep-2027';
  }

  const followUpNow = new Date();
  const followUpEndOfToday = getTodayRangeUtc(followUpNow).end;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-amber-600 dark:text-amber-400">
            SEP 2027 · Operación
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Dashboard de casos SEP
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {totalCases} casos cargados. No se incluyen clientes con caso AEP
            cerrado o descartado. Mismas etapas, asignación y seguimiento que
            AEP.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-600 shadow-sm transition hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600"
        >
          Ver AEP 2027
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <SummaryCard
          label={activeOnly ? 'Total SEP · activos' : 'Total SEP'}
          value={totalCases}
          tone="text-zinc-950"
        />
        {CATEGORY_CARDS.map((card) => (
          <StatCard
            key={card.category}
            label={card.label}
            value={countByCategory(card.category)}
            Icon={card.Icon}
            iconClassName={card.iconClassName}
            href={categoryHref(card.category)}
            active={category === card.category}
          />
        ))}
        <StatCard
          label="Activos Radius"
          value={stats.active}
          Icon={Users}
          iconClassName="bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300"
          href={activeHref(!activeOnly)}
          active={activeOnly}
          title={
            activeOnly
              ? 'Quitar filtro de activos'
              : 'Ver solo clientes activos en Radius'
          }
        />
      </section>

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 px-1">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Casos operativos
          </h2>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {cases.length}
          </span>
          {stage || agent !== 'all' || category || subcategory || sarStatus || activeOnly || searchTerm ? (
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
              filtrados
            </span>
          ) : null}
          {activeOnly ? (
            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-700 ring-1 ring-inset ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/30">
              Solo activos
            </span>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <CaseSearch
            currentQuery={searchTerm}
            currentStage={stage}
            currentAgent={agent}
            currentCategory={category}
            currentSubcategory={subcategory}
            currentActive={activeOnly}
            currentSar={sarStatus}
            basePath="/sep-2027"
          />
          <CaseFilters
            stages={CASE_STAGES}
            categories={SEP_CATEGORIES}
            subcategories={CASE_SUBCATEGORIES}
            currentStage={stage}
            currentAgent={agent}
            currentCategory={category}
            currentSubcategory={subcategory}
            currentSearch={searchTerm}
            currentActive={activeOnly}
            currentSar={sarStatus}
            basePath="/sep-2027"
          />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[980px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Plan actual</th>
                <th className="px-4 py-3">Agente</th>
                <th className="px-4 py-3">Última nota</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {cases.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-14 text-center">
                    <Ban className="mx-auto h-8 w-8 text-zinc-300 dark:text-zinc-600" />
                    <p className="mt-2 text-sm font-medium text-zinc-600 dark:text-zinc-300">
                      {searchTerm
                        ? `No hay casos para “${searchTerm}”`
                        : 'No hay casos con estos filtros'}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                      Prueba con otro nombre, etapa o categoría.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleCases.map((aepCase) => (
                  <CaseRow
                    key={aepCase.id}
                    aepCase={aepCase}
                    agents={agents}
                    now={followUpNow}
                    endOfToday={followUpEndOfToday}
                    showCategory
                    showAepAttempt
                  />
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col gap-2 border-t border-zinc-200 px-4 py-3 text-[11px] text-zinc-500 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:text-zinc-400">
          <p>
            Mostrando {showingFrom}–{showingTo} de {cases.length} casos
          </p>
          {totalPages > 1 ? (
            <div className="flex items-center gap-2">
              <Link
                href={pageHref(currentPage - 1)}
                aria-disabled={currentPage <= 1}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                  currentPage <= 1
                    ? 'pointer-events-none border-zinc-200 text-zinc-300 dark:border-zinc-800 dark:text-zinc-600'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Anterior
              </Link>
              <span className="tabular-nums">
                Página {currentPage} de {totalPages}
              </span>
              <Link
                href={pageHref(currentPage + 1)}
                aria-disabled={currentPage >= totalPages}
                className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-semibold transition ${
                  currentPage >= totalPages
                    ? 'pointer-events-none border-zinc-200 text-zinc-300 dark:border-zinc-800 dark:text-zinc-600'
                    : 'border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300'
                }`}
              >
                Siguiente
                <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
}

function SummaryCard({ label, value, tone, Icon }) {
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      {Icon ? (
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/10 dark:text-emerald-300">
          <Icon className="h-5 w-5" />
        </span>
      ) : null}
      <div className="min-w-0">
        <p className={`text-2xl font-semibold leading-none tabular-nums ${tone || 'text-zinc-900 dark:text-zinc-50'}`}>
          {value}
        </p>
        <p className="mt-1 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">
          {label}
        </p>
      </div>
    </div>
  );
}

function StatCard({ label, value, Icon, iconClassName, href, active, title }) {
  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      title={title || (active ? `Quitar filtro de ${label}` : `Filtrar por ${label}`)}
      className={`group flex items-center gap-3 rounded-2xl border p-4 shadow-sm transition ${
        active
          ? 'border-sky-300 bg-sky-50/60 ring-2 ring-sky-500/10 dark:border-sky-500/40 dark:bg-sky-500/5'
          : 'border-zinc-200 bg-white hover:border-sky-200 hover:bg-sky-50/30 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-sky-500/30 dark:hover:bg-sky-500/5'
      }`}
    >
      <span
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${iconClassName}`}
      >
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="text-2xl font-semibold leading-none tabular-nums text-zinc-900 dark:text-zinc-50">
          {value}
        </p>
        <p className="mt-1 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">
          {label}
        </p>
      </div>
      {active ? (
        <span className="ml-auto shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
          Filtro
        </span>
      ) : null}
    </Link>
  );
}
