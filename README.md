# Doctor, your Assistant: website (doctorassistants.com)

- `docs/index.html` is the whole website, served by GitHub Pages from the `docs` folder.
- `source/` holds the parts it is built from (page.html + strings.js, with the help assistant's instructions from `server/site-helper/prompt.ts`).
- `server/site-helper/` is a copy of the help assistant's small server (a Supabase function). No keys are stored here; they live on the server.
- The help assistant explains Doctor, your Assistant, Second Opinion and BAPU. No bookings, no payments, no medical advice. Capped at 12 questions per visitor and 150 a day.
