# Community on desktop: approved design spec

*Approved by Brittany on Nov 30, 2026. Builds on REPORT.md in this folder. The mockup sources are in `mockups/` (open them as HTML for exact colors, sizes, and spacing; they use the live app's tokens). The bird photos in the mockups are placeholder tiles, and anything in [brackets] is a stand-in for real data.*

## Decisions (answers to the report's five open questions)

1. **Sidebar on the left on desktop.** The Duo and iPad column stays on the right, as it is today.
2. **Yes to a right-hand column at 1280px and wider.** It holds Today's idea, your chapter's next event, your journeys, and the "Get the app" card. Each card is hidden when it has no real data. Never show placeholder text.
3. **Full-screen tasks and bottom sheets become centered dialogs on desktop.**
4. **"Get the app" card (approved by Brittany, Nov 30, 2026; replaces the earlier "Kya & Co. is best on your phone" draft).** The Community works fine in a browser, so the card never suggests otherwise. Its job is to get desktop members to download the app for the care side (weigh-ins, health checks and reminders), which really is better on a phone.
   - **Wording, exactly:** title "Get the Kya & Co. app for daily care", body "Weigh-ins, health checks, and reminders work best on your phone.", a QR code, and a "Not now" button.
   - **Dismissal:** "Not now" hides the card on that device for 30 days. After that it can come back once. A second "Not now" hides it on that device for good.
   - **Placement:** at 1280px and wider, the last card in the right-hand column. From 1024px to 1279px (no right-hand column), one small card at the bottom of the Feed. Never under 1024px, in the native app, or in an installed PWA.
   - **Tracking:** the QR code links to `/get-app?utm_source=flock&utm_medium=desktop_card`.
   - **Approved copy:** it doesn't need a review-queue entry. Any other new copy still goes to docs/REVIEW_QUEUE.md.
5. **The care app is out of scope for now.** It gets the same treatment later as its own project.

## Layout rule (one source of truth)

| Screen | Navigation |
|---|---|
| Phones, and desktop windows under 1024px | Today's phone layout with the bottom bar (unchanged) |
| iPhone Duo / iPad held sideways | Today's Duo rule and right-hand column (unchanged) |
| Desktop window (mouse) 1024–1279px | 104px tab column on the **left**: menu button at top, then Feed, Journeys, gold + button, Library, My birds. The menu button opens today's drawer. Mockup: `mockups/Compact.dc.html` |
| Desktop window (mouse) 1280px and wider | **Permanent 260px forest sidebar on the left**, replacing both the bottom bar and the drawer. Mockup: `mockups/Sidebar.dc.html` |

Build it as a desktop branch of `src/lib/duo.ts`, decided in CSS where possible (`(min-width: 1024px) and (hover: hover)`) so there's no flicker or hydration mismatch. Remove FlockShell's duplicate `DesktopColumn` so there's only one column implementation.

## The sidebar (1280px+), top to bottom

Kya & Co. wordmark with the bell (badge count) beside it · gold full-width **Add** button (opens the same three options as today's + button, as a small popover or dialog) · Community guidelines (outlined, with "How we take care of each other") · Feed · the Spaces group with descriptions and unread badges · Journeys (badge) · your chapter (badge) · Library · Events · divider · MY BIRDS: Home, Sits · account row at the bottom (avatar, name, "Profile, membership, settings"). The active item uses the lime-light fill (#d6ebc4) with forest text, matching today's drawer.

## Screens

- **Feed** (`mockups/Main.dc.html`): the forest header band holds the page title and a search field, lined up with the content. The feed column stays about 640px wide and overlaps the band. Below the journey story circles there's a "Ask a question, share what worked, or say hello" prompt that opens New post. The right column (1280px+) is described above.
- **Journeys** (`mockups/Journeys.dc.html`): header with the description line and a lime "Start a journey" button. "Your journeys" sits at the top as a two-across row with "Post an update". Below that is a three-column grid of journey cards (cover, skill tag, "[Bird] is learning [skill]", member and species) with a Following/Everyone switch. Member-supplied skills keep their "Member journey" label. If "following" journeys aren't available yet, leave the switch out and note it in the PR rather than building new backend.
- **Library** (`mockups/Library.dc.html`): search moves into the header. Filters become a left-hand checkbox panel (multi-select for type and subject, plus sort), with the chosen filters shown as removable tags above a three-column card grid. Use the app's existing types and subjects, not the mockup's sample ones.
- **New post** (`mockups/NewPost.dc.html`): a 600px centered dialog over the dimmed page, with Cancel, the title, and Post inside its own forest header. The fields are the same as today's: post to, optional title, body, Add photos, attach a bird, the location note, and the optional moment switch. Escape closes it. Apply the same dialog treatment to Post an update, journey setup, and the bottom sheets (Add, Flag, Spaces).
- **All other community screens** (post detail, journey pages, profiles, events, library items, settings): at minimum, use the same widened frame and sidebar as the main screens so nothing stays phone-width on desktop.
- **Mouse and keyboard:** hover states on cards and nav items, visible focus rings, and pointer cursors.

## Guardrails

- Everything stays behind the Flock gate (`/flock` paths while `flock_enabled()` is true). Free users and the care app see no change.
- Phones, the native apps, the iPhone Duo, and iPads must look exactly as they do today.
- Add 1440×900 and 1024×768 desktop sizes to the e2e Community check, next to the phone and Duo sizes.
