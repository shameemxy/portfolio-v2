# portfolio-v2

The portfolio of Shameem Muhammed, full-stack and AI systems engineer. One page with seven projects, awards, a working terminal, a contact form and a keepsake drawn for each visitor.

## Stack

- Next.js (App Router), React and TypeScript
- Tailwind CSS v4 and CSS Modules
- OGL for the 3D glass, GSAP ScrollTrigger and Lenis for scrolling
- Neon Postgres in production, local JSON files in development
- Zod for checking form input

## Run it

```bash
npm install
npm run dev        # http://localhost:3016
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Development server on port 3016 |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Production build |
| `npm run start` | Serves the production build on port 3016 |

## Environment variables

Copy `.env.example`. Everything can stay empty for local work: visits and messages are then kept in `.data/`, which git ignores.

| Name | Used for |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection. The tables are in `db/schema.sql` |
| `VISITOR_SALT` | Salt for the visitor hash. Needed on Vercel |
| `RESEND_API_KEY` | Sending contact messages by email |
| `CONTACT_FROM` | Sender address for those emails |
| `CONTACT_TO` | Where those emails go |
| `NEXT_PUBLIC_SITE_URL` | Public address, used in metadata and the sitemap |

## Layout

- `app/` has the page, the API routes, metadata and the photo credits page
- `components/` has one folder per section
- `lib/projects.ts` and `lib/achievements.ts` hold the content
- `components/spill/choreography.ts` works out the glass and ice positions from scroll progress; `scene.ts` draws them

Street photographs in the CivicTrack screenshots are from Wikimedia Commons and are credited at `/credits`.
