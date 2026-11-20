Proof-social number that counts up from zero when it scrolls into view, with the color rising from `muted-foreground` to `numero-prova` at the same time. Server/no-JS renders the final value directly — the count is decoration over content that's already correct, and `prefers-reduced-motion` skips the animation for the same reason.

```jsx
<span style={{ fontFamily: "var(--font-heading)", fontWeight: 600, fontSize: "var(--text-5xl)" }}>
  <AnimatedNumber value={78756} />
</span>
```

Never estimate the number this wraps — every number this component has ever shown on the real site came directly from the founders, not from a placeholder.
