# Design Document

## Overview

The personal dashboard is a self-contained browser page built entirely from one HTML file, one CSS file (`css/style.css`), and one JavaScript file (`js/app.js`). No build step, no external runtime dependencies, and no network requests for data — everything persists in `window.localStorage`.

The page renders four widgets side-by-side on wide viewports and stacked on narrow ones:

- **Greeting Widget** — current time (12-hour + AM/PM), full date, contextual greeting text ("Good morning / afternoon / evening / night"), and an optional personalised name stored under the key `user_name`.
- **Timer Widget** — Pomodoro countdown timer, default 25 minutes, configurable 1–90 minutes, stored under `timer_duration`.
- **To-Do Widget** — task list with add / edit / complete / delete and duplicate prevention, stored under `tasks` as a JSON array.
- **Links Widget** — quick-link panel with add / delete, each link opening in a new tab, stored under `quick_links` as a JSON array.

A light/dark theme toggle is available globally; the active theme is stored under `theme`. The stored theme is applied before first paint to avoid a flash of the wrong colour scheme.

---

## Architecture

### Module layout

All JavaScript lives in one file (`js/app.js`) divided into clearly demarcated logical sections:

```
js/app.js
  ├── Storage module       — thin wrapper around localStorage (get/set/remove, error handling)
  ├── Theme module         — read/apply/persist theme; runs on DOMContentLoaded before paint
  ├── Greeting module      — clock tick, greeting text, name input/save/clear
  ├── Timer module         — countdown state machine, audio tone, duration config
  ├── Todo module          — task CRUD, duplicate check, LocalStorage sync
  └── Links module         — link CRUD, URL validation, LocalStorage sync
```

No module system (no `import`/`export`) — the file uses an immediately-invoked function expression (IIFE) per module to avoid polluting the global scope, then wires everything together at the bottom of the file inside a `DOMContentLoaded` listener.

### Rendering strategy

The page is server-static HTML. Each widget's skeleton markup exists in `index.html`. JavaScript adds, removes, and updates DOM nodes for dynamic content (task items, link buttons, validation messages). There is no virtual DOM or template engine.

### Persistence strategy

All reads and writes go through the Storage module so that `localStorage` errors are caught in one place. If `localStorage` is unavailable the Storage module returns `null` on reads and surfaces a flag that the calling module uses to display the warning banner.

### Theme application

A `<script>` block in `<head>` (before any stylesheet link) reads `localStorage.getItem('theme')` synchronously and sets a `data-theme` attribute on `<html>`. CSS custom properties keyed to `[data-theme="dark"]` provide the colour overrides. This guarantees the correct theme is set before the browser performs its first paint.

---

## Components and Interfaces

### Storage module

```js
Storage.get(key)          → any | null
Storage.set(key, value)   → boolean        // false if localStorage threw
Storage.remove(key)       → void
Storage.isAvailable()     → boolean
```

### Theme module

```js
Theme.init()              → void   // called once; reads localStorage, sets data-theme
Theme.toggle()            → void   // flips theme, persists, updates toggle indicator
Theme.current()           → 'light' | 'dark'
```

### Greeting module

```js
Greeting.init()           → void   // start clock tick, render greeting + name
Greeting.tick()           → void   // called every minute; updates time + greeting text
Greeting.saveName(name)   → { ok: boolean, error?: string }
Greeting.clearName()      → void
```

#### Clock tick mechanism

On `init`, Greeting schedules the first `tick` to fire at the next wall-clock minute boundary:

```
delay = (60 - seconds) * 1000 - milliseconds
setTimeout(firstTick, delay)
```

Each subsequent tick uses `setInterval(tick, 60_000)`. This keeps the display synchronised to real wall-clock minutes (Requirement 1.3).

#### Greeting text rules

| Hour range | Text |
|---|---|
| 05:00–11:59 | "Good morning" |
| 12:00–17:59 | "Good afternoon" |
| 18:00–20:59 | "Good evening" |
| 21:00–04:59 | "Good night" |

### Timer module

```js
Timer.init()              → void
Timer.start()             → void
Timer.stop()              → void
Timer.reset()             → void
Timer.setDuration(mins)   → { ok: boolean, error?: string }
```

#### Timer state machine

```
IDLE ──start()──▶ RUNNING ──stop()──▶ PAUSED
  ▲                  │                   │
  └──────reset()─────┘◀──────reset()─────┘
                     │
                 reaches 00:00
                     │
                   DONE ──reset()──▶ IDLE
```

- In `RUNNING`: a `setInterval` fires every 1 000 ms and decrements remaining seconds.
- `Start` button is disabled in `RUNNING`; `Stop` button is disabled in `IDLE` and `PAUSED` (Requirements 3.6, 3.7).
- On `DONE`: interval is cleared, alert message displayed in-widget, audio tone plays (Requirements 3.5).

#### Audio tone

A 440 Hz sine wave lasting 1.5 seconds is generated via the [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API) (`AudioContext`, `OscillatorNode`). No external audio file is needed.

### Todo module

```js
Todo.init()               → void
Todo.add(text)            → { ok: boolean, error?: string }
Todo.edit(id, newText)    → { ok: boolean, error?: string }
Todo.complete(id)         → void
Todo.delete(id)           → void
```

Each task is assigned a string ID (`Date.now().toString()`) on creation. Duplicate detection compares `text.trim().toLowerCase()` against all existing tasks' stored text.

### Links module

```js
Links.init()              → void
Links.add(url, label)     → { ok: boolean, errors?: { url?: string, label?: string } }
Links.delete(id)          → void
```

URL validation: `url.trim().toLowerCase().startsWith('http://') || url.trim().toLowerCase().startsWith('https://')`.

---

## Data Models

All values are stored as JSON strings via `JSON.stringify` / `JSON.parse`.

### LocalStorage keys

| Key | Type | Description |
|---|---|---|
| `theme` | `'light' \| 'dark'` | Active colour scheme |
| `user_name` | `string` | Display name (1–50 chars) |
| `timer_duration` | `number` | Session length in minutes (1–90) |
| `tasks` | `Task[]` | Ordered array of to-do tasks |
| `quick_links` | `QuickLink[]` | Ordered array of quick links |

### Task

```ts
interface Task {
  id: string;          // unique, e.g. "1720000000000"
  text: string;        // trimmed, 1–200 chars
  completed: boolean;
}
```

### QuickLink

```ts
interface QuickLink {
  id: string;          // unique, e.g. "1720000000001"
  url: string;         // starts with http:// or https://
  label: string;       // 1–50 chars
}
```

### Validation rules summary

| Field | Rule |
|---|---|
| `user_name` | 1–50 characters |
| `timer_duration` | Integer 1–90 |
| `Task.text` | 1–200 chars after trim; must be unique (case-insensitive, trimmed) |
| `QuickLink.url` | Must start with `http://` or `https://` |
| `QuickLink.label` | 1–50 characters |
| Task list | Max 100 items |
| Quick links list | Max 20 items |

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Task list serialisation round-trip

*For any* array of Task objects with valid ids, text, and completion states, serialising to LocalStorage and deserialising back must produce an array that is structurally equal to the original — same order, same text, same completion state.

**Validates: Requirements 5.3, 10.1**

### Property 2: Whitespace and empty task text is rejected

*For any* string composed entirely of whitespace characters (including the empty string), calling `Todo.add` or `Todo.edit` with that string must return `{ ok: false }` and leave the task list unchanged.

**Validates: Requirements 5.4, 6.5**

### Property 3: Duplicate task detection is case-insensitive and whitespace-normalised

*For any* existing task list and any new task text whose trimmed, lower-cased form matches the trimmed, lower-cased form of an existing task, `Todo.add` must return `{ ok: false }` and not append a new task. The same holds for `Todo.edit` when the edited text would match another existing task.

**Validates: Requirements 7.1, 7.2, 7.3**

### Property 4: Greeting text is a total function over hours 0–23

*For any* integer hour in the range 0–23, `getGreetingText(hour)` must return exactly one of the four strings "Good morning", "Good afternoon", "Good evening", or "Good night" with no gaps and no overlaps.

**Validates: Requirements 1.4, 1.5, 1.6, 1.7**

### Property 5: Quick links serialisation round-trip

*For any* array of QuickLink objects, serialising to LocalStorage and deserialising back must produce an array that is structurally equal to the original — same order, same url, same label.

**Validates: Requirements 8.4, 10.1**

### Property 6: Timer duration validation is total and correct

*For any* integer input `n`, `Timer.setDuration(n)` must return `{ ok: true }` if and only if `1 ≤ n ≤ 90`; for all other inputs (out-of-range integers, non-numeric values) it must return `{ ok: false }` with a non-empty error string.

**Validates: Requirements 4.1, 4.4**

### Property 7: User name validation is total and correct

*For any* string input `s`, `Greeting.saveName(s)` must return `{ ok: true }` if and only if `s.trim().length` is between 1 and 50 inclusive; for all other inputs it must return `{ ok: false }`.

**Validates: Requirements 2.2, 2.3**

### Property 8: Quick link URL and label validation

*For any* `(url, label)` pair, `Links.add(url, label)` must return `{ ok: false }` with a non-empty error for the `url` field when the URL does not start with `http://` or `https://`, and a non-empty error for the `label` field when the label is empty after trimming. When both fields are valid and the list is not full, `{ ok: true }` must be returned.

**Validates: Requirements 8.6**

---

## Error Handling

### LocalStorage unavailability

The Storage module wraps every `localStorage` call in a try/catch. If the call throws (e.g. in a private-browsing context with storage blocked, or when storage quota is exceeded), `Storage.set` returns `false` and sets an internal `unavailable` flag. On the next widget render cycle, if the flag is set, a non-blocking warning banner is injected at the top of the page and kept visible until dismissed or the page reloads (Requirement 10.2).

### Validation errors

Each module's mutating functions return a plain object `{ ok: boolean, error?: string, errors?: object }`. The calling UI code is responsible for displaying inline messages adjacent to the relevant input field and clearing them when the user modifies the input. No global error state is maintained.

### Audio context

The Web Audio API requires a user gesture before `AudioContext` can be created on some browsers. The `AudioContext` is created lazily on the first `Timer.start()` call (which is itself a user gesture), so the audio tone in `DONE` state is always permitted.

### Timer interval drift

`setInterval` can drift over time. The timer tracks `endTime = Date.now() + remainingMs` on each start/resume. Each interval tick recomputes remaining time as `endTime - Date.now()` rather than simply decrementing a counter, preventing accumulated drift.

---

## Testing Strategy

### Approach

This is a pure-browser UI application with no server side. The logic layers (validation, state machines, serialisation, greeting text) are pure or near-pure functions that are well-suited to both unit tests and property-based tests. The rendering/DOM layer is best covered by example-based integration tests.

### Unit tests

Write example-based unit tests (using a lightweight runner such as [QUnit](https://qunitjs.com/) or plain `assert`) for:

- Greeting text bands: each of the four hour ranges, plus the boundary hours (5, 12, 18, 21, 0).
- Task CRUD: add, edit, complete, delete — specific examples verifying DOM output and LocalStorage state.
- Validation: boundary values for name length (0, 1, 50, 51), timer duration (0, 1, 90, 91, NaN, "abc"), task text (empty, whitespace-only, 200-char, 201-char), link URL (missing protocol, `http://`, `https://`), label (empty, 50-char, 51-char).
- Duplicate detection: exact match, case variation, leading/trailing whitespace.
- Theme toggle: light → dark → light cycle; `data-theme` attribute on `<html>`.
- Quick links: add, delete, max-20 enforcement.

### Property-based tests

Use [fast-check](https://fast-check.io/) to verify the correctness properties defined above.

**Setup**: Each property test must run a minimum of **100 iterations**. Tag each test with a comment referencing its design property:

```
// Feature: personal-dashboard, Property N: <property text>
```

**Tests to implement**:

| Property | Generator inputs | Assertion |
|---|---|---|
| P1 — Task round-trip | `fc.array(taskArb)` where `taskArb` generates valid Task objects | `deserialise(serialise(tasks))` deep-equals `tasks` |
| P2 — Empty/whitespace task rejected | `fc.string().filter(s => s.trim() === '')` | `Todo.add(s).ok === false`; list length unchanged |
| P3 — Duplicate detection | Arbitrary task list + a text that is a case/whitespace variant of an existing task | `Todo.add(variant).ok === false` |
| P4 — Greeting coverage | `fc.integer({ min: 0, max: 23 })` | Result is one of the four strings; boundaries correct |
| P5 — Link round-trip | `fc.array(linkArb)` | `deserialise(serialise(links))` deep-equals `links` |
| P6 — Timer duration validation | `fc.integer()` and `fc.string()` | Exactly the range 1–90 returns `ok: true` |
| P7 — Name validation | `fc.string()` | Exactly strings with trimmed length 1–50 return `ok: true` |
| P8 — Link URL/label validation | `fc.string()` pairs | Correct `ok` / error field presence for all combinations |

### Integration / smoke tests

- Load the page in a headless browser (e.g. [Playwright](https://playwright.dev/)) with an empty LocalStorage; verify all four widgets render.
- Seed LocalStorage with tasks, links, name, theme, duration; reload; verify all data is restored (no flash, correct theme, correct task list order).
- Verify no horizontal scrollbar appears at viewport widths 320 px, 768 px, 1280 px, and 2560 px.
- Verify `DOMContentLoaded` fires within 2 seconds on a local server with cache enabled.
