# Landing design

The landing page shows the product working, not pictures about it. Its only illustrations are real fragments of OctaP: SDK calls copied from the docs, the console's Transactions rows, a sealed day, the `@octap/verify` output, and screenshots of the console with a sample store's data.

## Visual rules

- **Ground:** white, with `#fafafb` bands for alternate sections. Sections are separated by 1px hairlines (`--line`).
- **Light:** the hero and final call to action have a slow magenta, rose and amber glow (`.aurora`) that fades into white. It appears nowhere else.
- **Ink and colour:**
  - Ink is `#141418` and muted text is `#5c5c66`.
  - Magenta `--purple` (`#9f0261`) marks actions, live state and small labels.
  - Green `--ok` means Verified and amber `--wait` means Verifying…, as in the console.
- **Type:**
  - Google Sans for everything, with display sizes at weight 500 and tight tracking (`.display`, `.heading`).
  - JetBrains Mono only for code, routes and numbers that come from the API.
- **Surfaces:**
  - `.panel` is a white card with a hairline and a soft shadow, for product UI.
  - `.code-panel` is a deep aubergine (`#160d22`) block for code and terminal output.
  - Rounded corners are 14px on panels and pill-shaped on buttons.
- **Buttons:** one primary style (ink, turning magenta on hover) and one quiet style (hairline). "Get started" always opens the console and "Read the docs" always opens the docs.
- **Motion:**
  - The hero demo moves through its five steps every 4.2 seconds, with a progress bar and a pause button.
  - Each panel fades and lifts in as it appears (`.stage-enter`).
  - With reduced motion on, the demo doesn't auto-advance and nothing animates.

## Refused

- Grids of icon cards that are all the same size.
- Section numbers.
- Gradient text.
- Glass panels.
- Stock or AI imagery.
- Partner logos, testimonials, metrics or prices.
