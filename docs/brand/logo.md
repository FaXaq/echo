# Echo logo — handover

The Echo logo is the word **echo** set in Inter Semibold, the app's own typeface. Two fading copies of the final **o** trail behind it, like an echo. Design exploration: https://claude.ai/code/artifact/e847e1ea-fe4e-45e5-8761-672b89e88e38 (board "Final logo: Trail A").

## Decisions

- **One logo at every size.** The full logo, with both echoes, is used everywhere. There is no simplified small version.
- **Solid echoes, no transparency.** The two copies are solid tints drawn behind the front **o**, so overlaps never darken. The tints are 40% and 16% of the logo color, mixed into the background.
- **Letter shapes, not live text.** The files are outlines of Inter Semibold with −4% tracking. Each echo starts 0.34 em before the end of the previous o. Nothing depends on the font being loaded.
- **Mark.** The **o** with its two echoes is the app icon and favicon.

## Colors

| Use | Front | Echo 1 (40%) | Echo 2 (16%) | Background |
|---|---|---|---|---|
| On light | `#1D161E` | `#A5A2A5` | `#DBDADB` | `#FFFFFF` |
| On dark | `#FFFFFF` | `#777378` | `#413B42` | `#1D161E` |

In the app, the logo uses the theme tokens instead of fixed colors (see the component below). It follows light and dark mode automatically.

## Files in this handover

Copy the folder into the repo root; paths already match.

| File | What it is |
|---|---|
| `apps/web/src/components/echo-logo.tsx` | `EchoLogo` (full wordmark) and `EchoMark` (o + echoes) React components, colored from theme tokens |
| `apps/web/public/favicon.svg` | Favicon: the mark, white on ink, rounded square |
| `apps/web/public/favicon.ico` | Fallback favicon, 16/32/48 px |
| `apps/web/public/apple-touch-icon.png` | 180 px home-screen icon (square; iOS rounds the corners) |
| `docs/brand/source/echo-logo.svg` | Master logo, ink on light |
| `docs/brand/source/echo-logo-white.svg` | Master logo, white, for dark backgrounds |
| `docs/brand/source/echo-app-icon.svg` | 512 px app icon master |
| `docs/brand/scripts/make-logo.mts` | Regenerates every file above from Inter (see Regenerating) |

## Implementation tasks

### 1. Favicon and home-screen icon

In `apps/web/index.html`, inside `<head>`:

```html
<link rel="icon" href="/favicon.ico" sizes="48x48" />
<link rel="icon" href="/favicon.svg" type="image/svg+xml" />
<link rel="apple-touch-icon" href="/apple-touch-icon.png" />
<meta name="theme-color" content="#1D161E" />
```

`apps/web/public` is served at the site root by Vite and by the nginx image, so nothing else is needed.

### 2. Logo component

`echo-logo.tsx` is ready to use. Both components accept every `<svg>` prop. Size them with height and let the width follow:

```tsx
import { EchoLogo, EchoMark } from "@/components/echo-logo";

<EchoLogo className="h-6 w-auto" />
<EchoMark className="size-5" />
```

The front letters use `var(--primary)`. The echoes use `color-mix(in oklab, var(--primary) 40% | 16%, var(--background))`, so the logo stays correct in light and dark themes. On a surface other than `--background` (a card, the sidebar), wrap it in an element that redefines `--background`, or accept a slightly off tint.

### 3. Replace the placeholder brand in the auth pages

These routes show a `GalleryVerticalEnd` icon in a square, followed by the text "Echo":

- `apps/web/src/routes/login.tsx`
- `apps/web/src/routes/signup.tsx`
- `apps/web/src/routes/forgot-password.tsx`
- `apps/web/src/routes/reset-password.tsx`
- `apps/web/src/routes/verify-email.tsx`
- `apps/web/src/routes/accept-invitation.tsx`

Replace the icon square and the text with the wordmark, keeping the link:

```tsx
<a href="/" className="flex items-center">
  <EchoLogo className="h-6 w-auto" />
</a>
```

Then remove the unused `GalleryVerticalEnd` imports. The six blocks are identical, so a small shared `AuthBrand` component is a reasonable alternative.

### 4. Optional

- **Sidebar.** `version-switcher.tsx` shows each organization's `logoPattern` (a `DotMatrix`). That is per-organization identity, not the Echo brand, so leave it unless you want Echo in the sidebar header too.
- **Storybook.** Add `echo-logo.stories.tsx` showing both components on light and dark, next to the other component stories.

### 5. Check

`pnpm validate:quiet`, then look at the login page and the browser tab in both themes.

## Usage rules

- Keep clear space of one o-width on every side.
- Use it on solid backgrounds only. The echo tints assume a flat color behind them.
- Don't rebuild the logo with live text, change the font or weight, or recolor the echoes independently of the front.
- Don't add or remove echoes. It is always the o plus two.

## Regenerating

`docs/brand/scripts/make-logo.mts` draws every file from Inter's outlines, so spacing, offsets and colors can be tuned in one place (`TRACK`, `FULL`, `INK` at the top and bottom of the script).

```sh
npm pack @fontsource/inter@5 && tar xzf fontsource-inter-*.tgz
node docs/brand/scripts/make-logo.mts package/files/inter-latin-600-normal.woff
```

It writes the SVGs, `echo-logo.tsx` and `apple-touch-icon.svg` into the current folder. Convert the last one to PNG with `rsvg-convert -w 180 apple-touch-icon.svg -o apple-touch-icon.png`. It also writes `echo-favicon.svg`, which goes to `apps/web/public/favicon.svg`.
