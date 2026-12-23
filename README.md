<p align="center"><img src="./assets/mark.svg" width="62" alt=""></p>

<h1 align="center">Packly</h1>

<p align="center">A travel checklist that keeps working after you switch on airplane mode.</p>

![Illustrated Kyoto skyline with cherry blossom trees, rooftops and a distant mountain](./assets/japan.webp)

## Try it

Start with the sample Kyoto trip. Check a box to move the plane on the progress ticket, then turn on **Show unpacked only**. Press **/** to search. Use **New trip** when you’re ready for your own list.

- Pick a city, beach, mountain or business template, or begin with an empty list.
- Add gear for hiking, swimming, photography or meetings. The list avoids duplicates when adding a template.
- Assign a bag to each item. Change the quantity and filter by bag or category.
- Save a note, print a copy, or share a text snapshot. The share preview excludes notes until you select them.
- Duplicate a trip for a return visit, or unpack the entire list to start over.

Clothing suggestions cover up to seven days between laundry stops. Adjust them to your plans. Each checkbox represents a whole line. Checking “Socks ×7” confirms all seven pairs. Editing trip dates preserves the quantities you have already set.

## Animated scenes

Use **Scene** in the trip illustration to change the artwork at any time. Each trip remembers its own selection. Switching artwork preserves the trip name, dates, notes, filters and packing progress.

| Scene | What happens |
| --- | --- |
| Kyoto | Cherry blossom petals drift down the page, settle on letters and lift away. |
| Coast | Bubbles rise, catch underneath letters and pop. Try touching a bubble. |
| Alps | Butterflies flit between labels and perch on the letters. Move near one to make it take off. |
| Skyline | A small airliner passes behind the trip title and climbs over the skyline. Golden lights float through the page. |

Choose **Scene → Pause animations** or switch off **Animations** in Settings for a still view across all trips. Your device’s reduced motion setting takes priority. Moving decoration stops while the tab is hidden or a dialog is open. All artwork and animation code load locally after the offline cache is ready.

## Publish with GitHub Pages

1. Extract the ZIP. Create a GitHub repository, preferably empty.
2. Upload the **contents** of the extracted folder. Keep `index.html`, `app.js` and `assets/` together at the repository root. Commit to `main`.
3. In the repository, open **Settings → Pages**. Under **Build and deployment** choose **Deploy from a branch**.
4. Choose **main** and **/(root)**. Save and wait for the Pages deployment to finish.
5. Visit the URL shown under Pages. Open **Settings** inside Packly and look for “Ready offline on this device.” On a phone, Settings is in the menu.

No build command, API key or database is required. All paths are relative, so the same files work in a project subfolder. Keep personal trip backups out of the repository.

[GitHub Pages publishing guide](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)

## Run locally

Serve the extracted folder with any static server. For example, with Python 3 installed, open a terminal in that folder and run

```sh
python -m http.server 8000 --bind 127.0.0.1
```

Visit [localhost on port 8000](http://localhost:8000/). Service workers require HTTPS or a trusted local origin. Use a current browser with JavaScript and site storage enabled.

## Data and offline use

Each installation stores trips in this browser for the current site and path. There is no account, tracking, cloud sync or collaborative editing. Other users opening your published site start with a separate sample. Shared computers and browser profiles can expose saved trips to others.

Use **Settings → Export backup** to save a JSON file before moving between devices, changing the site URL or clearing browser data. Use **Restore from backup** at the destination. Restore replaces all trips and preferences after confirmation. Backup files contain plain text, including trip notes. Avoid storing passport numbers, passwords or other secrets.

The service worker caches the app, artwork and fonts after a successful online load. Browsers can evict cached files or storage. Keep a backup for important trips. On supported devices, use your browser’s install or Add to Home Screen option.

## Development

The app runs on plain HTML, CSS and JavaScript. There are no runtime dependencies. To run the tests, use Node.js 20 or later.

```sh
npm test
```

| File | Purpose |
| --- | --- |
| `core.js` | Calendar arithmetic, templates, quantities, merging, progress and backup validation |
| `app.js` | Checklist interactions, dialogs, local persistence and export |
| `scenes.js` | Canvas artwork, letter contours, landing behavior and animation settings |
| `art.js` | Inline icons and illustrated category stickers |
| `styles.css` | Responsive layout, themes, reduced motion and print styles |
| `assist.js` | Small optional on-device item classifier, disabled in this release |
| `sw.js` | Versioned app cache scoped to the deployment directory |
| `tests/packly.test.cjs` | Logic, scene interactions, motion preferences, assets and simulated offline checks |

**AI is off.** Template generation is deterministic. The optional naïve Bayes classifier for new item names is never initialized with the shipped setting. It uses a small built-in English vocabulary and has no provider connection. For an experimental build, change `enabled` in `assist.js` and update the release flag test intentionally.

When publishing changed app files, increment the cache version in `sw.js`. Keep its file list synchronized with any new assets. After an update, open the app online and reload once the new files finish caching. If you still see the old version, close and reopen the app online.

## Credits

Cover illustrations and the suitcase were created with generative image tools for Packly. The interface uses local subsets of DM Sans and Caveat, distributed under the SIL Open Font License. The license texts are in [assets/dm-sans-license.txt](./assets/dm-sans-license.txt) and [assets/caveat-license.txt](./assets/caveat-license.txt).
