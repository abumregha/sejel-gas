# Guided Tour & HTML5 Presentation

**Added:** 2026-12-30 · **Status:** tour built and verified on `sejel_uat`; deck is a standalone file.
Production not promoted.

## 1. In-app guided tour (no external library)

A pointer-and-tooltip tour that shows the user where to press, step by step. It runs automatically on
first visit to a screen and is always available from a visible button — never a one-shot.

| File | Role |
|---|---|
| `frontend/src/tours/index.js` | Step definitions (Arabic text) for the `simple` and `dashboard` tours. Steps target `[data-tour="<key>"]`. Covers the first-login flow, the always-available «جولة تعريفية» button, the deposit-balance indicator & record, bulk shipment entry, and the in-app user guide. |
| `frontend/src/views/guide/GuideView.vue` | In-app Arabic user guide, aligned with the as-built system (Simple Mode, dashboard, deposit balance, bulk shipments, roles, reports, accessibility); replaces the stale pre-rebuild guide that described deleted DocTypes. |
| `frontend/src/composables/useTour.js` | Engine: start/replay/next/prev/stop, optional-step skipping, localStorage bookkeeping, route guard. |
| `frontend/src/components/TourOverlay.vue` | Spotlight, animated hand pointer, tooltip card, controls, keyboard + focus handling. |

**How it starts**
- First visit to a screen: `SimpleLayout` offers `simple`, `DefaultLayout` offers `dashboard`, once per
  tour key (`localStorage: sejel-tour-done:<key>`). The choice is screen-based, so the steps always
  match what is on screen.
- Any time after that: the header button **«جولة تعريفية»** (`data-testid="header-tour-button"`), the
  **«جولة»** button in Simple Mode, or **«الجولة التعريفية»** in the sidebar (المساعدة group). Replay
  clears the seen flag first.

**Behaviour worth knowing**
- Steps marked `optional: true` are skipped when their target is absent (e.g. «إقفال اليوم» for a role
  without closing rights, or the deposit-balance card for non-company users).
- Leaving the screen ends the tour instead of floating steps over an unrelated page.
- A second tour can never stack on top of a running one.
- Accessibility: document-level `Esc` (works even when focus is on the button that opened the tour),
  arrow keys (RTL: `←` forward, `→` back), `Tab` trapped inside the card, focus restored on close,
  `aria-live` step announcements, `role="dialog" aria-modal="true"`, and
  `prefers-reduced-motion` support.

**Adding a step:** put `data-tour="my-key"` on the element, then add an entry to the tour in
`src/tours/index.js` — no other wiring.

## 2. HTML5 presentation (self-contained, animated)

| File | Role |
|---|---|
| `presentation/sejel-presentation.src.html` | Deck source. 12 Arabic RTL slides, JS slide engine. |
| `presentation/build.py` | Inlines the UAT screenshots as base64 → the deliverable file. |
| `presentation/sejel-presentation.html` | **The file to present/share** (~450 KB, no external requests). 13 Arabic RTL slides, including dedicated slides for the deposit-balance deduction, bulk same-day shipment entry, screenshots, the guided tour and accessibility. |

**Why this instead of PowerPoint:** it is one HTML file that opens in any browser, offline, and can be
emailed or put on a USB stick. Slides animate (staggered reveals, animated counters, animated flow
arrows) and navigation is keyboard/click/swipe driven.

**Controls:** `← ↑ Space PageDown` = forward (RTL) · `→ ↓ PageUp` = back · `Home`/`End` · `A` autoplay ·
`F` fullscreen · `O` slide overview · `Esc` closes the overview. Clicking the left half of the stage
advances, the right half goes back; on phones, swipe right-to-left advances and the HUD buttons work
too. Printing the file gives one slide per page (PDF hand-out).

**Cross-browser / phone support:** on wide screens the 16:9 stage scales to fit; on phones and
portrait screens the deck switches to a responsive one-slide-at-a-time layout with readable Arabic
text and scrollable slides. The first slide is visible even if scripts are blocked (no blank screen),
and all images are inlined as base64 — no external requests, fonts or files needed.

**Slides:** title · the problem · the solution · how it works · roles · daily cycle · the deposit-balance
feature (animated) · bulk same-day shipments · balance record screen · Simple Mode + guided tour ·
dashboard · usability & accessibility (with the honest remaining gaps) · next steps.

**Rebuild after changing screenshots:**
```bash
cd presentation && python3 build.py --shots /path/to/screenshots   # writes sejel-presentation.html
```

## 3. Verification

```bash
# tour (UAT)
cd /root/projects/Sejel/sejel/e2e-tests && QA_BASE=http://localhost:8007 node qa-tour-verify.js   # 18/18 PASS
# deck (file://, self-contained)
cd /root/projects/Sejel/sejel/e2e-tests && node qa-deck-verify.js                                 # 13/13 PASS
# deck on a phone viewport, standalone HTML in an empty folder, and JS-disabled fallback
cd /root/projects/Sejel/sejel/e2e-tests && DECK=file:///tmp/sejel-standalone-deck/sejel-presentation.html node qa-deck-mobile-verify.js # 9/9 PASS
```

The tour script checks autostart-once, completion memory, header/sidebar replay, Esc, `ArrowLeft`,
the always-available tour button and deposit-balance step highlights, the operator tour, no failed API
calls, and **axe-core** while the tour is open (0 critical/serious). The deck scripts check 13 slides,
keyboard/click/overview navigation, animated counters, embedded images rendering, **zero external
requests**, no console errors, plus mobile-readable layout, swipe/HUD navigation and the no-JS fallback.
