'use client';

// src/app/(app)/cancelados-por-verificar/review-list.jsx
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ExternalLink, LoaderCircle, Pencil, X } from 'lucide-react';
import { updateCancellationReviewAction } from '@/app/actions/cancellationReviewActions';
import {
  CANCELLATION_REVIEW_STATUSES,
  CANCELLATION_REVIEW_STATUS_BY_VALUE,
  DEFAULT_CANCELLATION_REVIEW_STATUS,
} from '@/lib/cancellation-review-statuses';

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

function displayPhone(client) {
  const phone = client.cell || client.phone || '';
  if (client.phone && client.cell && client.phone !== client.cell) {
    return `${client.phone} / ${client.cell}`;
  }
  return phone;
}

function getVerificationStatus(value) {
  return (
    CANCELLATION_REVIEW_STATUS_BY_VALUE[value] ||
    CANCELLATION_REVIEW_STATUS_BY_VALUE[DEFAULT_CANCELLATION_REVIEW_STATUS]
  );
}

export default function ReviewList({ reviews, currentUserId }) {
  const router = useRouter();
  const [editing, setEditing] = useState(null);
  const [status, setStatus] = useState(DEFAULT_CANCELLATION_REVIEW_STATUS);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedStatus = CANCELLATION_REVIEW_STATUS_BY_VALUE[status];
  const requiresNote = Boolean(selectedStatus?.requiresNote);
  const canSave = !saving && (!requiresNote || note.trim().length > 0);

  function openEditor(review) {
    setEditing(review);
    setStatus(review.status || DEFAULT_CANCELLATION_REVIEW_STATUS);
    setNote(review.note || '');
    setError('');
  }

  function closeEditor() {
    if (saving) return;
    setEditing(null);
    setError('');
  }

  async function handleSave(event) {
    event.preventDefault();

    if (!editing || !canSave) return;

    setSaving(true);
    setError('');

    const result = await updateCancellationReviewAction(editing.id, {
      status,
      note,
    });

    setSaving(false);

    if (!result?.ok) {
      setError(result?.error || 'No se pudo guardar la verificación.');
      return;
    }

    setEditing(null);
    router.refresh();
  }

  return (
    <>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[1120px] border-collapse text-left">
          <thead>
            <tr className="border-b border-zinc-200 bg-zinc-50/80 text-[10px] font-semibold uppercase tracking-wide text-zinc-500 dark:border-zinc-800 dark:bg-zinc-950/40 dark:text-zinc-400">
              <th className="px-4 py-3">Cliente</th>
              <th className="px-4 py-3">Plan actual</th>
              <th className="px-4 py-3">Estado de verificación</th>
              <th className="px-4 py-3">Nota</th>
              <th className="px-4 py-3">Asignado</th>
              <th className="px-4 py-3 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {reviews.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-4 py-14 text-center">
                  <p className="text-sm font-medium text-zinc-600 dark:text-zinc-300">
                    No hay clientes con estos filtros.
                  </p>
                </td>
              </tr>
            ) : (
              reviews.map((review) => {
                const client = review.client;
                const planStatus = PLAN_STATUS_STYLES[review.lastPlanStatus] || {
                  label: review.lastPlanStatus || 'Sin status',
                  className:
                    'bg-zinc-100 text-zinc-600 ring-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:ring-zinc-700',
                };
                const verificationStatus = getVerificationStatus(review.status);
                const canEdit = review.assignedToId === currentUserId;
                const phone = displayPhone(client);
                const isCurrentUser = review.assignedToId === currentUserId;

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
                          className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${planStatus.className}`}
                        >
                          {planStatus.label}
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
                      <span
                        className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset ${verificationStatus.className}`}
                      >
                        {verificationStatus.label}
                      </span>
                      {canEdit ? (
                        <button
                          type="button"
                          onClick={() => openEditor(review)}
                          className="mt-2 inline-flex items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2 py-1 text-[11px] font-semibold text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-800 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600"
                        >
                          <Pencil className="h-3 w-3" />
                          Actualizar
                        </button>
                      ) : (
                        <p className="mt-1 text-[10px] text-zinc-400 dark:text-zinc-500">
                          Solo lectura
                        </p>
                      )}
                    </td>

                    <td className="px-4 py-3">
                      {review.note ? (
                        <p
                          className="line-clamp-3 max-w-[280px] whitespace-pre-wrap text-xs leading-relaxed text-zinc-600 dark:text-zinc-300"
                          title={review.note}
                        >
                          {review.note}
                        </p>
                      ) : (
                        <span className="text-xs italic text-zinc-400 dark:text-zinc-500">
                          Sin nota
                        </span>
                      )}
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
                      <div className="flex justify-end">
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

      {editing ? (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-zinc-950/40 p-4 backdrop-blur-sm sm:items-center"
          onClick={closeEditor}
          role="presentation"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="review-dialog-title"
            className="w-full max-w-lg rounded-2xl border border-zinc-200 bg-white p-4 shadow-2xl dark:border-zinc-700 dark:bg-zinc-900"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
                  Actualizar verificación
                </p>
                <h3
                  id="review-dialog-title"
                  className="mt-0.5 text-base font-semibold text-zinc-900 dark:text-zinc-50"
                >
                  {editing.client.fullName}
                </h3>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {editing.lastPlanProduct || 'Sin plan registrado'}
                </p>
              </div>
              <button
                type="button"
                onClick={closeEditor}
                disabled={saving}
                aria-label="Cerrar"
                className="rounded-lg p-1 text-zinc-400 transition hover:bg-zinc-100 hover:text-zinc-600 disabled:opacity-50 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-4">
              <div>
                <label
                  htmlFor="verification-status"
                  className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
                >
                  Estado
                </label>
                <select
                  id="verification-status"
                  value={status}
                  onChange={(event) => {
                    setStatus(event.target.value);
                    setError('');
                  }}
                  disabled={saving}
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50"
                >
                  {CANCELLATION_REVIEW_STATUSES.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="verification-note"
                  className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400"
                >
                  Nota
                  <span className="font-normal normal-case tracking-normal text-zinc-400 dark:text-zinc-500">
                    {requiresNote
                      ? '(obligatoria para este estado)'
                      : status === 'PASSED_AWAY'
                        ? '(opcional · Passed away no requiere justificación)'
                        : '(opcional)'}
                  </span>
                </label>
                <textarea
                  id="verification-note"
                  value={note}
                  onChange={(event) => {
                    setNote(event.target.value);
                    setError('');
                  }}
                  disabled={saving}
                  rows={4}
                  maxLength={2000}
                  placeholder={
                    requiresNote
                      ? 'Explica brevemente por qué este cliente tiene este estado…'
                      : 'Puedes agregar contexto si lo consideras necesario…'
                  }
                  className="w-full rounded-xl border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 shadow-sm outline-none transition placeholder:text-zinc-400 focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 disabled:cursor-not-allowed disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-50 dark:placeholder:text-zinc-500"
                />
                <p className="mt-1 text-[10px] text-zinc-400 dark:text-zinc-500">
                  {note.trim().length}/2000 caracteres
                </p>
              </div>

              {error ? (
                <p
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700 dark:border-red-500/30 dark:bg-red-500/10 dark:text-red-300"
                >
                  {error}
                </p>
              ) : null}

              <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeEditor}
                  disabled={saving}
                  className="inline-flex items-center justify-center rounded-xl border border-zinc-200 bg-white px-3.5 py-2 text-xs font-semibold text-zinc-600 transition hover:border-zinc-300 hover:text-zinc-800 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-zinc-600"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!canSave}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-sky-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-sky-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {saving ? (
                    <LoaderCircle className="h-3.5 w-3.5 animate-spin" />
                  ) : null}
                  Guardar verificación
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
