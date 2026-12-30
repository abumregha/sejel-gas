// Shared guided-tour engine (module-level singleton so any layout/component
// can start, stop and observe the same tour). No external dependency: the
// overlay component renders from this state, which keeps RTL, keyboard and
// accessibility behaviour under our control.
import { computed, nextTick, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { TOURS, DONE_KEY } from '../tours'

const state = reactive({
  active: false,
  tourKey: '',
  index: 0,
  steps: [],
  rect: null, // { top, left, width, height } of the current target, null = no target
  ready: false,
})

let previousFocus = null
let pendingTimer = null
let routerWatcherInstalled = false

const currentStep = computed(() => state.steps[state.index] || null)
const isFirst = computed(() => state.index === 0)
const isLast = computed(() => state.steps.length > 0 && state.index >= state.steps.length - 1)

function findTarget(step) {
  if (!step || !step.target) return null
  return document.querySelector(`[data-tour="${step.target}"]`)
}

function measure() {
  const step = currentStep.value
  const el = findTarget(step)
  if (!el) {
    state.rect = null
    state.ready = true
    return
  }
  const r = el.getBoundingClientRect()
  state.rect = {
    top: r.top,
    left: r.left,
    width: r.width,
    height: r.height,
    bottom: r.bottom,
    right: r.right,
  }
  state.ready = true
}

/** Move past steps whose optional target is absent, in the given direction. */
function settle(direction = 1) {
  while (state.index >= 0 && state.index < state.steps.length) {
    const step = state.steps[state.index]
    if (!step.target || findTarget(step) || !step.optional) break
    state.index += direction
  }
}

async function showStep(direction = 1) {
  state.ready = false
  settle(direction)
  if (state.index >= state.steps.length) return finish()
  if (state.index < 0) state.index = 0
  const step = currentStep.value
  const el = findTarget(step)
  if (el) {
    el.scrollIntoView({ block: 'center', inline: 'center', behavior: 'smooth' })
    // Wait for smooth scrolling to settle before measuring.
    await new Promise((resolve) => setTimeout(resolve, 260))
  }
  await nextTick()
  measure()
}

export function useTour() {
  const router = useRouter()

  // A tour belongs to the screen it explains: if the user navigates away, end it
  // instead of floating the same steps over an unrelated page. Registered once.
  if (!routerWatcherInstalled) {
    routerWatcherInstalled = true
    router.afterEach((to) => {
      if (!state.active) return
      const tour = TOURS[state.tourKey]
      if (!tour?.route) return
      const onTourScreen = tour.route === '/' ? to.path === '/' : (to.path === tour.route || to.path.startsWith(tour.route + '/'))
      if (!onTourScreen) stop()
    })
  }

  async function start(tourKey) {
    const tour = TOURS[tourKey]
    if (!tour) return
    previousFocus = document.activeElement
    state.tourKey = tourKey
    state.steps = tour.steps
    state.index = 0
    state.active = true
    if (tour.route && router.currentRoute.value.path !== tour.route) {
      await router.push(tour.route)
      await new Promise((resolve) => setTimeout(resolve, 400))
    }
    await showStep()
  }

  async function next() {
    if (!state.active) return
    if (isLast.value) return finish()
    state.index += 1
    await showStep()
  }

  async function prev() {
    if (!state.active || isFirst.value) return
    state.index -= 1
    await showStep(-1)
  }

  function finish() {
    if (state.tourKey) localStorage.setItem(DONE_KEY(state.tourKey), '1')
    stop()
  }

  function stop() {
    clearTimeout(pendingTimer)
    state.active = false
    state.tourKey = ''
    state.steps = []
    state.index = 0
    state.rect = null
    nextTick(() => previousFocus?.focus?.())
  }

  /** Replay from the menu: clears the "seen" flag first. */
  async function replay(tourKey) {
    localStorage.removeItem(DONE_KEY(tourKey))
    await start(tourKey)
  }

  /**
   * Offer a tour once per tour key, after the layout mounts. The layout passes
   * the tour for the screen it renders, so the steps always match what is on
   * screen (simple operator tour vs dashboard tour).
   */
  function maybeAutostart(tourKey, delay = 1200) {
    if (state.active) return false // never stack a second tour on top of a running one
    if (localStorage.getItem(DONE_KEY(tourKey))) return false
    clearTimeout(pendingTimer)
    pendingTimer = setTimeout(() => {
      if (state.active) return
      // Never hijack a deep link: only offer the tour when the user is already
      // on the screen this tour describes.
      const path = router.currentRoute.value.path
      const onScreen = tourKey === 'simple' ? path.startsWith('/simple') : path === '/'
      if (onScreen) start(tourKey)
    }, delay)
    return true
  }

  function onViewportChange() {
    if (state.active) measure()
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('resize', onViewportChange)
    window.addEventListener('scroll', onViewportChange, true)
  }

  return {
    state,
    currentStep,
    isFirst,
    isLast,
    total: computed(() => state.steps.length),
    start,
    replay,
    next,
    prev,
    stop,
    finish,
    maybeAutostart,
  }
}
