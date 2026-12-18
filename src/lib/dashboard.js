// src/lib/dashboard.js
import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { normalizePhoneDigits, normalizeSearchName } from '@/lib/search';
import { GOAL_EXCLUDED_CATEGORY } from '@/lib/case-categories';

const LIST_LIMIT = 300;

function buildWhere({
  campaign,
  stage,
  agent,
  category,
  subcategory,
  activeOnly = false,
  sarStatus = '',
  excludeAepConclusive = false,
  userId,
  searchTerm,
}) {
  const conditions = [
    Prisma.sql`a.campaign = ${campaign}`,
    Prisma.sql`a."crosswalkExcluded" = false`,
  ];

  if (activeOnly) {
    conditions.push(Prisma.sql`a."radiusStatus" = 'Active'`);
  }

  if (excludeAepConclusive) {
    conditions.push(Prisma.sql`
      NOT EXISTS (
        SELECT 1
        FROM "AepCase" aep
        WHERE aep."clientId" = a."clientId"
          AND aep.campaign = 'AEP_2027'
          AND aep.stage IN ('DESCARTADO', 'CERRADO_DOCS_ENVIADOS')
      )
    `);
  }

  if (sarStatus === 'SIN_CLASIFICAR') {
    conditions.push(Prisma.sql`a."sarStatus" IS NULL`);
  } else if (sarStatus) {
    conditions.push(Prisma.sql`a."sarStatus" = ${sarStatus}`);
  }

  if (stage) {
    conditions.push(Prisma.sql`a.stage = ${stage}`);
  }

  if (category) {
    conditions.push(Prisma.sql`a.category = ${category}`);
  }

  if (subcategory) {
    conditions.push(Prisma.sql`a.subcategory = ${subcategory}`);
  }

  if (agent === 'mine') {
    conditions.push(Prisma.sql`a."assignedToId" = ${userId}`);
  } else if (agent === 'unassigned') {
    conditions.push(Prisma.sql`a."assignedToId" IS NULL`);
  }

  const search = String(searchTerm || '').trim().slice(0, 80);

  if (search.length >= 2) {
    const nameTerm = normalizeSearchName(search);
    const digits = normalizePhoneDigits(search);
    const searchConditions = [];

    if (nameTerm.length >= 2) {
      searchConditions.push(Prisma.sql`c."normalizedName" LIKE ${`%${nameTerm}%`}`);
    }

    if (digits.length >= 2) {
      searchConditions.push(Prisma.sql`c."phoneNormalized" LIKE ${`%${digits}%`}`);
      searchConditions.push(Prisma.sql`c."cellNormalized" LIKE ${`%${digits}%`}`);
    }

    if (searchConditions.length > 0) {
      conditions.push(Prisma.sql`(${Prisma.join(searchConditions, ' OR ')})`);
    }
  }

  if (conditions.length === 0) {
    return Prisma.empty;
  }

  return Prisma.sql`WHERE ${Prisma.join(conditions, ' AND ')}`;
}

/**
 * Consulta el dashboard en dos viajes a la base:
 * 1. Totales globales por categoría y etapa cerrada.
 * 2. Lista filtrada con cliente, agente, bloqueo y última nota (LATERAL).
 */
export async function getDashboardData({
  campaign = 'AEP_2027',
  stage,
  agent,
  category,
  subcategory,
  activeOnly = false,
  sarStatus = '',
  excludeAepConclusive = false,
  userId,
  searchTerm,
}) {
  const whereSql = buildWhere({
    campaign,
    stage,
    agent,
    category,
    subcategory,
    activeOnly,
    sarStatus,
    excludeAepConclusive,
    userId,
    searchTerm,
  });
  const activeStatsCondition = activeOnly
    ? Prisma.sql`AND "radiusStatus" = 'Active'`
    : Prisma.empty;
  const conclusiveAepStatsCondition = excludeAepConclusive
    ? Prisma.sql`
        AND NOT EXISTS (
          SELECT 1
          FROM "AepCase" aep
          WHERE aep."clientId" = "AepCase"."clientId"
            AND aep.campaign = 'AEP_2027'
            AND aep.stage IN ('DESCARTADO', 'CERRADO_DOCS_ENVIADOS')
        )
      `
    : Prisma.empty;

  const [statsRows, rows] = await Promise.all([
    prisma.$queryRaw`
      SELECT
        COUNT(*)::int AS "total",
        COUNT(*) FILTER (WHERE category = 'NO_RENOVABLE')::int AS "noRenovable",
        COUNT(*) FILTER (WHERE category = 'NO_COMISIONABLE')::int AS "noComisionable",
        COUNT(*) FILTER (WHERE category = 'CLOVER_REENROLL')::int AS "cloverReenroll",
        COUNT(*) FILTER (WHERE category = 'CANCELADO')::int AS "cancelado",
        COUNT(*) FILTER (WHERE category = 'ENTRANTE')::int AS "entrante",
        COUNT(*) FILTER (WHERE category = 'SAR')::int AS "sar",
        COUNT(*) FILTER (WHERE category = 'SAE')::int AS "sae",
        COUNT(*) FILTER (WHERE "radiusStatus" = 'Active')::int AS "active",
        COUNT(*) FILTER (
          WHERE stage = 'CERRADO_DOCS_ENVIADOS'
            AND category <> ${GOAL_EXCLUDED_CATEGORY}
        )::int AS "closed"
      FROM "AepCase"
      WHERE campaign = ${campaign}
        AND "crosswalkExcluded" = false
        ${activeStatsCondition}
        ${conclusiveAepStatsCondition}
    `,
    prisma.$queryRaw(Prisma.sql`
      SELECT
        a.id AS "id",
        a.campaign AS "campaign",
        aep.id AS "aepCaseId",
        aep.stage AS "aepStage",
        a.subcategory AS "subcategory",
        a."sarStatus" AS "sarStatus",
        a."crosswalkStatuses" AS "crosswalkStatuses",
        a."radiusStatus" AS "radiusStatus",
        a."radiusStatusManual" AS "radiusStatusManual",
        a.stage AS "stage",
        a."currentPlanName" AS "currentPlanName",
        a."currentCarrier" AS "currentCarrier",
        a."eligibleHorizonCsnp" AS "eligibleHorizonCsnp",
        a."nextFollowUpAt" AS "nextFollowUpAt",
        c."fullName" AS "clientFullName",
        c.state AS "clientState",
        c.phone AS "clientPhone",
        c.cell AS "clientCell",
        c."radiusUrl" AS "clientRadiusUrl",
        ua.name AS "assignedName",
        ua."shortCode" AS "assignedShortCode",
        ua.id AS "assignedId",
        ul.name AS "lockedName",
        ul."shortCode" AS "lockedShortCode",
        lt.content AS "lastNoteContent",
        lt."createdAt" AS "lastNoteCreatedAt",
        ut.name AS "lastNoteUserName",
        ut."shortCode" AS "lastNoteUserShortCode"
      FROM "AepCase" a
      JOIN "Client" c ON c.id = a."clientId"
      LEFT JOIN "AepCase" aep
        ON aep."clientId" = a."clientId"
        AND aep.campaign = 'AEP_2027'
      LEFT JOIN "User" ua ON ua.id = a."assignedToId"
      LEFT JOIN "User" ul ON ul.id = a."lockedByUserId"
      LEFT JOIN LATERAL (
        SELECT te.content, te."createdAt", te."userId"
        FROM "TimelineEvent" te
        WHERE te."caseId" = a.id
        ORDER BY te."createdAt" DESC
        LIMIT 1
      ) lt ON TRUE
      LEFT JOIN "User" ut ON ut.id = lt."userId"
      ${whereSql}
      ORDER BY a."nextFollowUpAt" ASC NULLS LAST, a."createdAt" DESC
      LIMIT ${LIST_LIMIT}
    `),
  ]);

  const stats = statsRows[0] || {
    total: 0,
    noRenovable: 0,
    noComisionable: 0,
    cloverReenroll: 0,
    cancelado: 0,
    entrante: 0,
    sar: 0,
    sae: 0,
    active: 0,
    closed: 0,
  };

  const cases = rows.map((row) => ({
    id: row.id,
    campaign: row.campaign,
    aepCaseId: row.aepCaseId,
    aepStage: row.aepStage,
    subcategory: row.subcategory,
    sarStatus: row.sarStatus,
    crosswalkStatuses: row.crosswalkStatuses,
    radiusStatus: row.radiusStatus,
    radiusStatusManual: Boolean(row.radiusStatusManual),
    stage: row.stage,
    currentPlanName: row.currentPlanName,
    currentCarrier: row.currentCarrier,
    eligibleHorizonCsnp: row.eligibleHorizonCsnp,
    nextFollowUpAt: row.nextFollowUpAt,
    client: {
      fullName: row.clientFullName,
      state: row.clientState,
      phone: row.clientPhone,
      cell: row.clientCell,
      radiusUrl: row.clientRadiusUrl,
    },
    assignedTo: row.assignedName
      ? { id: row.assignedId, name: row.assignedName, shortCode: row.assignedShortCode }
      : null,
    lockedByUser: row.lockedName
      ? { name: row.lockedName, shortCode: row.lockedShortCode }
      : null,
    timeline: row.lastNoteContent
      ? [
          {
            content: row.lastNoteContent,
            createdAt: row.lastNoteCreatedAt,
            user: row.lastNoteUserName
              ? { name: row.lastNoteUserName, shortCode: row.lastNoteUserShortCode }
              : null,
          },
        ]
      : [],
  }));

  return {
    cases,
    stats,
    totalCases: stats.total,
  };
}
