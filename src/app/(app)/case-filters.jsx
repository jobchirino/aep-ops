'use client';

// src/app/(app)/case-filters.jsx
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LoaderCircle, SlidersHorizontal, X } from 'lucide-react';
import { CASE_CATEGORIES } from '@/lib/case-categories';
import { SAR_FILTER_OPTIONS } from '@/lib/sar-statuses';

const selectClasses =
  'rounded-xl border border-zinc-300 bg-white px-3 py-2 text-xs font-medium text-zinc-700 shadow-sm outline-none transition focus:border-sky-500 focus:ring-2 focus:ring-sky-500/20 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200';

export default function CaseFilters({
  stages,
  categories = CASE_CATEGORIES,
  subcategories = [],
  currentStage,
  currentAgent,
  currentCategory,
  currentSubcategory = '',
  currentActive = false,
  currentSar = '',
  currentSearch,
  basePath = '/',
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const hasFilters =
    Boolean(currentCategory) ||
    Boolean(currentSubcategory) ||
    Boolean(currentActive) ||
    Boolean(currentSar) ||
    Boolean(currentStage) ||
    currentAgent !== 'all';
  const supportsSar = categories.some((category) => category.value === 'SAR');

  function applyFilters(
    nextStage,
    nextAgent,
    nextCategory,
    nextSubcategory,
    nextActive = currentActive,
    nextSar = currentSar
  ) {
    const params = new URLSearchParams();

    if (nextCategory) params.set('category', nextCategory);
    if (nextCategory === 'SAR' && nextSar) params.set('sar', nextSar);
    if (nextSubcategory) params.set('subcategory', nextSubcategory);
    if (nextActive) params.set('active', '1');
    if (nextStage) params.set('stage', nextStage);
    if (nextAgent && nextAgent !== 'all') params.set('agent', nextAgent);
    if (String(currentSearch || '').trim()) params.set('q', String(currentSearch).trim());

    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${basePath}?${query}` : basePath);
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-zinc-400 dark:text-zinc-500">
        <SlidersHorizontal className="h-3.5 w-3.5" />
        Filtros
      </span>

      <select
        aria-label="Filtrar por categoría"
        value={currentCategory}
        onChange={(event) => {
          const nextCategory = event.target.value;

          applyFilters(
            currentStage,
            currentAgent,
            nextCategory,
            '',
            currentActive,
            nextCategory === 'SAR' ? currentSar : ''
          );
        }}
        className={selectClasses}
      >
        <option value="">Todas las categorías</option>
        {categories.map((category) => (
          <option key={category.value} value={category.value}>
            {category.label}
          </option>
        ))}
      </select>

      {supportsSar && currentCategory === 'SAR' ? (
        <select
          aria-label="Filtrar por impacto SAR"
          value={currentSar}
          onChange={(event) =>
            applyFilters(
              currentStage,
              currentAgent,
              currentCategory,
              currentSubcategory,
              currentActive,
              event.target.value
            )
          }
          className={selectClasses}
        >
          {SAR_FILTER_OPTIONS.map((option) => (
            <option key={option.value || 'all'} value={option.value}>
              {option.value ? option.label : 'SAR · Todos'}
            </option>
          ))}
        </select>
      ) : null}

      {subcategories.length > 0 ? (
        <select
          aria-label="Filtrar por subcategoría"
          value={currentSubcategory}
          onChange={(event) =>
            applyFilters(
              currentStage,
              currentAgent,
              currentCategory,
              event.target.value
            )
          }
          className={selectClasses}
        >
          <option value="">Todas las subcategorías</option>
          {subcategories.map((subcategory) => (
            <option key={subcategory.value} value={subcategory.value}>
              {subcategory.label}
            </option>
          ))}
        </select>
      ) : null}

      <select
        aria-label="Filtrar por etapa"
        value={currentStage}
        onChange={(event) =>
          applyFilters(event.target.value, currentAgent, currentCategory, currentSubcategory)
        }
        className={selectClasses}
      >
        <option value="">Todas las etapas</option>
        {stages.map((stage) => (
          <option key={stage.value} value={stage.value}>
            {stage.label}
          </option>
        ))}
      </select>

      <select
        aria-label="Filtrar por agente"
        value={currentAgent}
        onChange={(event) =>
          applyFilters(
            currentStage,
            event.target.value,
            currentCategory,
            currentSubcategory
          )
        }
        className={selectClasses}
      >
        <option value="all">Todos los agentes</option>
        <option value="mine">Mis casos</option>
        <option value="unassigned">Sin asignar</option>
      </select>

      {hasFilters ? (
        <button
          type="button"
          onClick={() => applyFilters('', 'all', '', '', false, '')}
          className="inline-flex items-center gap-1 rounded-xl border border-zinc-200 bg-white px-2.5 py-2 text-xs font-medium text-zinc-500 transition hover:border-zinc-300 hover:text-zinc-700 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
        >
          <X className="h-3.5 w-3.5" />
          Limpiar
        </button>
      ) : null}

      {pending ? (
        <LoaderCircle className="h-4 w-4 animate-spin text-sky-500" aria-label="Actualizando" />
      ) : null}
    </div>
  );
}
