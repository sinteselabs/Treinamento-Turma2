The capability console's tab selector (C-04) — each unselected pill has a slow conic-gradient border rotating around it (`.sl-step-tab`); selecting one stops its rotation and fills the border solid with a soft glow. Speeds up on hover/focus before landing. Vertical stack of pills at the side, content panel beside it.

```jsx
<StepTabs value={v} onValueChange={setV} steps={[
  { id: "descoberta", label: "Descoberta", detail: "...", deliverables: ["Escopo escrito e aprovado"] },
]} />
```

This is a distinct pattern from `Tabs` — don't build the capability console on plain `Tabs`.
