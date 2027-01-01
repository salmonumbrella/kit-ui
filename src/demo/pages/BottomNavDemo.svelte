<script lang="ts">
  import Activity from "@lucide/svelte/icons/activity";
  import MessageSquare from "@lucide/svelte/icons/message-square";
  import Settings from "@lucide/svelte/icons/settings";
  import Sparkles from "@lucide/svelte/icons/sparkles";
  import Users from "@lucide/svelte/icons/users";
  import { BottomNav, Button, Checkbox, TextInput, type BottomNavItem } from "../../lib/index.js";
  import DemoSection from "../DemoSection.svelte";

  const people: BottomNavItem = { id: "people", label: "People", icon: Users };
  const messages: BottomNavItem = { id: "messages", label: "Messages", icon: MessageSquare };
  const settings: BottomNavItem = { id: "settings", label: "Settings", icon: Settings };

  const primaryItems = [people, messages, settings];
  const fiveItems = [
    people,
    { id: "pulse", label: "Pulse", icon: Activity },
    { id: "ask", label: "Ask", icon: Sparkles },
    messages,
    settings,
  ];

  let primaryActive = $state("people");
  let fiveActive = $state("people");
  let selections = $state<Record<string, number>>({});
  let note = $state("");
  let pinned = $state(false);
  let saves = $state(0);
  // No count means nothing was tapped yet, though a tab starts out current.
  const lastSelected = $derived.by(() => {
    const item = primaryItems.find((item) => item.id === primaryActive);
    const count = selections[primaryActive];
    return item && count ? `${item.label} ${count}` : "none";
  });

  function selectPrimary(id: string): void {
    primaryActive = id;
    selections[id] = (selections[id] ?? 0) + 1;
  }
</script>

<DemoSection
  title="Bottom nav"
  description="The last row of a phone app's full-height column: equal tabs, an icon over a short label. A repeat tap on the current tab still reports. On a touch screen the bar steps aside while a field that opens the keyboard has focus."
  code={`<BottomNav
  ariaLabel="Primary"
  items={[
    { id: "people", label: "People", icon: Users },
    { id: "messages", label: "Messages", icon: MessageSquare },
  ]}
  {active}
  onselect={(id) => (active = id)}
/>`}
>
  <div class="phones">
    <div class="phone">
      <div class="phone__screen">
        <TextInput bind:value={note} ariaLabel="Note" placeholder="Write a note" block />
        <TextInput value="ACME-1024" ariaLabel="Account ID" readonly block />
        <Checkbox bind:checked={pinned} label="Pinned" />
        <p class="phone__status">
          Last selected:
          <span data-testid="bottom-nav-last-select">
            {lastSelected}
          </span>
          <br />
          Saves: <span data-testid="bottom-nav-saves">{saves}</span>
        </p>
        <Button class="phone__save" label="Save" tone="info" onclick={() => (saves += 1)} />
      </div>
      <BottomNav
        ariaLabel="Primary"
        items={primaryItems}
        active={primaryActive}
        onselect={selectPrimary}
      />
    </div>

    <div class="phone">
      <div class="phone__screen">
        <p class="phone__status">Five tabs on a 320 px phone.</p>
      </div>
      <BottomNav
        ariaLabel="Five items"
        items={fiveItems}
        active={fiveActive}
        onselect={(id) => (fiveActive = id)}
      />
    </div>
  </div>
</DemoSection>

<style>
  .phones {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-7);
    overflow-x: auto;
  }

  /* A 320px phone, whatever the gallery's width; the border sits outside it. */
  .phone {
    box-sizing: content-box;
    display: flex;
    flex: none;
    flex-direction: column;
    width: 320px;
    height: 420px;
    background: var(--bg-primary);
    border: var(--border-width) solid var(--border-default);
    border-radius: var(--radius-md);
    overflow: hidden;
  }

  .phone__screen {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-5);
    min-height: 0;
    padding: var(--space-5);
  }

  .phone__status {
    margin: 0;
    color: var(--text-secondary);
    font-size: var(--font-size-sm);
  }

  .phone__screen :global(.phone__save) {
    margin-top: auto;
  }
</style>
