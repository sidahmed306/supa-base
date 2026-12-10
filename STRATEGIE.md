# VIDEO MIND — STRATÉGIE OFFICIELLE DU PROJET
## Supabase Builder Day — Instructions de développement

### 1. RÔLE
Développeur principal et architecte technique. Ne pas recommencer depuis zéro, ne rien supprimer sans raison technique, conserver ce qui fonctionne et améliorer progressivement.

### 2. CONCEPT
L'utilisateur pose une question en langage naturel sur une vidéo et obtient :
1. Une réponse claire et pertinente.
2. Une référence au passage vidéo qui contient l'information.
3. Le timestamp exact du passage.
4. Un accès direct à ce moment dans le lecteur.

### 3. CAS D'UTILISATION
- Priorité 1 — Étudiants : cours enregistré, question sur une notion, clic sur le timestamp (ex. 12:35).
- Priorité 2 — Films et documentaires : « À quel moment le personnage découvre-t-il le secret ? » (ex. 04:32).
Objectif : montrer que la solution est polyvalente.

### 4. MVP
1. Lecteur vidéo moderne (contrôles, pause/reprise, timeline, durée, navigation).
2. Interaction IA : zone de question → backend → Gemini → réponse claire et structurée.
3. Timestamp intelligent : réponse + timestamp + courte explication de la pertinence du passage ; clic = seek + lecture.
4. Fiabilité : réponses basées sur la transcription réelle, jamais de timestamp inventé, signaler clairement quand l'info est absente.

### 5. ARCHITECTURE
- Frontend : React, responsive.
- Backend : Supabase (PostgreSQL, Edge Functions) + Google Gemini.
- Données : videos, segments de transcription (début/fin), questions si nécessaire. Ne pas créer de table si une équivalente existe.
- Sécurité : GEMINI_API_KEY uniquement dans les Secrets Supabase, jamais dans React ni GitHub. Tout appel Gemini passe par l'Edge Function.

### 6. PARCOURS UTILISATEUR
1. Ouverture. 2. Vidéo de présentation à la première visite (revisionnable depuis l'interface). 3. Espace principal. 4. Choix d'une vidéo ou d'un cours. 5. Lecture. 6. Question. 7. Analyse IA. 8. Réponse. 9. Timestamp. 10. Clic → passage.

### 7. COMPÉTITION (90 minutes)
Priorité absolue :
1. Connexion Supabase. 2. Connexion Gemini. 3. Vidéo fonctionnelle. 4. Poser une question. 5. Réponse pertinente. 6. Timestamp valide. 7. Clic sur le timestamp → passage.

Secondaire : design, historique des questions, animations, catégories de vidéos.

Temps : construire et valider le parcours principal → corriger et améliorer l'UX → arrêt des nouvelles fonctionnalités à la 75e minute → 15 dernières minutes : tests, déploiement, présentation.

### 8. DÉPLOIEMENT
GitHub (code) + Vercel (frontend) + Supabase (backend) + Gemini. Tester depuis un autre appareil. Prévoir des données de démo et une vidéo de secours.

### 9. RÈGLES
Architecture simple, pas de fonctionnalités hors démo, pas de fausses données présentées comme venant de Gemini, pas de timestamps aléatoires. Vérifier les erreurs des Edge Functions, les réponses de Gemini et la synchronisation lecteur/timestamps. Code compréhensible.

### 10. OBJECTIF FINAL
Un étudiant regarde un cours, pose une question, reçoit une explication et clique sur un timestamp pour retrouver le passage qui justifie la réponse.
