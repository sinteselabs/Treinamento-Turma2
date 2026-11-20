Plain tab set (no Radix — internal `useState`, no keyboard-arrow roving yet). `orientation="vertical"` stacks the list at the side, used by the capability console (see `StepTabs` for that section's animated-border variant).

```jsx
<Tabs defaultValue="a">
  <TabsList><TabsTrigger value="a">A</TabsTrigger><TabsTrigger value="b">B</TabsTrigger></TabsList>
  <TabsContent value="a">Content A</TabsContent>
  <TabsContent value="b">Content B</TabsContent>
</Tabs>
```
