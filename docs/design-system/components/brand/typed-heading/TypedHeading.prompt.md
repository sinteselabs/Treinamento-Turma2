Section titles type themselves out, once, when they scroll into view. The full text sits in the DOM for screen readers from the start (`sr-only` span) — what animates is an `aria-hidden` copy, so assistive tech never hears fragments. `prefers-reduced-motion` renders the full text immediately.

```jsx
<TypedHeading as="h2" text="A construção é auditável de ponta a ponta" className="ds-section-title" />
```
