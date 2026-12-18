// prisma/reconcile-sep-2027-cases.mjs
// Reconcilia los casos SEP 2027 usando la última póliza de RadiusPolicyStatus.
// No toca casos AEP 2027.
//
// Uso:
//   node prisma/reconcile-sep-2027-cases.mjs --dry-run
//   node prisma/reconcile-sep-2027-cases.mjs
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

try {
  loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  console.warn('⚠️ No se pudo cargar .env:', error.message);
}

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes('--dry-run');
const CAMPAIGN = 'SEP_2027';

function radiusDateValue(value) {
  const text = String(value || '').trim();

  if (!text || text === '0' || text === '0.0') return -Infinity;

  const match = text
    .replaceAll('-', '/')
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);

  if (!match) return -Infinity;

  const month = Number(match[1]);
  const day = Number(match[2]);
  let year = Number(match[3]);

  if (year < 100) year += year < 70 ? 2000 : 1900;

  return year * 10000 + month * 100 + day;
}

function latestRadiusPolicy(policies) {
  if (!policies.length) return null;

  return [...policies].sort((left, right) => {
    const dateDiff =
      radiusDateValue(right.effectiveDate) -
      radiusDateValue(left.effectiveDate);

    if (dateDiff !== 0) return dateDiff;

    return (right.policyIndex || 0) - (left.policyIndex || 0);
  })[0];
}

function actionForStatuses(statuses = []) {
  if (
    statuses.some(
      (status) => status.includes('Terminated') || status.includes('Consolidated')
    )
  ) {
    return 'change';
  }

  if (statuses.some((status) => status.includes('with SAR'))) return 'check';
  if (statuses.some((status) => status.includes('with SAE'))) return 'inform';

  return 'none';
}

function classificationFor(action, statuses) {
  if (action === 'change') {
    const terminated = statuses.some((status) => status.includes('Terminated'));
    const consolidated = statuses.some((status) =>
      status.includes('Consolidated')
    );

    return {
      category: 'NO_RENOVABLE',
      subcategory:
        terminated && consolidated
          ? 'MIXED'
          : terminated
            ? 'TERMINATED'
            : 'CONSOLIDATED',
      actionRequired: 'Cambiar',
    };
  }

  if (action === 'check') {
    return {
      category: 'SAR',
      subcategory: 'AREA_REDUCTION',
      actionRequired: 'Chequear área',
    };
  }

  return {
    category: 'SAE',
    subcategory: 'AREA_EXPANSION',
    actionRequired: 'Informar',
  };
}

function hasProgress(aepCase) {
  return Boolean(
    aepCase.stage !== 'SIN_CONTACTAR' ||
      aepCase.assignedToId ||
      (aepCase.timeline?.length || 0) > 0 ||
      aepCase.targetCarrier ||
      aepCase.targetPlanName ||
      aepCase.targetPlanId ||
      aepCase.caseNotesSummary ||
      aepCase.nextFollowUpAt ||
      aepCase.docsReady ||
      aepCase.soaDate ||
      aepCase.enrollmentDate ||
      aepCase.sentAt ||
      aepCase.sentByTatiana
  );
}

async function main() {
  const [crosswalkRows, clients, existing] = await Promise.all([
    prisma.planCrosswalk.findMany({
      select: { previousKey: true, currentKey: true, status: true },
    }),
    prisma.client.findMany({
      select: {
        id: true,
        fullName: true,
        radiusPolicyStatuses: {
          select: {
            planKey: true,
            product: true,
            carrier: true,
            status: true,
            effectiveDate: true,
            policyIndex: true,
          },
        },
      },
    }),
    prisma.aepCase.findMany({
      where: { campaign: CAMPAIGN },
      select: {
        id: true,
        clientId: true,
        stage: true,
        assignedToId: true,
        currentCarrier: true,
        currentPlanId: true,
        currentPlanName: true,
        radiusStatus: true,
        radiusStatusManual: true,
        category: true,
        subcategory: true,
        crosswalkStatuses: true,
        actionRequired: true,
        targetCarrier: true,
        targetPlanName: true,
        targetPlanId: true,
        caseNotesSummary: true,
        nextFollowUpAt: true,
        docsReady: true,
        soaDate: true,
        enrollmentDate: true,
        sentAt: true,
        sentByTatiana: true,
        client: { select: { fullName: true } },
        timeline: { select: { id: true, content: true } },
      },
    }),
  ]);

  const byKey = new Map();

  function registerKey(key, status) {
    if (!key) return;
    if (!byKey.has(key)) byKey.set(key, new Set());
    byKey.get(key).add(status);
  }

  for (const row of crosswalkRows) {
    registerKey(row.previousKey, row.status);
    registerKey(row.currentKey, row.status);
  }

  const expected = new Map();
  const expectedDetails = new Map();
  const latestByClient = new Map();

  for (const client of clients) {
    const latest = latestRadiusPolicy(client.radiusPolicyStatuses || []);
    if (!latest) continue;

    const detail = { name: client.fullName, latest };
    latestByClient.set(client.id, detail);

    const planKey = latest.planKey;
    if (!planKey || !byKey.has(planKey)) continue;

    const statuses = [...byKey.get(planKey)];
    const action = actionForStatuses(statuses);
    if (action === 'none') continue;

    const classification = classificationFor(action, statuses);

    expected.set(client.id, {
      clientId: client.id,
      planKey,
      statuses,
      action,
      ...classification,
      currentCarrier: latest.carrier || null,
      currentPlanName: latest.product || planKey,
      radiusStatus: latest.status || null,
    });
    expectedDetails.set(client.id, detail);
  }

  const existingByClient = new Map(existing.map((item) => [item.clientId, item]));
  const added = [...expected.values()].filter(
    (item) => !existingByClient.has(item.clientId)
  );
  const removed = existing.filter((item) => !expected.has(item.clientId));
  const changed = existing.filter((item) => {
    if (!expected.has(item.clientId)) return false;
    const target = expected.get(item.clientId);

    return (
      item.currentPlanId !== target.planKey ||
      item.currentPlanName !== target.currentPlanName ||
      item.currentCarrier !== target.currentCarrier ||
      (!item.radiusStatusManual && item.radiusStatus !== target.radiusStatus) ||
      item.category !== target.category ||
      item.subcategory !== target.subcategory ||
      item.actionRequired !== target.actionRequired ||
      JSON.stringify(item.crosswalkStatuses || []) !==
        JSON.stringify(target.statuses || [])
    );
  });

  const removedUntouched = removed.filter((item) => !hasProgress(item));
  const removedProgressed = removed.filter((item) => hasProgress(item));

  console.log('📊 Resumen de reconciliación SEP 2027');
  console.log(`   Esperados con última póliza Radius: ${expected.size}`);
  console.log(`   Casos SEP actuales: ${existing.length}`);
  console.log(`   Nuevos: ${added.length}`);
  console.log(`   Actualizar: ${changed.length}`);
  console.log(`   Salen sin progreso (borrar): ${removedUntouched.length}`);
  console.log(`   Salen con progreso (archivar): ${removedProgressed.length}`);
  console.log('   Acciones esperadas:', [...expected.values()].reduce((acc, item) => {
    acc[item.action] = (acc[item.action] || 0) + 1;
    return acc;
  }, {}));

  if (removedProgressed.length) {
    console.log('');
    console.log('Casos con progreso que se archivarán como DESCARTADO:');
    for (const item of removedProgressed) {
      const detail = latestByClient.get(item.clientId);
      console.log(
        `- ${item.client.fullName} · etapa ${item.stage} · última Radius ${detail?.latest?.product || 'sin póliza'} (${detail?.latest?.status || 'sin status'})`
      );
    }
  }

  if (DRY_RUN) {
    console.log('');
    console.log('Nuevos (muestra):');
    for (const item of added.slice(0, 12)) {
      const detail = expectedDetails.get(item.clientId);
      console.log(
        `- ${detail?.name || item.clientId} · ${item.category}/${item.subcategory} · ${item.planKey}`
      );
    }
    console.log('');
    console.log('ℹ️ Dry-run completado. No se escribió nada.');
    return;
  }

  let createdCount = 0;
  let updatedCount = 0;
  let deletedCount = 0;
  let archivedCount = 0;

  for (const item of added) {
    await prisma.aepCase.create({
      data: {
        clientId: item.clientId,
        campaign: CAMPAIGN,
        stage: 'SIN_CONTACTAR',
        category: item.category,
        subcategory: item.subcategory,
        crosswalkStatuses: item.statuses,
        currentCarrier: item.currentCarrier,
        currentPlanId: item.planKey,
        currentPlanName: item.currentPlanName,
        radiusStatus: item.radiusStatus,
        actionRequired: item.actionRequired,
        enrollmentPeriod: 'SEP',
        crosswalkExcluded: false,
      },
    });
    createdCount += 1;
  }

  for (const item of changed) {
    const target = expected.get(item.clientId);

    await prisma.aepCase.update({
      where: { id: item.id },
      data: {
        category: target.category,
        subcategory: target.subcategory,
        crosswalkStatuses: target.statuses,
        currentCarrier: target.currentCarrier,
        currentPlanId: target.planKey,
        currentPlanName: target.currentPlanName,
        ...(item.radiusStatusManual ? {} : { radiusStatus: target.radiusStatus }),
        actionRequired: target.actionRequired,
        enrollmentPeriod: 'SEP',
        crosswalkExcluded: false,
      },
    });
    updatedCount += 1;
  }

  for (const item of removedUntouched) {
    await prisma.aepCase.delete({ where: { id: item.id } });
    deletedCount += 1;
  }

  for (const item of removedProgressed) {
    const detail = latestByClient.get(item.clientId);
    const latest = detail?.latest;
    const content = `Caso excluido del pipeline SEP: la última póliza en Radius es ${latest?.product || latest?.planKey || 'sin póliza'} (${latest?.status || 'sin status'}) y no está afectada por el crosswalk 2027.`;
    const alreadyNoted = item.timeline.some((event) => event.content === content);

    await prisma.$transaction([
      prisma.aepCase.update({
        where: { id: item.id },
        data: {
          stage: ['CERRADO_DOCS_ENVIADOS', 'DESCARTADO'].includes(item.stage)
            ? item.stage
            : 'DESCARTADO',
          nextFollowUpAt: null,
          currentCarrier: latest?.carrier || null,
          currentPlanId: latest?.planKey || null,
          currentPlanName: latest?.product || latest?.planKey || null,
          ...(item.radiusStatusManual
            ? {}
            : { radiusStatus: latest?.status || null }),
          crosswalkExcluded: true,
        },
      }),
      ...(alreadyNoted
        ? []
        : [
            prisma.timelineEvent.create({
              data: {
                caseId: item.id,
                userId: (
                  await prisma.user.findFirstOrThrow({
                    where: { shortCode: 'JOB' },
                    select: { id: true },
                  })
                ).id,
                eventType: 'STATUS_CHANGE',
                content,
              },
            }),
          ]),
    ]);
    archivedCount += 1;
  }

  console.log('');
  console.log(`✅ Nuevos: ${createdCount}`);
  console.log(`✅ Actualizados: ${updatedCount}`);
  console.log(`✅ Eliminados sin progreso: ${deletedCount}`);
  console.log(`✅ Archivados con progreso: ${archivedCount}`);
}

main()
  .catch((error) => {
    console.error('❌ Error al reconciliar los casos SEP:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
