# Booksbury Web

The web flashcard app mirrors the mobile flashcard flows: Appwrite email auth, the signed-in learner's card library, Tinder-style study swipes, CRUD, AI illustration generation, and profile preferences.

Run from the repository root:

```bash
npm install
npm run web:dev
```

Create `apps/web/.env.local` using `apps/web/.env.example`. Set the endpoint and project ID to the same public values used by mobile. Register `localhost` as a Web platform for this project in Appwrite, then restart the dev server. No API key is required.

Open `http://localhost:3000/` and sign in with your mobile email and password. Without project settings, the page offers a separate local demo that requires no credentials.

See [Flashcard collections and CSV imports](../../README.md#flashcard-collections-and-csv-imports) for the one-time Appwrite update and [example CSV](public/flashcards.csv).
