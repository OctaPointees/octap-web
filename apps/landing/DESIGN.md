# Landing design

The landing page sells speed to launch: a loyalty program on ready infrastructure, built on a sandbox first. Trust (receipts, sealed days, `@octap/verify`) is the foundation, not the headline. Besides the hero's one abstract object, every illustration is a real fragment of OctaP: SDK calls copied from the docs, the console's Transactions rows, a sealed day, the `@octap/verify` output, and screenshots of the console with a sample store's data.

## Visual rules

- **One ground:** the whole page sits on one background (`AmbientGrid`, a fixed canvas): a fine 48px grid that scrolls a little slower than the page. Sections have no bands or borders between them.
  - Points (small magenta octagons) run along the grid lines, turn at the nodes and now and then ring, as if earned. Nodes near the pointer light up.
  - Over dark blocks (`[data-dark]`) the grid and the points turn white and rose, so the same grid runs through them.
  - With reduced motion it is a still grid.
- **Rhythm:** the liquid hero melts through rose into the grid (`.hero-melt`). Proof and the final call to action are rounded dark cards floating on the grid, not full-width bands.
- **Liquid:**
  - A WebGL shader (`LiquidField`) runs in the hero and the final call to action. It flows deep aubergine → magenta → rose under a fine grain (`.hero-grain`).
  - It runs at half resolution, pauses off screen, and draws a still frame with reduced motion. The CSS gradient on `.hero-dark` is the fallback.
- **Glass:** only on the dark sections (`.glass`, `.btn-glass`): white at 8% with an inset hairline and a backdrop blur. It is never used on white, where glass doesn't show.
- **The hero object:**
  - A CSS 3D stack of frosted slabs (`.chain-scene`): Sealed records, Points, Vouchers, Campaigns & levels, with Your app glowing on top.
  - Lights run down from the app through every layer (1.8s each), and the stack sways (6s).
- **Light sections:** white, hairlines (`--line`), `#fafafb` bands.
- **Ink and colour:**
  - Ink is `#141418` and muted text is `#5c5c66`.
  - Magenta `--purple` (`#9f0261`) marks actions and live state. On dark ground the accent is `#ffb3d1` / `--bloom`.
  - Green `--ok` means Verified and amber `--wait` means Verifying…, as in the console.
- **Type:**
  - Google Sans for everything, with display sizes at weight 500 and tight tracking.
  - JetBrains Mono only for code, key prefixes, routes and numbers from the API.
- **Surfaces:**
  - `.panel` and `.panel-flat` are white cards for product UI.
  - `.code-panel` is a deep aubergine (`#160d22`) block.
  - Corners are 14px on panels and pill-shaped on buttons.
- **Buttons:**
  - On light ground: primary (ink) and quiet (hairline).
  - On dark ground: light (white) and glass.
  - "Get started" always opens the console and "Read the docs" always opens the docs.
- **Motion:**
  - **Scroll:**
    - Sections reveal as they scroll in (`[data-reveal]`).
    - "How it works" pins the demo while a vertical track fills.
    - The console screenshot tilts flat as it lands.
  - **Hero:** the stack and the light running through it.
  - **Platform:** tiles carry a pointer spotlight; the budget bar fills and the campaign's boosted days light in turn.
  - **Demo:** the member card's balance counts up when the earn is confirmed.
  - **Reduced motion:** nothing animates.

## Plans page (`/plans`)

- Like the legal pages: the site's header and footer, a rose-to-white band with the title, then the content on white. No ambient grid.
- One card per plan Core returns, in tier order. Each card says what it adds over the one before ("Everything in Trial, plus"). The recommended plan is the one dark card (the `--code` aubergine), so the four are not a row of identical cards.
- Then a comparison table: features as ticks, limits in JetBrains Mono. It scrolls sideways on its own on a phone; the page never does.
- Loading shows four tinted blocks; a failed load says so, with Try again and Open the console. Nothing on the page is a price written into it.

## Refused

- Grids of icon cards that are all the same size.
- Gradient text.
- Glass on white.
- Grids used as decoration alone: the page's one grid carries the points that run on it.
- Stock or AI imagery.
- Partner logos, testimonials or metrics, and prices anywhere but `/plans`.
- On `/plans`, badges that claim popularity ("Most popular"): the one mark, "Recommended", goes to the cheapest plan sold by the month with every feature, worked out from the catalogue.
