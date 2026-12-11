---
name: frontier-dashboard-design
description: Design a daily-read AI frontier dashboard (GitHub/Hugging Face/news) that looks like an editorial instrument, not a generic AI-generated SaaS page. Use for tech radar, trending, and signal-monitoring dashboards.
---

# Frontier Dashboard Design

## Concept first, decoration last
- Pick ONE governing metaphor and let layout, type and motion obey it. For an AI frontier radar: an observatory logbook crossed with a market terminal — a dated daily issue, numbered signals, marginal annotations.
- The first screen answers in 5 seconds: what is new today, what is heating up, what deserves a click. Everything else is depth on demand.

## Anti-slop rules (hard)
- No purple/blue gradient hero, no glassmorphism card soup, no identical rounded cards in a 3-column grid, no emoji as icons, no stock "AI brain" imagery, no centered hero with two pill buttons.
- No decorative glow that carries no data. Every visual encoding must map to a real number (heat, age, growth, source).
- One accent color used sparingly for signal; the rest is ink, paper/near-black, and hairlines. Category colors only as small ticks/labels, never full card fills.

## Typography & grid
- Editorial contrast: a strong display face for the issue title and lead signal, a neutral sans for body, a mono face for all numbers, timestamps, ranks and commands. Numbers never in proportional font.
- Asymmetric broadsheet grid: lead story spans wide, secondary signals in a ruled list, a narrow margin rail for stats/filters. Hairline rules separate items instead of boxes and shadows.
- Rank numerals large and quiet; titles are the loudest element on each row.

## Interaction
- Reading flow first: tabs by source/type, time window, sort, search — all reachable without scrolling on desktop; sticky compact toolbar.
- Keyboard: `/` focuses search, `j`/`k` move through signals, `Enter` opens, `f` favorites, `Esc` closes detail.
- Detail opens as a side drawer/panel with the "why it matters" evidence (stars/downloads/likes, age, velocity), tags, and copyable clone/install command. Never navigate away just to preview.
- Favorites and read-state persist locally; read items visibly recede. Density toggle for scanning vs reading.
- Motion: one orchestrated load reveal and subtle row hover; respect prefers-reduced-motion. No floating blobs, no parallax.

## Data honesty
- Live public APIs fetched client-side on open/refresh; show last-updated time and source per item. On failure show a clear error with retry and fall back to the last cached snapshot labeled with its timestamp. Never invent projects, counts, or summaries.
- Any computed score (heat/novelty) shows its ingredients on hover/in detail; a score without provenance is decoration.
- Empty states say what filter caused them and offer one-click reset.

## Responsive & access
- Mobile: single column ruled list, bottom-reachable filters, drawer becomes full-screen sheet, tap targets >= 44px.
- Visible focus rings, semantic landmarks, aria-labels on icon buttons, contrast >= 4.5:1 for body text.
- Verify in a real browser at desktop and phone widths: click every control, block network once, check console errors.
