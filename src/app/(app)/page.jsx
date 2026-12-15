// src/app/(app)/page.jsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  Ban,
  HeartPulse,
  Inbox,
  PhoneIncoming,
  Plus,
  RefreshCw,
  Target,
} from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { getDashboardData } from '@/lib/dashboard';
import { getAgents } from '@/lib/users';
import { CASE_STAGES, CASE_STAGE_BY_VALUE } from '@/lib/case-stages';
import { CASE_CATEGORY_BY_VALUE } from '@/lib/case-categories';
import { getTodayRangeUtc } from '@/lib/datetime';
import { Progress } from '@/components/ui/progress';
import CaseRow from '@/components/case-row';
import CaseFilters from './case-filters';
import CaseSearch from './case-search';

export const instant = false;

const AEP_GOAL = 50;

const CATEGORY_CARDS = [
  {
    category: 'NO_RENOVABLE',
    label: 'No renovable',
    Icon: RefreshCw,
    iconClassName:
      'bg-rose-50 text-rose-600 dark:bg-rose-500/10 dark:text-rose-300',
  },
  {
    category: 'NO_COMISIONABLE',
    label: 'No comisionable',
    Icon: Ban,
    iconClassName:
      'bg-amber-50 text-amber-600 dark:bg-amber-500/10 dark:text-amber-300',
  },
  {
    category: 'CLOVER_REENROLL',
    label: 'Clover ReEnroll',
    Icon: HeartPulse,
    iconClassName:
      'bg-violet-50 text-violet-600 dark:bg-violet-500/10 dark:text-violet-300',
    caption: 'Re-enroll 2027',
  },
  {
    category: 'CANCELADO',
    label: 'Cancelado',
    Icon: Inbox,
    iconClassName:
      'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300',
  },
  {
    category: 'ENTRANTE',
    label: 'Entrantes',
    Icon: PhoneIncoming,
    iconClassName:
      'bg-cyan-50 text-cyan-600 dark:bg-cyan-500/10 dark:text-cyan-300',
    caption: 'No cuentan para la meta',
  },
];

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function DashboardPage({ searchParams }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  const params = (await searchParams) || {};
  const stageParam = firstValue(params.stage);
  const agentParam = firstValue(params.agent);
  const categoryParam = firstValue(params.category);
  const queryParam = firstValue(params.q);

  const stage = CASE_STAGE_BY_VALUE[stageParam] ? stageParam : '';
  const agent = ['all', 'mine', 'unassigned'].includes(agentParam) ? agentParam : 'all';
  const category = CASE_CATEGORY_BY_VALUE[categoryParam] ? categoryParam : '';
  const searchTerm =
    typeof queryParam === 'string' ? queryParam.trim().slice(0, 80) : '';

  const [{ cases, stats, totalCases }, agents] = await Promise.all([
    getDashboardData({
      campaign: 'AEP_2027',
      stage,
      agent,
      category,
      userId: user.id,
      searchTerm,
    }),
    getAgents(),
  ]);

  const countByCategory = (category) => {
    if (category === 'NO_RENOVABLE') return stats.noRenovable;
    if (category === 'NO_COMISIONABLE') return stats.noComisionable;
    if (category === 'CLOVER_REENROLL') return stats.cloverReenroll;
    if (category === 'CANCELADO') return stats.cancelado;
    if (category === 'ENTRANTE') return stats.entrante;
    return 0;
  };

  const categoryHref = (nextCategory) => {
    const nextParams = new URLSearchParams();
    const targetCategory = nextCategory === category ? '' : nextCategory;

    if (targetCategory) nextParams.set('category', targetCategory);
    if (stage) nextParams.set('stage', stage);
    if (agent !== 'all') nextParams.set('agent', agent);
    if (searchTerm) nextParams.set('q', searchTerm);

    const query = nextParams.toString();
    return query ? `/?${query}` : '/';
  };

  const closedDocsCount = stats.closed;
  const goalPercent = Math.min(100, Math.round((closedDocsCount / AEP_GOAL) * 100));
  const followUpNow = new Date();
  const followUpEndOfToday = getTodayRangeUtc(followUpNow).end;

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-sky-600 dark:text-sky-400">
            AEP 2027 · Operación
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Dashboard de casos
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            {totalCases} casos cargados. Filtra por etapa o agente y registra el seguimiento
            directamente desde la tabla.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/cancelados-por-verificar"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700 shadow-sm transition hover:border-rose-300 hover:bg-rose-100 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300"
          >
            Cancelados por verificar
          </Link>
          <Link
            href="/sep-2027"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-semibold text-amber-700 shadow-sm transition hover:border-amber-300 hover:bg-amber-100 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300"
          >
            Ver SEP 2027
          </Link>
          <Link
            href="/cases/new"
            className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/30"
          >
            <Plus className="h-4 w-4" />
            Nuevo caso AEP
          </Link>
        </div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {CATEGORY_CARDS.map((card) => (
          <StatCard
            key={card.category}
            label={card.label}
            value={countByCategory(card.category)}
            Icon={card.Icon}
            iconClassName={card.iconClassName}
            caption={card.caption}
            href={categoryHref(card.category)}
            active={category === card.category}
          />
        ))}
      </section>

      <GoalCard count={closedDocsCount} goal={AEP_GOAL} percent={goalPercent} />

      <section className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 px-1">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Casos operativos
          </h2>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {cases.length}
          </span>
          {stage || agent !== 'all' || category || searchTerm ? (
            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">filtrados</span>
          ) : null}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
          <CaseSearch
            currentQuery={searchTerm}
            currentStage={stage}
            currentAgent={agent}
            currentCategory={category}
          />
          <CaseFilters
            stages={CASE_STAGES}
            currentStage={stage}
            currentAgent={agent}
            currentCategory={category}
            currentSearch={searchTerm}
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
                    <Inbox className="mx-auto h-8 w-8 text-zinc-300 dark:text-zinc-600" />
                    <p className="mt-2 text-sm font-medium text-zinc-600 dark:text-zinc-300">
                      {searchTerm
                        ? `No hay casos para “${searchTerm}”`
                        : 'No hay casos con estos filtros'}
                    </p>
                    <p className="mt-0.5 text-xs text-zinc-400 dark:text-zinc-500">
                      {searchTerm
                        ? 'Prueba con otro nombre o teléfono, o limpia la búsqueda.'
                        : 'Cambia la etapa o el agente para ver otros resultados.'}
                    </p>
                  </td>
                </tr>
              ) : (
                cases.map((aepCase) => (
                  <CaseRow
                    key={aepCase.id}
                    aepCase={aepCase}
                    agents={agents}
                    now={followUpNow}
                    endOfToday={followUpEndOfToday}
                  />
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

function StatCard({ label, value, Icon, iconClassName, caption, href, active }) {
  const content = (
    <>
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
        {caption ? (
          <p className="truncate text-[10px] text-zinc-400 dark:text-zinc-500">{caption}</p>
        ) : null}
      </div>
      {active ? (
        <span className="ml-auto shrink-0 rounded-full bg-sky-100 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
          Filtro
        </span>
      ) : null}
    </>
  );

  if (!href) {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-zinc-200 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        {content}
      </div>
    );
  }

  return (
    <Link
      href={href}
      aria-current={active ? 'true' : undefined}
      title={active ? `Quitar filtro de ${label}` : `Filtrar por ${label}`}
      className={`group flex items-center gap-3 rounded-2xl border p-4 shadow-sm transition ${
        active
          ? 'border-sky-300 bg-sky-50/60 ring-2 ring-sky-500/10 dark:border-sky-500/40 dark:bg-sky-500/5'
          : 'border-zinc-200 bg-white hover:border-sky-200 hover:bg-sky-50/30 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-sky-500/30 dark:hover:bg-sky-500/5'
      }`}
    >
      {content}
    </Link>
  );
}

function GoalCard({ count, goal, percent }) {
  const goalReached = count >= goal;

  return (
    <div className="rounded-2xl border border-emerald-200 bg-gradient-to-br from-emerald-50 via-white to-teal-50 p-4 shadow-sm dark:border-emerald-500/30 dark:from-emerald-500/10 dark:via-zinc-900 dark:to-teal-500/10">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-white shadow-sm">
            <Target className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase leading-tight tracking-wide text-emerald-700 dark:text-emerald-300">
              Meta de Aplicaciones AEP
            </p>
            <p className="mt-0.5 text-[10px] text-emerald-600/80 dark:text-emerald-300/70">
              Progreso de cierres · No incluye Entrantes
            </p>
          </div>
        </div>

        <div className="flex items-baseline gap-2 sm:justify-end">
          <span className="text-3xl font-semibold leading-none tabular-nums text-zinc-900 dark:text-zinc-50">
            {count}
          </span>
          <span className="text-xs text-zinc-500 dark:text-zinc-400">
            de {goal} aplicaciones
          </span>
          <span className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">
            {percent}%
          </span>
        </div>
      </div>

      <Progress
        value={percent}
        aria-label={`Meta de aplicaciones AEP: ${count} de ${goal}`}
        className="mt-3 h-2.5 bg-emerald-100 dark:bg-emerald-500/15"
        indicatorClassName="bg-emerald-600"
      />

      <p className="mt-1.5 text-[10px] text-emerald-700/80 dark:text-emerald-300/70">
        {goalReached
          ? '¡Meta alcanzada!'
          : `${goal - count} aplicaciones para alcanzar la meta`}
      </p>
    </div>
  );
}
