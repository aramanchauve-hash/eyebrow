# eyebrow

Lifestyle auctions for furniture, objects of interest, curiosities and memorabilia. Each consigned piece has its own lot and bidding window. New auctions run for 168 hours from opening. Winning bidders receive their lots via UPS. Collectors can track ownership, negotiate direct offers and relist pieces they own.

Built with Next.js App Router, TypeScript, Tailwind CSS and Supabase.

---

## Installation sur un deuxième poste (Mac / Windows / Linux)

Prérequis : **Git** et **Node.js (v20+)**.

1. Cloner le dépôt (après avoir été invité comme collaborateur sur GitHub) :
   ```bash
   git clone https://github.com/aramanchauve-hash/eyebrow.git
   cd eyebrow
   ```
2. Installer les dépendances :
   ```bash
   npm install
   ```
3. Configurer les variables d'environnement :
   - Copier `.env.example` vers `.env.local`
   - Coller les deux clés du projet Supabase partagé (`NEXT_PUBLIC_SUPABASE_URL` et `NEXT_PUBLIC_SUPABASE_ANON_KEY`)
4. Lancer le serveur de développement :
   ```bash
   npm run dev
   ```
   Puis ouvrir http://localhost:3000.

---

## Workflow Git à deux (règle d'or)

Ne pas pousser directement sur `main` à deux en parallèle. Créer une branche par fonctionnalité :

```bash
# 1. Se mettre à jour depuis main
git switch main
git pull

# 2. Créer sa branche
git switch -c ma-fonctionnalite

# 3. Sauvegarder et envoyer sur GitHub
git add .
git commit -m "Description courte de la modification"
git push -u origin ma-fonctionnalite
```

Ensuite, ouvrir une **Pull Request** sur GitHub et fusionner dans `main`.

---

## Structure du projet

- `src/app/` — Pages et routes Next.js (App Router)
- `src/lib/supabase/client.ts` — Client Supabase côté navigateur (Client Components)
- `src/lib/supabase/server.ts` — Client Supabase côté serveur (Server Components, Actions, Route Handlers)
- `supabase/migrations/` — Historique SQL des tables, politiques RLS et fonctions RPC
- `.env.example` — Modèle des variables d'environnement (ne jamais commiter `.env.local`)
