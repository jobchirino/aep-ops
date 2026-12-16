// src/app/(app)/cancelados-por-verificar/page.jsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Users } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAgents } from '@/lib/users';
import {
  CANCELLATION_REVIEW_STATUSES,
  CANCELLATION_REVIEW_STATUS_BY_VALUE,
} from '@/lib/cancellation-review-statuses';
import ReviewList from './review-list';

export const instant = false;

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function CanceledReviewPage({ searchParams }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  const params = (await searchParams) || {};
  const agentParam = firstValue(params.agent);
  const statusParam = firstValue(params.status);
  const agents = await getAgents();
  const selectedAgent = agents.find((agent) => agent.id === agentParam) || null;
  const selectedStatus = CANCELLATION_REVIEW_STATUS_BY_VALUE[statusParam]
    ? statusParam
    : '';

  const reviews = await prisma.cancellationReview.findMany({
    include: {
      client: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          cell: true,
          city: true,
          state: true,
          email: true,
          radiusUrl: true,
        },
      },
      assignedTo: {
        select: {
          id: true,
          name: true,
          shortCode: true,
        },
      },
    },
    orderBy: {
      client: {
        fullName: 'asc',
      },
    },
  });

  const countByAgent = Object.fromEntries(
    agents.map((agent) => [
      agent.id,
      reviews.filter((review) => review.assignedToId === agent.id).length,
    ])
  );
  const agentScopedReviews = selectedAgent
    ? reviews.filter((review) => review.assignedToId === selectedAgent.id)
    : reviews;
  const countByStatus = Object.fromEntries(
    CANCELLATION_REVIEW_STATUSES.map((status) => [
      status.value,
      agentScopedReviews.filter((review) => review.status === status.value).length,
    ])
  );
  const visibleReviews = selectedStatus
    ? agentScopedReviews.filter((review) => review.status === selectedStatus)
    : agentScopedReviews;

  function filterHref({ agentId = selectedAgent?.id || '', status = selectedStatus }) {
    const nextParams = new URLSearchParams();

    if (agentId) nextParams.set('agent', agentId);
    if (status) nextParams.set('status', status);

    const query = nextParams.toString();
    return query ? `/cancelados-por-verificar?${query}` : '/cancelados-por-verificar';
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex flex-col gap-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-rose-600 dark:text-rose-400">
            Medicare Ops · Verificación
          </p>
          <h1 className="text-2xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
            Cancelados por verificar
          </h1>
          <p className="max-w-3xl text-sm text-zinc-500 dark:text-zinc-400">
            {reviews.length} clientes con última póliza Termed o Canceled sin
            fecha en notas. Asignados 1/3 entre Job, Maria y Gabriela.
          </p>
        </div>

        <Link
          href="/"
          className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-3.5 py-2.5 text-xs font-semibold text-zinc-600 shadow-sm transition hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600"
        >
          Volver al dashboard
        </Link>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Link
          href={filterHref({ agentId: '' })}
          className={`flex items-center gap-3 rounded-2xl border p-4 shadow-sm transition ${
            !selectedAgent
              ? 'border-sky-300 bg-sky-50/60 ring-2 ring-sky-500/10 dark:border-sky-500/40 dark:bg-sky-500/5'
              : 'border-zinc-200 bg-white hover:border-sky-200 hover:bg-sky-50/30 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-sky-500/30 dark:hover:bg-sky-500/5'
          }`}
        >
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            <Users className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-2xl font-semibold leading-none tabular-nums text-zinc-900 dark:text-zinc-50">
              {reviews.length}
            </p>
            <p className="mt-1 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">
              Total
            </p>
          </div>
        </Link>

        {agents.map((agent) => {
          const active = selectedAgent?.id === agent.id;
          const isCurrentUser = user.id === agent.id;

          return (
            <Link
              key={agent.id}
              href={filterHref({
                agentId: active ? '' : agent.id,
                status: selectedStatus,
              })}
              className={`flex items-center gap-3 rounded-2xl border p-4 shadow-sm transition ${
                active
                  ? 'border-sky-300 bg-sky-50/60 ring-2 ring-sky-500/10 dark:border-sky-500/40 dark:bg-sky-500/5'
                  : 'border-zinc-200 bg-white hover:border-sky-200 hover:bg-sky-50/30 dark:border-zinc-800 dark:bg-zinc-900 dark:hover:border-sky-500/30 dark:hover:bg-sky-500/5'
              }`}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sm font-semibold text-sky-700 dark:bg-sky-500/10 dark:text-sky-300">
                {agent.shortCode}
              </span>
              <div className="min-w-0">
                <p className="text-2xl font-semibold leading-none tabular-nums text-zinc-900 dark:text-zinc-50">
                  {countByAgent[agent.id] || 0}
                </p>
                <p className="mt-1 truncate text-xs font-medium text-zinc-600 dark:text-zinc-300">
                  {agent.name}
                  {isCurrentUser ? ' · Tú' : ''}
                </p>
              </div>
            </Link>
          );
        })}
      </section>

      <section className="flex flex-wrap items-center gap-2 rounded-2xl border border-zinc-200 bg-white p-3 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <span className="px-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
          Estado
        </span>
        <Link
          href={filterHref({ status: '' })}
          className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
            !selectedStatus
              ? 'bg-zinc-900 text-white ring-zinc-900 dark:bg-zinc-50 dark:text-zinc-900 dark:ring-zinc-50'
              : 'bg-zinc-50 text-zinc-600 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700'
          }`}
        >
          Todos
          <span className="tabular-nums opacity-70">{agentScopedReviews.length}</span>
        </Link>
        {CANCELLATION_REVIEW_STATUSES.map((status) => (
          <Link
            key={status.value}
            href={filterHref({
              status: selectedStatus === status.value ? '' : status.value,
            })}
            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset transition ${
              selectedStatus === status.value
                ? `${status.className} ring-2`
                : 'bg-zinc-50 text-zinc-600 ring-zinc-200 hover:bg-zinc-100 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700'
            }`}
          >
            {status.label}
            <span className="tabular-nums opacity-70">
              {countByStatus[status.value] || 0}
            </span>
          </Link>
        ))}
      </section>

      <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-4 py-3 dark:border-zinc-800">
          <h2 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
            Listado de clientes
          </h2>
          <span className="rounded-full bg-zinc-100 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
            {visibleReviews.length}
          </span>
          {selectedAgent ? (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              · Asignados a {selectedAgent.name}
            </span>
          ) : (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              · Todos los agentes
            </span>
          )}
          {selectedStatus ? (
            <span className="text-[11px] text-zinc-500 dark:text-zinc-400">
              · {CANCELLATION_REVIEW_STATUS_BY_VALUE[selectedStatus].label}
            </span>
          ) : null}
        </div>

        <ReviewList reviews={visibleReviews} currentUserId={user.id} />
      </section>
    </div>
  );
}
