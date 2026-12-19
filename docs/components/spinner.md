---
type: Reference
title: "Spinner"
description: 'Simple loading spinner (role="status").'
generated: { by: claude-code/claude-fable-5, at: "2026-07-01T21:09:20Z" }
---

# Spinner

Simple loading spinner (`role="status"`). Extracted from agentsview's modal
spinner.

```svelte
<Spinner />
<Spinner size={16} />
<Spinner size={40} label="Loading sessions" />
```

## Props

| Prop    | Type     | Default     | Notes          |
| ------- | -------- | ----------- | -------------- |
| `size`  | `number` | `24`        | Diameter in px |
| `label` | `string` | `"Loading"` | aria-label     |
