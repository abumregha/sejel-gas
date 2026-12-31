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
| `presentation/sejel-presentation.src.html` | Desktop/projector deck source (16:9 stage, 13 slides, JS slide engine). |
| `presentation/sejel-presentation-mobile.src.html` | Phone-first deck source (portrait cards, 13 slides, larger text, tap-to-zoom screenshots). |
| `presentation/build.py` | Inlines the UAT screenshots as base64 → both deliverable HTML files. |
| `presentation/sejel-presentation.html` | **Desktop file to share** (~480 KB, no external requests). 13 Arabic RTL slides, including deposit-balance deduction, bulk same-day shipment entry, screenshots, guided tour and accessibility. |
| `presentation/sejel-presentation-mobile.html` | **Phone-first file to share** (~470 KB, no external requests). Same 13-slide story rewritten for small screens: portrait cards, 17px body / ~47–51px titles, labeled «السابق / التالي» touch buttons, RTL swipe, scrollable slides, tap any screenshot to zoom fullscreen. |

**Why this instead of PowerPoint:** each is one HTML file that opens in any browser, offline, and can be
emailed or put on a USB stick. Slides animate (staggered reveals, animated counters, animated flow
arrows) and navigation is keyboard/click/swipe driven.

**Desktop controls:** `← ↑ Space PageDown` = forward (RTL) · `→ ↓ PageUp` = back · `Home`/`End` · `A` autoplay ·
`F` fullscreen · `O` slide overview · `Esc` closes the overview. Clicking the left half of the stage
advances, the right half goes back. Printing the file gives one slide per page (PDF hand-out).

**Mobile copy controls:** swipe right-to-left to advance, left-to-right to go back, or use the labeled
«السابق / التالي» buttons at the bottom; tap any screenshot to inspect it fullscreen. Vertical scrolling
inside a slide is native.

**Cross-browser / phone support:** the desktop deck also falls back to a responsive layout on phones
and portrait screens. Both files show slide 1 even if scripts are blocked (no blank screen), and all
images are inlined as base64 — no external requests, fonts or files needed.

**Slides:** title · the problem · the solution · how it works · roles · daily cycle · the deposit-balance
feature (animated) · bulk same-day shipments · balance record screen · Simple Mode + guided tour ·
dashboard · usability & accessibility (with the honest remaining gaps) · next steps.

**Rebuild after changing screenshots:**
```bash
cd presentation && python3 build.py --shots /path/to/screenshots   # writes BOTH HTML files
```

## 3. Verification

```bash
# tour (UAT)
cd /root/projects/Sejel/sejel/e2e-tests && QA_BASE=http://localhost:8007 node qa-tour-verify.js   # 18/18 PASS
# deck (file://, self-contained)
cd /root/projects/Sejel/sejel/e2e-tests && node qa-deck-verify.js                                 # 13/13 PASS
# deck on a phone viewport, standalone HTML in an empty folder, and JS-disabled fallback
cd /root/projects/Sejel/sejel/e2e-tests && DECK=file:///tmp/sejel-standalone-deck/sejel-presentation.html node qa-deck-mobile-verify.js # 9/9 PASS
# dedicated phone-first copy, standalone in an empty folder, two phone sizes
cd /root/projects/Sejel/sejel/e2e-tests && node qa-mobile-deck-verify.js                           # 13/13 PASS (390x844 and 360x740)
```

The tour script checks autostart-once, completion memory, header/sidebar replay, Esc, `ArrowLeft`,
the always-available tour button and deposit-balance step highlights, the operator tour, no failed API
calls, and **axe-core** while the tour is open (0 critical/serious). The deck scripts check 13 slides,
keyboard/click/overview navigation, animated counters, embedded images rendering, **zero external
requests**, no console errors, plus mobile-readable layout, swipe/HUD navigation, tap-to-zoom,
no horizontal overflow and the no-JS fallback.
