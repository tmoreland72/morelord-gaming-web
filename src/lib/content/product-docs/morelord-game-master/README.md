---
title: Morelord Game Master Documentation
description: Your in-game Dungeon Master Screen for roll requests, party rewards, macros, sound, triggers, and a rules cheat sheet.
slug: morelord-game-master
product: morelord-game-master
version: 0.5.4
foundry: 14
order: 0
---

# Morelord Game Master

Morelord Game Master is free. Every DM needs a screen. This one lives inside Foundry and only the GM sees it. Players never open it, but they receive the roll requests you send.

## Setup

Requires Foundry VTT v14 or newer, the D&D system, and Morelord Core 0.9.4 or newer. Enable Core and Game Master in your world. Delerium Search also needs one of `drakkenheim-core`, `drakkenheim-monsters`, or `drakkenheim-scgd` active.

As a GM, click the **Game Master** handle at the bottom of the screen, or press **Alt+G**. You can change the shortcut in Foundry's keybinding settings. The screen opens as a tray above the canvas and below Foundry windows and dialogs, so you can keep working while it is open.

## Player Settings

Choose the characters in scope once. Party requests, selected-token requests, and the party bulk actions use that scope. The heading matches the other sections in the tray.

## Roll Requests

Build a skill check, ability check, or saving throw with an optional DC, then choose who rolls: the whole party, selected party tokens, or one character. One character lists every player character in the world. The label sits above that select. Sending with none chosen warns and leaves the form as it is. The request names only the chosen character, so only that character's owner can roll. Field labels sit above their controls. Players receive the request in chat and roll with the system's roll dialog, including advantage, disadvantage, and automatic modifiers. A summary card lists each total and, when a DC is set, who passed.

Turn on **Blind roll** to keep results and summaries visible only to GMs and Assistant GMs. Specialty requests sit below the builder: Encounter Check, Delerium Search, Foraging Check, Death Save, Treasure Hoard, and Roll of Fate. Treasure Hoard sends one Player Settings character a CR 0-4 or CR 5-10 hoard. The card is titled Roll for Treasure. The player rolls the d100, then each gem, art, and magic item step, on that same card. Private whispers that card to the character's owners and the GMs. Public and private hoards both add the items and any coins. GM Settings can hide any of them or change their order.

## Bulk Actions

Coins and XP share the first row. Inspiration and Prototype Token Sync share the next. Undo Last Action is one right-aligned button between the tab bar and those sections. It is disabled when nothing can be undone, and that state updates as soon as an undoable action is stored or undone. Each row is only as tall as its tallest card. Every label sits above its control, lined up on the left. Selects are wide enough for their longest choice. Coins puts the coin amounts, Clear, and Apply on the line under Action. XP puts Action and Apply on one line and Amount on the next line, with the label above the field. Inspiration puts Action and Apply together the same way. Card titles stay on one line. Prototype Token Sync uses that same row: Target above its select, then Apply. Party, Selected Tokens, and All Tokens are the choices. All Tokens includes NPC tokens on the scene. Token Disposition, Token Vision, Token Display Bars, and Token Display Name use the same card row as the other bulk actions. Each one has a title, then Target and the setting with labels above the selects, then Apply. Target is All Tokens on Current Scene or Selected Tokens. Apply updates those scene tokens in one batch. An empty target warns. Undo restores the previous token fields.

Enter coins once, then split them amongst the party, give the amount to each member, or take coins back. Removal uses personal coins first, then the shared party purse, and reports any shortfall in chat. You can also grant or set XP, grant or clear Heroic Inspiration, and copy prototype tokens for the party, the selected tokens, or every token on the scene, including NPCs.

Undo restores the latest of those changes. Until something can be undone, the Undo Last Action button stays disabled.

## Macros

Drag a macro into the panel to pin it, drag pins to reorder them, and click to run. While a pin is moving, the whole pin follows the pointer and a line shows where it will drop. Each pin is tall enough to show its icon, with the name beside it. Pins are saved for the world. Unpinning does not delete the macro.

Right-click a pin to run it on load for you, or, as a GM, for everyone in the world.

## Sound

Start a playlist or a saved ambience, set every track's volume at once, and stop what is playing from **Now Playing**. When you add ambience, type a name for the whole mix. The Name field starts empty. Add with an empty name warns and leaves the dialog open, with your layers and volumes still selected, and puts the cursor in Name. Saved playlist and ambience buttons fill the column, with delete at the right end of the same row. Add Playlist and Add Ambience are accent buttons of that same width. Now Playing lists each layer by its file name, with the mix name underneath. **Stop All Sound** stops music, ambience, and anything else Foundry still has playing.

## Triggers

Triggers react to moments in play, such as a Wild Magic surge check after a Sorcerer spell, Sneak Attack damage on a qualifying hit, Lucky Finds after combat, or a World Clock that advances time. Each trigger card shows when it runs and what it does. Turn each trigger on or off with its play and pause control to suit your table. All automatic trigger rolls and results are public: Hunter's Mark, Sneak Attack, Wild Magic Surge, Volatile Magic, Critical Hit, Critical Fumble, Item Use — Roll Table, Lucky Finds, and Ammunition Recovery. This applies even if the triggering attack or spell was private or blind. World Clock advances time without rolling dice. Manually sent roll requests keep their separate **Blind roll** option. Existing chat messages keep their original visibility. Refresh connected clients after updating. Triggers keep running while the screen is closed. GM Settings can hide a trigger card or change the order; hiding one does not pause it.

## Cheat Sheet

Look up conditions, actions, DCs, exhaustion, travel pace, and other quick rules without leaving the game. Hover or focus a chip for a short summary. Sections can collapse, and GM Settings can hide or reorder them.

## GM Settings

Roll Requests, Bulk Actions, Triggers, and Cheat Sheet each have a list. A grip on the row reorders that list for this world. While a row is moving, the whole row follows the pointer and a line shows where it will drop. The checkbox shows or hides the item. These choices are saved for the world. Ambience folders stay in Foundry's Game Settings.

## Game Settings

Open **Configure Settings → Morelord Game Master → Configure** as a GM. **Ambience folders** lists the content folders searched by Add Ambience. **Add folder** appends a folder row; browse to choose its source and folder path, or remove the row to exclude it. **Save Changes** saves the world folder list and closes the dialog only after both the folder list and its migration state save successfully. A failed save keeps the dialog open with your entries for retry. Closing without saving discards edits. These folders do not change sound that is already playing.


The Roll Requests specialty cards use fewer columns in a narrow tray so their fields and roll buttons stay inside each card. The tray body scrolls when the single-column layout is taller than the window.

### Saved and pending request labels (next update)

**Saved Roll Requests** and **Pending Requests** use the same compact Core section-label format as the other tray sections. **Open Chat Request** opens the existing native chat card at a readable on-screen size above the tray, even if an earlier popout was minimized or off-screen. It creates no new request or roll. Existing request visibility and roll permissions remain unchanged. This improvement uses the updated shared Core chat opener; if it is unavailable, Game Master asks you to update Core.

## Integration Health repair review (next update)

Core's **Integration Health** combines duplicate table UUID/ID findings and names the global trigger. **Open Trigger** opens **Triggers** and scrolls to that card. **Fix It** opens **Review Fix** without saving. **Action** defaults to **Disable global trigger** for enabled triggers; **Replace RollTable** and **Delete global trigger definition** are alternatives. Disabled triggers offer replacement or deletion. **Replacement** appears for replacement actions, defaults to **Choose a replacement**, and requires a current world RollTable. Replacement preserves enabled/disabled state. **What will change** warns that the catalog is shared across worlds. **Continue** opens **Confirm Fix**; **Confirm Fix** saves to the shared catalog and runtime mirror, while **Cancel** leaves it unchanged. Deletion removes only the definition; tables, Actors, counters, and chat results remain. Changed definitions or restored references require another scan.

An unavailable remembered Death Save character offers **Open Roll Requests** and **Fix It**. **Action** defaults to **Clear missing character selection**. **Choose another character** is available when Player Settings has eligible characters; **Replacement** requires a current eligible character. Confirmation changes only the missing remembered selection, preserving other selections, settings, sent requests, and results. Disabled triggers are informational under **All findings**. Legacy trigger snapshots are ignored. Foreign-world triggers use the same local table-name fallback as normal execution.
