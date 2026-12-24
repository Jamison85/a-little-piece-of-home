# A Little Piece of Home — start here

This private repository contains the complete editable Site v8 source snapshot, exported on December 24, 2026, from source commit `a74ca33e9d0cf506cbbadafbafffafde90c1b884`. All original source files, including the embedded artwork, backend worker, migrations, and tests, are preserved at their original project-relative paths.

## Develop locally
- Use Node.js (no package installation is required).
- Run `npm run dev` for the local preview.
- Run `npm run build && npm run validate` to build and validate.
- Run `node --test tests/site-test.mjs` to test the family privacy and memory workflows.
- Edit `worker/index.js`, not generated `dist/server/index.js`.

## Hosting and family privacy
This is a full-stack Cloudflare-style Worker, not a static GitHub Pages website. The existing Site uses database binding `DB` (D1) and object storage binding `BUCKET` (R2). The SQL migrations are in `drizzle/`; owner authorization and invitation/session logic are in the worker. A separate hosting deployment needs its own compatible bindings and secure owner authentication configuration. Do not expose family memories, invitations, session credentials, or uploaded photos/videos publicly.

The repository is a code backup, not a data backup: live family records, media uploads, invitation/session state and hosting credentials are not included. Do not modify or overwrite the existing live site, migrate live data, or change access without Jamo's approval.

Existing site: https://a-little-piece-of-home.jamisonr85.chatgpt.site
