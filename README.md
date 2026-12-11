# taskflow-api

API REST de l'application mobile [TaskFlow](https://github.com/EvanInfo/TaskFlow). Elle est écrite avec Express 5 et MySQL (mysql2), protège les routes avec des tokens JWT et envoie les changements en temps réel par WebSocket (ws).

## Installation

Avant de lancer l'API, démarrer un serveur MySQL, par exemple avec XAMPP (bouton « Start » à côté de MySQL).

```bash
npm install
cp .env.example .env
npm run dev
```

L'API écoute sur `http://localhost:3000` et le WebSocket sur `ws://localhost:3000`, sur le même port.

Variables du fichier `.env` :

| Variable    | Rôle                                                       |
|-------------|------------------------------------------------------------|
| PORT        | port de l'API (3000 par défaut)                            |
| DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME | accès à la base MySQL `taskflow` |
| JWT_SECRET  | clé qui signe les tokens, sans elle le serveur ne démarre pas |

Pour générer une clé `JWT_SECRET` :

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Les scripts SQL sont dans le dossier `database/` du dépôt TaskFlow : `schema.sql`, puis `migration_tp5.sql`, puis `demo.sql` pour les données de démonstration. Sur une base plus ancienne où les mots de passe sont encore en clair, `node scripts/hacher-mots-de-passe.js` les remplace par leur hash bcrypt. Le script ignore ceux qui sont déjà hachés, on peut donc le relancer sans risque.

## Architecture

```
server.js                    Express et WebSocket sur le même serveur HTTP
db.js                        pool de connexions MySQL
middlewares/auth.js          verifierToken : lit l'en-tête Authorization: Bearer <token>
routes/auth.js               /api/inscription, /api/connexion, /api/profil
routes/taches.js             /api/taches, toutes les routes passent par verifierToken
scripts/hacher-mots-de-passe.js
scripts/clients.js           simule deux téléphones connectés au WebSocket
postman/                     collection Postman de toutes les routes
uploads/                     photos envoyées (non versionné)
```

## Authentification

À l'inscription, le mot de passe est haché avec bcrypt (10 tours) et seul le hash est enregistré. L'email doit être valide et le mot de passe faire au moins 8 caractères, dont une majuscule et un chiffre.

L'inscription et la connexion renvoient un token JWT signé avec `JWT_SECRET` (HS256). Il contient seulement l'id de l'utilisateur et reste valable 7 jours. Il faut l'envoyer à chaque requête dans l'en-tête `Authorization: Bearer <token>`. Sans token, ou avec un token modifié ou expiré, l'API répond 401 « Token manquant ou invalide ».

En cas d'échec de connexion, le message est toujours « Identifiants invalides », que l'email existe ou non. On ne peut donc pas s'en servir pour savoir si un compte existe.

Chaque requête SQL sur les tâches filtre sur l'utilisateur du token. Demander la tâche d'un autre compte donne 404, comme pour une tâche qui n'existe pas.

## Endpoints

| Méthode | URL                   | Rôle                                                              | Codes                   |
|---------|-----------------------|-------------------------------------------------------------------|-------------------------|
| POST    | /api/inscription      | création de compte (`nom`, `email`, `mot_de_passe`), renvoie un token | 201, 400, 409        |
| POST    | /api/connexion        | connexion (`email`, `mot_de_passe`), renvoie un token             | 200, 400, 401           |
| GET     | /api/profil           | id, nom et email de l'utilisateur connecté                        | 200, 401                |
| GET     | /api/taches           | tâches de l'utilisateur connecté, avec le nom de la catégorie     | 200, 401                |
| GET     | /api/taches/:id       | détail d'une tâche                                                | 200, 401, 404           |
| POST    | /api/taches           | création (`titre` obligatoire, catégorie, lieu et échéance facultatifs) | 201, 400, 401     |
| PUT     | /api/taches/:id       | modification (`terminee`, `titre`, lieu, échéance...)             | 200, 400, 401, 404      |
| DELETE  | /api/taches/:id       | suppression de la tâche et de sa photo                            | 200, 401, 404           |
| POST    | /api/taches/:id/photo | envoi d'une photo en multipart/form-data (champ `photo`)          | 201, 400, 401, 404, 413 |
| GET     | /uploads/:fichier     | photos envoyées (fichiers statiques)                              | 200, 404                |

Les photos doivent être des images de 5 Mo maximum. Elles sont enregistrées dans `uploads/` sous le nom `tache-<id>-<horodatage>`, suivi de l'extension du fichier (`.jpg` pour les photos de l'application).

## Temps réel

L'application se connecte à `ws://<IP du PC>:3000?token=<token>`. Sans token valide, le serveur refuse la connexion. À chaque création, modification, suppression ou envoi de photo, le serveur envoie un message JSON aux seuls appareils de l'utilisateur concerné :

```json
{ "type": "tache_creee",     "tache": { "id": 12, "titre": "...", ... } }
{ "type": "tache_modifiee",  "tache": { "id": 12, "terminee": 1, ... } }
{ "type": "tache_supprimee", "tache": { "id": 12 } }
```

Pour tester sans téléphone, on récupère un token avec `POST /api/connexion`, puis :

```bash
node scripts/clients.js <token>
```

Le script connecte deux appareils simulés et affiche les messages qu'ils reçoivent.

## Postman

Importer `postman/TaskFlow.postman_collection.json`. La variable `baseUrl` vaut `http://localhost:3000/api`. Les requêtes A1 à A5 testent l'inscription et la connexion : A4 enregistre le token dans la variable `token`, qui sert ensuite pour toutes les autres requêtes. Les requêtes B1 à B4 vérifient les refus : sans token, avec un token modifié, et sur la tâche d'un autre utilisateur.

## Limites connues

- L'API tourne en HTTP. Avant une mise en ligne, il faudrait HTTPS, sinon le mot de passe et le token passent en clair sur le réseau.
- Il n'y a pas de refresh token ni de liste de tokens révoqués : un token reste valable 7 jours, même après la déconnexion.
- Aucune limite sur le nombre de tentatives de connexion.
- Le token du WebSocket passe dans l'URL et peut se retrouver dans des logs.
- `/uploads` est public : connaître l'adresse d'une photo suffit pour la voir.
- CORS accepte toutes les origines.
