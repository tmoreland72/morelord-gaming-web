---
title: Craft Plan and Acquisition
description: Plan materials and crafting time, find shortages, and finalize Gathering results.
slug: morelord-craftworks/craft-plan
product: morelord-craftworks
audience: all
version: 0.6.0
foundry: 14
order: 30
---

# Craft Plan and Acquisition

These features are available in version 0.5.9.

## Craft Plan

The **Craft** view includes a **Craft Plan** that starts collapsed and remembers your disclosure choice for the chosen **Crafter**. It covers every marked recipe and active project, including recipes hidden by the current search or filters. **Batches to craft** accepts a whole number from 1 to 999 and defaults to 1 for existing entries. It counts recipe batches, not output items; a recipe yielding 20 arrows with 3 batches plans 60 arrows. The current active batch is included. Each delivered batch reduces the remaining count once; delivering the last batch removes the recipe from the Craft queue. Materials and time include all remaining batches. The summary always combines the character inventory and Group inventories that character belongs to, even when a GM chooses a different **Ingredient Inventory** for an individual attempt. Unrelated Groups are excluded.

- **Required** is the total quantity assigned to the plan.
- **On hand** is the quantity currently in those character and party inventories. Stock is allocated once across competing recipes.
- **Set aside** is the quantity already committed to active projects. It is included in Required and is not requested again.
- **Missing** is the quantity still unavailable after allocating stock across the whole plan. Single-stack requirements still apply; split stacks may leave a shortage even when their combined quantity looks sufficient.

Expand a material to see the recipes and quantities needing it. **Ingredient Paths** shows the alternatives assumed by the estimate. Requirements prefer the option with the fewest missing units; a recipe uses the group with the fewest missing units. These assumptions update as stock changes. They do not reserve inventory or replace the material choice when starting a craft.

The heading shows recipes, remaining hours, and remaining successful checks. For example, a six-hour project with one successful two-hour check has four hours and two successful checks remaining. Failed checks do not reduce that estimate. Recipes without checks contribute time but no successful checks. Batches with unspecified crafting durations are identified separately from the known-hour estimate.

## Acquisition priorities

Purchasable material shortages automatically appear in that character's Marketplace **Wishlist**, labeled **Craft: N missing**. Entries update when the plan or character/party inventory changes. Generated entries clear when fulfilled or no longer required; manually saved wishes remain. Marketplace is optional.

Marketplace's existing random-restock preference gives eligible wishlist items 25% more selection weight, never guaranteed stock. Configure Sources, shop restrictions, rarity counts, and stock limits still apply.

**Harvesting** keeps its existing needed-material highlighting. **Gathering** gives eligible materials missing from the gathering character's plan twice their usual weight, after the existing rarity adjustment. **Encounter Loot** and **Treasure Hoards** give eligible materials needed by eligible campaign characters twice their usual weight. This changes selection preference only: sources, terrain/profile eligibility, success chances, quantities, and reward tiers remain unchanged.

## Gathering results

Gathering checks and material awards are held until the GM chooses **Finalize Gathering**. The GM can finish with characters unresolved; those characters are reported as **Not rolled** and receive nothing.

Finalize delivers successful finds, aggregates identical materials per recipient, and posts one **Gathering Results** chat summary. It includes character outcomes and roll totals against the DC, including failed and declined attempts. Individual Gathering roll and award cards are not posted during the session. Finalization retries do not duplicate delivered items or the summary. If a delivery fails, retry Finalize Gathering to deliver the remaining finds.

## Development API

```js
const craftworks = game.modules.get('morelord-craftworks').api;
const plan = craftworks.materialDemand.summary(actor);
await craftworks.markedRecipes.setQuantity(actor, recipeId, 3);
```

`summary(actor)` is a read-only snapshot of that character's full plan. It returns recipe and batch counts, remaining hours and successful checks, unknown-duration count, assumed ingredient paths, and material rows with `required`, `onHand`, `reserved`, and `missing` quantities. `markedRecipes.quantity(actor, recipeId)` reads the batch count with a default of 1. `setQuantity` accepts integer counts from 1 through 999, marks the recipe, and requires Foundry permission to update that actor. Existing marked-recipe identifiers remain unchanged.
