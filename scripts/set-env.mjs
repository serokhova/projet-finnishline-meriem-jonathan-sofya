// Génère src/environments/env.generated.ts à partir du fichier .env (lancé avant npm start / build / test).
// La clé d'API reste ainsi hors du dépôt : .env et le fichier généré sont ignorés par git.
import { writeFileSync } from 'node:fs';

const ENV_FILE = '.env';
const OUTPUT = 'src/environments/env.generated.ts';

try {
  // Node ≥ 20.12 : lit .env sans dépendance externe ; les variables déjà définies (ex. CI) sont conservées
  process.loadEnvFile(ENV_FILE);
} catch {
  // Pas de .env : on accepte une variable d'environnement définie autrement (CI, shell)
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
