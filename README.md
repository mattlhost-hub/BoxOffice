# Box Office

Tracking the movies I watch: a personal, Letterboxd-style ranking app with custom categories.

This is the standalone version. It runs in any browser with no sign-in and no server.

- `index.html`: the whole app, including the starting film list
- `posters/`: poster images
- `manifest.json`, `sw.js`, `icons/`: let it install as an app and work offline

## How it works

- **As an app on your phone:** open the GitHub Pages address in Safari, tap Share, then Add to Home Screen. It opens full screen with the popcorn icon and works offline once you've opened it online.
- **Offline:** your list, posters and fonts are kept on the device. Films you add offline are saved with just the title, and their details and poster fill in automatically when you're back online. Updates pushed to GitHub arrive the next time you open the app online.

- **Opening it:** double-click `index.html`, or open the GitHub Pages address once Pages is turned on.
- **Saving:** films are saved in the browser you use, so the app works offline.
- **Syncing phone and laptop:** tap **Sync my devices** at the bottom of the page and choose a passphrase (at least 6 characters). Do it first on the device with your most up-to-date list, then enter the same passphrase on the other device. The first passphrase ever entered becomes the key. After that each device syncs by itself: on opening, after every change, and every couple of minutes. Changes made offline wait on the device and sync when it's back online. If both devices change the same film, the latest change wins. The synced copy is kept in Netlify Blobs by `netlify/functions/sync.mjs`; nothing to set up on Netlify. The `/friends/` page never syncs.
- **Backups:** use **Export backup** and **Import backup** at the bottom of the page to save your list to a file or move it to another device.
- **Adding films:** details, posters and NL/FR streaming come from JustWatch, through a small Netlify function (`netlify/functions/lookup.mjs`). No API key needed. Added offline, a film is saved by title and filled in when you're back online.
- **Sharing with friends:** send them the `/friends/` address (for example `https://YOUR-SITE.netlify.app/friends/`). It opens the same app with an empty list, saved separately in their browser, with no starting films and no "Picked for you" shelf. They add it to their home screen from that page.
- **Hosting:** deployed on Netlify from this repo (`netlify.toml`).
- **Streaming info:** the "where to watch" details for NL and FR were last checked on 1 December 2026 and don't update automatically.

The original version, built as a Claude artifact, is in the first commit of this repository.

## Claude artifact copy

`artifact/index.html` is the source of the Box Office page Matt uses on claude.ai (since 2026-12-17). It reads its list from the artifact's own database, so it only works there, and it is separate from the standalone `index.html` above.
