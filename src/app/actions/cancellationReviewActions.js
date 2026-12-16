'use server';

// src/app/actions/cancellationReviewActions.js
import { revalidatePath } from 'next/cache';
import { getCurrentUser } from '@/lib/auth';
import { prisma } from '@/lib/prisma';
import {
  CANCELLATION_REVIEW_STATUS_BY_VALUE,
} from '@/lib/cancellation-review-statuses';

const NOTE_MAX_LENGTH = 2000;

export async function updateCancellationReviewAction(reviewId, payload) {
  const user = await getCurrentUser();

  if (!user) {
    return { ok: false, error: 'La sesión expiró. Inicia sesión de nuevo.' };
  }

  const id = String(reviewId || '').trim();

  if (!id) {
    return { ok: false, error: 'La revisión no es válida.' };
  }

  const status = String(payload?.status || '').trim();
  const statusInfo = CANCELLATION_REVIEW_STATUS_BY_VALUE[status];

  if (!statusInfo) {
    return { ok: false, error: 'Selecciona un estado válido.' };
  }

  const note = String(payload?.note ?? '').trim();

  if (note.length > NOTE_MAX_LENGTH) {
    return {
      ok: false,
      error: `La nota no puede superar ${NOTE_MAX_LENGTH} caracteres.`,
    };
  }

  if (statusInfo.requiresNote && !note) {
    return {
      ok: false,
      error: `Agrega una nota que justifique el estado "${statusInfo.label}".`,
    };
  }

  const review = await prisma.cancellationReview.findUnique({
    where: { id },
    select: { id: true, assignedToId: true },
  });

  if (!review) {
    return { ok: false, error: 'La revisión no existe.' };
  }

  if (review.assignedToId !== user.id) {
    return {
      ok: false,
      error: 'Solo el agente asignado puede actualizar este cliente.',
    };
  }

  try {
    await prisma.cancellationReview.update({
      where: { id: review.id },
      data: {
        status,
        note: note || null,
      },
    });

    revalidatePath('/cancelados-por-verificar');

    return { ok: true, status, label: statusInfo.label };
  } catch (error) {
    console.error(
      '[cancellationReviewActions] Error al actualizar la verificación:',
      error
    );
    return {
      ok: false,
      error: 'No se pudo guardar la verificación. Intenta de nuevo.',
    };
  }
}
