Wraps any block so it fades and lifts 28px into place the first time it scrolls into view — never again after that. Content stays fully readable without JS (it's the observer that adds the "visible" state, not the initial render). `prefers-reduced-motion` marks everything visible immediately.

```jsx
{items.map((item, i) => <Reveal key={item.id} as="article" delay={i * 130}>{...}</Reveal>)}
```
