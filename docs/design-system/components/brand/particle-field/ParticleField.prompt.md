Absolutely-positioned canvas of drifting, connecting particles — the hero background on both the landing and comunidade pages. Colors come from `--hero-no`/`--hero-linha` (read live via `getComputedStyle`, so it follows theme swaps through a `MutationObserver` on `<html class>`), pauses off-screen and under `prefers-reduced-motion`. Decorative only (`aria-hidden`).

```jsx
<section style={{ position: "relative", overflow: "hidden" }}>
  <ParticleField />
  <div style={{ position: "relative", zIndex: 1 }}>...</div>
</section>
```

Parent needs `position: relative` (or similar) — this fills its nearest positioned ancestor.
