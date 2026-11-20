The three-pillar card (C-01) — "Solução sob medida", "Consultoria de Produção", "Venture Studio". One card gets `featured`, spanning 2 columns × 2 rows in a 3-col grid, with a bigger type scale, a closing line, a bulleted feature list, and the glowing primary CTA. The other two are plain, single-column, outline CTA.

```jsx
<div style={{ display: "grid", gap: 28, gridTemplateColumns: "repeat(3,1fr)", gridTemplateRows: "repeat(2,1fr)" }}>
  <div style={{ gridColumn: "span 2", gridRow: "span 2" }}>
    <PillarCard featured title="Solução sob medida" callout="Por que “tamanho único” não funciona mais?" items={["Apenas funcionalidades necessárias"]} cta={{ label: "Entrar em contato", href: "#" }} />
  </div>
</div>
```

Bullet dots are the marker for `items` — this is one of only two authorized reuses of the brand's connected-nodes logo motif (the other is the flow diagram nodes in `FlowDiagram`). Don't reuse the dot motif elsewhere.
