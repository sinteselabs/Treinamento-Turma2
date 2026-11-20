The pop-up (C-09) every form on the site opens on a valid submit — shared by the two lead forms and the talent application. Two copy variants: `lead` (generic, reply comes by email) and `candidatura` (explicitly says the application goes into human review). In production, closing it also scrolls the page back to top and returns focus to `<main>` — this stand-in only handles the dialog itself.

```jsx
<ConfirmationDialog open={open} onClose={() => setOpen(false)} variant="candidatura" />
```

Never add a "talk to us directly" block (WhatsApp/email) inside this dialog — the founders explicitly removed that; the confirmation says what happened and nothing else.
