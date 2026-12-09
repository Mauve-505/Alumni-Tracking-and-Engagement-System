# Legacy Files Pending Removal

These files are not imported anywhere in the application. They are kept only until the owner approves deletion, per the project rule against deleting user files without explicit approval.

| File | Reason it is dead |
|---|---|
| `frontend/src/contentStore.js` | localStorage content store; replaced by `contentApi.js` and PostgreSQL |
| `frontend/src/home.jsx` | Legacy re-export of `HomePage.jsx`; no imports |
| `frontend/src/App.css` | Not imported |
| `frontend/src/home.css` | Only used by the dead `home.jsx` |
| `frontend/src/landing-page.css` | Not imported; `landing_page.css` is the active stylesheet |

Deletion is intentionally deferred. Approve the list above and they can be removed in one commit.
