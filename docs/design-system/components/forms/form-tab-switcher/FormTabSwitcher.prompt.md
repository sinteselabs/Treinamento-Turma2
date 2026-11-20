Below `lg`, the two lead-form panels (Ferramenta / Consultoria) don't fit side by side, so this pill switcher shows one at a time — Ferramenta first, the commercially-prioritized pilar. Above `lg`, hide this and show both panels at once; don't use `role="tab"` since at that width "tab" would no longer be true (both panels are visible).

```jsx
<FormTabSwitcher value={v} onChange={setV} options={[{ value: "ferramenta", label: "Ferramenta sob medida" }, { value: "consultoria", label: "Consultoria de Produção" }]} />
```
