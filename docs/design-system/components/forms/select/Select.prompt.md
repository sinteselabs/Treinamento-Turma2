Simplified single-select dropdown (no portal — positions inline, closes on outside click). Used for "como conheceu a Síntese", "tamanho do time", etc.

```jsx
<Select value={v} onValueChange={setV} placeholder="Selecione"
  options={[{ value: "urgente", label: "Urgente" }, { value: "sem pressa", label: "Sem pressa" }]} />
```

The production site uses Radix's Select for full a11y (typeahead, portal, scroll buttons); this is a cosmetic stand-in true to the visual spec, not a drop-in replacement for production use.
