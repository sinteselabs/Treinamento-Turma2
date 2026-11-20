Checkbox. On this site it carries two hard-rule uses: LGPD consent (every form) and the mandatory 18+ toggle (talent application) — both must start unchecked, with a visible, named error if submitted unchecked.

```jsx
<Checkbox id="consentimento" checked={v} onChange={(e) => setV(e.target.checked)} />
```
