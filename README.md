# Spurwing website code

The JavaScript for [spurwing.co.uk](https://www.spurwing.co.uk). The site is built in Webflow, which holds the layout, styles and content. This code adds the behaviour: menus, sliders, animation, the FAQ ask box and the page transition.

## Where things are

| Path | What it is |
| --- | --- |
| `src/index.js` | Starts everything |
| `src/modules/` | One file per behaviour, grouped into `nav`, `sliders`, `faq`, `motion` and `pages` |
| `src/modules/index.js` | The list of modules, in start order |
| `src/boot.js` | Starts each module, and again after a page transition |
| `src/dom.js` | Small helpers the modules share |
| `dist/bundle.js` | The built file the site loads. Always commit it |
| `loader.js` | The script tag in Webflow. Loads the bundle from the same commit |

[MODULES.md](MODULES.md) lists what each file does and where it shows on the site. The comment at the top of each file has the detail.

## Work on it

```bash
npm install
npm run dev     # serves your local code
npm test
```

Open a staging page with `?env=local` to see your local code on it, for example `https://spurwing.webflow.io/?env=local`.

## Release

1. `npm test`
2. `npm run build`
3. Commit `src` and `dist/bundle.js` together, and push.
4. `npm run tag`, and put the tag it prints in Webflow: Site settings, Custom code, Head. It refuses a commit that is not pushed or whose bundle was not rebuilt.
5. Publish to staging, check it, then publish live.

Pushing changes nothing on the site: it stays on the commit in its script tag. To go back, put an earlier commit's tag in Webflow (`npm run tag -- COMMIT`) and publish.

## Add a module

1. Add `src/modules/GROUP/name.js`, exporting `initName(root, { signal })`.
2. Return early if its markup is not on the page.
3. Add it to `src/modules/index.js`. A test fails if you forget. A module too big for one file keeps its parts in a folder beside it, like `faq/ask/`.
4. Add a row to `MODULES.md`.

Rules that prevent bugs we have had before:

- **Pass `signal` to anything that outlives the page:** listeners on `window` or `document`, observers and timers. It stops them when the visitor moves to another page.
- **Use `claimOnce` before building on an element.** During a transition the old and new pages are both in the document.
- **Anything hidden must come back without this code.** Hide it in Webflow CSS behind `data-anim-ready` or `data-img-ready`. A script in Webflow's head removes those after 8 seconds if the code never starts.
- **Make a reveal survive being cancelled.** A transition can stop it half way.
- **Prefer `data-` attributes to class names** for finding elements, so a restyle cannot break the code.
- **Keep the Swiper version in step.** Its stylesheet is in Webflow's head, pinned to the version in `package.json`.
