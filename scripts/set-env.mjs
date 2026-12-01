// Génère env.generated.ts depuis .env (non versionnés) avant npm start / build / test
import { writeFileSync } from 'node:fs';

const ENV_FILE = '.env';
const OUTPUT = 'src/environments/env.generated.ts';

try {
  process.loadEnvFile(ENV_FILE);
} catch {
  // Pas de .env : variable déjà définie (CI, shell)
}

const key = process.env.DIGITRANSIT_SUBSCRIPTION_KEY?.trim();
if (!key || key === 'your-key-here') {
  console.error(
    `✖ DIGITRANSIT_SUBSCRIPTION_KEY manquante. Copiez .env.example en ${ENV_FILE} et renseignez votre clé Digitransit.`
  );
  process.exit(1);
}

writeFileSync(
  OUTPUT,
  `// Fichier généré par scripts/set-env.mjs à partir de .env : ne pas modifier, ne pas versionner.\n` +
    `export const DIGITRANSIT_SUBSCRIPTION_KEY = ${JSON.stringify(key)};\n`
);
console.log(`✔ ${OUTPUT} généré à partir de ${ENV_FILE}`);
