# Booksbury Web

The web flashcard app mirrors the mobile flashcard flows: Appwrite email auth, the signed-in learner's card library, Tinder-style study swipes, CRUD, AI illustration generation, and profile preferences.

Run from the repository root:

```bash
npm install
npm run web:dev
```

Create `apps/web/.env.local` using `apps/web/.env.example`. Set the endpoint and project ID to the same public values used by mobile. Register `localhost` as a Web platform for this project in Appwrite, then restart the dev server. No API key is required.

### Vercel login setup

In the Vercel project, set **Root Directory** to `apps/web`. Under **Settings → Environment Variables**, set `NEXT_PUBLIC_APPWRITE_ENDPOINT` to the mobile app's exact regional endpoint (this project's local endpoint is `https://nyc.cloud.appwrite.io/v1`) and `NEXT_PUBLIC_APPWRITE_PROJECT_ID` to the same project ID as mobile. Add both variables to every Vercel environment you use (Production and Preview). `.env.local` is ignored by Git, so Vercel needs its own values. Redeploy after saving them.

In the Appwrite Console for that project, add a **Web platform** with the hostname shown in your browser's Vercel URL, without `https://` or a trailing path. Add a separate platform for a custom domain or preview hostname if you use one. If login shows a connection error, compare the browser's Network request URL with the regional endpoint and check the browser Console for a CORS error. [Appwrite's web setup](https://appwrite.io/docs/quick-starts/web) explains the hostname requirement; [Vercel's environment settings](https://vercel.com/docs/environment-variables) explain deployment scopes and rebuilds.

Open `http://localhost:3000/` and sign in with your mobile email and password. Without project settings, the page offers a separate local demo that requires no credentials.

See [Flashcard collections and CSV imports](../../README.md#flashcard-collections-and-csv-imports) for the one-time Appwrite update and [example CSV](public/flashcards.csv).

In **Settings → Image AI order**, move the same image providers used by mobile up or down. Connect paid services with your own keys. The web saves these keys only in this browser for your signed-in account; mobile keys remain in the phone's secure storage. The web server forwards a key to its provider only when you generate an image with that provider. Each failed provider advances to the next available one. Generated images are uploaded to the Appwrite card images bucket so they appear on mobile as well.

The free browser tools in the Pexo guide (Microsoft Designer, Gemini, Adobe Firefly, Ideogram, Leonardo) have separate website allowances. Their browser accounts cannot be used as free API connections. Gemini, Ideogram, and Leonardo are already listed as API providers for users with API access. Settings links to all five websites; the card editor accepts a downloaded JPG, PNG, or WebP image up to 5 MB when automatic generation cannot produce one.

Select a named collection and choose **Delete selected collection** to remove it and all its cards after confirmation. Default cannot be deleted. Large deletes and CSV imports may take several minutes; keep the page open until complete.

The web loads the collection list first, then fetches cards only for the collection you open. Counts for unopened collections appear as a dash until you open them. **Study deck** opens a collection picker; selecting one loads its cards and shows Known, Still to learn, and weekly review counts before starting. Card search, CSV duplicate preview, and delete confirmation use the opened collection; choosing a different CSV destination loads that destination before enabling Save.

The library shows full images and the same seven-day Known/To Remember chart as mobile. Study uses the mobile progress rows: a card becomes Known after three remembered sessions, and a "Not yet" swipe resets that streak. CSV preview sends arrays of up to 40 cards to the existing authenticated `review-stats` Function. The Function checks the learner and saves private rows with its temporary Appwrite key, so the web does not need a server API key at runtime.

CSV files and destination collections can contain up to 250 cards. In the library and study deck, a photo uses 70% of its card and fits without cropping.

### Web weekly reminders

Web reminders use the same weekday and time in Appwrite `user_settings` as mobile. They need a public HTTPS deployment; on iPhone, open the deployed site in Safari and add it to the Home Screen before enabling notifications in web Settings. The Appwrite Free plan checks reminders hourly, so delivery can be up to about an hour after the selected time. A reminder opens the weekly review deck; if no cards are marked for weekly review, no notification is sent.

1. Run `WEB_PUSH_CONTACT=mailto:you@example.com npm run web:push-keys -- --write` once. It writes the keys to the ignored mobile and web `.env.local` files without printing the private key. Put `NEXT_PUBLIC_WEB_PUSH_PUBLIC_KEY` from the web file in the public site's build environment too. Keep the private key secret and reuse it for later deployments.
2. Run `npm run appwrite:setup -- --deploy-function` to create the subscription table and update the existing `review-stats` Function with its hourly reminder check. The project owner's Appwrite setup key is required only for this migration.
3. Deploy the Next.js workspace at a public HTTPS address, for example with Appwrite Sites. Add that hostname as an Appwrite Web platform. In web Settings, enable the weekly reminder and allow browser notifications.

Notifications and chart history require the learning tables and `review-stats` Function created by `npm run appwrite:setup`. Local demo cards still work without them.
