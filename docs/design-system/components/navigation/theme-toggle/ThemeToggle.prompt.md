Sun/moon toggle that flips the `dark` class on `<html>` and remembers the choice in `localStorage` (key `sintese-tema`). The site is dark-first — this is the only way a visitor reaches light mode.

```jsx
<ThemeToggle />
```

In production an inline script in `<head>` applies the saved preference before first paint, to avoid a flash — replicate that if you ship this to a real page.
