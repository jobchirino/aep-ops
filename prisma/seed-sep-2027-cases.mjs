// prisma/seed-sep-2027-cases.mjs
// Crea/actualiza los casos SEP 2027 a partir del Plan Crosswalk ya importado.
// Uso:
//   node prisma/seed-sep-2027-cases.mjs --dry-run
//   node prisma/seed-sep-2027-cases.mjs
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';

try {
  loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  console.warn('⚠️ No se pudo cargar .env:', error.message);
}

const prisma = new PrismaClient();
const CAMPAIGN = 'SEP_2027';
const DRY_RUN = process.argv.includes('--dry-run');

function normalizeKey(contract, plan) {
  const contractText = String(contract || '').trim().toUpperCase();
  let planText = String(plan || '').trim().toUpperCase();

  if (
    !contractText ||
    !planText ||
    contractText === 'TERMINATED' ||
    contractText === 'NEW' ||
    planText === 'TERMINATED' ||
    planText === 'NEW'
  ) {
    return null;
  }

  if (/^\d+$/.test(planText)) planText = planText.padStart(3, '0');

  return `${contractText}-${planText}`;
}

function planKeyFromText(value) {
  const text = String(value || '').toUpperCase();
  const match = text.match(/([A-Z]\d{4})\s*[|\- ]*\s*(\d{1,3})(?:-\d{3})?/);

  return match ? normalizeKey(match[1], match[2]) : null;
}

function latestPolicy(rawPoliciesJson) {
  const policies = Array.isArray(rawPoliciesJson) ? rawPoliciesJson : [];

  if (!policies.length) return null;

  return [...policies].sort((left, right) => {
    const leftDate = Date.parse(left.effective || '');
    const rightDate = Date.parse(right.effective || '');
    const leftValue = Number.isNaN(leftDate) ? Number.NEGATIVE_INFINITY : leftDate;
    const rightValue = Number.isNaN(rightDate) ? Number.NEGATIVE_INFINITY : rightDate;

    return leftValue - rightValue;
  })[policies.length - 1];
}

function dateValue(value) {
  const text = String(value || '').trim();

  if (!text || text === '0' || text === '0.0') return Number.NEGATIVE_INFINITY;

  const match = text
    .replaceAll('-', '/')
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);

  if (!match) return Number.NEGATIVE_INFINITY;

  let year = Number(match[3]);
  if (year < 100) year += year < 70 ? 2000 : 1900;

  return year * 10000 + Number(match[1]) * 100 + Number(match[2]);
}

function latestRadiusPolicy(policies) {
  if (!policies.length) return null;

  return [...policies].sort((left, right) => {
    const dateDiff =
      dateValue(right.effectiveDate) - dateValue(left.effectiveDate);

    if (dateDiff !== 0) return dateDiff;

    return (right.policyIndex || 0) - (left.policyIndex || 0);
  })[0];
}

function actionForStatuses(statuses = []) {
  if (
    statuses.some(
      (status) =>
        status.includes('Terminated') || status.includes('Consolidated')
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

async function main() {
  console.log('📄 Leyendo crosswalk y clientes...');

  const [crosswalkRows, clients] = await Promise.all([
    prisma.planCrosswalk.findMany({
      select: {
        previousKey: true,
        currentKey: true,
        status: true,
      },
    }),
    prisma.client.findMany({
      select: {
        id: true,
        fullName: true,
        rawPoliciesJson: true,
        aepCases: {
          where: { campaign: 'AEP_2027' },
          orderBy: { createdAt: 'asc' },
          select: {
            currentCarrier: true,
            currentPlanId: true,
            currentPlanName: true,
            radiusStatus: true,
          },
        },
        radiusPolicyStatuses: {
          select: {
            planKey: true,
            carrier: true,
            product: true,
            status: true,
            effectiveDate: true,
            policyIndex: true,
          },
        },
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

  const candidates = [];

  for (const client of clients) {
    let matchedKey = null;
    let matchedStatuses = null;
    let aepCase = null;
    let planId = null;
    let planName = null;
    let currentCarrier = null;

    const latestRadius = latestRadiusPolicy(client.radiusPolicyStatuses || []);

    if (latestRadius) {
      const key =
        latestRadius.planKey || planKeyFromText(latestRadius.product);

      if (!key || !byKey.has(key)) continue;

      matchedKey = key;
      matchedStatuses = [...byKey.get(key)];
      planId = key;
      planName = latestRadius.product || key;
      currentCarrier = latestRadius.carrier || null;
      aepCase = null;
    } else if (client.aepCases.length > 0) {
      for (const candidateCase of client.aepCases) {
        const keys = [
          planKeyFromText(candidateCase.currentPlanId),
          planKeyFromText(candidateCase.currentPlanName),
        ].filter(Boolean);
        const foundKey = keys.find((key) => byKey.has(key));

        if (foundKey) {
          matchedKey = foundKey;
          matchedStatuses = [...byKey.get(foundKey)];
          aepCase = candidateCase;
          planId = candidateCase.currentPlanId || foundKey;
          planName = candidateCase.currentPlanName;
          currentCarrier = candidateCase.currentCarrier || null;
          break;
        }
      }

      if (!matchedKey) continue;
    } else {
      const policy = latestPolicy(client.rawPoliciesJson);
      const key = planKeyFromText(policy?.product);

      if (!key || !byKey.has(key)) continue;

      matchedKey = key;
      matchedStatuses = [...byKey.get(key)];
      planId = key;
      planName = policy?.product || key;
      currentCarrier = policy?.carrier || null;
    }

    const action = actionForStatuses(matchedStatuses);

    if (action === 'none') continue;

    const classification = classificationFor(action, matchedStatuses);
    const matchingRadiusPolicies = (client.radiusPolicyStatuses || []).filter(
      (policy) => policy.planKey === matchedKey
    );
    const radiusPolicy = latestRadiusPolicy(matchingRadiusPolicies);

    candidates.push({
      clientId: client.id,
      name: client.fullName,
      planKey: matchedKey,
      statuses: matchedStatuses,
      action,
      ...classification,
      currentCarrier:
        currentCarrier || radiusPolicy?.carrier || latestRadius?.carrier || null,
      currentPlanId: planId || matchedKey,
      currentPlanName: planName || radiusPolicy?.product || latestRadius?.product,
      radiusStatus: latestRadius?.status || radiusPolicy?.status || null,
    });
  }

  const byCategory = {};
  const bySubcategory = {};
  const byAction = {};
  const byStatus = {};

  for (const item of candidates) {
    byCategory[item.category] = (byCategory[item.category] || 0) + 1;
    bySubcategory[item.subcategory] = (bySubcategory[item.subcategory] || 0) + 1;
    byAction[item.action] = (byAction[item.action] || 0) + 1;
    const status = item.radiusStatus || 'Sin status';
    byStatus[status] = (byStatus[status] || 0) + 1;
  }

  console.log(`👥 Casos SEP candidatos: ${candidates.length}`);
  console.log('📋 Categorías:', byCategory);
  console.log('📋 Subcategorías:', bySubcategory);
  console.log('📋 Acciones:', byAction);
  console.log('📋 Status Radius:', byStatus);

  if (DRY_RUN) {
    console.log('');
    console.log('Muestra:');
    for (const item of candidates.slice(0, 10)) {
      console.log(
        `- ${item.name} · ${item.category}/${item.subcategory} · ${item.currentPlanId} · ${item.action}`
      );
    }
    console.log('');
    console.log('ℹ️ Dry-run completado. No se escribió nada en la base.');
    return;
  }

  const existing = await prisma.aepCase.findMany({
    where: { campaign: CAMPAIGN },
    select: { id: true, clientId: true, radiusStatusManual: true },
  });
  const existingByClient = new Map(
    existing.map((item) => [item.clientId, item])
  );

  let created = 0;
  let updated = 0;

  for (const item of candidates) {
    const data = {
      category: item.category,
      subcategory: item.subcategory,
      crosswalkStatuses: item.statuses,
      currentCarrier: item.currentCarrier,
      currentPlanId: item.currentPlanId,
      currentPlanName: item.currentPlanName,
      radiusStatus: item.radiusStatus,
      actionRequired: item.actionRequired,
      enrollmentPeriod: 'SEP',
    };
    const existingItem = existingByClient.get(item.clientId);

    if (existingItem) {
      const { radiusStatus: _radiusStatus, ...dataWithoutRadiusStatus } = data;

      await prisma.aepCase.update({
        where: { id: existingItem.id },
        data: existingItem.radiusStatusManual ? dataWithoutRadiusStatus : data,
      });
      updated += 1;
      continue;
    }

    await prisma.aepCase.create({
      data: {
        clientId: item.clientId,
        campaign: CAMPAIGN,
        stage: 'SIN_CONTACTAR',
        ...data,
      },
    });
    created += 1;
  }

  console.log('');
  console.log(`✅ Casos SEP creados: ${created}`);
  console.log(`✅ Casos SEP actualizados: ${updated}`);
}

main()
  .catch((error) => {
    console.error('❌ Error al crear los casos SEP:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
