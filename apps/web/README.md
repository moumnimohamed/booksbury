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

In **Settings → Image AI order**, move the same image providers used by mobile up or down. Connect paid services with your own keys. The web saves these keys only in this browser for your signed-in account; mobile keys remain in the phone's secure storage. The web server forwards a key to its provider only when you generate an image with that provider. Each failed provider advances to the next available one. Generated images are uploaded to the Appwrite card images bucket so they appear on mobile as well.

Select a named collection and choose **Delete selected collection** to remove it and all its cards after confirmation. Default cannot be deleted. Large deletes and CSV imports may take several minutes; keep the page open until complete.

The web loads the collection list first, then fetches cards only for the collection you open. Counts for unopened collections appear as a dash until you open them. The study deck, card search, CSV duplicate preview, and delete confirmation use the opened collection; choosing a different CSV destination loads that destination before enabling Save.
