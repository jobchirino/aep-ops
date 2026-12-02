// prisma/import-radius-status.mjs
// Importa el snapshot de pólizas/status exportado de Radius.
// Uso:
//   node prisma/import-radius-status.mjs --dry-run
//   node prisma/import-radius-status.mjs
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
const DEFAULT_FILE = path.join(
  process.cwd(),
  'data',
  'report_26_12_01.csv'
);
const DRY_RUN = process.argv.includes('--dry-run');
const KNOWN_STATUSES = [
  'Active',
  'Termed',
  'Canceled',
  'Submitted',
  'Pending',
  'Lapsed',
];

function argValue(name) {
  const prefix = `--${name}=`;
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : null;
}

function clean(value) {
  if (value === null || value === undefined) return null;
  const text = String(value).trim();
  return text === '' ? null : text;
}

function normalizeStatus(value) {
  const text = clean(value);
  if (!text) return null;

  return (
    KNOWN_STATUSES.find((status) => status.toLowerCase() === text.toLowerCase()) ||
    text
  );
}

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

  if (/^\d+$/.test(planText)) {
    planText = planText.padStart(3, '0');
  }

  return `${contractText}-${planText}`;
}

function planKeyFromText(value) {
  const text = String(value || '').toUpperCase();
  const match = text.match(/([A-Z]\d{4})\s*[|\- ]*\s*(\d{1,3})(?:-\d{3})?/);

  return match ? normalizeKey(match[1], match[2]) : null;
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
      coverageType: null,
      effectiveDate: null,
    };

    for (let cursor = index + 1; cursor < Math.min(index + 20, header.length); cursor += 1) {
      const label = String(header[cursor] || '').trim().toLowerCase();

      if (label === 'carrier') break;
      if (label === 'product' && block.product === null) block.product = cursor;
      if (label === 'status' && block.status === null) block.status = cursor;
      if (label === 'coverage type' && block.coverageType === null) {
        block.coverageType = cursor;
      }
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

function headerIndex(header, label, fallback) {
  const index = header.findIndex(
    (value) => String(value || '').trim().toLowerCase() === label.toLowerCase()
  );

  return index === -1 ? fallback : index;
}

async function main() {
  const file = path.resolve(argValue('file') || DEFAULT_FILE);
  console.log(`📄 Archivo: ${file}`);

  const workbook = XLSX.readFile(file);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const matrix = XLSX.utils.sheet_to_json(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });

  if (matrix.length < 2) {
    throw new Error('El archivo no contiene filas de datos.');
  }

  const header = matrix[0].map((value) => String(value || '').replace(/^\uFEFF/, ''));
  const rows = matrix.slice(1);
  const blocks = findPolicyBlocks(header);
  const recordIndex = headerIndex(header, 'Record ID', 15);
  const masterIndex = headerIndex(header, 'Master Record ID', 0);
  const sourceFile = path.basename(file);
  const clients = await prisma.client.findMany({
    select: {
      id: true,
      radiusRecordId: true,
      masterRecordId: true,
    },
  });

  const byRadiusRecordId = new Map(
    clients.map((client) => [String(client.radiusRecordId), client.id])
  );
  const byMasterRecordId = new Map(
    clients
      .filter((client) => client.masterRecordId)
      .map((client) => [String(client.masterRecordId), client.id])
  );

  const records = [];
  const unmatched = [];
  const statusCounts = {};
  const clientsWithPolicies = new Set();
  let rowsWithoutPolicies = 0;

  for (const row of rows) {
    const radiusRecordId = clean(row[recordIndex]);
    const masterRecordId = clean(row[masterIndex]);
    const clientId =
      byRadiusRecordId.get(String(radiusRecordId || '')) ||
      byMasterRecordId.get(String(masterRecordId || ''));

    if (!clientId) {
      unmatched.push({
        radiusRecordId,
        masterRecordId,
        name: clean(row[2]),
      });
      continue;
    }

    let policiesForClient = 0;

    for (const [policyIndex, block] of blocks.entries()) {
      const product = clean(row[block.product]);
      const status = normalizeStatus(row[block.status]);
      const carrier = clean(row[block.carrier]);
      const coverageType = clean(row[block.coverageType]);
      const effectiveDate = clean(row[block.effectiveDate]);

      if (!product && !status) continue;

      policiesForClient += 1;
      clientsWithPolicies.add(clientId);

      if (status) {
        statusCounts[status] = (statusCounts[status] || 0) + 1;
      }

      records.push({
        clientId,
        sourceFile,
        policyIndex,
        carrier,
        product,
        planKey: planKeyFromText(product),
        status,
        coverageType,
        effectiveDate,
      });
    }

    if (policiesForClient === 0) rowsWithoutPolicies += 1;
  }

  console.log(`📊 Filas de clientes: ${rows.length}`);
  console.log(`🧩 Bloques de póliza detectados: ${blocks.length}`);
  console.log(`👥 Clientes en Radius: ${clients.length}`);
  console.log(`✅ Clientes del CSV encontrados en la base: ${rows.length - unmatched.length}`);
  console.log(`📋 Pólizas a importar: ${records.length}`);
  console.log(`👤 Clientes con al menos una póliza: ${clientsWithPolicies.size}`);
  console.log(`⚠️ Clientes del CSV sin coincidencia en la base: ${unmatched.length}`);
  console.log(`⚠️ Filas sin pólizas: ${rowsWithoutPolicies}`);
  console.log('📋 Status:', statusCounts);

  if (unmatched.length) {
    console.log('');
    console.log('Primeros clientes sin coincidencia:');
    for (const item of unmatched.slice(0, 10)) {
      console.log(
        `- ${item.name || '(sin nombre)'} · Record ID ${item.radiusRecordId || '—'} · Master ${item.masterRecordId || '—'}`
      );
    }
  }

  if (DRY_RUN) {
    console.log('');
    console.log('Muestra:');
    for (const item of records.slice(0, 8)) {
      console.log(
        `- ${item.product || '—'} · ${item.status || 'Sin status'} · ${item.effectiveDate || '—'} · ${item.planKey || 'Sin key'}`
      );
    }
    console.log('');
    console.log('ℹ️ Dry-run completado. No se escribió nada en la base.');
    return;
  }

  if (records.length === 0) {
    throw new Error('No hay pólizas para importar.');
  }

  await prisma.$transaction([
    prisma.radiusPolicyStatus.deleteMany({}),
    prisma.radiusPolicyStatus.createMany({ data: records }),
  ]);

  console.log('');
  console.log(`✅ Snapshot de Radius importado: ${records.length} pólizas.`);
}

main()
  .catch((error) => {
    console.error('❌ Error en la importación de status de Radius:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
