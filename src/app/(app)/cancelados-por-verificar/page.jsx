// src/app/(app)/cancelados-por-verificar/page.jsx
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ExternalLink, Phone, Users } from 'lucide-react';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import { getAgents } from '@/lib/users';

export const instant = false;

const PLAN_STATUS_STYLES = {
  Termed: {
    label: 'Termed',
    className:
      'bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:ring-amber-500/30',
  },
  Canceled: {
    label: 'Canceled',
    className:
      'bg-rose-50 text-rose-700 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:ring-rose-500/30',
  },
};

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

function displayPhone(client) {
  const phone = client.cell || client.phone || '';
  if (client.phone && client.cell && client.phone !== client.cell) {
    return `${client.phone} / ${client.cell}`;
  }
  return phone;
}

function callPhone(client) {
  return client.cell || client.phone || '';
}

export default async function CanceledReviewPage({ searchParams }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect('/login');
  }

  const params = (await searchParams) || {};
  const agentParam = firstValue(params.agent);
  const agents = await getAgents();
  const selectedAgent = agents.find((agent) => agent.id === agentParam) || null;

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
  const visibleReviews = selectedAgent
    ? reviews.filter((review) => review.assignedToId === selectedAgent.id)
    : reviews;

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
          href="/cancelados-por-verificar"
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
              href={
                active
                  ? '/cancelados-por-verificar'
                  : `/cancelados-por-verificar?agent=${agent.id}`
              }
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
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[1040px] border-collapse text-left">
            <thead>
              <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
                <th className="px-4 py-3">Cliente</th>
                <th className="px-4 py-3">Plan actual</th>
                <th className="px-4 py-3">Asignado</th>
                <th className="px-4 py-3 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {visibleReviews.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-14 text-center">
                    <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                      No hay clientes para este agente.
                    </p>
                  </td>
                </tr>
              ) : (
                visibleReviews.map((review) => {
                  const client = review.client;
                  const statusInfo =
                    PLAN_STATUS_STYLES[review.lastPlanStatus] || {
                      label: review.lastPlanStatus || 'Sin status',
                      className:
                        'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
                    };
                  const phone = displayPhone(client);
                  const callNumber = callPhone(client);
                  const isCurrentUser = review.assignedToId === user.id;

                  return (
                    <tr
                      key={review.id}
                      className="align-top transition hover:bg-zinc-50/70 dark:hover:bg-zinc-800/30"
                    >
                      <td className="px-4 py-3">
                        <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                          {client.fullName || 'Cliente sin nombre'}
                        </p>
                        <p className="mt-0.5 text-xs text-zinc-600 dark:text-zinc-300">
                          {client.city || 'Sin ciudad'}
                          {client.state ? `, ${client.state}` : ''}
                        </p>
                        <p className="mt-0.5 text-[11px] text-zinc-500 dark:text-zinc-400">
                          {phone || 'Sin teléfono'}
                        </p>
                        {client.email ? (
                          <p className="mt-0.5 break-all text-[11px] text-zinc-400 dark:text-zinc-500">
                            {client.email}
                          </p>
                        ) : null}
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${statusInfo.className}`}
                          >
                            {statusInfo.label}
                          </span>
                          {review.lastEffectiveDate ? (
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                              Efectiva {review.lastEffectiveDate}
                            </span>
                          ) : null}
                        </div>
                        <p
                          className="mt-1 max-w-[300px] text-xs leading-relaxed text-zinc-700 dark:text-zinc-200"
                          title={review.lastPlanProduct || ''}
                        >
                          {review.lastPlanProduct || 'Sin plan registrado'}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2 py-1 text-[11px] font-semibold text-zinc-700 ring-1 ring-inset ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700">
                          {review.assignedTo.name}
                          {isCurrentUser ? ' · Tú' : ''}
                        </span>
                        <p className="mt-1 text-[10px] uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                          {review.assignedTo.shortCode}
                        </p>
                      </td>

                      <td className="px-4 py-3">
                        <div className="flex flex-col items-end gap-2 sm:flex-row sm:items-center sm:justify-end">
                          {callNumber ? (
                            <a
                              href={`tel:${callNumber}`}
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-semibold text-zinc-700 shadow-sm transition hover:border-zinc-300 hover:bg-zinc-50 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:border-zinc-600"
                            >
                              <Phone className="h-3.5 w-3.5" />
                              Llamar
                            </a>
                          ) : null}
                          {client.radiusUrl ? (
                            <a
                              href={client.radiusUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 whitespace-nowrap rounded-xl bg-zinc-900 px-2.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900/30 dark:bg-zinc-50 dark:text-zinc-900 dark:hover:bg-zinc-200"
                            >
                              Abrir en Radius
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          ) : (
                            <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                              Sin link de Radius
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
