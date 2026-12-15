// prisma/seed-cancellation-reviews.mjs
// Carga la lista de clientes Termed/Canceled sin fecha en notas (reporte 12/11)
// y los reparte 1/3 entre JOB, MARIA y GABY.
//
// Uso:
//   node prisma/seed-cancellation-reviews.mjs --dry-run
//   node prisma/seed-cancellation-reviews.mjs
import { loadEnvFile } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import XLSX from 'xlsx';
import { PrismaClient } from '@prisma/client';

try {
  loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch (error) {
  console.warn('⚠️ No se pudo cargar .env:', error.message);
}

const prisma = new PrismaClient();
const DRY_RUN = process.argv.includes('--dry-run');
const SOURCE_FILE = 'report_26_12_11.csv';
const FILE = path.join(process.cwd(), 'data', SOURCE_FILE);
const ASSIGNMENT_ORDER = ['JOB', 'MARIA', 'GABY'];

function clean(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

function effectiveValue(value) {
  const text = clean(value);
  if (!text || text === '0' || text === '0.0') return -Infinity;

  const match = text
    .replaceAll('-', '/')
    .match(/^(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);

  if (!match) return -Infinity;

  let year = Number(match[3]);
  if (year < 100) year += year < 70 ? 2000 : 1900;

  return year * 10000 + Number(match[1]) * 100 + Number(match[2]);
}

function findPolicyBlocks(header) {
  const blocks = [];

  for (let index = 0; index < header.length; index += 1) {
    if (String(header[index] || '').trim().toLowerCase() !== 'carrier') {
      continue;
    }

    const block = {
      carrier: index,
      product: null,
      status: null,
      effectiveDate: null,
    };

    for (let cursor = index + 1; cursor < Math.min(index + 20, header.length); cursor += 1) {
      const label = String(header[cursor] || '').trim().toLowerCase();

      if (label === 'carrier') break;
      if (label === 'product' && block.product === null) block.product = cursor;
      if (label === 'status' && block.status === null) block.status = cursor;
      if (label === 'effective' && block.effectiveDate === null) {
        block.effectiveDate = cursor;
      }
    }

    if (block.product !== null && block.status !== null) {
      blocks.push(block);
    }
  }

  return blocks;
}

function hasStatusDateIn2026(notes) {
  // No se usa el año: aquí solo interesa si existe una fecha de cambio de status.
  const lines = String(notes || '').split(/\n+/);

  for (const line of lines) {
    const timestamp = line.match(
      /~\s*(\d{1,2}\/\d{1,2}\/\d{2,4})\s+\d{1,2}:\d{2}:\s*(.*)/
    );
    if (!timestamp) continue;

    const transition = timestamp[2]
      .trim()
      .match(
        /Status\s+was\s+changed\s+from\s+status\s+(.+?)\s+to\s+status\s+(.+)/i
      );

    if (!transition) continue;

    const to = transition[2].trim().toUpperCase();
    if (to === 'TERMED' || to === 'FUTURE CANC') return true;
  }

  return false;
}

function hasExplicitDate(notes) {
  const lines = String(notes || '').split(/\n+/);

  return lines.some((line) => {
    const lower = line.toLowerCase();
    if (
      !/termination date|terminated on|canceled date|cancelled on|disenrolled|term date|termdate/.test(
        lower
      )
    ) {
      return false;
    }

    return /\d{1,2}\/\d{1,2}\/\d{2,4}/.test(line);
  });
}

async function main() {
  console.log(`📄 Leyendo ${SOURCE_FILE}...`);

  const workbook = XLSX.readFile(FILE);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });
  const header = matrix[0].map((value) =>
    String(value || '').replace(/^\uFEFF/, '')
  );
  const rows = matrix.slice(1);
  const blocks = findPolicyBlocks(header);
  const notesIndex = header.findIndex(
    (value) => String(value || '').trim().toLowerCase() === 'notes'
  );
  const recordIndex = header.findIndex(
    (value) => String(value || '').trim().toLowerCase() === 'record id'
  );
  const masterIndex = header.findIndex(
    (value) =>
      String(value || '').trim().toLowerCase() === 'master record id'
  );

  const candidates = [];

  for (const row of rows) {
    const policies = [];

    for (const [policyIndex, block] of blocks.entries()) {
      const status = clean(row[block.status]);
      const product = clean(row[block.product]);
      const effectiveDate = clean(row[block.effectiveDate]);

      if (!status && !product) continue;

      policies.push({ policyIndex, status, product, effectiveDate });
    }

    if (!policies.length) continue;

    policies.sort(
      (left, right) =>
        effectiveValue(left.effectiveDate) - effectiveValue(right.effectiveDate) ||
        left.policyIndex - right.policyIndex
    );

    const lastPolicy = policies[policies.length - 1];
    const isTermedOrCanceled = ['Termed', 'Canceled'].includes(
      lastPolicy.status
    );

    if (!isTermedOrCanceled) continue;

    const notes = notesIndex >= 0 ? row[notesIndex] : '';
    if (hasStatusDateIn2026(notes) || hasExplicitDate(notes)) continue;

    candidates.push({
      name: clean(row[2]),
      radiusRecordId: clean(row[recordIndex]),
      masterRecordId: clean(row[masterIndex]),
      lastPlanStatus: lastPolicy.status,
      lastPlanProduct: lastPolicy.product,
      lastEffectiveDate: lastPolicy.effectiveDate,
    });
  }

  console.log(`👥 Candidatos sin fecha en notas: ${candidates.length}`);

  if (candidates.length !== 78) {
    console.warn(
      `⚠️ Se esperaban 78 candidatos y se encontraron ${candidates.length}. Revisa el archivo.`
    );
  }

  const clients = await prisma.client.findMany({
    select: {
      id: true,
      radiusRecordId: true,
      masterRecordId: true,
      fullName: true,
    },
  });
  const byRadiusRecordId = new Map(
    clients.map((client) => [String(client.radiusRecordId), client])
  );
  const byMasterRecordId = new Map(
    clients
      .filter((client) => client.masterRecordId)
      .map((client) => [String(client.masterRecordId), client])
  );

  const matched = [];
  const unmatched = [];

  for (const candidate of candidates) {
    const client =
      byRadiusRecordId.get(String(candidate.radiusRecordId)) ||
      byMasterRecordId.get(String(candidate.masterRecordId));

    if (!client) {
      unmatched.push(candidate);
      continue;
    }

    matched.push({ ...candidate, client });
  }

  matched.sort((left, right) =>
    left.client.fullName.localeCompare(right.client.fullName, 'es')
  );

  console.log(`✅ Con match en Client: ${matched.length}`);
  if (unmatched.length) {
    console.log('⚠️ Sin match:', unmatched.map((item) => item.name));
  }

  const agents = await Promise.all(
    ASSIGNMENT_ORDER.map((shortCode) =>
      prisma.user.findUnique({
        where: { shortCode },
        select: { id: true, name: true, shortCode: true },
      })
    )
  );

  if (agents.some((agent) => !agent)) {
    throw new Error('No se encontraron los usuarios JOB, MARIA y GABY.');
  }

  const agentById = new Map(agents.map((agent) => [agent.id, agent]));
  const existing = await prisma.cancellationReview.findMany({
    select: { clientId: true },
  });
  const existingClientIds = new Set(existing.map((item) => item.clientId));

  const assignmentCounts = {};
  const assignmentSample = [];

  for (const [index, candidate] of matched.entries()) {
    const agent = agents[index % ASSIGNMENT_ORDER.length];
    const existingReview = existingClientIds.has(candidate.client.id);
    const data = {
      lastPlanStatus: candidate.lastPlanStatus,
      lastPlanProduct: candidate.lastPlanProduct,
      lastEffectiveDate: candidate.lastEffectiveDate,
      sourceFile: SOURCE_FILE,
    };

    if (DRY_RUN) {
      if (!existingReview) {
        const label = agent.shortCode;
        assignmentCounts[label] = (assignmentCounts[label] || 0) + 1;
        if (assignmentSample.length < 12) {
          assignmentSample.push({
            name: candidate.client.fullName,
            agent: agent.name,
            status: candidate.lastPlanStatus,
          });
        }
      }
      continue;
    }

    if (existingReview) {
      await prisma.cancellationReview.update({
        where: { clientId: candidate.client.id },
        data,
      });
      continue;
    }

    await prisma.cancellationReview.create({
      data: {
        clientId: candidate.client.id,
        assignedToId: agent.id,
        ...data,
      },
    });

    assignmentCounts[agent.shortCode] =
      (assignmentCounts[agent.shortCode] || 0) + 1;
    if (assignmentSample.length < 12) {
      assignmentSample.push({
        name: candidate.client.fullName,
        agent: agent.name,
        status: candidate.lastPlanStatus,
      });
    }
  }

  console.log('📋 Asignaciones nuevas:', assignmentCounts);
  console.log(
    '👤 Agentes:',
    agents.map((agent) => `${agent.name} (${agent.shortCode})`).join(', ')
  );

  if (DRY_RUN) {
    console.log('Muestra:', assignmentSample);
    console.log('ℹ️ Dry-run completado. No se escribió nada.');
    return;
  }

  const totals = await prisma.cancellationReview.groupBy({
    by: ['assignedToId'],
    _count: true,
  });

  console.log(
    '✅ Totales por agente:',
    totals.map((item) => ({
      agent: agentById.get(item.assignedToId)?.shortCode || item.assignedToId,
      count: item._count,
    }))
  );
}

main()
  .catch((error) => {
    console.error('❌ Error al cargar las revisiones de cancelación:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
