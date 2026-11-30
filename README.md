# taskflow-api

API REST de TaskFlow : Express + MySQL (base `taskflow`, voir le script SQL du TP3).

## Démarrage

```bash
npm install
cp .env.example .env      
npm run dev               
```

L'API écoute sur `http://localhost:3000`.

## Endpoints

| Méthode | URL                | Rôle                                          | Codes          |
|---------|--------------------|-----------------------------------------------|----------------|
| GET     | /api/taches        | Liste des tâches avec le nom de la catégorie  | 200            |
| GET     | /api/taches/:id    | Détail d'une tâche                            | 200, 404       |
| POST    | /api/taches        | Création (`titre` et `utilisateur_id` requis) | 201, 400       |
| PUT     | /api/taches/:id    | Modification (`terminee`, `titre`, ...)       | 200, 400, 404  |
| DELETE  | /api/taches/:id    | Suppression                                   | 200, 404       |

