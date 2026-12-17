BACKEND SETUP (Next.js API + MongoDB)
=====================================
Is zip ke andar ka folder structure tumhare project root jaisa hai. Files same path par copy karo.

Files:
  lib/db.ts                    MongoDB connection (mongoose), URI .env.local se
  app/api/health/route.ts      /api/health  -> backend + DB check
  .env.local                   MONGODB_URI yahan hai (purani khali file replace hogi)
  .env.example                 same file, git me jayegi (bina secret)
  docker-compose.yml           OPTIONAL: Docker se local MongoDB (untested)
  .gitignore                   sirf 1 line badli: !.env.example

Steps:
  1) Terminal (project root me):   npm install mongoose
     (Node 20.19+ chahiye: node -v. Purana Node ho to: npm install mongoose@8)
  2) MongoDB local chalao (neeche dekho)
  3) npm run dev
  4) Browser: http://localhost:3000/api/health  -> "ok": true dikhna chahiye

MongoDB local chalane ke tareeke (koi ek):
  Windows : mongodb.com/try/download/community se "MongoDB Community Server" install karo.
            Installer me "Install MongoDB as a Service" tick rakho, to ye apne aap chalu rehta hai.
  Mac     : brew tap mongodb/brew && brew install mongodb-community && brew services start mongodb-community
  Docker  : docker compose up -d
Default address mongodb://127.0.0.1:27017 hai, wahi .env.local me likha hai.

Baad me kisi aur server / Atlas par jana ho: sirf .env.local ki MONGODB_URI line badlo. Code ko haath nahi lagana.
