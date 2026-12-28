# Flipook

> Un outil pour revendeurs de livres et d'articles d'occasion : on scanne le code-barres, il dit où revendre le livre et combien le payer au maximum.

*Prototype, non commercialisé.*

![Page d'accueil de Flipook](docs/images/accueil.png)

*Cette page s’adresse à tout le monde. Les explications techniques détaillées sont à la fin.*

## Le problème

Un même livre peut valoir 2 € sur un site et 9 € sur un autre. Vérifier dix sites pour chaque livre d'un carton prend des heures.

## La solution

On scanne, on compare, on décide. **Comme un détecteur de métaux pour les vide-greniers** : la plupart des livres ne valent rien, l'outil aide à repérer ceux qui valent le coup.

## Comment ça marche

![Du carton de livres à la revente](docs/images/etapes.svg)

## Comparer les sites honnêtement

L'outil compare ce qui reste vraiment dans la poche, pas le prix de l'annonce.

![Un prix affiché n&#x27;est pas ce qu&#x27;on touche](docs/images/sites.svg)

## Sous le capot

Le serveur ne va jamais lire Vinted lui-même : il reçoit seulement ce que l'utilisateur a ouvert dans son propre navigateur.

![Les pièces du logiciel](docs/images/pieces.svg)

## Ce qui est bien pensé

- **Des ventes déduites.** Un article marqué fermé, ou absent d'une lecture complète de la boutique, est compté comme vendu. C'est une estimation.
- **Pas de faux administrateur.** Le rôle d'administrateur est rangé à part. Un utilisateur ne peut donc pas se l'attribuer en modifiant son profil.

## Petit lexique

| Mot | En clair |
|---|---|
| Extension Chrome | Un petit programme ajouté au navigateur, qui peut afficher des boutons sur les pages. |
| ISBN | Le numéro unique d'un livre, celui de son code-barres. |
| API | Un guichet qui permet à deux logiciels de se parler, sans passer par un écran. |
| Test automatique | Un contrôle que l'ordinateur refait à chaque modification, pour repérer une erreur. |

## Pour les développeurs

<!-- technique -->

Outil de suivi pour revendeurs de livres et d'articles d'occasion : statistiques de vendeurs Vinted, calculateur de marge par ISBN et suivi des ventes réelles. Prototype développé avec Lovable, non commercialisé.

| | |
|---|---|
| Code | environ 10 100 lignes (TypeScript, JavaScript, SQL) |
| Stack | TanStack Start, React 19, Tailwind CSS 4, Supabase |

### Ce que fait le logiciel

- **Vendeurs** : chiffre d'affaires estimé, ventes et graphiques d'un vendeur suivi.
- **Livres** : scan du code-barres, 10 sites de revente classés selon ce qu'il reste après frais, et prix d'achat maximum.
- **Mes ventes** : prix réel, frais et marge finale, comparés à l'estimation de départ.
- **Extension Chrome** : collecte dans le navigateur de l'utilisateur. Le serveur ne va jamais lire Vinted lui-même.

### Organisation

| Dossier | Rôle |
|---|---|
| `src/routes` | Pages publiques et pages protégées |
| `src/routes/api/public` | Réception des données de l'extension, estimations IA |
| `extension` | Extension Chrome Manifest V3 |
| `supabase`, `drizzle/migrations` | Schéma SQL et droits d'accès |

### Choix techniques à regarder

- **Ventes déduites** : un article marqué fermé, ou absent d'une lecture complète du dressing, est compté comme vendu.
- **Données en lecture seule** : les tables Vinted ne sont écrites que par le serveur, après vérification du jeton de l'utilisateur.
- **Rôle administrateur séparé** : stocké dans sa propre table, jamais dans le profil, pour éviter qu'un utilisateur se l'attribue.

### Installation

```bash
bun install
cp .env.example .env    # puis remplir les clés
bun run dev             # http://localhost:8080
```

Pour l'extension : renseigner `extension/config.js` et `extension/manifest.json`, puis la charger depuis `chrome://extensions` en mode développeur.

### Méthode de travail

Projet mené seul, avec l'assistance d'outils d'IA pour l'écriture du code. Je définis le besoin, les règles métier et l'architecture, je teste, je corrige et je gère la mise en ligne et les utilisateurs.

### Ce qui n'est pas dans ce dépôt

Ce dépôt est une copie publique et nettoyée du projet. Il ne contient aucune clé, aucun mot de passe et aucune donnée d'utilisateur. L'historique de développement est resté dans le dépôt privé d'origine, c'est pourquoi il n'y a ici que peu de commits.

### Licence

MIT, voir [LICENSE](LICENSE). Istvan Lopez.
