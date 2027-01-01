<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";
  import SunMoon from "@lucide/svelte/icons/sun-moon";
  import Layers from "@lucide/svelte/icons/layers";
  import {
    appShortcuts,
    Button,
    Checkbox,
    CommandPalette,
    formatShortcutKeys,
    initShortcuts,
    KbdBadge,
    showFlash,
    type PaletteCommand,
    type PaletteLeaf,
    type PaletteToken,
  } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  let open = $state(false);
  let initialQuery = $state("");
  let fallbackCommands = $state(false);
  let recent = $state<string[]>([]);
  let pageShortcutFires = $state(0);

  const commands: PaletteCommand[] = [
    { id: "new-session", label: "New session", section: "Sessions", combo: "mod+n", icon: Plus },
    {
      id: "find-session",
      label: "Find session…",
      section: "Sessions",
      keywords: "search filter",
      icon: Search,
    },
    { id: "archive", label: "Archive session", section: "Sessions", disabled: true },
    {
      id: "toggle-theme",
      label: "Toggle theme",
      section: "View",
      combo: "mod+shift+l",
      icon: SunMoon,
    },
    { id: "toggle-sidebar", label: "Toggle sidebar", section: "View", keywords: "collapse panel" },
    { id: "goto-usage", label: "Go to Usage", section: "Navigate", keywords: "metrics tokens" },
    { id: "goto-trends", label: "Go to Trends", section: "Navigate" },
    { id: "sources", label: "Sources", section: "Navigate" },
    {
      id: "group-by",
      label: "Group by…",
      section: "View",
      icon: Layers,
      children: [
        { id: "group-account", label: "account", disabled: true },
        { id: "group-source", label: "Source" },
        { id: "group-date", label: "Date", keywords: "timestamp" },
      ],
    },
    { id: "copy-link", label: "Copy link to page", section: "Share", combo: "mod+shift+c" },
  ];

  function run(command: PaletteCommand, typed: string): void {
    if (
      commands.some(
        (c) => c.id === command.id || c.children?.some((child) => child.id === command.id),
      )
    ) {
      recent = [command.id, ...recent.filter((id) => id !== command.id)].slice(0, 3);
      showFlash(`Ran: ${command.label}`);
    } else {
      showFlash(`Searched for "${typed}"`);
    }
  }

  let peopleOpen = $state(false);
  let peopleQuery = $state("");
  let peopleTokens = $state<PaletteToken[]>([]);
  let noteFor = $state<string>();
  // Kept when the note is closed, as Escape never loses typed text.
  let note = $state("");
  const company = { id: "company", label: "company: Example Labs" };
  const people = [
    { id: "person:1", name: "Ada Rivers", note: "Example Labs · last contact 3 days ago" },
    { id: "person:2", name: "Avi Stone", note: "Northwind Example · last contact in May" },
    { id: "person:3", name: "Noor Vale", note: "Example Labs · no contact yet" },
  ];
  const actions = (id: string): PaletteLeaf[] => [
    { id: `${id}:note`, label: "Log note", combo: "n", keepOpen: true },
    { id: `${id}:track`, label: "Track", combo: "t" },
  ];
  // A real app asks its server here, and ranks the answer itself.
  const matches = $derived(
    people
      .filter((person) => person.name.toLowerCase().includes(peopleQuery.trim().toLowerCase()))
      .filter((person) => peopleTokens.length === 0 || person.note.startsWith("Example Labs"))
      .map((person): PaletteCommand => ({
        id: person.id,
        label: person.name,
        description: person.note,
        section: "People",
        avatar: { name: person.name },
        actions: actions(person.id),
      })),
  );

  function runPerson(command: PaletteCommand): void {
    const person = people.find((p) => command.id === `${p.id}:note`);
    if (person) noteFor = person.name;
    else showFlash(`Ran: ${command.id}`);
  }

  function saveNote(): void {
    showFlash(`Saved a note about ${noteFor}`);
    note = "";
    noteFor = undefined;
  }

  function openPalette(seed = ""): void {
    initialQuery = seed;
    open = true;
  }

  // App wiring: one initShortcuts() at startup, then register combos.
  $effect(() => {
    const detach = initShortcuts();
    const offOpen = appShortcuts.register("mod+k", () => openPalette(), {
      description: "Open command palette",
    });
    // A page-level shortcut to demonstrate scope suspension: it counts
    // while the palette is closed, and stops while it's open.
    const offPage = appShortcuts.register("g", () => (pageShortcutFires += 1), {
      description: "Page shortcut (demo)",
    });
    return () => {
      offOpen();
      offPage();
      detach();
    };
  });
</script>

<DemoSection
  title="Command palette"
  description="Press ⌘K (or the button) to open. Type to filter (label prefix > label substring > keywords), ↑/↓ + Enter to run. Escape clears, returns to the full list, then closes. Ran commands populate a Recent section. While the palette is open it pushes a shortcut scope — the page-level 'g' shortcut below stops counting."
  code={`import { appShortcuts, CommandPalette, initShortcuts, showFlash, type PaletteCommand } from "@kenn-io/kit-ui";

let open = $state(false);
let initialQuery = $state("");

function openPalette(seed = ""): void {
  initialQuery = seed;
  open = true;
}

function run(command: PaletteCommand, typed: string): void {
  if (
    commands.some(
      (c) => c.id === command.id || c.children?.some((child) => child.id === command.id),
    )
  ) {
    recent = [command.id, ...recent.filter((id) => id !== command.id)].slice(0, 3);
    showFlash(\`Ran: \${command.label}\`);
  } else {
    showFlash(\`Searched for "\${typed}"\`);
  }
}

initShortcuts(); // once, at app startup
appShortcuts.register("mod+k", () => openPalette());

<button onclick={() => openPalette("theme")}>Search theme</button>
<CommandPalette
  bind:open
  {commands}
  {initialQuery}
  fallbacks={(q) => [{ id: "search", label: \`Search for "\${q}"\`, section: "Search", combo: "enter" }]}
  recentIds={recent}
  onrun={run}
/>`}
>
  <div class="row">
    <button class="open-btn kit-control-states" type="button" onclick={() => openPalette()}>
      Open palette <KbdBadge keys={formatShortcutKeys("mod+k")} />
    </button>
    <button class="open-btn kit-control-states" type="button" onclick={() => openPalette("theme")}>
      Search theme
    </button>
    <Checkbox bind:checked={fallbackCommands} label="Search action" />
    <span class="readout">
      page shortcut <code>g</code> fired: <code>{pageShortcutFires}</code>
      (suspended while the palette is open)
    </span>
  </div>
  <CommandPalette
    bind:open
    {commands}
    {initialQuery}
    fallbacks={
      fallbackCommands
        ? (q) => [
            {
              id: "search",
              label: `Search for "${q}"`,
              icon: Search,
              section: "Search",
              combo: "enter",
            },
          ]
        : undefined
    }
    recentIds={recent}
    onrun={run}
  />
</DemoSection>

{#snippet composer()}
  <div class="composer">
    <!-- svelte-ignore a11y_autofocus -->
    <textarea aria-label="Note about {noteFor}" rows="4" autofocus bind:value={note}></textarea>
    <Button label="Save" tone="info" disabled={!note.trim()} onclick={saveNote} />
  </div>
{/snippet}

<DemoSection
  title="People results and row actions"
  description="Rows the app ranked itself come before commands, with a second line and an avatar. Type a name, then press → at the end of the text (or the row's » button) to list what you can do with that person; N or T runs it. The toolbar button adds a filter pill, Log note replaces the list with a view, and holding Shift peeks at the highlighted row."
  code={`<CommandPalette
  bind:open
  bind:query
  {commands}
  results={matches.map((person) => ({
    id: person.id,
    label: person.name,
    description: person.note,
    avatar: { name: person.name },
    actions: [{ id: \`\${person.id}:note\`, label: "Log note", combo: "n" }],
  }))}
  {loading}
  tokens={company ? [company] : []}
  ontokenremove={() => (company = undefined)}
  view={noteFor ? composer : undefined}
  onviewclose={() => (noteFor = undefined)}
  onrun={run}
>
  {#snippet toolbar()}<Button label="Only Example Labs" onclick={filter} />{/snippet}
  {#snippet peek(row)}{row.description}{/snippet}
</CommandPalette>`}
>
  <button class="open-btn kit-control-states" type="button" onclick={() => (peopleOpen = true)}>
    Find people
  </button>
  <CommandPalette
    bind:open={
      () => peopleOpen,
      (next) => {
        peopleOpen = next;
        if (!next) noteFor = undefined;
      }
    }
    bind:query={peopleQuery}
    commands={[{ id: "goto-people", label: "Go to People", section: "Navigate" }]}
    results={matches}
    placeholder="Search people…"
    tokens={peopleTokens}
    ontokenremove={(id) => (peopleTokens = peopleTokens.filter((token) => token.id !== id))}
    view={noteFor ? composer : undefined}
    onviewclose={() => (noteFor = undefined)}
    onrun={runPerson}
  >
    {#snippet toolbar()}
      <Button label="Only Example Labs" size="sm" onclick={() => (peopleTokens = [company])} />
    {/snippet}
    {#snippet peek(row)}
      {#if row.avatar}
        <strong>{row.label}</strong>
        <div>{row.description}</div>
      {/if}
    {/snippet}
  </CommandPalette>
</DemoSection>

<style>
  .row {
    display: flex;
    align-items: center;
    gap: var(--space-6);
    flex-wrap: wrap;
  }

  .open-btn {
    display: inline-flex;
    align-items: center;
    gap: var(--space-3);
    height: 28px;
    padding: 0 var(--space-4);
    border: var(--border-width) solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font-family: inherit;
    font-size: var(--font-size-sm);
    cursor: pointer;
  }

  .open-btn:hover {
    background: var(--bg-surface-hover);
  }

  .composer {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: var(--space-3);
  }

  .composer textarea {
    box-sizing: border-box;
    width: 100%;
    padding: var(--space-3);
    border: var(--border-width) solid var(--border-default);
    border-radius: var(--radius-md);
    background: var(--bg-surface);
    color: var(--text-primary);
    font: inherit;
  }

  .readout {
    font-size: var(--font-size-sm);
    color: var(--text-muted);
  }
</style>
