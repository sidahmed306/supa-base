# VIDEO MIND

**Le Ctrl+F de la vidéo.** Posez une question à une vidéo YouTube : VIDEO MIND répond à partir de sa transcription réelle, cite le passage qui justifie la réponse et fait sauter le lecteur au timestamp exact en un clic.

Projet réalisé pour le Supabase Builder Day.

## Comment ça marche

1. **Analyse** : l'Edge Function envoie le lien YouTube à Gemini, qui transcrit la parole en segments horodatés, stockés dans Supabase.
2. **Question** : la transcription, avec un numéro par segment, est envoyée à Gemini avec la question.
3. **Réponse sourcée** : Gemini répond et cite les *numéros* des segments, avec une phrase sur la pertinence de chacun. Le serveur ne garde que les segments qui existent vraiment en base. **Aucun timestamp n'est inventé.**
4. **Clic** : le lecteur YouTube saute au passage et la transcription surligne le segment en cours.

```
React (Vite) ──► Supabase Edge Function « video-mind » ──► Gemini API
     │                         │
     └──── lecture ────► PostgreSQL (videos, segments)
```

## Stack

- **Frontend** : React + Vite, hébergé sur Vercel
- **Backend** : Supabase (PostgreSQL, Row Level Security, Edge Functions)
- **IA** : Google Gemini (`gemini-3.5-flash-lite`, modifiable via le secret `GEMINI_MODEL`)

La clé Gemini reste dans les Secrets Supabase. Le navigateur ne connaît que la clé publique `anon`, qui ne donne accès qu'en lecture aux tables.

## Installation

1. **Base de données** : Supabase > SQL Editor, puis exécuter `supabase/schema.sql`.
2. **Secret** : Supabase > Edge Functions > Secrets, puis ajouter `GEMINI_API_KEY`.
3. **Edge Function** : créer la fonction `video-mind` avec le contenu de `supabase/functions/video-mind/index.ts`.
4. **Frontend** :
   ```bash
   cp .env.example .env   # renseigner l'URL et la clé anon du projet Supabase
   npm install
   npm run dev
   ```

## Déploiement sur Vercel

Importer le dépôt GitHub dans Vercel. Le preset Vite est détecté automatiquement. Ajouter ensuite les variables d'environnement `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`.

## Scénario de démonstration

1. Première visite : la présentation animée explique le concept en 15 secondes.
2. Ouvrir le cours « Introduction à l'algorithmique ».
3. Demander : *« À quel moment le professeur donne-t-il un exemple de la vie quotidienne ? »*
4. VIDEO MIND répond et affiche **▶ 0:21**. Un clic, et le lecteur saute au passage.
5. Question hors sujet (*« Quelle est la recette de la pizza ? »*) : VIDEO MIND indique que la vidéo n'en parle pas.
