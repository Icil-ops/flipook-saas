# Flipook

Outil de suivi pour revendeurs de livres et d'articles d'occasion : statistiques de vendeurs Vinted, calculateur de marge par ISBN et suivi des ventes réelles. Prototype développé avec Lovable, non commercialisé.

| | |
|---|---|
| Code | environ 10 100 lignes (TypeScript, JavaScript, SQL) |
| Stack | TanStack Start, React 19, Tailwind CSS 4, Supabase |

## Ce que fait le logiciel

- **Vendeurs** : chiffre d'affaires estimé, ventes et graphiques d'un vendeur suivi.
- **Livres** : scan du code-barres, 10 sites de revente classés selon ce qu'il reste après frais, et prix d'achat maximum.
- **Mes ventes** : prix réel, frais et marge finale, comparés à l'estimation de départ.
- **Extension Chrome** : collecte dans le navigateur de l'utilisateur. Le serveur ne va jamais lire Vinted lui-même.

## Organisation

| Dossier | Rôle |
|---|---|
| `src/routes` | Pages publiques et pages protégées |
| `src/routes/api/public` | Réception des données de l'extension, estimations IA |
| `extension` | Extension Chrome Manifest V3 |
| `supabase`, `drizzle/migrations` | Schéma SQL et droits d'accès |

## Choix techniques à regarder

- **Ventes déduites** : un article marqué fermé, ou absent d'une lecture complète du dressing, est compté comme vendu.
- **Données en lecture seule** : les tables Vinted ne sont écrites que par le serveur, après vérification du jeton de l'utilisateur.
- **Rôle administrateur séparé** : stocké dans sa propre table, jamais dans le profil, pour éviter qu'un utilisateur se l'attribue.

## Installation

```bash
bun install
cp .env.example .env    # puis remplir les clés
bun run dev             # http://localhost:8080
```

Pour l'extension : renseigner `extension/config.js` et `extension/manifest.json`, puis la charger depuis `chrome://extensions` en mode développeur.

## Méthode de travail

Projet mené seul, avec l'assistance d'outils d'IA pour l'écriture du code. Je définis le besoin, les règles métier et l'architecture, je teste, je corrige et je gère la mise en ligne et les utilisateurs.

## Ce qui n'est pas dans ce dépôt

Ce dépôt est une copie publique et nettoyée du projet. Il ne contient aucune clé, aucun mot de passe et aucune donnée d'utilisateur. L'historique de développement est resté dans le dépôt privé d'origine, c'est pourquoi il n'y a ici que peu de commits.

## Licence

MIT, voir [LICENSE](LICENSE). Istvan Lopez.
