# Medicheck design system ("Trust Blue")

The look lives in one file, `web/app/globals.css`; components use the token names, never raw colours.

## Colours

Blue is the brand and the buttons, **never a result**. Green, amber and red only ever mean a
result, and always come with an icon and words. No result ever says "safe".

| Token                 | Light     | Dark      | Used for                                 |
| --------------------- | --------- | --------- | ---------------------------------------- |
| `--background`        | `#f8fafc` | `#111a2b` | Page                                     |
| `--card`              | `#ffffff` | `#1a2538` | Cards, panels, inputs                    |
| `--foreground`        | `#0f172a` | `#e8eef7` | Text                                     |
| `--muted-foreground`  | `#475569` | `#b4c0d1` | Small print, secondary text              |
| `--primary`           | `#1d4ed8` | `#8db2fb` | The one main button per screen           |
| `--brand`             | `#1d4ed8` | `#9dbdfc` | Links, icons, focus ring                 |
| `--accent`            | `#dbeafe` | `#243a63` | Icon tiles, the selected step            |
| `--stage`             | `#e3edff` | `#22345a` | Behind the hero scene and photo previews |
| `--border`            | `#e2e8f0` | `#2f3d55` | Card edges                               |
| `--input`             | `#64748b` | `#8594ab` | Input and outline-button borders         |
| `--status-ok`         | `#047857` | `#5fd3a2` | No alert found, saving                   |
| `--status-ok-tint`    | `#ecfdf5` | `#12322b` | Its surface                              |
| `--status-warn`       | `#92400e` | `#f5b85b` | Show your pharmacist, please check       |
| `--status-warn-tint`  | `#fffbeb` | `#3a2c14` | Its surface                              |
| `--status-alert`      | `#b91c1c` | `#ff9a92` | Government alert only                    |
| `--status-alert-tint` | `#fef2f2` | `#42201f` | Its surface                              |
| `--status-na`         | `#475569` | `#a9b6c8` | Not checked                              |

Contrast, computed from the stylesheet (text needs 4.5:1):

| Pair                             | Light | Dark |
| -------------------------------- | ----- | ---- |
| Text on page                     | 17.1  | 14.9 |
| Small print on page              | 7.2   | 9.5  |
| Small print on grey panel        | 6.9   | 7.2  |
| Button text on primary           | 6.7   | 8.4  |
| Link on page                     | 6.4   | 9.2  |
| Link on card                     | 6.7   | 8.1  |
| Accent text on accent            | 8.5   | 8.7  |
| Good on its tint                 | 5.2   | 7.5  |
| Caution on its tint              | 6.8   | 7.7  |
| Alert on its tint                | 5.9   | 7.1  |
| Not checked on card              | 7.6   | 7.5  |
| Input border on card (needs 3:1) | 4.8   | 5.0  |

## Type

Inter (English, digits), Anek Devanagari (Hindi), Anek Tamil (Tamil).

| Use                          | Size                           | Weight |
| ---------------------------- | ------------------------------ | ------ |
| Home headline                | 32–42 px phone, 54 px desktop  | 700    |
| Page and section headings    | 24–36 px                       | 700    |
| Verdict                      | 26 px phone, 30 px from 640 px | 700    |
| Card heading                 | 18–20 px                       | 600    |
| Body                         | 17 px, line height 1.6         | 400    |
| Small print (sources, hints) | 15 px, line height 1.5         | 400    |

## Space, corners, shadows

- Spacing in steps of 4 px, mostly 8, 12, 16, 20, 24; 64–96 px between home sections.
- Corners: inputs, links, normal buttons 8 px (`rounded-lg`); cards, panels, big buttons 12 px
  (`rounded-xl`); chips round.
- `shadow-soft` for cards, `shadow-lift` for the menu sheet. Nothing else.

## Components

| Component                           | File                                                      | Rules                                                                                  |
| ----------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| Button                              | `components/ui/button.tsx`                                | `xl` 56 px for main tasks, default 48 px; one filled button per step, the rest outline |
| Input, panel, skeleton, source link | `components/ui/field.tsx`                                 | 48 px or taller, always a visible label; source links have a 44 px tap area            |
| Page header                         | `components/page-header.tsx`                              | icon tile + title + one sentence                                                       |
| Photo steps                         | `PhotoTab`, `PhotoPicker` in `components/scan-client.tsx` | three tabs are both progress and navigation; a photo moves on to the next missing one  |
| Verdict                             | `VerdictCard` in `components/result-card.tsx`             | icon, words, one sentence, what couldn't be checked, what next                         |
| Check rows, badges                  | `components/result-card.tsx`                              | icon + word + colour; source and date under each                                       |
| Savings                             | `components/generic-result.tsx`                           | above the checks, but below them when there is an alert                                |
| Message                             | `Notice` in `components/generic-result.tsx`               | empty and error states, with a way forward                                             |
| Menu sheet                          | `components/site-header.tsx`                              | the app's only modal; focus stays inside, Escape closes                                |

Every control has hover, visible focus (3 px blue ring), pressed, disabled (60%) and, where it
waits, loading states. There are no toasts: a message appears where the action was, so it can't
vanish before it is read. Icons: lucide-react only.

## Which verdict is shown (`web/lib/checks/verdict.ts`)

1. **Government alert**: the batch or the combination is on a government list.
2. **Show your pharmacist**: a check needs a closer look (e.g. price above the ceiling).
3. **Some checks not completed**: something could not be checked. Never green.
4. **No alerts found**: every check ran and found nothing.

## 3D and motion

- One 3D scene (`lib/three/strip-scene.ts`), on the home page only, built from simple shapes. It
  loads after the page is idle, prepares the graphics card in the background, and pauses off screen.
- A still picture (27 KB) is shown first, and stays with reduced motion, data saver, weak phones, or no
  graphics hardware.
- Three small moments: the drawn strip turning over, the line of light while reading, the verdict icon.
- With "reduce motion" on, nothing moves; `e2e/motion.spec.ts` checks it.

## The story page (`/story`)

The one page with its own look (`web/app/[locale]/story/story.css`), the same in light and dark theme:

- Midnight `#070b16` and paper `#f6f3ec` sections in turn, ink `#15171c`. The only accent is Medicheck
  blue: `#9dbdfc` on midnight, `#1d4ed8` on paper. Gold appears only as lamplight in the drawing, because
  amber means "caution" in results; green only inside the result mockup.
- Headings: Newsreader Light with the key phrase in blue italic; Noto Serif Devanagari / Tamil in blue
  without italics. Large numbers: Barlow Condensed Bold. These fonts load on this page only.
- Motion plays once, with `cubic-bezier(.16, 1, .3, 1)`, and only transform, opacity and small blurs move.
