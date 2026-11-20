The site's floating "island" nav — a fully-rounded glass pill, detached from the top edge, inside a `sticky` header that keeps its layout space (so nothing below has to shift). More transparent than a typical glass header (72% background) so the page visibly scrolls behind it.

```jsx
<SiteHeader brandName="Síntese Labs" navItems={[{ label: "Pilares", href: "#pilares" }]} ctaLabel="Falar com a Síntese" ctaHref="#contato" logoDark="/logo.png" />
```

Mobile menu is a separate rounded panel below the pill (never inside it — that would deform the pill's corner).
