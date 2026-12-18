// src/lib/crosswalk-audit.js
import { prisma } from '@/lib/prisma';
import {
  actionForStatuses,
  latestPolicy,
  planKeyFromText,
  radiusStatusGroup,
} from '@/lib/crosswalk';

const ACTION_PRIORITY = {
  change: 0,
  check: 1,
  inform: 2,
};

function radiusDateValue(value) {
  const text = String(value || '').trim();

  if (!text || text === '0' || text === '0.0') return -Infinity;

  const match = text.replaceAll('-', '/').match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);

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
    const dateDiff = radiusDateValue(right.effectiveDate) - radiusDateValue(left.effectiveDate);

    if (dateDiff !== 0) return dateDiff;

    return (right.policyIndex || 0) - (left.policyIndex || 0);
  })[0];
}

/**
 * Cruza los planes actuales de los clientes con el Plan Crosswalk 2027.
 * Para clientes con AEP usa el plan actual del caso. Para clientes sin AEP
 * usa la póliza más reciente de Radius.
 */
export async function getCrosswalkAudit() {
  const [crosswalkRows, clients] = await Promise.all([
    prisma.planCrosswalk.findMany({
      select: {
        previousKey: true,
        currentKey: true,
        previousPlanName: true,
        currentPlanName: true,
        status: true,
      },
    }),
    prisma.client.findMany({
      select: {
        id: true,
        fullName: true,
        state: true,
        city: true,
        zip: true,
        radiusUrl: true,
        rawPoliciesJson: true,
        aepCases: {
          orderBy: { createdAt: 'asc' },
          select: {
            category: true,
            stage: true,
            currentPlanId: true,
            currentPlanName: true,
            radiusStatus: true,
            radiusStatusManual: true,
            targetCarrier: true,
            targetPlanId: true,
            targetPlanName: true,
            targetEffDate: true,
            assignedTo: { select: { name: true } },
          },
        },
        radiusPolicyStatuses: {
          select: {
            planKey: true,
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

  function registerKey(key, item) {
    if (!key) return;

    if (!byKey.has(key)) {
      byKey.set(key, {
        statuses: new Set(),
        previousPlanName: null,
        currentPlanName: null,
      });
    }

    const entry = byKey.get(key);
    entry.statuses.add(item.status);

    if (!entry.previousPlanName && item.previousPlanName) {
      entry.previousPlanName = item.previousPlanName;
    }

    if (!entry.currentPlanName && item.currentPlanName) {
      entry.currentPlanName = item.currentPlanName;
    }
  }

  for (const row of crosswalkRows) {
    const item = {
      status: row.status,
      previousPlanName: row.previousPlanName,
      currentPlanName: row.currentPlanName,
    };

    registerKey(row.previousKey, item);
    registerKey(row.currentKey, item);
  }

  const rows = [];

  for (const client of clients) {
    let matchedKey = null;
    let matchedEntry = null;
    let planId = null;
    let planName = null;
    let aepCase = null;

    if (client.aepCases.length > 0) {
      for (const candidateCase of client.aepCases) {
        const keys = [
          planKeyFromText(candidateCase.currentPlanId),
          planKeyFromText(candidateCase.currentPlanName),
        ].filter(Boolean);

        const foundKey = keys.find((key) => byKey.has(key));

        if (foundKey) {
          matchedKey = foundKey;
          matchedEntry = byKey.get(foundKey);
          aepCase = candidateCase;
          planId = candidateCase.currentPlanId || foundKey;
          planName = candidateCase.currentPlanName;
          break;
        }
      }

      if (!matchedEntry) continue;
    } else {
      const policy = latestPolicy(client.rawPoliciesJson);
      const key = planKeyFromText(policy?.product);

      if (!key || !byKey.has(key)) continue;

      matchedKey = key;
      matchedEntry = byKey.get(key);
      planId = key;
      planName = policy?.product || key;
    }

    const statuses = [...matchedEntry.statuses];
    const action = actionForStatuses(statuses);

    if (action === 'none') continue;

    const radiusPolicies = client.radiusPolicyStatuses || [];
    const matchingRadiusPolicies = radiusPolicies.filter(
      (policy) => policy.planKey === matchedKey
    );
    const radiusPolicy = latestRadiusPolicy(matchingRadiusPolicies);
    const latestRadius = latestRadiusPolicy(radiusPolicies);
    const manualStatusCase = client.aepCases.find(
      (candidateCase) => candidateCase.radiusStatusManual
    );
    const effectiveRadiusStatus =
      manualStatusCase?.radiusStatus || radiusPolicy?.status || null;
    const radiusStatusMatched =
      Boolean(manualStatusCase) ||
      radiusPolicies.length === 0 ||
      Boolean(radiusPolicy);

    rows.push({
      id: client.id,
      name: client.fullName,
      state: client.state,
      city: client.city,
      zip: client.zip,
      radiusUrl: client.radiusUrl,
      planKey: matchedKey,
      planId,
      planName,
      previousPlanName: matchedEntry.previousPlanName,
      crosswalkPlanName: matchedEntry.currentPlanName,
      statuses,
      action,
      hasAep: client.aepCases.length > 0,
      category: aepCase?.category || null,
      stage: aepCase?.stage || null,
      assignedTo: aepCase?.assignedTo?.name || null,
      targetPlan:
        [aepCase?.targetPlanId, aepCase?.targetPlanName].filter(Boolean).join(' · ') ||
        null,
      targetCarrier: aepCase?.targetCarrier || null,
      targetPlanId: aepCase?.targetPlanId || null,
      targetPlanName: aepCase?.targetPlanName || null,
      targetEffDate: aepCase?.targetEffDate || null,
      radiusStatus: effectiveRadiusStatus,
      radiusStatusEffective: radiusPolicy?.effectiveDate || null,
      radiusStatusMatched,
      radiusStatusGroup: radiusStatusGroup(
        effectiveRadiusStatus,
        radiusStatusMatched
      ),
      radiusLatestPlanName: latestRadius?.product || null,
      radiusLatestPlanKey: latestRadius?.planKey || null,
    });
  }

  rows.sort((left, right) => {
    if (ACTION_PRIORITY[left.action] !== ACTION_PRIORITY[right.action]) {
      return ACTION_PRIORITY[left.action] - ACTION_PRIORITY[right.action];
    }

    return left.name.localeCompare(right.name, 'es');
  });

  const activeRows = rows.filter((row) => row.radiusStatusGroup === 'active');

  const counts = {
    total: rows.length,
    change: rows.filter((row) => row.action === 'change').length,
    check: rows.filter((row) => row.action === 'check').length,
    inform: rows.filter((row) => row.action === 'inform').length,
    withAep: rows.filter((row) => row.hasAep).length,
    withoutAep: rows.filter((row) => !row.hasAep).length,
    aepOpen: rows.filter(
      (row) =>
        row.hasAep &&
        !['CERRADO_DOCS_ENVIADOS', 'DESCARTADO'].includes(row.stage)
    ).length,
    aepClosed: rows.filter(
      (row) => row.hasAep && row.stage === 'CERRADO_DOCS_ENVIADOS'
    ).length,
    aepDiscarded: rows.filter(
      (row) => row.hasAep && row.stage === 'DESCARTADO'
    ).length,
    active: activeRows.length,
    inactive: rows.filter((row) => row.radiusStatusGroup === 'inactive').length,
    process: rows.filter((row) => row.radiusStatusGroup === 'process').length,
    unknown: rows.filter((row) => row.radiusStatusGroup === 'unknown').length,
    activeChange: activeRows.filter((row) => row.action === 'change').length,
    activeCheck: activeRows.filter((row) => row.action === 'check').length,
    activeInform: activeRows.filter((row) => row.action === 'inform').length,
    activeWithAep: activeRows.filter((row) => row.hasAep).length,
    activeWithoutAep: activeRows.filter((row) => !row.hasAep).length,
  };

  return { rows, counts };
}
