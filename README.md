# Zeit Tracker

**Suivi du temps de travail à partir de vos fiches de temps [Eurécia](https://www.eurecia.com/).**
Application web auto-hébergée : React + Vite, API Express, base SQLite.

> 100 % local : aucune donnée ne quitte votre machine, aucune connexion à Eurécia, aucun compte.

<p align="center">
  <em>Vue Mois · Vue Semaine · Vue Année · Statistiques · Import par copier-coller</em>
</p>

---

## Sommaire

- [Pourquoi cet outil](#pourquoi-cet-outil)
- [Fonctionnalités](#fonctionnalités)
- [Comment les calculs fonctionnent](#comment-les-calculs-fonctionnent)
- [Démarrage rapide](#démarrage-rapide)
- [Importer depuis Eurécia](#importer-depuis-eurécia)
- [Déploiement](#déploiement)
- [Déploiement continu (GitLab CI)](#déploiement-continu-gitlab-ci)
- [Sauvegarde et restauration](#sauvegarde-et-restauration)
- [Confidentialité et sécurité](#confidentialité-et-sécurité)
- [Structure du projet](#structure-du-projet)
- [Contribuer](#contribuer)
- [Licence](#licence)

---

## Pourquoi cet outil

Eurécia permet d'exporter ou de consulter ses fiches de temps, mais pas de répondre simplement à des questions du type :

- « Combien d'heures ai-je réellement travaillées ce mois-ci, hors congés ? »
- « Suis-je au-dessus ou en dessous de mon objectif, une fois mes congés neutralisés ? »
- « Combien de jours d'école / de formation ai-je sur l'année ? »
- « Quelle est ma moyenne journalière, en séparant le travail en entreprise et l'activité totale ? »

Zeit Tracker lit **le presse-papiers** : vous copiez une semaine depuis Eurécia, vous la collez, et l'application reconstruit un historique exploitable (jour, semaine, mois, année) avec des règles de calcul explicites et modifiables.

**Ce n'est pas un outil officiel Eurécia**, il n'utilise ni API ni identifiants : uniquement le texte que vous copiez.

---

## Fonctionnalités

| | |
|---|---|
| 📋 **Import par copier-coller** | Collez une semaine de fiche de temps Eurécia, l'app détecte les jours, les créneaux et les commentaires. |
| ✍️ **Saisie manuelle** | Ajout / modification d'une journée : horaires, pause, crédit de début, type, commentaire. |
| 🗓️ **5 vues** | Jour, Semaine, Mois, Année, Statistiques. |
| 🧮 **Calculs séparés** | Travail entreprise / école / congés / fériés / maladie / journées mixtes. |
| 🎯 **Objectif neutralisé** | L'objectif du mois exclut automatiquement les congés, fériés et arrêts (demi-journées incluses). |
| 📊 **Deux moyennes** | Moyenne *travail entreprise* et moyenne *activité* (travail + école). |
| 🌗 **Thème clair / sombre** | Mémorisé dans le navigateur. |
| 💾 **Export** | Sauvegarde JSON complète et export CSV. |
| 🗄️ **SQLite** | Une seule base, un seul fichier, facile à sauvegarder. |

---

## Comment les calculs fonctionnent

Chaque journée possède un **type** (`entry_type`) et une **fraction** (`day_fraction` : `1` ou `0.5`).

| Type | Détection automatique | Comportement |
|---|---|---|
| `work` | par défaut | Compte dans le **travail entreprise** et dans l'activité. |
| `school` | « école », « formation », « stage » | Compte dans l'**activité** uniquement (hors moyenne entreprise). |
| `leave` | « congés », « CP », « RTT », « absence » sans badgeage réel | **Neutralise l'objectif** (jour ouvrable retiré). |
| `sick` | « maladie », « arrêt » | Neutralise l'objectif. |
| `holiday` | jours fériés français (liste intégrée) | Neutralise l'objectif. |
| `mixed` | congé/maladie **et** badgeage réel le même jour | Le temps travaillé compte, la fraction de congé neutralise le reste. |

**Demi-journées** : `(0,5 j)`, `demi-journée`, `mi-journée` dans le commentaire → `day_fraction = 0.5`. Modifiable à la main dans la modale d'édition.

**Objectif** :

```
jours ouvrables du mois
  − jours de congé / férié / maladie (au prorata de la fraction)
  = jours à réaliser
  × objectif quotidien (7 h par défaut, réglable) = objectif du mois
```

**Deux moyennes distinctes** :

- `moy. travail` = heures entreprise ÷ jours travaillés en entreprise
- `moy. activité` = (heures entreprise + heures école) ÷ (jours entreprise + jours école)

**Crédit de début de journée** : si votre badgeage commence avant l'heure de crédit configurée (8 h par défaut), le calcul démarre à l'heure de crédit — pratique quand on badge en avance sans que ce temps soit compté.

---

## Démarrage rapide

### Pré-requis

- **Node.js ≥ 20**
- npm (fourni avec Node)

### Installation

```bash
git clone https://github.com/MelvinBzh/zeit-tracker.git
cd zeit-tracker
npm install
npm run dev
```

| Service | URL |
|---|---|
| Front (Vite) | http://localhost:5173 |
| API (Express) | http://localhost:3001 |

La base `zeit.db` est créée automatiquement au premier démarrage, à la racine du projet.

### Build de production

```bash
npm run build   # génère dist/
npm start       # API + front compilé sur http://localhost:3001
```

En production, l'API Express sert le dossier `dist/` : **un seul processus**, une seule origine, pas de CORS à configurer.

---

## Importer depuis Eurécia

### 1. Copier la semaine dans Eurécia

1. Connectez-vous à Eurécia et ouvrez votre **feuille de temps hebdomadaire** (module *Temps* / *Fiches de temps* — les libellés varient selon la configuration de votre instance).
2. Affichez la semaine souhaitée.
3. Sélectionnez le bloc du tableau, du **lundi au vendredi** (ou `Ctrl+A` dans la zone du tableau).
4. `Ctrl+C`.

### 2. Coller dans Zeit Tracker

1. Ouvrez Zeit Tracker → bouton **📋 Coller**.
2. `Ctrl+V` dans la zone de texte → **Analyser**.
3. Vérifiez l'aperçu (dates, créneaux, totaux, types détectés). Ajustez si besoin le **crédit début de journée** (bouton « Appliquer à tous »).
4. **Sauvegarder**.

L'import est **idempotent** : recoller une semaine déjà importée met à jour les journées existantes au lieu de les dupliquer.

### Format lu par l'analyseur

L'analyseur est tolérant : il cherche les **noms de jours**, la **date**, puis les paires d'horaires. Exemple de ce qu'il sait lire :

```text
Lundi
(
07:30
)
15/06/2026
09:00
12:30
03:30
badgeage réel à 09:00
14:00
17:30
03:30
badgeage réel à 17:30
```

| Élément | Exemple | Rôle |
|---|---|---|
| Nom du jour | `Lundi` … `Dimanche` | Sépare les journées |
| Date | `15/06/2026` | Date de l'entrée (`JJ/MM/AAAA`) |
| Horaires | `09:00` `12:30` | Début / fin de créneau |
| Durée | `03:30` | Ignorée (recalculée) |
| Commentaire | `badgeage réel à 09:00`, `Congés payés`, `Ecole 2026`, `(0,5 j)` | Sert au type de journée et à la fraction |

> Les commentaires Eurécia du type *« Application de la tolérance »* ou *« badgeage réel à HH:MM »* sont interprétés : quand Eurécia affiche un horaire théorique mais qu'un badgeage réel existe, c'est le badgeage réel qui est retenu.

### Corriger une journée

Un type mal détecté ? Cliquez sur la journée (ou **+ Ajouter**) et choisissez dans la modale :

- **Type de journée** : Travail / École / Congé / Férié / Maladie / Mixte
- **Fraction** : 1 journée ou 0,5 journée

Le type est enregistré en base et pris en compte immédiatement dans tous les calculs.

---

## Déploiement

### Docker (recommandé)

```bash
docker compose up -d --build
# http://localhost:8087
```

Le conteneur embarque le front compilé et l'API. La base est montée sur un volume : elle survit aux redéploiements.

**Variables** (fichier `.env` à côté du `docker-compose.yml`, ou variables d'environnement) :

| Variable | Défaut | Rôle |
|---|---|---|
| `APP_PORT` | `8087` | Port exposé sur l'hôte |
| `DATA_DIR` | `./data` | Dossier hôte contenant `zeit.db` |
| `PORT` | `3001` | Port interne de l'API |
| `DB_PATH` | `./zeit.db` (hors Docker) / `/data/zeit.db` (image) | Chemin de la base |

```dotenv
APP_PORT=8087
DATA_DIR=/srv/zeit-tracker/data
```

### Derrière un reverse proxy

L'application **n'a pas d'authentification**. Si vous l'exposez au-delà de votre réseau local, placez-la derrière un reverse proxy avec HTTPS **et** une authentification (basic auth, SSO, VPN…).

Exemple Nginx minimal :

```nginx
server {
    listen 443 ssl;
    server_name temps.example.com;

    ssl_certificate     /etc/letsencrypt/live/temps.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/temps.example.com/privkey.pem;

    auth_basic           "Zeit Tracker";
    auth_basic_user_file /etc/nginx/.htpasswd;

    location / {
        proxy_pass http://127.0.0.1:8087;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Sans Docker (serveur classique)

```bash
npm ci
npm run build
NODE_ENV=production PORT=8087 DB_PATH=/var/lib/zeit-tracker/zeit.db node server/index.js
```

Un service `systemd` suffit pour le garder en vie :

```ini
[Unit]
Description=Zeit Tracker
After=network.target

[Service]
WorkingDirectory=/opt/zeit-tracker
Environment=NODE_ENV=production PORT=8087 DB_PATH=/var/lib/zeit-tracker/zeit.db
ExecStart=/usr/bin/node server/index.js
Restart=always
User=zeit

[Install]
WantedBy=multi-user.target
```

---

## Déploiement continu (GitLab CI)

Le dépôt contient un `.gitlab-ci.yml` : à chaque push sur `main`, l'image est construite et le conteneur redéployé.

**Pré-requis : un runner GitLab en `executor = "docker"` avec le socket Docker monté**, pour que le job puisse piloter le démon de la machine cible :

```toml
[[runners]]
  executor = "docker"
  [runners.docker]
    volumes = ["/var/run/docker.sock:/var/run/docker.sock", "/cache"]
```

Variables à définir dans **Settings → CI/CD → Variables** :

| Variable | Exemple | Rôle |
|---|---|---|
| `DATA_DIR` | `/srv/zeit-tracker/data` | Dossier de la base sur la machine cible |
| `APP_PORT` | `8087` | Port exposé |

Le job utilise `docker compose build` puis `docker compose up -d`. Adaptez le fichier si vous déployez ailleurs (Kubernetes, autre hôte via SSH, etc.).

> Le job n'a pas de `tags:` : le runner doit accepter les jobs sans tag, ou ajoutez `tags: [votre-tag]`.

---

## Sauvegarde et restauration

La totalité des données tient dans **un seul fichier** : `zeit.db` (ainsi que `zeit.db-wal` / `zeit.db-shm` en cours d'écriture).

**Sauvegarde à chaud** (recommandé) :

```bash
# arrêter brièvement le conteneur pour un fichier cohérent
docker stop zeit-tracker
cp /srv/zeit-tracker/data/zeit.db ~/zeit-backup-$(date +%F).db
docker start zeit-tracker
```

**Restauration** :

```bash
docker stop zeit-tracker
cp ~/zeit-backup-2026-01-31.db /srv/zeit-tracker/data/zeit.db
rm -f /srv/zeit-tracker/data/zeit.db-wal /srv/zeit-tracker/data/zeit.db-shm
docker start zeit-tracker
```

Vous pouvez aussi utiliser le bouton **💾** de l'interface (export JSON complet) et **📄** (export CSV).

---

## Confidentialité et sécurité

- **Aucune télémétrie**, aucun appel réseau sortant, aucun compte, aucun cloud.
- Les données sont stockées **uniquement** dans le fichier SQLite local.
- La base contient des données personnelles (horaires, congés, arrêts) : **ne la versionnez jamais**, ne la partagez pas. `.gitignore` l'exclut déjà (`*.db`, `*.db-wal`, `*.db-shm`).
- Pas d'authentification intégrée : voir [reverse proxy](#derrière-un-reverse-proxy).
- L'application n'est pas affiliée à Eurécia ; elle ne fait que lire du texte copié manuellement.

---

## Structure du projet

```text
zeit-tracker/
├── server/
│   ├── index.js            # API Express + service du front compilé (dist/)
│   ├── db.js               # schéma SQLite, migrations, valeurs par défaut
│   ├── parser.js           # analyse du texte copié depuis Eurécia
│   └── routes/
│       ├── timeEntries.js  # CRUD, import en masse, export
│       └── stats.js        # agrégats jour / semaine / mois / année
├── src/
│   ├── components/         # DayView, WeekView, MonthView, YearView, StatsView…
│   ├── utils/              # api, calculs, thème
│   └── types/              # types TypeScript partagés
├── Dockerfile
├── docker-compose.yml
├── .gitlab-ci.yml
└── package.json
```

---

## Contribuer

Les contributions sont bienvenues.

1. Forkez le dépôt et créez une branche : `git checkout -b feat/ma-fonctionnalite`
2. Faites vos modifications, puis vérifiez que le build passe : `npm run build`
3. Commitez et poussez sur votre fork
4. Ouvrez une **Pull Request** en décrivant le besoin et ce que vous avez changé

**Règles simples**

- Ne commitez **jamais** de base `*.db` ni de données réelles (utilisez une base de test vide).
- Gardez les calculs explicites et documentés : les règles métier (types de journée, objectif, moyennes) doivent rester compréhensibles et testables.
- Le texte de l'interface et les messages sont en **français**.
- TypeScript pour le front, ES modules pour le serveur.

Signaler un bug : ouvrez une *issue* avec la version de Node, l'OS, et un extrait **anonymisé** de la fiche de temps concernée (jamais vos vraies données).

---

## Licence

[MIT](LICENSE) © Zeit Tracker contributors

Projet non affilié à Eurécia. « Eurécia » est une marque de son propriétaire respectif.
