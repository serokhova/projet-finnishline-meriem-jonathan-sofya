<p align="center">
  <img src="docs/logo.png" alt="Finnish Line" width="420">
</p>

# Finnish Line

Application web pour se déplacer en transports en commun dans la région d'Helsinki (réseau **HSL**) :
arrêts à proximité, départs en temps réel, calcul d'itinéraire, lignes sur la carte, perturbations et favoris.

Projet Angular réalisé par **Sofya, Meriem et Jonathan** (M1 Informatique). Toutes les données viennent des API
ouvertes [Digitransit](https://digitransit.fi/en/developers/) ; l'interface est en anglais.

---

## Fonctionnalités

| Fonctionnalité demandée | Où la trouver | API utilisée |
|---|---|---|
| Arrêts proches grâce à la géolocalisation, avec les lignes qui les desservent | **Nearby** (`/nearby`) | `stopsByRadius` |
| Recherche d'un arrêt et tableau des départs en temps réel | **Stops** (`/stops`, `/stops/:id`, `/stops/:id/schedule`) | `stops`, `stop`, `station`, `stoptimesForPatterns` |
| Itinéraire de A à B : plusieurs options, correspondances et horaires | **Journey** (`/planner`) | `planConnection`, géocodage Pelias |
| Ligne sur la carte avec filtre de direction (aller / retour) | **Lines** (`/lines`, `/lines/:id`) | `routes`, `route`, `pattern` |
| Perturbations du trafic et favoris (arrêts, lignes, trajets) | **Alerts** (`/alerts`), **Favorites** (`/favorites`) | `alerts`, `stops(ids)` |

### Détail

- **Carte persistante** (Leaflet) à droite de toutes les pages : arrêts dessinés avec le pictogramme de leur mode
  (bus, tram, métro, train, ferry) à tous les niveaux de zoom ; en vue d'ensemble seuls les arrêts principaux
  apparaissent, les autres s'ajoutent en zoomant. La carte reste limitée à la région HSL.
- **Survol d'un arrêt** : carte avec son nom et ses lignes, regroupées par mode.
- **Clic sur un arrêt** : repère coloré sur l'arrêt et popup (nom, *Departures*, favoris). Quand deux arrêts partagent
  le même poteau (ex. bus et tram à Snellmaninkatu), la popup propose de passer de l'un à l'autre (*Also here*).
- **Page d'un arrêt** : lignes qui le desservent, prochains passages par ligne et direction (rafraîchis toutes les
  30 s), lignes qui ne circulent pas en ce moment ; un clic sur une ligne dessine son parcours sur la carte.
  *Full schedule* ouvre le tableau complet des départs (retards, annulations, données temps réel).
- **Gares et stations de métro** (arrêts regroupant plusieurs quais) et quais de descente uniquement
  (ex. terminus Elielinaukio) pris en charge.
- **Arrêts proches** : position GPS, lieu choisi dans une liste ou point cliqué sur la carte. En dehors de la région
  HSL (ou sans autorisation de géolocalisation), l'application se replace sur le centre d'Helsinki et l'indique.
- **Calculateur d'itinéraire** : départ et arrivée avec autocomplétion (arrêts, adresses, lieux, « My position »),
  inversion, 5 options au départ immédiat, détail étape par étape et tracé coloré par mode sur la carte.
- **Lignes** : recherche par numéro ou nom, parcours dans chaque direction sur la carte, liste des arrêts.
- **Perturbations** : textes en anglais, filtres (mode, gravité, en cours, recherche), lignes et arrêts concernés.
- **Favoris de session** (arrêts, lignes, trajets) conservés dans le `sessionStorage` : ils survivent au
  rechargement mais disparaissent à la fermeture de l'onglet (l'API ne propose pas de comptes utilisateur).
  La page des favoris affiche les prochains départs en direct et les perturbations qui les concernent.
- **Titre de l'onglet** : « Kamppi · H1241 — Finnish Line », « Bus 55 — Finnish Line »…
- Toutes les heures sont affichées **à l'heure d'Helsinki**, quel que soit le fuseau de l'utilisateur.
- Mise en page **responsive** (Bootstrap) aux couleurs HSL : barre latérale + carte sur ordinateur, empilées sur mobile.

---

## Installation et lancement

### Prérequis

- **Node.js ≥ 20.12** (testé avec Node 22) et npm
- Une **clé d'abonnement Digitransit** (gratuite) : <https://portal-api.digitransit.fi>

### 1. Installer les dépendances

```bash
npm install
```

### 2. Configurer la clé d'API

La clé n'est pas versionnée. Copier le modèle puis y mettre sa clé :

```bash
cp .env.example .env
```

```dotenv
# .env
DIGITRANSIT_SUBSCRIPTION_KEY=votre-clé
```

Avant chaque `npm start`, `npm run build`, `npm run watch` et `npm test`, le script `scripts/set-env.mjs` lit `.env`
et génère `src/environments/env.generated.ts` (lui aussi ignoré par git). Sans clé, le lancement s'arrête avec un
message explicite.

> Lancer l'application avec `npm start` (et non `ng serve` directement), pour que ce fichier soit généré.

### 3. Lancer

```bash
npm start
```

Puis ouvrir <http://localhost:4200/>.

### Scripts

| Commande | Rôle |
|---|---|
| `npm start` | Serveur de développement avec rechargement automatique |
| `npm run build` | Build de production dans `dist/` |
| `npm run watch` | Build de développement en continu |
| `npm run set-env` | Régénère seulement `env.generated.ts` à partir de `.env` |

---

## Architecture

Application **Angular 22** en composants *standalone*, organisée en trois zones
(inspirée de [angular-realworld-example-app](https://github.com/realworld-apps/angular-realworld-example-app)) :

```
src/app
├── core/                  Singletons de l'application, sans interface propre aux pages
│   ├── api/               DigitransitApi : point d'entrée unique vers l'API GraphQL
│   ├── interceptors/      Clé d'API ajoutée aux requêtes Digitransit, gestion des erreurs HTTP (toasts)
│   ├── layout/            En-tête (navigation) et conteneur des notifications
│   ├── models/            Modèles de l'application (Stop, Line, Departure, Itinerary, TrafficAlert…)
│   └── services/          Services métier : arrêts, lignes, itinéraires, perturbations, géocodage,
│                          géolocalisation, favoris, titre de l'onglet
├── features/              Une fonctionnalité = un dossier, une ou plusieurs pages chargées à la demande
│   ├── home/  nearby/  stops/  lines/  planner/  alerts/  favorites/  not-found/
│   └── map/               Carte persistante, popup d'arrêt, carte de survol
└── shared/                Éléments réutilisables, sans dépendance aux fonctionnalités
    ├── components/        Pastille de mode, choix de position, autocomplétion de lieu
    ├── constants/         Modes de transport (couleurs, pictogrammes), zone HSL
    ├── pipes/             Heure d'Helsinki, durée, heure de départ (« Now », « 4 min »)
    ├── services/          MapService (Leaflet)
    └── utils/             Fuseau d'Helsinki, décodage de polyligne, correctifs Leaflet
```

### Choix techniques

- **Routage** : toutes les pages sont chargées à la demande (`loadComponent`) ; la page d'une ligne est chargée
  par un *resolver* fonctionnel (ligne inconnue → page 404 sans changer l'URL) et reçoit la ligne en `input()`
  grâce à `withComponentInputBinding()`. Un `TitleStrategy` personnalisé compose le titre de l'onglet.
- **Signals** pour l'état local et partagé (position, favoris, arrêt sélectionné, filtres) ; `computed` et
  `linkedSignal` pour l'état dérivé (ex. direction choisie réinitialisée quand on change de ligne).
- **RxJS** pour les flux de l'API : `debounceTime` + `switchMap` (recherches et autocomplétion, requête précédente
  annulée), `timer` + `exhaustMap` (départs rafraîchis toutes les 30 s), `scan` (on garde les dernières données si
  un rafraîchissement échoue), `combineLatest` (position + rayon), `forkJoin` (arrêts et adresses en parallèle).
  `toSignal` / `toObservable` relient les deux mondes.
- **Injection de dépendances** : services `@Service()` ; `MapService` est fourni par le composant racine, donc
  partagé par toutes les pages qui pilotent la carte.
- **Intercepteurs fonctionnels** : ajout de la clé d'abonnement uniquement vers `api.digitransit.fi`, puis
  traduction des erreurs HTTP (réseau, 401/403, 404, 429, 5xx) en notifications.
- **Formulaires** : réactifs pour les recherches, *template-driven* (`ngModel` lié aux signals) pour les filtres
  des perturbations.
- **Bootstrap 5** (sans JavaScript Bootstrap) avec la palette HSL appliquée par variables CSS.

### API utilisées

| API | Usage |
|---|---|
| Digitransit Routing, GraphQL v2 (`/routing/v2/hsl/gtfs/v1`) | Arrêts, gares, départs, lignes, itinéraires, perturbations |
| Digitransit Geocoding, REST (`/geocoding/v1/autocomplete`) | Autocomplétion des lieux du calculateur d'itinéraire |
| Digitransit Map tiles (`cdn.digitransit.fi`) | Fond de carte HSL et tuiles vectorielles des arrêts |

### Particularités traitées

- `leaflet.vectorgrid` 1.3 n'est pas compatible avec Leaflet 1.9 pour le clic et le survol : ces événements sont
  réimplémentés (`shared/utils/leaflet-vectorgrid.ts`), tout comme l'affichage net des tuiles sur écran haute
  densité et le nettoyage des tuiles après un `flyTo`.
- Les animations `flyTo` de Leaflet produisent des coordonnées NaN sur une carte sans taille : la carte se place
  alors sans animation.
- Les tuiles contiennent des points sans aucune ligne (quais saisonniers) : ils ne sont ni affichés ni proposés
  dans la recherche.

---

## Limites connues

- La clé Digitransit est, par nature, visible dans le code envoyé au navigateur (application sans serveur) :
  `.env` évite seulement qu'elle soit publiée dans le dépôt.
- Les favoris ne durent qu'une session (choix assumé, faute de comptes utilisateur dans l'API).
- Le calculateur d'itinéraire propose des départs immédiats uniquement (pas de choix de l'heure).
- Pas de tests automatisés : seul subsiste `src/app/app.spec.ts` généré par Angular CLI, non maintenu.

## Équipe

Sofya · Meriem · Jonathan — M1 Informatique, 2026
