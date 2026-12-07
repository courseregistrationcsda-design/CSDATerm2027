# CSDA 2027 Term — Course Registration (Client App)

Client-facing course registration app for the CSDA 2027 term. Built with
Next.js (App Router), TypeScript, and Tailwind CSS — deployable to Vercel
out of the box.

## Structure

```
app/                     Routes (App Router)
  layout.tsx             Root layout: header, footer, fonts
  page.tsx               Home — term overview, highlights, announcements
  courses/               Course catalog
    page.tsx             Course list
    [id]/page.tsx        Course detail with sections & schedules
  register/page.tsx      Registration (flow pending real inputs)
  info/page.tsx          "Everything you need to know"
  not-found.tsx          404
components/              Shared UI (site header/footer, course card)
lib/
  types.ts               Domain types (Term, Course, Section, ...)
  data.ts                Data layer — PLACEHOLDER data to be replaced by inputs
public/                  Static assets
```

## Development

```bash
npm run dev
```

## Production build

```bash
npm run build
npm start
```

## Notes

- **Client-facing only** — the admin/app split is not included yet.
- All app content flows through `lib/data.ts`; real inputs should be dropped
  in there (matching `lib/types.ts`) without touching the UI.
