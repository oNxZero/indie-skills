# Micro-interactions worth using

Small, physical reactions to what the person just did. They make a product feel made, as long as each one answers an action. The rules first, then the patterns.

## Rules

- **Only in answer to an action** (press, type, drop, finish). Nothing moves on its own except one authored scene per section (`landing-pages`).
- **Short:** 120 to 300 ms for controls, up to 600 ms for a "done" moment. Ease out on enter, ease in on exit; a slight overshoot (`cubic-bezier(.34, 1.56, .64, 1)`) for playful brands.
- **Transform and opacity only.** No layout animation (`web-performance`).
- **Reduced motion:** every one has a still end state under `prefers-reduced-motion: reduce`.
- **One style per product.** If the button presses down, every button, chip and card presses down the same way. A control without hover and press next to one with them reads as broken.
- **Hover is a bonus.** Touch devices fire fake hover on tap; never put meaning in hover alone.

## Controls

| Pattern | What happens | Use for |
| --- | --- | --- |
| Button squeeze | Scales to about .96 or moves down 2 to 3 px on press | Every button. A 3D "key" with a bottom shadow that shrinks on press is a strong brand version. |
| Magnetic button | The button leans a few px toward the pointer | One hero call to action at most; never in forms. |
| Toggle squash | The thumb stretches while moving, then settles | Switches. |
| Tab pill glide | The active background slides between tabs | Tabs, segmented controls, plan switches (monthly / pass). |
| Sliding tabs | Content slides in the direction of the tab | Only if the panels are similar in height. |
| Search expand | An icon grows into a field on focus | Headers with little room. |
| Origin-aware menu | A menu grows from the button that opened it | Dropdowns and context menus. |
| Hold to confirm | A ring or bar fills while held; release early cancels | Destructive actions instead of a confirm dialog (delete account, cancel plan). Give a keyboard path too. |
| Button to progress | The button becomes its own progress bar, then a check | Downloads, exports, payments. |
| Send to sent | The button's label and icon animate to "Sent" | Forms and mail actions. |
| Instant form tick | A field shows a check as soon as it is valid | Required fields; errors only after leaving the field. |
| Checkmark draw | The check draws itself with `stroke-dashoffset` | Done states, completed sections. |
| Filling heart / liquid heart | The icon fills from the bottom on press | Favourites. Only if favourites exist; never a decoration. |

## Lists and data

| Pattern | What happens | Use for |
| --- | --- | --- |
| Number odometer / count up | Digits roll or count to the new value | A score that changes because of the user's action (a CV check going 64 to 100). Never for made-up stats. |
| Skeleton handoff | The skeleton morphs into the loaded content in place | Lists and cards that load; no jump. |
| Loading shimmer | A light band moves across the skeleton | Loads over about 300 ms. |
| Delete collapse | The row fades, then its height closes | Deleting list items; offer undo in a toast. |
| Swipe actions | Swipe a row to reveal archive or delete | Phone lists only, with a visible alternative. |
| Drag lift | A dragged item rises (shadow, scale 1.03) and others make room | Reordering sections or entries. |
| Avatar fan-out | Stacked avatars spread on hover | Team lists. |
| Toast stack | Toasts stack and compress, the newest in front | Several notices at once; never the only result of a task (`SKILL.md`, tools). |
| Carousel depth | Side cards scale down and turn away in 3D | One template or product carousel; with buttons, keys and a pause. |
| Velocity tilt | A card tilts by drag speed | Playful drag interactions only. Check the project's house style: some forbid tilt on hover. |
| Basket fly | The item flies into the cart icon | Shops; for documents, a page flying into the folder is the same idea. |
| Sticky book bar | A compact bar with the main action appears after the hero scrolls away | Long landing pages on phones; must not cover controls at 320 px. |

## Page level

| Pattern | What happens | Use for |
| --- | --- | --- |
| Dark mode wipe | The theme changes with a circle growing from the toggle (View Transitions) | Theme toggles. |
| Text decode | Letters scramble into the final text | Rarely; reads as "tech demo" and hurts screen readers. |
| Scroll reveal | Sections fade in on scroll | Avoid: an AI-slop tell when applied to every section. Use one authored scene per section instead. |
