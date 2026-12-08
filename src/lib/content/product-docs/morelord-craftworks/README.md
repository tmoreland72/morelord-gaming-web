---
title: Morelord Craftworks Documentation
slug: morelord-craftworks
product: morelord-craftworks
version: 0.6.0
---

# Morelord Craftworks Documentation

Requires **Morelord Core 0.10.0 or later** for the shared Token Controls tools, shared material-source cards, action pills, image links, and coin conversion. Update Core before Craftworks. Core 0.9.1 does not include the currency API this version calls.

## Overview

Morelord Craftworks brings harvesting, gathering, encounter loot, treasure hoards, materials, recipes, and crafting workflows into Foundry Virtual Tabletop. Players can browse a campaign's material and recipe catalogs, plan projects, and take part in GM-started acquisition sessions. Game Masters can configure content packs, tune acquisition rules, generate treasure, and create potions, spell scrolls, and spellbooks.

Craftworks keeps materials as normal D&D Items. They can live in a character's inventory or in a shared Group actor, allowing a party to gather resources together while a specific character supplies the tools, proficiency, and checks for a crafting project.

Standard material and SRD 5.2 content works without a Morelord Gaming account. Other content packs and completed crafting workflows may require the corresponding Morelord Gaming entitlement and installed source content.

Craftworks can also support exceptional add-on content packs that go beyond the standard rules. **Monsters of Drakkenheim** is the featured example: when the required content and access are available, Craftworks can use creature-specific Harvestable Components, Drakkenheim material families, recipes, and special harvesting instructions while keeping the core Craftworks workflows familiar.

![Morelord Craftworks dashboard](/docs-assets/morelord-craftworks/assets/craftworks-dashboard.png)

## See Craftworks in action

<p class="docs-video-intro">
	Take a guided tour of harvesting, materials, recipes, and crafting workflows.
</p>

<div class="docs-video">
	<iframe
		src="https://www.youtube-nocookie.com/embed/qmcmKaunt40"
		title="Morelord Craftworks demo"
		loading="lazy"
		allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
		allowfullscreen
	></iframe>
</div>

<p class="docs-video-intro">
	Additional Game Master demo.
</p>

<div class="docs-video">
	<iframe
		src="https://www.youtube-nocookie.com/embed/XFebMhTQEA8"
		title="Morelord Craftworks additional demo"
		loading="lazy"
		allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
		allowfullscreen
	></iframe>
</div>

## Choose a manual

- [Game Master Manual](/docs/morelord-craftworks/gm) — installation, world configuration, content synchronization, Harvest, Gather, Loot, Hoard, generators, [shared locations](/docs/morelord-craftworks/gm#shared-locations), exceptional content packs, and troubleshooting.
- [Player Manual](/docs/morelord-craftworks/player) — browsing materials and recipes, planning and completing crafting projects, Harvest, Gather, shared party storage, and optional Drakkenheim content.

These manuals describe Morelord Craftworks 0.5.8 for Foundry Virtual Tabletop v14 and D&D. The in-Foundry **Documentation** button on the Craftworks dashboard opens the current product guide through Morelord Core.

Page sections use Morelord Core bordered, shaded surfaces with shared padding, section headings, and spacing, matching Downtime. Older screenshots illustrate the workflows but may show the previous panel styling or omit the new add/remove controls. Refer to the manual text for current controls.

Version 0.4.16 adds a Harvest walkthrough showing one creature at a time beside a personal claim ledger. Non-Drakkenheim creatures use individual checks, while Drakkenheim and GM-skipped checks open directly to claims. Next advances; Skip Remaining and Done notify the GM of character completion. Requires Morelord Core 0.4.0 or later.

### Harvest skill check options

In the GM Harvest preflight, **Skill Checks** offers two mutually exclusive checkboxes, both unchecked by default:

- **Skip Skill Checks**: characters choose components without rolling. No natural-20 bonus is granted.
- **One Check for All Creatures**: each character rolls once for the session. The check happens before creature navigation and uses the lowest Harvest DC among the selected creatures. Success unlocks components across all creatures; failure shows **Failed to recover any components** with only **Done** available; the optional natural-20 bonus still applies. The recorded roll survives retries and reopened windows.
- Leave both unchecked to require a separate check for each non-Drakkenheim creature. Selecting either option clears the other.

Drakkenheim creatures require no separate creature check; the single session check covers all creatures when **One Check for All Creatures** is selected. Characters still use Next, Skip Remaining, and Done to navigate and finish; claims are awarded only when the GM selects Finalize Harvest. Offline characters can be handled through Roll as GM. These choices apply to the Harvest being started and do not change an active session.

### Delerium Search skill choices

Delerium Search opens a character-specific window using the same layout as Gather: character portrait, a Search Check panel with **Arcana**, **Investigation**, and **Survival** skill buttons and signed bonuses, followed by **Decline** and **Close** footer actions. Select a skill to open the native D&D roll dialog, where advantage, disadvantage, and roll adjustments are configured. Cancelling leaves the search pending. **Decline** submits no roll. The GM summary offers **Reopen Search / Roll as GM** for pending characters; it reopens the connected player's window or opens it for the GM when that player is offline. The GM can use the same controls for offline characters, including players who disconnect while a request is pending. Each character resolves only once; search results and awards keep their existing visibility.

## Craft plan and Gathering features

Version 0.5.9 adds plan-wide material totals, Marketplace shortage wishes, needed-material reward preferences, and deferred Gathering summaries. See [Craft Plan and Acquisition](https://morelordgaming.com/docs/morelord-craftworks/craft-plan).


<div id="research"></div>

## Research

Available in version 0.6.0. Open **Recipes**, select a crafting character, and click **Research**. The character learns every eligible unknown recipe whose acquired ingredients are present in the required quantities in their personal inventory and the inventories of D&D Groups they belong to. Quantities can be split between those inventories. Unrelated Groups and other characters' personal inventories do not count.

Research has no roll, time allocation, or material consumption. Alternatives retain their OR/AND logic. The same stack cannot satisfy two requirements within a recipe. Each recipe is checked independently because Research spends nothing. Crafted intermediates are not automatically produced.

Required ingredients come from enabled loot, gathering, and harvesting content. Purchased-only supplies may be absent. **Glass Vial**, **Glass Flask**, and **Crystal Vial** are explicitly treated as purchased supplies even when incidental loot tables include them. A material with `acquisition.researchRequired: false` and `purchasable: true` is also a purchased supply. Other ingredients that are both purchasable and acquirable remain required. Unclassified ingredients remain required. Recipes containing only purchased supplies do not unlock from an empty inventory.

| Field or action | Values, default, and effect |
| --- | --- |
| **Discover Recipes Through Research** | GM-only world checkbox under **Configure Craftworks → Recipes**, checked by default. Enables discovery requests and the **Research** button. Disabling it preserves learned recipes. Included in Core settings export/import. |
| **Research** | Requires a selected owned character, the enabled setting, and an active GM. Disabled without a character; hidden when the setting is off. Checks accessible recipes independently of the current browser filters. |
| **Recipes Learned** | Lists new discoveries. Click a recipe name to focus the browser on it. With no discoveries, a notification says **No new recipes discovered from these materials.** |

Knowledge belongs to the selected character, survives reloads, and does not reveal recipes globally. Globally visible recipes and **Reveal Recipes from Preferred Tool Proficiency** retain their existing behavior. Crafting still requires all ingredients, including purchased supplies, and its normal tool, facility, time, and access requirements. Discovery respects Configure Sources and enabled/accessible Content Packs. Unavailable Drakkenheim harvest-source information must be resolved before that research can be verified.

For example, a character with one required reagent and a member Party with the second can discover a recipe requiring two reagents and a glass vial. They still need the vial before crafting.

Core's **Party Overview** shows newly recorded discoveries, ongoing crafts, and combined crafting shortages. `await MorelordCraftworks.researchMaterials(actorUuid)` uses the same GM-authoritative workflow as the button and returns new `{id, name}` discoveries. Clients do not supply recipe IDs as evidence of eligibility. Downtime's **Research Drakkenheim Recipes** remains a separate activity with its existing global discovery behavior.


### Research chat card

Each successful **Research** action posts one **Recipes Learned** chat card naming every newly learned recipe. The card is whispered to the character's owners and GMs. Click a recipe name to open it in **Recipes** for that character; normal ownership, Content Pack, and Configure Sources restrictions still apply. The count notification remains. Research with no new discoveries creates no card, and earlier discoveries are not retroactively posted. Cards remain in chat until deleted.
