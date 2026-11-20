The résumé upload field (C-08) from the talent application — plain `<input type="file">` styled to match the rest of the form, PDF-only, with a size hint below it.

```jsx
<FileUploadField hint="Somente PDF, até 5 MB." error={error} onChange={setFile} />
```
