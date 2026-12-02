// prisma/import-plan-crosswalk-2027.mjs
// Importa el Plan Crosswalk 2027 a la tabla PlanCrosswalk.
// Uso:
//   node prisma/import-plan-crosswalk-2027.mjs --dry-run
//   node prisma/import-plan-crosswalk-2027.mjs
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
  'PlanCrosswalk2027_10012026.xlsx'
);
const DRY_RUN = process.argv.includes('--dry-run');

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

async function main() {
  const file = path.resolve(argValue('file') || DEFAULT_FILE);
  console.log(`📄 Archivo: ${file}`);

  const workbook = XLSX.readFile(file);
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });

  const data = rows.map((row) => ({
    previousContractId: clean(row.PREVIOUS_CONTRACT_ID),
    previousPlanId: clean(row.PREVIOUS_PLAN_ID),
    previousPlanName: clean(row.PREVIOUS_PLAN_NAME),
    currentContractId: clean(row.CURRENT_CONTRACT_ID),
    currentPlanId: clean(row.CURRENT_PLAN_ID),
    currentPlanName: clean(row.CURRENT_PLAN_NAME),
    status: clean(row.STATUS) || 'Sin status',
    previousKey: normalizeKey(row.PREVIOUS_CONTRACT_ID, row.PREVIOUS_PLAN_ID),
    currentKey: normalizeKey(row.CURRENT_CONTRACT_ID, row.CURRENT_PLAN_ID),
  }));

  const byStatus = {};
  for (const item of data) {
    byStatus[item.status] = (byStatus[item.status] || 0) + 1;
  }

  console.log(`📊 Filas: ${data.length}`);
  console.log('📋 Por status:', byStatus);

  if (DRY_RUN) {
    console.log('');
    console.log('Muestra:');
    for (const item of data.slice(0, 8)) {
      console.log(
        `- ${item.previousKey || '—'} → ${item.currentKey || '—'} · ${item.status}`
      );
    }
    console.log('');
    console.log('ℹ️ Dry-run completado. No se escribió nada en la base.');
    return;
  }

  await prisma.planCrosswalk.deleteMany({});

  const CHUNK_SIZE = 500;
  let created = 0;

  for (let index = 0; index < data.length; index += CHUNK_SIZE) {
    const chunk = data.slice(index, index + CHUNK_SIZE);
    await prisma.planCrosswalk.createMany({ data: chunk });
    created += chunk.length;
    console.log(`   Importados ${created}/${data.length}...`);
  }

  console.log('');
  console.log(`✅ Crosswalk importado: ${created} filas.`);
}

main()
  .catch((error) => {
    console.error('❌ Error en la importación del crosswalk:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
