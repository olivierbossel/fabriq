# Fabriq website

The public website: what Fabriq does, with screenshots and videos of the app, the download page, the changelog, the
contact form and the legal pages. In English, French, German and Italian (`/en/`, `/fr/`, `/de/`, `/it/`).

Astro (static pages) with React for the parts that move (download button and list, contact form, consent banner),
Tailwind 4 and shadcn/ui. The look comes from the app (`apps/desktop/DESIGN.md`); the site's own product record is
[PRODUCT.md](PRODUCT.md).

```sh
pnpm dev:site        # from the repository root: http://localhost:4321
pnpm build:site      # into apps/website/dist
pnpm --filter @timbr/website test        # unit tests (Vitest)
pnpm --filter @timbr/website typecheck   # astro check and the contact function
```

The end-to-end tests are in `e2e/tests/website.spec.ts` (see [e2e/README.md](../../e2e/README.md)).

## Where things are

| What | Where |
|---|---|
| Short texts of every page | `src/i18n/{en,fr,de,it}.ts`: `en.ts` is the reference, the others have exactly its keys (a unit test checks) |
| Changelog | `src/content/changelog/<version>.<lang>.md`, one file per version and language |
| Legal pages | `src/content/legal/<doc>.<lang>.md` (notice, privacy, terms, licence) |
| Publisher details in the legal pages | `src/lib/company.ts`: fill in the `[…]` blanks before going live |
| Third-party licences | `src/data/third-party.json`, made by `pnpm --filter @timbr/website licenses` |
| Screenshots | `src/assets/screens/<lang>/<theme>/<name>.webp`, made by the capture script |
| Videos | `public/videos/<lang>/<name>.{webm,mp4,jpg}`, made by the capture script |
| Which screenshot each feature shows, and where its notes point | `src/lib/features.ts` |
| Contact form's sending | `functions/api/contact.ts` (Cloudflare Pages Function) |

The legal texts are drafts written without a lawyer: have them reviewed before launch.

## Screenshots and videos

`scripts/capture.mjs` drives the app's browser preview with Playwright: it opens the sample project, switches the
language and theme, and captures each screen at twice its size. The drawing reading uses a prepared answer
(`scripts/demo/sideboard.reading.json`), so no AI service is needed.

```sh
pnpm dev:web                                      # the app's preview, in another terminal (port 1520)
CAPTURE_URL=http://localhost:1520 pnpm --filter @timbr/website capture            # every screen, language and theme
CAPTURE_URL=http://localhost:1520 pnpm --filter @timbr/website capture --only design,build --lang fr --theme dark
CAPTURE_URL=http://localhost:1520 pnpm --filter @timbr/website capture --videos --no-shots   # the videos only (needs ffmpeg)
```

Without `CAPTURE_URL` the script starts its own preview. Run it again after a change to the app's interface, look at
the new pictures, and commit them. Only made-up furniture and the synthetic sample drawing are shown: never a real
client's drawing.

## Deploying on Cloudflare Pages

Not deployed yet. To set it up once:

1. In Cloudflare, **Workers & Pages › Create › Pages › Connect to Git**, and choose this repository.
2. Build settings:
   - Production branch: `main`
   - Root directory: `apps/website`
   - Build command: `pnpm build`
   - Build output directory: `dist`
   - Variable `NODE_VERSION`: `24.19.0` (pnpm's version comes from the root `package.json`)
3. Variables (Settings › Variables and Secrets, for Production; Preview can stay without the secrets: the form then answers
   that it is not set up):

   | Name | Kind | Value |
   |---|---|---|
   | `SITE_URL` | text | The site's address, e.g. `https://fabriq.ch` (canonical links, sitemap) |
   | `PUBLIC_POSTHOG_KEY` | text | PostHog project key (EU cloud). Without it there is no consent banner and no analytics |
   | `PUBLIC_POSTHOG_HOST` | text | `https://eu.i.posthog.com` (the default) |
   | `PUBLIC_TURNSTILE_SITE_KEY` | text | Turnstile site key |
   | `TURNSTILE_SECRET_KEY` | secret | Turnstile secret key |
   | `RESEND_API_KEY` | secret | Resend API key, allowed to send only |
   | `CONTACT_TO` | text | The address that receives the messages |
   | `CONTACT_FROM` | text | The sender, on a domain verified in Resend, e.g. `Fabriq website <website@fabriq.ch>` |

   The `PUBLIC_` ones are read when the site is built: deploy again after changing them.
4. Outside Cloudflare Pages:
   - **Turnstile:** add a widget for the site's domain (Managed mode) to get its two keys.
   - **Resend:** verify the sending domain (its DNS records), then create the API key.
   - **PostHog:** a project in the EU cloud; session recording stays off (the site does not ask for it).
   - **Domain:** Custom domains in the Pages project.
5. Before going live: fill in `src/lib/company.ts`, have the legal texts reviewed, and try the contact form on a preview
   deployment with the real keys.

The download page asks GitHub for the latest published release of `olivierbossel/timbr-releases` when it opens, so a new
version shows there as soon as its release is published. The changelog needs a deployment (docs/RELEASING.md).

To try the contact function locally: `pnpm build:site`, then
`pnpm dlx wrangler pages dev dist` (in `apps/website`) with the variables in `apps/website/.dev.vars` (ignored by git).
