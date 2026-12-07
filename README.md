# taskflow-api

API REST de TaskFlow : Express + MySQL (base `taskflow`, voir le script SQL du TP3).

## Démarrage

```bash
npm install
cp .env.example .env      
npm run dev               
```

L'API écoute sur `http://localhost:3000`, et le WebSocket sur `ws://localhost:3000` (même port).

Avant le TP5, appliquer la migration `database/migration_tp5.sql` du dépôt TaskFlow
(colonnes `latitude`, `longitude`, `adresse`, `photo_url`, `date_echeance`).

## Endpoints

| Méthode | URL                     | Rôle                                                        | Codes              |
|---------|-------------------------|-------------------------------------------------------------|--------------------|
| GET     | /api/taches             | Liste des tâches avec le nom de la catégorie                | 200                |
| GET     | /api/taches/:id         | Détail d'une tâche                                          | 200, 404           |
| POST    | /api/taches             | Création (`titre` et `utilisateur_id` requis, lieu et échéance optionnels) | 201, 400 |
| PUT     | /api/taches/:id         | Modification (`terminee`, `titre`, lieu, échéance...)       | 200, 400, 404      |
| DELETE  | /api/taches/:id         | Suppression (et suppression de la photo)                    | 200, 404           |
| POST    | /api/taches/:id/photo   | Envoi d'une photo en multipart/form-data (champ `photo`)    | 201, 400, 404, 413 |
| GET     | /uploads/:fichier       | Photos envoyées (fichiers statiques)                        | 200, 404           |

Photo : images uniquement, 5 Mo maximum, enregistrée dans `uploads/` (non versionné).

## Temps réel (TP5)

À chaque création, modification, suppression ou envoi de photo, le serveur envoie à tous les clients
connectés au WebSocket un message JSON :

```json
{ "type": "tache_creee",     "tache": { "id": 12, "titre": "...", ... } }
{ "type": "tache_modifiee",  "tache": { "id": 12, "terminee": 1, ... } }
{ "type": "tache_supprimee", "tache": { "id": 12 } }
```

Pour tester sans téléphone : `node scripts/clients.js` simule deux appareils connectés.

Attention : WebSocket et route photo sont encore ouverts à tout le réseau, l'authentification arrive au TP6.

