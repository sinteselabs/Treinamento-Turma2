Eight icons, same 24×24 grid and stroke weight as lucide (so they read as siblings of any static lucide icon on the page), each with one CSS-only loop gesture tied to what it means — pin floats, eye blinks, clock hands turn, contract writes its lines, approval's check draws and fades, wallet breathes, loop's dashes run, question mark draws then dots. All respect `prefers-reduced-motion` (parked at the complete, readable state).

```jsx
<AnimatedIcon kind="pin" style={{ width: 24, height: 24, color: "var(--accent-ai)" }} aria-hidden />
```

Rule from the source brand: a gesture is meaning, not decoration — don't add a 9th kind unless it's tied to something the copy actually says.
