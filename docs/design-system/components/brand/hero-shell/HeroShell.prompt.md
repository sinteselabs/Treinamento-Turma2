The opening block (bloc A) both the landing and the comunidade page share — eyebrow, multi-line headline (lines after the first are muted), subtitle, CTA row, optional capability pills. Everything that varies is a prop; the background comes in through a slot, usually `ParticleField`.

```jsx
<HeroShell eyebrow="Venture Studio de IA aplicada" title={["Velocidade de IA.", "Rigor de engenharia."]}
  subtitle="Venture Studio e software sob medida, construídos com método e governança."
  ctas={[{ label: "Quero uma solução sob medida", href: "#contato", variant: "primario" }]}
  background={<ParticleField />} />
```

`primario` is reserved for the commercially-prioritized CTA (Ferramenta over Consultoria, D11) — don't give two CTAs on the same hero the glow.
