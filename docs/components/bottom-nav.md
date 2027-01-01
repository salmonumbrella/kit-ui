# BottomNav

Tab bar for the bottom of a phone layout. Each tab is an icon over a short
label, and all tabs have the same width.

On a 320px phone, up to six tabs keep 44px wide touch targets; more tabs are
narrower.

```svelte
<script lang="ts">
  import { BottomNav, type BottomNavItem } from "@kenn-io/kit-ui";
  import MessageSquare from "@lucide/svelte/icons/message-square";
  import Users from "@lucide/svelte/icons/users";

  const items: BottomNavItem[] = [
    { id: "people", label: "People", icon: Users },
    { id: "messages", label: "Messages", icon: MessageSquare },
  ];
  let active = $state("people");
</script>

<div class="app">
  <main>…</main>
  <BottomNav ariaLabel="Primary" {items} {active} onselect={(id) => (active = id)} />
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100dvh;
  }

  main {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
</style>
```

## Placement

Make it the last row of a full-height column, as above. It takes its own row,
so it does not cover the content.

Its padding clears the home indicator and side cutouts. That needs
`viewport-fit=cover` in the app's HTML; without it, the browser reports no
insets:

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
```

The bar shows at every width. Render it only in your phone layout.

## While someone types

On a touch device, the bar hides and gives up its row while an editable field
has focus. It stays for checkboxes, read-only fields and fields with
`inputmode="none"`, which open no keyboard. On a desktop, it always stays.

The bar comes back a moment after the field loses focus, so a tap on a button
just above it still lands. Browsers without `transition-behavior: allow-discrete`
bring it back at once.

## Repeat taps

`onselect` runs on every tap, including one on the current tab. Use that to
scroll to the top or return to the section's first page.

## Props

| Prop        | Type                   | Default  | Notes                                                                                                                                   |
| ----------- | ---------------------- | -------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `items`     | `BottomNavItem[]`      | required | `{ id, label, icon }`. `icon` is a component such as a lucide icon, drawn at 20px. A label too long for its tab is cut with an ellipsis |
| `active`    | `string \| null`       | required | `id` of the current tab, marked with `aria-current="page"`; `null` marks none                                                           |
| `ariaLabel` | `string`               | required | Accessible name of the `nav`                                                                                                            |
| `onselect`  | `(id: string) => void` | required | Called on every tap. Set `active` here; the bar does not change it                                                                      |
| `class`     | `string`               | `""`     | Extra class on the `nav`                                                                                                                |
