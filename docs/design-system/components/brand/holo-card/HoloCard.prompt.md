The sócios cards: tilts toward the pointer and lights an iridescent foil sheet that tracks the cursor (`color-dodge` blend in dark, `multiply` in light — foil behaves differently on a dark vs. white card). Mouse/pen only — touch is explicitly excluded (the finger covers the card), and `prefers-reduced-motion` disables tilt and foil via CSS.

```jsx
<HoloCard>
  <div className="sl-moldura-foto" style={{ width: 144, height: 144, margin: "0 auto" }}><img src="/erick.webp" alt="" /></div>
  <h3>Erick Cardoso Mendes</h3>
</HoloCard>
```

Reserved for people (founders). The "enter the community" card below them intentionally uses a different effect (`.sl-cartao-comunidade`, the moving conic-gradient border) — giving both the same holographic treatment would erase the distinction between a person and a path.
