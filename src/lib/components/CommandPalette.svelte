<script module lang="ts">
  import type {
    PaletteAvatar,
    PaletteCommand,
    PaletteHint,
    PaletteLeaf,
    PaletteToken,
  } from "./command-palette.js";

  export type { PaletteAvatar, PaletteCommand, PaletteHint, PaletteLeaf, PaletteToken };
</script>

<script lang="ts">
  import ChevronsRightIcon from "@lucide/svelte/icons/chevrons-right";
  import XIcon from "@lucide/svelte/icons/x";
  import { endKeyPress } from "../utils/held-key.js";
  import { foldText, matchesWords } from "../utils/text-match.js";
  import { tick, untrack, type Snippet } from "svelte";
  import { highlightSegments } from "../utils/highlight.js";
  import { isComposingKey } from "../utils/ime.js";
  import { trapFocus } from "../utils/focus-trap.js";
  import { backdropCloses, topLayerOver } from "../utils/overlay.js";
  import { overlayScrollbars } from "../utils/overlay-scrollbars.js";
  import { scrollFade } from "../utils/scroll-fade.js";
  import { appShortcuts } from "../utils/shortcuts.js";
  import { formatShortcutKeys, parseShortcut, shortcutMatches } from "../utils/shortcuts.js";
  import { RowBatches } from "./row-batches.svelte.js";
  import { ROW_BATCH, watchListEnd } from "./virtual.js";
  import Avatar from "./Avatar.svelte";
  import Chip from "./Chip.svelte";
  import IconButton from "./IconButton.svelte";
  import KbdBadge from "./KbdBadge.svelte";
  import SearchInput from "./SearchInput.svelte";

  interface Props {
    /** Whether the palette is showing (bindable). */
    open?: boolean;
    commands: PaletteCommand[];
    /** Run a leaf command (the palette closes first, unless it has `keepOpen`). */
    onrun: (command: PaletteCommand, query: string) => void;
    /** Search text used on each open. */
    initialQuery?: string;
    /** The live search text (bindable). An actions list filters on its own text,
     * so this stays as it was while actions are listed. */
    query?: string;
    /** Rows the app has already ranked. They come before Recent and commands
     * whatever the query, unfiltered and in this order. */
    results?: PaletteCommand[];
    /** The app is still searching. */
    loading?: boolean;
    /** Shown instead of `emptyLabel` while loading. */
    searchingLabel?: string;
    /** Footer word after →. */
    actionsLabel?: string;
    /** Accessible name of a row's actions button. */
    actionsButtonLabel?: (label: string) => string;
    /** Filters shown as pills before the search text. */
    tokens?: PaletteToken[];
    /** Takes a pill off. Without it the pills cannot be removed. */
    ontokenremove?: (id: string) => void;
    /** Accessible name of a pill's remove button. */
    removeTokenLabel?: (label: string) => string;
    /** Rendered between the search field and the list. */
    toolbar?: Snippet;
    /** Replaces the list while set; the search field is read-only. */
    view?: Snippet;
    /** Called by Escape while `view` is set. Without it Escape goes on to the
     * next layer. */
    onviewclose?: () => void;
    /** Replaces the default footer hints. Called with the highlighted row, your
     * own object (in an actions list, the action), or with none. */
    hints?: (row?: PaletteCommand) => PaletteHint[];
    /** Shown beside the palette while Shift is held, for the highlighted row. */
    peek?: Snippet<[PaletteCommand]>;
    /** Asked before Escape clears typed text; return false to keep it. */
    onbeforeclear?: (query: string) => boolean;
    /** Extra commands following all matches for a non-empty query. */
    fallbacks?: (query: string) => PaletteLeaf[];
    /** Ids shown under `recentLabel` while the query is empty. */
    recentIds?: string[];
    placeholder?: string;
    emptyLabel?: string;
    recentLabel?: string;
    navigateLabel?: string;
    runLabel?: string;
    closeLabel?: string;
    ariaLabel?: string;
    class?: string;
  }

  let {
    open = $bindable(false),
    commands,
    onrun,
    initialQuery = "",
    query = $bindable(""),
    results = [],
    loading = false,
    searchingLabel = "Searching…",
    actionsLabel = "actions",
    actionsButtonLabel = (label) => `Actions for ${label}`,
    tokens = [],
    ontokenremove,
    removeTokenLabel = (label) => `Remove ${label}`,
    toolbar,
    view,
    onviewclose,
    hints,
    peek,
    onbeforeclear,
    fallbacks,
    recentIds = [],
    placeholder = "Type a command…",
    emptyLabel = "No matching commands",
    recentLabel = "Recent",
    navigateLabel = "navigate",
    runLabel = "run",
    closeLabel = "close",
    ariaLabel = "Command palette",
    class: className = "",
  }: Props = $props();

  const PEEK_DELAY_MS = 200;

  const uid = $props.id();
  let parentId = $state<string>();
  let inputEl = $state<HTMLInputElement>();
  let listEl = $state<HTMLDivElement>();
  let searchEl = $state<HTMLDivElement>();
  const { tree, allCommands, recent, originals } = $derived.by(() => {
    const originals = new WeakMap<PaletteCommand, PaletteCommand>();
    const tree = commands.map((c) => {
      if (!c.children) return c;
      const copy = {
        ...c,
        disabled: c.disabled || c.children.length === 0,
        children: c.children.map((child) => {
          const copy = {
            ...child,
            section: child.section ?? c.section,
            disabled: c.disabled || child.disabled,
          };
          originals.set(copy, child);
          return copy;
        }),
      };
      originals.set(copy, c);
      return copy;
    });
    const allCommands = tree.flatMap((c) => [c, ...(c.children ?? [])]);
    const recent = [...new Set(recentIds)]
      .map((id) => allCommands.find((c) => c.id === id))
      .filter((c): c is PaletteCommand => c !== undefined)
      .map((c) => {
        const copy = { ...c, section: recentLabel };
        originals.set(copy, originals.get(c) ?? c);
        return copy;
      });
    return { tree, allCommands, recent, originals };
  });
  // The row whose actions are listed. Raw, so that onrun receives the app's own
  // action objects.
  let opened = $state.raw<{ row: PaletteCommand; fromCommands: boolean }>();
  // An actions list filters on its own text, so the app's search stays as it was.
  let filter = $state("");
  const text = $derived(opened ? filter : query);
  // Follow the row through updates. A command that is removed lists nothing. A
  // result or fallback that a search drops stays as it was last seen.
  const actionsRow = $derived.by((): PaletteCommand | undefined => {
    if (!opened) return undefined;
    const { row, fromCommands } = opened;
    const typed = query.trim();
    const rows = fromCommands
      ? allCommands
      : [...results, ...((typed && fallbacks?.(typed)) || [])];
    const found = rows.find((c) => c.id === row.id);
    // A cache that nothing reacts to, so it can be written here.
    if (found) opened.row = found;
    else if (fromCommands) return { ...row, disabled: true };
    return opened.row;
  });
  // The list inside a row: its actions, or a command's children.
  const parent = $derived.by((): { label: string; children: PaletteCommand[] } | undefined => {
    if (actionsRow) {
      const { label, disabled, actions } = actionsRow;
      return { label, children: (!disabled && actions) || [] };
    }
    const command = tree.find((c) => c.id === parentId);
    return command?.children && { label: command.label, children: command.children };
  });
  const parentLabels = $derived(
    new Map(tree.flatMap((c) => (c.children ?? []).map((child) => [child.id, c.label]))),
  );

  interface Group {
    key: string;
    section: string | undefined;
    commands: PaletteCommand[];
  }

  const viewing = $derived(view !== undefined);
  // Changed filters start the list over, as typing does. A filter that is
  // replaced can keep its id, so the label counts too.
  const tokenKey = $derived(JSON.stringify(tokens.map(({ id, label }) => [id, label])));
  const hostRows = $derived.by(() => {
    if (parent) return [];
    const ids = new Set<string>();
    return results.filter((c) => {
      if (ids.has(c.id)) return false;
      ids.add(c.id);
      return true;
    });
  });
  const hostIds = $derived(new Set(hostRows.map((c) => c.id)));

  // Rank: label prefix > label substring > keyword substring > separate words.
  const ranked = $derived.by(() => {
    const q = foldText(text.trim());
    if (!q) {
      if (parent) return [parent.children];
      const rest = tree.filter((c) => !recentIds.includes(c.id));
      return [[...recent, ...rest].filter((c) => !hostIds.has(c.id))];
    }
    const matches = matchesWords(text);
    const prefix: PaletteCommand[] = [];
    const substring: PaletteCommand[] = [];
    const keyword: PaletteCommand[] = [];
    const words: PaletteCommand[] = [];
    for (const c of parent ? parent.children : allCommands) {
      if (hostIds.has(c.id)) continue;
      const label = foldText(c.label);
      if (label.startsWith(q)) prefix.push(c);
      else if (label.includes(q)) substring.push(c);
      else if (c.keywords && foldText(c.keywords).includes(q)) keyword.push(c);
      else if (matches([c.label, c.keywords])) words.push(c);
    }
    return [[...prefix, ...substring, ...keyword], words];
  });

  const matchedIds = $derived(new Set(ranked.flat().map((c) => c.id)));
  const extra = $derived.by(() => {
    if (parent || !query.trim() || !fallbacks) return [];
    const listedIds = new Set([...hostIds, ...matchedIds]);
    return fallbacks(query.trim()).filter((c) => {
      if (listedIds.has(c.id)) return false;
      listedIds.add(c.id);
      return true;
    });
  });

  // Keep sections from pulling separate words or fallbacks ahead of phrase matches.
  const groups = $derived.by(() => {
    const out: Group[] = [];
    for (const [tier, rows] of [hostRows, ...ranked, extra].entries()) {
      const hosted = rows === hostRows;
      const bySection = new Map<string | undefined, Group>();
      for (const c of rows) {
        // The app's rows keep its order, so a section that comes back starts anew.
        if (hosted && !bySection.has(c.section)) bySection.clear();
        let group = bySection.get(c.section);
        if (!group) {
          // The group before can have a blank heading, so ask its row.
          const above = out.at(-1)?.commands[0]?.section;
          const section = rows !== extra && above === c.section ? "" : c.section;
          const key = JSON.stringify([tier, c.section, hosted && out.length]);
          group = { key, section, commands: [] };
          bySection.set(c.section, group);
          out.push(group);
        }
        group.commands.push(c);
      }
    }
    return out;
  });

  // Visual order — highlight/keyboard navigation indexes into this.
  const flat = $derived(groups.flatMap((g) => g.commands));

  // Rendered options need their flat index; indexOf per option would be
  // quadratic in the result count on every keystroke.
  const flatIndex = $derived(new Map(flat.map((c, i) => [c, i])));

  const comboKeys = $derived(
    new Map(flat.filter((c) => c.combo).map((c) => [c.id, formatShortcutKeys(c.combo!)])),
  );

  const firstEnabled = (): number => flat.findIndex((c) => !c.disabled);

  // Reset search state on every open; push a shortcut scope so page-level
  // shortcuts are suspended while the palette is up.
  $effect(() => {
    if (!open) return;
    endKeyPress();
    query = untrack(() => initialQuery);
    const pop = appShortcuts.pushScope(`kit-command-palette-${uid}`);
    return () => {
      parentId = undefined;
      opened = undefined;
      stopPeek();
      pop();
    };
  });

  // The command the user moved to, by id, so that commands that change while
  // the palette is open cannot slide another one under the highlight. Opening,
  // typing, and entering or leaving a child list start over.
  let markedId = $derived.by((): string | undefined => {
    void [open, text, parentId, opened, tokenKey];
    return undefined;
  });
  // Without one, skip disabled leading results so Enter has a runnable target.
  // −1 when there is none, or when the command the user moved to is gone or disabled.
  const highlighted = $derived(
    markedId === undefined
      ? firstEnabled()
      : flat.findIndex((c) => c.id === markedId && !c.disabled),
  );

  // A long list renders its first commands, and more as they are scrolled or
  // moved to. Each opening, query, and child list starts over.
  const batches = new RowBatches(
    () => [open, text, parentId, opened, tokenKey],
    () => highlighted,
  );
  const renderedGroups = $derived.by(() => {
    if (flat.length <= batches.drawn) return groups;
    const out: Group[] = [];
    let left = batches.drawn;
    for (const group of groups) {
      if (left <= 0) break;
      out.push({ ...group, commands: group.commands.slice(0, left) });
      left -= group.commands.length;
    }
    return out;
  });
  // Assistive tech counts the options in the page unless told otherwise.
  const numbered = $derived(flat.length > ROW_BATCH);

  // New results start at the top, where the highlight goes.
  $effect(() => {
    void [text, tokenKey];
    if (listEl) listEl.scrollTop = 0;
  });

  // Many pills scroll in the search area, and the field comes after them.
  $effect(() => {
    void tokenKey;
    if (searchEl) searchEl.scrollTop = searchEl.scrollHeight;
  });

  $effect(() => {
    if (parentId !== undefined && !parent) setParent(undefined);
  });

  async function revealHighlight(): Promise<void> {
    // The option may not be rendered yet.
    await tick();
    document.getElementById(`${uid}-option-${highlighted}`)?.scrollIntoView({ block: "nearest" });
  }

  // Start a list over with `id` highlighted.
  function enterList(id?: string): void {
    markedId = id;
    if (listEl) listEl.scrollTop = 0;
    inputEl?.focus();
    void revealHighlight();
  }

  function setParent(id: string | undefined): void {
    parentId = id;
    query = "";
    enterList();
  }

  function openActions(row: PaletteCommand): void {
    const fromCommands = !hostRows.includes(row) && !extra.includes(row);
    opened = { row, fromCommands };
    filter = "";
    enterList();
  }

  function leaveList(): void {
    if (!opened) {
      setParent(undefined);
      return;
    }
    const { row } = opened;
    opened = undefined;
    enterList(row.id);
  }

  // Svelte leaves an autofocus in new content alone while the search field has
  // the focus. The view's controls leave with it, so the field takes it back.
  function focusView(node: HTMLDivElement): () => void {
    node.querySelector<HTMLElement>("[autofocus]:not(:disabled)")?.focus();
    return () => {
      if (!open) return;
      inputEl?.focus();
      void revealHighlight();
    };
  }

  // A view hides the rows, and with them the highlight.
  const highlightedRow = $derived(viewing ? undefined : flat[highlighted]);
  // The app's own object, where the list holds a copy.
  const original = (row: PaletteCommand): PaletteCommand => originals.get(row) ?? row;

  let peeking = $state(false);
  let peekTimer: ReturnType<typeof setTimeout> | undefined;
  const peeked = $derived(peek && peeking ? highlightedRow : undefined);

  function stopPeek(): void {
    clearTimeout(peekTimer);
    peeking = false;
  }

  // What the search field writes to.
  function setText(value: string): void {
    if (opened) filter = value;
    else query = value;
  }

  function removeToken(id: string): void {
    ontokenremove?.(id);
    // The pill's button leaves with the pill.
    inputEl?.focus();
  }

  function close(): void {
    open = false;
  }

  function run(command: PaletteCommand): void {
    if (command.disabled) return;
    endKeyPress();
    if (!parent && command.children && tree.some((c) => c.id === command.id && c.children)) {
      setParent(command.id);
      return;
    }
    const typed = query.trim();
    const ran = original(command);
    if (!command.keepOpen) close();
    // Before onrun, so that a search text or view it sets applies to the rows.
    // No row is marked, as onrun may put up others.
    else if (opened) {
      opened = undefined;
      enterList();
    }
    onrun(ran, typed);
  }

  async function move(delta: number): Promise<void> {
    if (flat.length === 0 || firstEnabled() === -1) return;
    let next = highlighted >= 0 ? highlighted : delta > 0 ? -1 : flat.length;
    for (let i = 0; i < flat.length; i += 1) {
      next = (next + delta + flat.length) % flat.length;
      if (!flat[next]?.disabled) break;
    }
    markedId = flat[next]!.id;
    await revealHighlight();
  }

  // Sees every key before a control can stop it.
  function handleKeydownCapture(event: KeyboardEvent): void {
    // Any other key ends the peek, so that Shift with an arrow selects text.
    if (event.key !== "Shift" || isComposingKey(event)) stopPeek();
    else if (
      peek &&
      event.target === inputEl &&
      !(event.repeat || event.ctrlKey || event.metaKey || event.altKey)
    ) {
      clearTimeout(peekTimer);
      peekTimer = setTimeout(() => (peeking = true), PEEK_DELAY_MS);
    }
    // Ahead of SearchInput clearing its own text, so that every Escape asks.
    if (event.key === "Escape" && event.target === inputEl && !isComposingKey(event)) {
      stepBack(event);
    }
  }

  // Escape steps back one layer.
  function stepBack(event: KeyboardEvent): void {
    event.stopPropagation();
    // A control in the view or toolbar used the key, such as a list closing its
    // suggestions.
    if (event.defaultPrevented) return;
    // Also keeps the browser from emptying the search field by itself.
    event.preventDefault();
    if (event.repeat) return;
    // A dropdown open inside the palette is the layer on top.
    const dropdown = paletteEl && topLayerOver(paletteEl);
    if (dropdown) dropdown.onEscape();
    else if (viewing && onviewclose) onviewclose();
    else if (parent && !text) leaveList();
    else if (text) {
      if (onbeforeclear?.(text) !== false) setText("");
      inputEl?.focus();
    } else if (tokens.length && ontokenremove) {
      for (const { id } of [...tokens].reverse()) removeToken(id);
    } else close();
  }

  function handleKeydown(event: KeyboardEvent): void {
    // Keys an input method composes with in the search field are its own.
    // Escape still stops here so it cannot reach the page behind.
    if (isComposingKey(event)) {
      if (event.key === "Escape") event.stopPropagation();
      return;
    }
    if (event.key === "Escape") {
      stepBack(event);
      return;
    }
    // A view hides the rows, a dropdown or popover open in the palette covers
    // them, and keys in the toolbar belong to its controls.
    if (
      viewing ||
      (paletteEl && topLayerOver(paletteEl)) ||
      (event.target as Element).closest(".kit-command-palette__toolbar")
    ) {
      return;
    }
    const modified = event.metaKey || event.ctrlKey || event.altKey || event.shiftKey;
    if (event.key === "ArrowRight" && !modified && !event.repeat && caretAtEnd(event.target)) {
      const row = flat[highlighted];
      if (!opened && row?.actions?.length && !row.disabled) {
        event.preventDefault();
        openActions(row);
      }
    } else if (event.key === "ArrowLeft" && !modified && opened && !text) {
      event.preventDefault();
      leaveList();
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      void move(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      void move(-1);
    } else if (event.key === "Enter" && !(event.target instanceof HTMLButtonElement)) {
      event.preventDefault();
      const command = flat[highlighted];
      // A held Enter that removed a pill or closed a view lands here next.
      if (command && !event.repeat) run(command);
    } else if (event.key === "Backspace" && !text && parent) {
      event.preventDefault();
      // A held Backspace that emptied an action filter stays in the actions.
      if (!opened || !event.repeat) leaveList();
    } else if (event.key === "Backspace" && !text && tokens.length) {
      event.preventDefault();
      // A held Backspace that emptied the field leaves the filters alone.
      if (!event.repeat) removeToken(tokens.at(-1)!.id);
    } else if (opened && parent) {
      runLetter(event, flat);
    }
  }

  function caretAtEnd(target: EventTarget | null): boolean {
    const end = inputEl?.value.length;
    return target === inputEl && inputEl?.selectionStart === end && inputEl?.selectionEnd === end;
  }

  // While actions are listed, an action's letter runs it instead of being typed.
  function runLetter(event: KeyboardEvent, actions: PaletteLeaf[]): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    // Shift is left out, so that a capital runs the action too.
    const press = {
      key: event.key,
      code: event.code,
      metaKey: false,
      ctrlKey: false,
      altKey: false,
      shiftKey: false,
    };
    const action = actions.find(
      (a) => a.combo?.length === 1 && shortcutMatches(parseShortcut(a.combo), press, false),
    );
    if (!action) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run(action);
  }

  function untabbable(node: HTMLButtonElement): void {
    node.tabIndex = -1;
  }

  // The parts whose presses are their own: the view, and any field, such as one
  // in the toolbar or in a popover opened from it.
  const OWN_PRESSES = ".kit-command-palette__view, input, textarea, select, [contenteditable]";

  // A press beside the search field, such as on a heading, a button or the
  // footer, leaves the cursor in the field.
  function keepFocus(event: MouseEvent): void {
    if (!(event.target as Element).closest(OWN_PRESSES)) event.preventDefault();
  }

  let paletteEl = $state<HTMLDivElement>();
</script>

{#snippet option(command: PaletteCommand, index: number)}
  <!-- aria-disabled (not disabled) keeps disabled commands
       perceivable to screen readers; run() guards activation. -->
  <button
    type="button"
    class="kit-command-palette__option kit-control-states"
    class:highlighted={index === highlighted}
    id="{uid}-option-{index}"
    role="option"
    aria-selected={index === highlighted}
    aria-posinset={numbered ? index + 1 : undefined}
    aria-setsize={numbered ? flat.length : undefined}
    aria-disabled={command.disabled ? "true" : undefined}
    tabindex="-1"
    onpointerdown={(event) => event.preventDefault()}
    onpointermove={() => {
      if (!command.disabled) markedId = command.id;
    }}
    onclick={(event) => {
      // The later clicks of a double-click can land on a row that just appeared.
      if (event.detail < 2) run(command);
    }}
  >
    {#if command.avatar}
      <Avatar
        name={command.avatar.name}
        colorKey={command.avatar.colorKey}
        src={command.avatar.src}
        size={32}
        decorative
      />
    {:else}
      <span class="kit-command-palette__icon" aria-hidden="true">
        {#if command.icon}
          <command.icon size={16} />
        {/if}
      </span>
    {/if}
    <span class="kit-command-palette__text">
      <span class="kit-command-palette__label">
        {#if !parent && matchedIds.has(command.id) && parentLabels.has(command.id)}
          {parentLabels.get(command.id)} ›
        {/if}
        {#each
          highlightSegments(
            command.label,
            matchedIds.has(command.id) || hostIds.has(command.id) ? text.trim() : "",
          ) as segment, si (si)
        }
          {#if segment.match}<mark>{segment.text}</mark>{:else}{segment.text}{/if}
        {/each}
      </span>
      {#if command.description}
        <span class="kit-command-palette__description">{command.description}</span>
      {/if}
    </span>
    {#if command.combo}
      <KbdBadge keys={comboKeys.get(command.id) ?? []} />
    {/if}
  </button>
{/snippet}

<svelte:window onblur={stopPeek} />

{#if open}
  <div class="kit-command-palette-overlay" role="presentation" {@attach backdropCloses(close)}>
    <div
      bind:this={paletteEl}
      class={[
        "kit-command-palette",
        "kit-popover-card",
        peeked && "kit-command-palette--peeking",
        className,
      ]}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      tabindex="-1"
      onkeydowncapture={handleKeydownCapture}
      onkeydown={handleKeydown}
      onkeyup={(event) => {
        if (event.key === "Shift") stopPeek();
      }}
      onmousedown={keepFocus}
      {@attach trapFocus}
    >
      <!-- Focus stays in the field; combobox wiring announces the
           highlighted option to assistive tech as arrows move it. -->
      <div
        bind:this={searchEl}
        class={[
          "kit-command-palette__search",
          tokens.length > 0 && "kit-command-palette__search--tokens",
        ]}
      >
        {#each tokens as token (token.id)}
          <Chip size="sm" tone="neutral" uppercase={false}>
            {token.label}
            {#snippet trailing()}
              {#if ontokenremove}
                <IconButton
                  ariaLabel={removeTokenLabel(token.label)}
                  size="sm"
                  class="kit-command-palette__token-remove"
                  onclick={() => removeToken(token.id)}
                >
                  <XIcon size={12} aria-hidden="true" />
                </IconButton>
              {/if}
            {/snippet}
          </Chip>
        {/each}
        {#if parent}
          <button
            type="button"
            class="kit-command-palette__parent"
            title={parent.label}
            tabindex="-1"
            onpointerdown={(event) => event.preventDefault()}
            onclick={leaveList}
          >
            {parent.label}
          </button>
        {/if}
        <SearchInput
          bind:inputEl
          bind:value={() => text, setText}
          placeholder={parent ? "" : placeholder}
          block
          readonly={viewing}
          autofocus
          {ariaLabel}
          role="combobox"
          ariaExpanded={!viewing}
          ariaControls={viewing ? undefined : `${uid}-listbox`}
          ariaAutocomplete="list"
          ariaActivedescendant={
            !viewing && highlighted >= 0 && highlighted < flat.length
              ? `${uid}-option-${highlighted}`
              : undefined
          }
        />
      </div>
      {#if toolbar}
        <div class="kit-command-palette__toolbar">{@render toolbar()}</div>
      {/if}
      {#if view}
        <div class="kit-command-palette__view" {@attach focusView}>{@render view()}</div>
      {:else}
        <div
          bind:this={listEl}
          class="kit-command-palette__list"
          role="listbox"
          id="{uid}-listbox"
          aria-label={parent?.label ?? ariaLabel}
          aria-busy={(loading && !opened) || undefined}
          {@attach scrollFade}
          {@attach overlayScrollbars({ axis: "both", host: paletteEl })}
        >
          {#if flat.length === 0}
            <div class="kit-command-palette__empty">
              {loading && !opened ? searchingLabel : emptyLabel}
            </div>
          {/if}
          {#each renderedGroups as group (group.key)}
            {#if group.section}
              <div class="kit-command-palette__section" role="presentation">
                {group.section}
              </div>
            {/if}
            {#each group.commands as command (command.id)}
              {@const index = flatIndex.get(command) ?? -1}
              {#if !opened && !command.disabled && command.actions?.length}
                <div class="kit-command-palette__row" role="presentation">
                  {@render option(command, index)}
                  <IconButton
                    ariaLabel={actionsButtonLabel(command.label)}
                    size="sm"
                    class="kit-command-palette__actions"
                    onclick={() => openActions(command)}
                    {@attach untabbable}
                  >
                    <ChevronsRightIcon size={14} aria-hidden="true" />
                  </IconButton>
                </div>
              {:else}
                {@render option(command, index)}
              {/if}
            {/each}
          {/each}
          {#if batches.drawn < flat.length}
            <!-- Keyed, so a batch that leaves the end in view asks again. -->
            {#key batches.drawn}
              <div
                role="presentation"
                {@attach (node) => watchListEnd(node, () => batches.grow())}
              ></div>
            {/key}
          {/if}
        </div>
      {/if}
      <div class="kit-command-palette__footer" aria-hidden="true">
        {#if hints}
          {#each hints(highlightedRow && original(highlightedRow)) as hint, i (i)}
            {#if i > 0}·{/if}
            <KbdBadge keys={hint.keys} />
            {hint.label}
          {/each}
        {:else}
          {#if !viewing}
            <KbdBadge keys={["↑", "↓"]} />
            {navigateLabel} ·
            {#if !opened && flat[highlighted]?.actions?.length}
              <KbdBadge keys={["→"]} />
              {actionsLabel} ·
            {/if}
            <KbdBadge keys={["↵"]} />
            {runLabel} ·
          {/if}
          <KbdBadge keys={["esc"]} />
          {closeLabel}
        {/if}
      </div>
      {#if peek && peeked}
        <!-- No space inside, so that a snippet with nothing to show leaves the card empty. -->
        <div class="kit-command-palette__peek kit-popover-card">
          {@render peek(original(peeked))}
        </div>
      {/if}
    </div>
  </div>
{/if}

<style>
  .kit-command-palette-overlay {
    position: fixed;
    inset: 0;
    z-index: var(--z-overlay);
    background: var(--overlay-bg);
    -webkit-backdrop-filter: var(--overlay-filter, none);
    backdrop-filter: var(--overlay-filter, none);
    display: flex;
    justify-content: center;
    align-items: flex-start;
    padding-top: 12vh;
  }

  .kit-command-palette {
    position: relative;
    display: flex;
    flex-direction: column;
    width: min(560px, calc(100vw - 32px));
    max-height: min(420px, 70vh);
    overflow: hidden;
  }

  .kit-command-palette__search {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
    height: 48px;
    padding: 0 var(--space-3);
    border-bottom: 1px solid var(--border-muted);
  }

  .kit-command-palette--peeking {
    overflow: visible;
  }

  .kit-command-palette__search--tokens {
    flex-wrap: wrap;
    height: auto;
    min-height: 48px;
    padding-block: var(--space-2);
    /* Many pills scroll here, and leave the rows some room. */
    max-height: min(12rem, 30vh);
    overflow-y: auto;
  }

  /* A long pill is cut short rather than push its remove button out. */
  .kit-command-palette__search :global(.kit-chip) {
    min-width: 0;
  }

  .kit-command-palette__search :global(.kit-command-palette__token-remove) {
    width: 16px;
    height: 16px;
    /* The button insets its ×: take that back from the pill's right end, so
     * that both ends leave the same room. */
    margin-right: -4px;
  }

  .kit-command-palette__parent {
    flex: 0 1 auto;
    max-width: 40%;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    padding: var(--space-1) var(--space-2);
    border: 0;
    border-radius: var(--radius-sm);
    background: var(--bg-surface-hover);
    color: var(--text-secondary);
    font-family: inherit;
    font-size: var(--font-size-sm);
    cursor: pointer;
  }

  .kit-command-palette__search :global(.kit-search-input) {
    flex: 1;
    min-width: 0;
  }

  .kit-command-palette__search :global(.kit-text-input),
  .kit-command-palette__search :global(.kit-text-input:focus-within) {
    height: 100%;
    border: 0;
    border-radius: 0;
    background: transparent;
    box-shadow: none;
    outline: none;
  }

  /* Beside pills the field takes what is left of their row, or a row of its own.
   * Both classes, to outrank the full height it has alone, focused or not. */
  .kit-command-palette__search--tokens :global(.kit-search-input.kit-text-input) {
    flex-basis: 10rem;
    height: var(--control-height);
  }

  .kit-command-palette__search :global(.kit-text-input__control:focus-visible) {
    outline: none;
  }

  .kit-command-palette__toolbar {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
    padding: var(--space-2) var(--space-3);
    border-bottom: 1px solid var(--border-muted);
  }

  .kit-command-palette__view {
    min-height: 0;
    overflow: auto;
    padding: var(--space-3);
  }

  .kit-command-palette__peek {
    position: absolute;
    top: 0;
    left: calc(100% + var(--space-3));
    /* The palette is 560px wide and centred. */
    width: min(280px, calc(50vw - 296px));
    max-height: 100%;
    overflow: auto;
    padding: var(--space-4);
    font-size: var(--font-size-sm);
  }

  .kit-command-palette__peek:empty {
    display: none;
  }

  .kit-command-palette__list {
    overflow-y: auto;
    padding: var(--space-2);
  }

  .kit-command-palette__section {
    padding: var(--space-3) var(--space-4) var(--space-1);
    font-size: var(--font-size-2xs);
    font-weight: var(--font-weight-semibold, 600);
    letter-spacing: var(--letter-spacing-label, 0.04em);
    text-transform: var(--label-transform, uppercase);
    color: var(--text-muted);
  }

  .kit-command-palette__section ~ .kit-command-palette__section {
    margin-top: var(--space-4);
  }

  .kit-command-palette__option {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    width: 100%;
    min-height: 36px;
    padding: var(--space-3) var(--space-4);
    border: 0;
    background: transparent;
    border-radius: var(--radius-sm);
    font-family: inherit;
    font-size: var(--font-size-md);
    color: var(--text-primary);
    text-align: left;
    cursor: pointer;
  }

  .kit-command-palette__option.highlighted {
    background: color-mix(in srgb, var(--accent-blue) 12%, transparent);
  }

  .kit-command-palette__option[aria-disabled="true"] {
    opacity: var(--opacity-disabled);
    cursor: default;
  }

  .kit-command-palette__row {
    --kit-palette-actions-size: var(--control-height-sm);
    position: relative;
  }

  .kit-command-palette__row .kit-command-palette__option {
    padding-right: calc(var(--kit-palette-actions-size) + var(--space-4));
  }

  .kit-command-palette__row :global(.kit-command-palette__actions) {
    position: absolute;
    top: 0;
    bottom: 0;
    right: var(--space-2);
    width: var(--kit-palette-actions-size);
    height: var(--kit-palette-actions-size);
    margin-block: auto;
  }

  .kit-command-palette__text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
  }

  .kit-command-palette__label,
  .kit-command-palette__description {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .kit-command-palette__description {
    color: var(--text-muted);
    font-size: var(--font-size-xs);
  }

  .kit-command-palette__icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: 0 0 16px;
    width: 16px;
    height: 16px;
  }

  /* Beside avatars the icon column is as wide as they are, so that labels share
   * a left edge. */
  .kit-command-palette__list:has(:global(.kit-avatar)) .kit-command-palette__icon {
    flex-basis: 32px;
    width: 32px;
  }

  .kit-command-palette__footer {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    flex-shrink: 0;
    height: 32px;
    padding: 0 var(--space-5);
    border-top: 1px solid var(--border-muted);
    color: var(--text-muted);
    font-size: var(--font-size-2xs);
  }

  .kit-command-palette__label mark {
    font-weight: var(--font-weight-semibold, 600);
    background: none;
    color: inherit;
  }

  .kit-command-palette__empty {
    padding: var(--space-5);
    font-size: var(--font-size-sm);
    color: var(--text-muted);
    text-align: center;
  }

  @media (max-width: 900px) {
    .kit-command-palette__peek {
      top: calc(100% + var(--space-3));
      right: 0;
      left: 0;
      width: auto;
      /* What the window has left under the palette. */
      max-height: calc(88vh - min(420px, 70vh) - var(--space-5));
    }
  }

  @media (pointer: coarse) {
    .kit-command-palette__search :global(.kit-command-palette__token-remove) {
      width: 24px;
      height: 24px;
      margin-right: -9px;
    }

    .kit-command-palette__row {
      --kit-palette-actions-size: 36px;
    }

    .kit-command-palette__footer {
      display: none;
    }
  }
</style>
