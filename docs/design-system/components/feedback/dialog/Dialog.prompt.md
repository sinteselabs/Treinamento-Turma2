Base modal (portal to `document.body`, closes on Esc/backdrop/✕). `ConfirmationDialog` (in this same design system) is the pre-built success dialog used after every form submit — reach for that first; use `Dialog` directly only for a net-new modal.

```jsx
<Dialog open={open} onClose={() => setOpen(false)}>
  <DialogHeader><DialogTitle>Title</DialogTitle><DialogDescription>Copy</DialogDescription></DialogHeader>
  <DialogFooter><Button onClick={() => setOpen(false)}>Fechar</Button></DialogFooter>
</Dialog>
```
