Base surface primitive — every floating panel on the site (pillar cards, topic cards, form panels) builds on `.sl-card-flutuante` directly, while `Card` is the plainer shadcn-style primitive for compact UI (dialog bodies, list rows).

```jsx
<Card>
  <CardHeader><CardTitle>Title</CardTitle><CardDescription>Support text</CardDescription></CardHeader>
  <CardContent>Body</CardContent>
</Card>
```

For the brand's signature floating panel (subtle corner glow, hover lift), apply the `sl-card-flutuante` class directly instead — see `guidelines/` for a specimen.
