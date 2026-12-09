# Legacy Files

The following files were confirmed unused and deleted with owner approval:

| File | Reason |
|---|---|
| `frontend/src/contentStore.js` | localStorage content store; replaced by `contentApi.js` and PostgreSQL |
| `frontend/src/home.jsx` | Legacy re-export of `HomePage.jsx`; no imports |
| `frontend/src/App.css` | Not imported |
| `frontend/src/home.css` | Only used by the removed `home.jsx` |
| `frontend/src/landing-page.css` | Not imported; `landing_page.css` is the active stylesheet |

Verification after deletion: repository search found no remaining references, `npm run lint` passed, and `npm run build` passed.
