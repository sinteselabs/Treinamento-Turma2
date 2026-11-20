Short topic card (C-03): icon, title, one line of support. Used for the compliance cards ("Privacidade e conformidade por padrão") and the outcome cards ("Impacto potencial"). Pass an `AnimatedIcon` for the loop gesture, or any static icon component.

```jsx
<TopicCard icon={(p) => <AnimatedIcon kind="pin" {...p} />} title="Dado hospedado no Brasil" description="A hospedagem é contratada em região brasileira." />
```

Green/red semantic color is never used here — that pair is reserved for `CompareToggle` only.
