# Chrome Web Store listing

Texts to paste into the developer dashboard. Images: `npm run build && npm run store-images` writes them to `release/store-images/`.

## Store listing tab

- Name (from the manifest): Dunkey flashcards
- Summary (from the manifest, 132 characters at most): Select text on any page and add it to your Dunkey flashcards.
- Category: Education
- Language: English
- Icon: `static/icons/icon128.png` (already in the package)
- Screenshots: `screenshot-1-select.png`, `screenshot-2-popup.png` (1280x800)
- Small promo tile: `promo-small-440x280.png`

### Description

Learn the words you meet while reading on the web.

Dunkey flashcards saves any word, phrase or sentence you select on a web page into your Dunkey account. Later, the Dunkey app turns each one into a flashcard with a picture painted by AI and its translation, and helps you review it until you know it.

How it works:
1. Click to save. Double-click a word or select a phrase on any website, then tap the yellow Dunkey button. You can also right-click a selection and choose "Add to Dunkey flashcards".
2. Practice with flashcards. Every word you save waits in the Dunkey app, under Library > Flashcards, ready whenever you want.
3. See it in a picture. Your brain remembers pictures better than words alone, so every card gets one.

The popup shows your latest cards and lets you hide the yellow button if you prefer the right-click menu.

You need a free Dunkey account: create it in the Dunkey app, then log in to the extension with the same email and password.

Privacy: the extension only sends the text you choose to add, with the page address and title, to your own account. No analytics, no ads, no tracking.

## Privacy practices tab

- Single purpose: Save text selected on a web page as a flashcard in the user's Dunkey account.
- Permission justifications: see "Publish to the Chrome Web Store" in `../README.md`.
- Remote code: No, all code is in the package.
- Data usage, collected: "Personally identifiable information" (name and email of the account) and "Website content" (the selected text, page address and title the user adds).
- Certify: not sold to third parties, not used or transferred for purposes unrelated to the item's single purpose, not used for creditworthiness or lending.
- Privacy policy URL: the published `PRIVACY.md` (see the README).
