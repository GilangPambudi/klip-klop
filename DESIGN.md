# Klip-Klop Design

Klip-Klop is a single-screen tool: paste a URL, watch, set a range, clip. The design job is to keep that loop on one screen at every width.

## Identity

- **Mono is the identity.** `mono-light` is the default theme, and `mono-dark` is its pair. Flat surfaces, 2px borders, no shadows, IBM Plex Mono everywhere. The font variables sit on `<html>`, next to the theme class; on `<body>` the theme falls back to the device's own mono font, which also sits off centre next to icons.
- **Neon is a skin.** `neon-light` and `neon-dark` stay available in the theme picker, but new UI is designed in mono first and then checked in neon. Never design neon-only.
- **Logo: Trim Brackets, ink tile (M1).** A solid tile with `[ ▶ ]` cut out of it. In the app header it uses `fill-foreground` for the tile and `stroke-background` / `fill-background` for the glyph, so it inverts with the theme. The favicon (`src/app/icon.svg`) is fixed at `#1a1c1c` and white.

## Tokens

All colors come from CSS variables in `src/app/globals.css`, exposed as Tailwind colors. Never hardcode colors or use opacity hacks like `text-foreground/50`.

| Token | Use |
| --- | --- |
| `background` | Page and card background |
| `secondary-background` | Inputs, list items, raised surfaces |
| `foreground` | Body text and icons |
| `muted-foreground` | Labels, hints, metadata, placeholders (meets 4.5:1 in every theme) |
| `main` / `main-foreground` | The single primary action (Clip) and the active tab |
| `destructive` / `destructive-foreground` | Danger buttons, danger menu items, errors. Official shadcn red |
| `border` | All 2px borders |
| `ring` | Focus rings, always with `ring-offset-background` |

Shape: `rounded-base` (5px), `border-2`. Shadows and the press offset exist only in neon; mono zeroes them through `--shadow` and `--spacing-boxShadow*`, so components can keep `shadow-shadow` and the hover-translate classes.

The video surface is the one exception: it is `bg-black` **only while a video is playing**. Empty and loading states use `secondary-background` and `muted-foreground`.

## Spacing

Only Tailwind's scale (1 step = 4px), never a pixel value of your own.

| Gap | Use |
| --- | --- |
| `gap-1.5` | A label and its field |
| `gap-2` | Controls next to each other in one row: buttons, icon buttons, inputs. Also when they sit in different wrappers in the code, as in the editor header |
| `gap-3` | Between blocks and cards, between labelled fields, between text and the control at the other end of a row, and between the buttons of a dialog footer |
| `gap-4`, `gap-5` | The same as `gap-3`, where a form, a dialog or the desktop layout needs more room |

- Gaps that look like one row must be equal. Check it by eye across wrappers, not wrapper by wrapper.
- Fix a wrong gap by changing the gap. Never patch it with a negative margin.

## Words

- **Clip** makes a new clip from a source video and uses a credit. It is the main action, with the scissors icon.
- **Download** fetches the file of a clip that already exists. It is free. Its link is a **download link**.
- **Share** moves a finished clip to storage and gives it a watch page. It is free, and only for accounts that may share. The result is a **shared clip** with a **watch link**.
- After a clip is made, the main button turns from Clip into Share. An uploaded video starts with Share, and changing Start, End, format or quality turns it into Clip. There is never more than one main button.
- Never use one word for the other, in buttons, toasts, errors or settings.

## Buttons

Variants follow shadcn (`src/components/ui/button.tsx`). Pick by meaning, never by looks:

| Variant | Use |
| --- | --- |
| `default` | The one main action of a page, a dialog or a settings box: Clip, Save, Add, Replace, Try again |
| `outline` | Everything next to it, and buttons that repeat down a table: Test, Credits, Preview, Cancel, icon buttons, the menu button |
| `secondary` | Looks the same as `outline`. Never count on it to stand out |
| `destructive` | Confirms something dangerous: Delete, Ban, Turn on maintenance |

- **Every page, dialog and settings box with an action has one `default` button.** Save is always `default`. With nothing to save it is faded and disabled, never turned into `outline`. Links to another page, such as Editor, stay `outline` when they are not the main action.
- **Every settings box saves on its own.** Save sits at the bottom right, the last button in its row, with Test and the like to its left. It sends only what changed in that box.
- **At most 3 buttons per row or card**, the menu button included. Keep the ones used most; the rest goes in a `⋯` menu (`DropdownMenu`).
- **History and Shared rows in the editor have at most two buttons, always the same width** (`grid-cols-2`, `size="sm"`), and no `⋯` menu. The `default` one sits in the right column, `outline` in the left. A lone button stays in the right column at the same width. Clip again on a row without a file is `outline`, because it costs a credit. Buttons in these dialogs share one width too.
- **On or off is one `Switch`.** It shows the state and changes it. Never an On/Off badge next to a Turn on/Turn off button. Its `aria-label` names the row. A change that needs a question asks first, and the switch moves only after the answer; maintenance asks only when turning on.
- **No grey buttons.** `secondary` looks exactly like `outline`: `secondary-background`, a thin `border`, and a `foreground` border on hover. Only `default` (black in `mono-light`, white in `mono-dark`, blue in neon) and `destructive` (red) are filled.
- Danger actions sit last in the menu, after a separator, in red, and always ask first in an `AlertDialog`. So do admin and unlimited changes, in both directions.

## Data tables

Lists of records are tables from `lg` up and cards below it, from the same markup (`src/components/ui/table.tsx`). `TableCell` takes a `label` that shows on the card only.

- **One value per column.** Never stack a second line in a cell or join values with a dot. Add a column instead.
- **Only the columns that matter**, about five. Clicking a row (or Enter on it) opens a `DetailDialog` with everything else: IDs, IPs, links, test results, and every action of the row: switches as values, the rest in the footer. The `⋯` menu on the row offers the same actions.
- **Never cramped.** Table cells do not wrap; a table that is still too wide scrolls sideways, without a visible scrollbar. No frozen columns. A very long name is cut with an ellipsis and shown in full in the dialog.
- Headers and values line up on the left, with the same padding.
- **Same width down a column.** A badge or button whose label changes from row to row (Banned / Admin) gets a minimum width that just fits its longest label, never wider.
- **One text size.** Everything in a table is `text-sm`, badges included. No small print.
- Column headers sort (`DataTable`); on cards a Sort by select does the same. 20 rows per page. The long clip log is paged, searched and sorted on the server.
- State is a `Badge`, not a coloured name.
- **Proxies** are ordered by hand instead: a six-dot grip, a round number, then the text. Dropping a row saves the order. The grip also works from the keyboard.

## Dialogs

All of them use `ui/alert-dialog.tsx`, in one of three sizes (`size`). No other widths.

| Size | Width | For |
| --- | --- | --- |
| `sm` (default) | 32rem | A question, an error, one or two fields |
| `md` | 44rem | Details of a row, a form, announcements |
| `lg` | 76rem | Details with a panel beside them, such as clip history |

On phones every size is the screen minus 1rem on each side.

- Tapping outside or pressing Esc closes every dialog, and counts as Cancel.
- A dialog that only shows something has an X in the corner (`closeButton`) and no Close button at the bottom. The footer is for real actions, one of them primary. A dialog that asks something has Cancel and the action, without an X.
- **The footer of a details dialog is one row, on phones too: a `⋯` menu and at most two buttons of equal width**, the `default` one last. Everything else goes in the menu. Never stack buttons or let them wrap onto a second row.
- The line under the title says something useful ("Clipped by glost on Dec 26"), never the type of dialog ("Clip details").
- Details are grouped, two or three rows a group, with a line between groups. Do not repeat what the title or that line already says, and leave out rows that say nothing.
- Text is left-aligned, on phones too. The drop zone of the upload dialog is the exception.
- **The empty video area is a button.** For accounts that can upload it shows an upload icon, "Tap to upload a video" and "or paste a link above", and opens the upload dialog. For everyone else it is a paste button: a paste icon, "Tap to paste a link" and the supported sites. While an upload runs it is plain text, "Load video to start".
- **Upload** opens a dialog (`UploadDialog`), never the file picker straight away. It has a dashed drop zone with the primary Choose file button in the middle. While a file is dragged the border turns `foreground`, and a drop anywhere on the page counts. A wrong file is explained under the zone; a good one closes the dialog and the progress shows in the header. Touch screens see text without "drag".
- **Dropping a video on the editor uploads it without the dialog**, for accounts that can upload. While a file is dragged, a dashed "Drop it to upload" layer covers the page. A wrong file is explained in the error dialog. A drop is refused while another upload runs or a dialog is open.
- More about the same thing opens beside the details, not in a second dialog: `DetailDialog` widens and shows its `side` on the right (below the details on phones). Closing the side, Esc or a tap outside goes back to the details first.

## Lists

For a panel too narrow for a table (`HistoryPanel` on `/config`, `ClipHistory` and `SharedClips` in the editor):

- Rows with a line between them. Never a stack of bordered cards.
- Two lines a row: the title in bold on one line, then the facts in muted text, spaced apart, never joined with dots or commas.
- Say only what differs. No "Expired" on every row, no "downloaded 0×": show a download button when the file exists, and a count when it is above 0.
- In the editor each row is the title, the facts (time left, date or view count included), then a two-column button grid: two equal-width buttons at most, the primary one on the right. History: Download and Share; Clip again and Download; Clip again and Copy link; or Clip again alone once the file is gone. Shared: Download and Copy link.
- In the editor, clicking a row (or Enter on its title, which is a button) opens a `DetailDialog` with the facts, the same two buttons as the row, and the rest in the `⋯` menu. A shared clip that has ended or is still moving has nothing to open. A row that opens turns `secondary-background` on hover, 6px wider than its content on both sides; a row that does not open stays still.
- Titles come from `clipTitle`: no underscores, length, quality or extension.

## Scrollbars

Scrolling is always the browser's own. `globals.css` only styles it: a thin rounded thumb in `border`, without arrows or a track. Never use a scrollbar drawn with JavaScript, such as Radix ScrollArea: its thumb runs behind the content. A panel keeps room for the bar, so its content does not jump when the bar appears. Tables that scroll sideways hide it.

## Motion

Everything that appears or moves gets a short transition, 150 to 400ms, and nothing loops except a spinner.

- **Tabs**: one indicator fills an equal slot and slides to the active tab (`ui/tabs.tsx`). The old panel fades out over 150ms, the new panel's sections rise 6px and fade in over 400ms, 100ms apart (`[data-tab-content]` in `globals.css`). The same in the editor and on `/config`.
- **Dialogs** rise 16px, fade and zoom from 95% over 250ms, and leave the same way in 150ms. A dialog keeps its content until it is gone, so never unmount one the moment it closes.
- **Menus, selects** fade and zoom from 95%. **Rows and pages** fade in. **Buttons** press to 97%.
- `prefers-reduced-motion` switches all of it off in one rule in `globals.css`.
- Never leave a `transform` on an ancestor of the sticky action bar; it would stop being fixed to the viewport.

## Player

A native `<video>` with custom controls (layout borrowed from clipscutter.com). Stay native: the same player also plays finished downloads, which a YouTube embed can't.

- Big round play button in the centre while paused; clicking the video toggles play.
- Bottom bar on a black-to-transparent gradient: play/pause, back 5s, stop, forward 5s, `current / duration`, then mute and fullscreen on the right. White icons on black in every theme.
- Progress bar: played part in white, the Start/End trim range as a lighter band with tick marks at both ends. Only the source preview shows the range; a finished download is already the clip.

## Watch page

`/v/<code>` is for people without an account: the logo, the player, the title, who shared it, the facts, then Copy link (`outline`) and Download (`default`), the same width. No editor header and no footer. The player is a black box as wide as the page and at most 80% of the screen high, with the video in the middle, so a portrait video lines up with the title and the buttons. When storage is offline the thumbnail stays, with a message and Try again.

## Layout

One breakpoint carries the layout: **`lg` (1024px)**. The JS that scrolls the player into view after a URL is pasted uses the same line (`max-width: 1023px`). Keep both in sync.

### Desktop (≥ 1024px)

Done, keep as is.

- The page is locked to the viewport (`lg:h-screen`, content `lg:max-h-[90vh]`). The page itself never scrolls.
- Header card on top: logo, URL input (flexible), theme button (icon), stop-server button.
- Below it, a 3-column grid: the player spans 2 columns, the Controls card spans 1.
- The Controls card fills the height. Each tab panel scrolls on its own inside a `ScrollArea`.

### Mobile (< 1024px)

Design: "A · Stack + sticky bar" in the [mobile canvas](https://claude.ai/artifact/73KzrPvteLuEDgN9jjkzMR). The header stays a card (not an edge-to-edge bar) so it matches the rest of the page.

Top to bottom, in one page scroll:

1. **Header**: logo, name, then 40px square tiles: platform, the announcement bell (only when there is something to read, a red dot when unread), and the account avatar (opens a menu with Profile and Log out), or a Log in icon button when signed out. The version is the last line of the Profile dialog, and sits centred at the very bottom of `/config`. The editor shows nothing below its cards. The theme picker lives in the Profile dialog; only the local launcher, which has no accounts, keeps an icon-only theme button here.
2. **URL input**, full width, its own row. Placeholders and select values must fit on one line at 360px; longer ones end in an ellipsis, never a second line.
3. **Player**, 16:9, full width.
4. **Tabs**: Controls | History, plus Shared for accounts that may share.
5. **Controls tab**: hint, Start, End (label left, three boxes right), Filename on its own full row, then Format and Quality side by side (both values are short). Quality lists resolutions for MP4 and is a fixed "Best" for audio formats.
6. **Sticky action bar** fixed to the bottom of the viewport, Controls tab only: Open folder (icon), Preview (`secondary`, icon + label), Clip (`default`, icon + label + credits left, fills the rest). Pad the scroll content so the bar never covers the last field.

Rules:

- **No nested scroll on mobile.** Drop the `h-96` + `ScrollArea` below `lg`. The page scrolls; tab panels grow to their content.
- **Same control size as desktop.** Inputs and buttons stay `h-10` with `text-sm`; 44px and 16px felt oversized in the mono font. History buttons are `h-9`. Known trade-off: iOS Safari zooms in when focusing a sub-16px input.
- **Tight spacing.** Page padding `px-3 pt-3`, cards `p-3`, gaps `gap-3`; desktop keeps its larger values. Bottom padding `pb-20` leaves room for the sticky bar.
- **Scroll areas never grow sideways.** Long filenames wrap instead of widening the card.
- **Icon-only buttons need `aria-label`**: Open folder (mobile bar), Log in, the bell, the account avatar, the header theme button, and every `⋯` menu.
- **History items**: the clip title, then range, format, size and time left, then two equal-width buttons, the primary one on the right. Tapping the row opens a dialog with the rest. An expired clip stays listed with its date and one button, Clip again, in the right column.
- **Clip again** asks first: Clip now makes exactly the same clip for a credit, Open in editor loads the same link, times, format and quality and plays them without using a credit.

### `/config`

- Six tabs in one row of equal slots at every width. Below `lg` the icon sits above a one-word label and counts are hidden; from `lg` up they sit side by side with the count. Never wrap tabs onto a second row.
- Below `lg` the card around the tabs disappears, so sections use the full width.
- A section's on/off switch sits on its title row. Long text goes in a `Textarea`, not a one-line input that cuts it off. Buttons under a field fill the width below `sm`.

### Announcements

A dialog opens once per announcement, then the bell in the header reopens it. The admin form shows how many accounts get how many credits before anything is sent. An announcement is turned off, never deleted: its status is a switch, or the word Ended.

### Time inputs stay as three boxes

Start and End are each **three separate number inputs (HH : MM : SS)** at every width. Do not merge them into one `HH:MM:SS` field:

- Each box selects its whole value on focus (`handleInputFocus`), so you can retype just the minutes. A single field loses that.
- The numeric keypad on iOS has no `:` key. A single field would need its own digit-mask parser.
- State is already `h` / `m` / `s` strings throughout (`getSeconds`, `getformattedTime`, `syncCurrentTime`, filename building). Three boxes need no conversion layer.

On mobile each time gets its own full-width row, so the three boxes stay wide enough to tap.
