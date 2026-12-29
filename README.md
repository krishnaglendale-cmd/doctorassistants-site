# Doctor, your Assistant: public website (preview, 29 Dec 2026)

- Preview page: https://claude.ai/artifact/EMoq6qE9kAi2d8B1Rmka52 (owner-only). Nothing on GoDaddy or any domain yet.
- index.html = the whole site (built from page.html + strings.js + server/site-helper/prompt.ts).
- Help assistant: on claude.ai the preview uses the page's own AI ("sample"); on the real site it calls
  the Supabase function `site-helper` in project doctor-assistant (echbukqqyotrojhixgze), verify_jwt off.
  Caps: 12 questions per visitor per day, 150 for the whole site per day (table site_helper_usage, hashed connection only, no chat text stored).
  Allowed callers: https://krishnaglendale-cmd.github.io built in, plus server secret SITE_ORIGINS (comma list) for the final domain.
  Server NOT yet tried end to end (this session's network can't reach Supabase; enabling pg_net for a test was blocked).
- No bookings, no payments, no medical advice. Bookings switched off in prompt.ts ("WHAT IS NOT OPEN NOW").
- To go live (after Krish's yes): host index.html (Netlify, like bapu.info), point his GoDaddy domain, add the domain to SITE_ORIGINS.
- Domain (Krish, 29 Dec): doctorassistants.com. On go-live add https://doctorassistants.com and https://www.doctorassistants.com to SITE_ORIGINS.
