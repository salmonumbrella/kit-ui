# FileDropZone

One target where a person gives the app a file: a button that opens the
system's file picker and also takes a dropped file. It takes one file at a
time.

```svelte
<script lang="ts">
  import { FileDropZone } from "@kenn-io/kit-ui";

  let error = $state("");
</script>

<FileDropZone
  accept=".vcf"
  hint="vCard (.vcf) files only"
  onfile={(file) => importContacts(file)}
  onreject={(file) => (error = `${file.name} is not a vCard file`)}
  onmultiple={() => (error = "Drop one file at a time")}
/>
```

## What it does

- A click, Enter or Space opens the file picker.
- On a device with a precise pointer it also says "or drop it here", and is
  highlighted while a file is dragged over it. Touch screens do not show that
  line.
- A file whose name does not end in one of the `accept` extensions goes to
  `onreject`, in any letter case. This covers a dropped file and one picked
  through the picker's "All files" choice. Show the reason there.
- Choosing the same file again calls the app again, so a person can retry
  after an error.
- When several files are dropped, none is taken and `onmultiple` is called.
  Say there that the zone takes one file at a time.
- Drags of text or links do nothing special.

A disabled zone, or one inside a disabled `<fieldset>`, opens no picker and
takes no file. A file dropped on it does not make the browser open it and
leave the page. A file dropped beside the
zone does what the browser normally does.

The button's accessible name is `label`, and its description is `hint`.

## Accept lists

`accept` is a list of extensions, such as `".vcf,.csv"`. MIME types such as
`text/csv` are not matched. The name is all that is checked, so the app still
has to read the file and handle bad contents.

`fileMatchesAccept(fileName, accept)` is the same check, for files that reach
the app another way.

```ts
import { fileMatchesAccept } from "@kenn-io/kit-ui";

fileMatchesAccept("Contacts.VCF", ".vcf,.csv"); // true
```

## Props

| Prop         | Type                   | Default             | Notes                                                 |
| ------------ | ---------------------- | ------------------- | ----------------------------------------------------- |
| `accept`     | `string`               | —                   | Extensions, such as `".vcf,.csv"`                     |
| `hint`       | `string`               | —                   | What is accepted, in words. Muted ink under the label |
| `onfile`     | `(file: File) => void` | —                   | A file whose name matches `accept`                    |
| `onreject`   | `(file: File) => void` | —                   | A file whose name does not match                      |
| `onmultiple` | `() => void`           | —                   | Several files dropped at once; none is taken          |
| `disabled`   | `boolean`              | `false`             |                                                       |
| `label`      | `string`               | `"Choose a file"`   | Pass a translated string                              |
| `dropLabel`  | `string`               | `"or drop it here"` | Follows `label` on devices with a precise pointer     |

The zone fills its container's width.
