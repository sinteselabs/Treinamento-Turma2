Looping "tech stack" chip row from the comunidade page — two identical tracks side by side so the loop never jumps, second track `aria-hidden` so screen readers see the list once. Pauses on hover; edges fade via mask, not a hard clip.

```jsx
<TechMarquee />
```

Ship only logos the brand actually uses in production — this isn't a general icon browser. Swap the `logos` prop for a different curated set if needed, sourced the same way (extracted brand marks, not a redrawn icon).
