# Implementation Plan: Personal Dashboard

## Overview

Build a self-contained browser dashboard from one HTML file, one CSS file (`css/style.css`), and one JavaScript file (`js/app.js`). All persistence uses `window.localStorage`. The implementation is broken into incremental steps — each step produces runnable, integrated code — ending with all four widgets wired together and fully functional.

## Tasks

- [x] 1. Scaffold project structure and HTML skeleton
  - Create `index.html` with `<!DOCTYPE html>`, `<head>` containing the early-paint theme `<script>` block (reads `localStorage.getItem('theme')`, sets `data-theme` on `<html>` before any stylesheet link), a `<link>` to `css/style.css`, and a `<script defer>` tag pointing to `js/app.js`
  - Add `<body>` with four widget sections (`#greeting-widget`, `#timer-widget`, `#todo-widget`, `#links-widget`) and a `#theme-toggle` button in the page header
  - Create `css/style.css` as an empty file and `js/app.js` as an empty file
  - Add a `#storage-warning` banner element (hidden by default) for the LocalStorage unavailability warning
  - _Requirements: 11.4_

- [x] 2. Implement the Storage module
  - [x] 2.1 Write the Storage IIFE in `js/app.js`
    - Implement `Storage.get(key)`, `Storage.set(key, value)`, `Storage.remove(key)`, and `Storage.isAvailable()` wrapping every `localStorage` call in try/catch
    - `Storage.set` returns `false` on failure and sets an internal `unavailable` flag; `Storage.get` returns `null` on failure
    - _Requirements: 10.1, 10.2_

  - [ ]* 2.2 Write unit tests for the Storage module
    - Test `get`/`set`/`remove` with valid keys and values
    - Test that `set` returns `false` and `isAvailable()` returns `false` when `localStorage` is stubbed to throw
    - _Requirements: 10.1, 10.2_

- [x] 3. Implement the Theme module and CSS custom properties
  - [x] 3.1 Write the Theme IIFE in `js/app.js`
    - Implement `Theme.init()` (reads storage, sets `data-theme`), `Theme.toggle()` (flips theme, persists, updates toggle button indicator), and `Theme.current()`
    - Wire `Theme.init()` and the toggle button click to `Theme.toggle()` inside the `DOMContentLoaded` listener
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5_

  - [x] 3.2 Add CSS custom properties and responsive layout to `css/style.css`
    - Define `--color-*` variables on `:root` (light defaults) and overrides under `[data-theme="dark"]`
    - Add a CSS Grid or Flexbox layout: four columns on wide viewports, single column below ~768 px, covering 320 px–2560 px with no horizontal scrollbar
    - Style the `#storage-warning` banner, the theme toggle, and each widget container
    - _Requirements: 9.1, 11.1_

  - [ ]* 3.3 Write unit tests for the Theme module
    - Test light → dark → light cycle; verify `data-theme` attribute changes on `<html>` and that the value is persisted in Storage
    - _Requirements: 9.1, 9.3_

- [x] 4. Implement the Greeting module
  - [x] 4.1 Write the Greeting IIFE in `js/app.js`
    - Implement `Greeting.init()`: render current time (12-hour + AM/PM), full date, greeting text, and stored `user_name` if present; schedule first tick at the next wall-clock minute boundary using `setTimeout`, then repeat with `setInterval(tick, 60_000)`
    - Implement `Greeting.tick()`: update time and re-evaluate greeting text band
    - Implement `Greeting.saveName(name)`: validate 1–50 trimmed chars, persist under `user_name`, update greeting display; return `{ ok: false }` with error on failure
    - Implement `Greeting.clearName()`: remove `user_name` from storage, revert greeting display
    - Define the pure helper `getGreetingText(hour)` covering 0–23 with the four bands (05–11 morning, 12–17 afternoon, 18–20 evening, 21–04 night)
    - Wire the name input, save button/Enter key, and clear button to their handlers inside `DOMContentLoaded`
    - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_

  - [ ]* 4.2 Write property test for greeting text coverage (Property 4)
    - **Property 4: Greeting text is a total function over hours 0–23**
    - **Validates: Requirements 1.4, 1.5, 1.6, 1.7**
    - Use `fc.integer({ min: 0, max: 23 })`; assert result is one of the four strings with no gaps or overlaps, and correct band boundaries

  - [ ]* 4.3 Write property test for user name validation (Property 7)
    - **Property 7: User name validation is total and correct**
    - **Validates: Requirements 2.2, 2.3**
    - Use `fc.string()`; assert `Greeting.saveName(s).ok === true` iff `s.trim().length` is 1–50

  - [ ]* 4.4 Write unit tests for the Greeting module
    - Test boundary hours: 5, 11, 12, 17, 18, 20, 21, 0, 4
    - Test `saveName` with length 0, 1, 50, 51 and whitespace-only strings
    - Test that `clearName` removes the display suffix and storage entry
    - _Requirements: 1.4–1.7, 2.2, 2.3, 2.6, 2.7_

- [x] 5. Checkpoint — verify greeting and theme
  - Ensure all tests pass, ask the user if questions arise.

- [x] 6. Implement the Timer module
  - [x] 6.1 Write the Timer IIFE in `js/app.js`
    - Implement the state machine: `IDLE → RUNNING → PAUSED → IDLE` with a `DONE` terminal state
    - `Timer.start()`: create `AudioContext` lazily; set `endTime = Date.now() + remainingMs`; start `setInterval` computing remaining time as `endTime - Date.now()` on each tick to prevent drift
    - `Timer.stop()`: pause countdown, preserve remaining time
    - `Timer.reset()`: clear interval, restore configured duration
    - `Timer.setDuration(mins)`: validate integer 1–90; persist under `timer_duration`; return `{ ok: boolean, error? }`
    - On `DONE`: clear interval, display in-widget alert, play 440 Hz sine wave for 1.5 s via `OscillatorNode`
    - Disable Start button in `RUNNING`; disable Stop button in `IDLE`/`PAUSED`
    - Wire all controls inside `DOMContentLoaded`; initialise display from stored `timer_duration` or default 25
    - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 4.1, 4.2, 4.3, 4.4, 4.5_

  - [ ]* 6.2 Write property test for timer duration validation (Property 6)
    - **Property 6: Timer duration validation is total and correct**
    - **Validates: Requirements 4.1, 4.4**
    - Use `fc.integer()` and `fc.string()`; assert `Timer.setDuration(n).ok === true` iff `1 ≤ n ≤ 90`; all other inputs return `{ ok: false }` with non-empty error

  - [ ]* 6.3 Write unit tests for the Timer module
    - Test that countdown initialises to 25:00 (default) and to stored duration on load
    - Test state transitions: start → running, stop → paused, reset from running/paused, DONE state at 00:00
    - Test duration validation boundaries: 0, 1, 90, 91, NaN, `"abc"`
    - Test that Start is disabled while running and Stop is disabled while idle/paused
    - _Requirements: 3.1–3.7, 4.1–4.5_

- [x] 7. Implement the Todo module
  - [x] 7.1 Write the Todo IIFE in `js/app.js`
    - Implement `Todo.init()`: load tasks from storage, render list in original insertion order
    - Implement `Todo.add(text)`: trim, validate non-empty and ≤200 chars, check list size ≤100, check duplicate (case-insensitive trimmed comparison), assign `id = Date.now().toString()`, persist, render; return `{ ok: boolean, error? }`
    - Implement `Todo.edit(id, newText)`: validate non-empty, check duplicate against other tasks, persist, re-render; return `{ ok: boolean, error? }`
    - Implement `Todo.complete(id)`: toggle `completed` flag, apply/remove strikethrough, persist
    - Implement `Todo.delete(id)`: remove from array, remove DOM node, persist
    - Wire the add input (Enter key + submit button), edit/complete/delete controls inside `DOMContentLoaded`
    - Display inline validation messages adjacent to the relevant input; clear them on next input change
    - _Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5, 7.1, 7.2, 7.3, 7.4_

  - [ ]* 7.2 Write property test for task list serialisation round-trip (Property 1)
    - **Property 1: Task list serialisation round-trip**
    - **Validates: Requirements 5.3, 10.1**
    - Use `fc.array(taskArb)` where `taskArb` generates valid Task objects; assert `deserialise(serialise(tasks))` deep-equals `tasks`

  - [ ]* 7.3 Write property test for empty/whitespace task rejection (Property 2)
    - **Property 2: Whitespace and empty task text is rejected**
    - **Validates: Requirements 5.4, 6.5**
    - Use `fc.string().filter(s => s.trim() === '')`; assert `Todo.add(s).ok === false` and list length is unchanged

  - [ ]* 7.4 Write property test for duplicate detection (Property 3)
    - **Property 3: Duplicate task detection is case-insensitive and whitespace-normalised**
    - **Validates: Requirements 7.1, 7.2, 7.3**
    - Generate an arbitrary task list and a text that is a case/whitespace variant of an existing task; assert `Todo.add(variant).ok === false`

  - [ ]* 7.5 Write unit tests for the Todo module
    - Test add, edit, complete, delete with specific examples; verify DOM output and LocalStorage state
    - Test validation boundaries: empty text, whitespace-only, 200-char (valid), 201-char (invalid)
    - Test duplicate detection: exact match, case variation, leading/trailing whitespace
    - Test max-100 enforcement
    - _Requirements: 5.1–5.4, 6.1–6.5, 7.1–7.4_

- [x] 8. Implement the Links module
  - [x] 8.1 Write the Links IIFE in `js/app.js`
    - Implement `Links.init()`: load links from storage, render as labeled buttons
    - Implement `Links.add(url, label)`: validate URL starts with `http://` or `https://` (case-insensitive trimmed), validate label 1–50 chars, check list size ≤20, assign id, persist, render; return `{ ok: boolean, errors?: { url?, label? } }`
    - Implement `Links.delete(id)`: remove from array, remove DOM node, persist
    - Each rendered link opens its URL with `target="_blank"` and `rel="noopener noreferrer"`
    - Display separate inline validation messages for URL and label fields; clear on next input change
    - Wire add form (submit button) and delete controls inside `DOMContentLoaded`
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7_

  - [ ]* 8.2 Write property test for quick links serialisation round-trip (Property 5)
    - **Property 5: Quick links serialisation round-trip**
    - **Validates: Requirements 8.4, 10.1**
    - Use `fc.array(linkArb)`; assert `deserialise(serialise(links))` deep-equals `links`

  - [ ]* 8.3 Write property test for quick link URL and label validation (Property 8)
    - **Property 8: Quick link URL and label validation**
    - **Validates: Requirements 8.6**
    - Use `fc.string()` pairs; assert correct `ok` / error field presence for all combinations of valid/invalid url and label

  - [ ]* 8.4 Write unit tests for the Links module
    - Test add with valid url + label; test delete; test that link opens in new tab
    - Test URL validation: missing protocol, `http://`, `https://`, mixed-case protocol
    - Test label validation: empty, 50-char (valid), 51-char (invalid)
    - Test max-20 enforcement
    - _Requirements: 8.1–8.7_

- [x] 9. Implement the LocalStorage unavailability warning
  - Add logic inside the Storage module (or in the `DOMContentLoaded` wiring) to show the `#storage-warning` banner whenever `Storage.isAvailable()` returns `false` or any `Storage.set` call returns `false`
  - Wire the banner's dismiss button to hide it
  - _Requirements: 10.2_

- [x] 10. Final wiring, styling, and polish
  - [x] 10.1 Complete widget markup and CSS
    - Add all remaining HTML elements inside each widget section (time/date spans, name input + save/clear buttons, timer display + Start/Stop/Reset/duration-input controls, todo input + list container, links input pair + list container)
    - Apply widget-specific CSS: timer digit display, task strikethrough, link button styles, inline validation message styles, theme-toggle indicator, responsive adjustments for narrow viewports
    - _Requirements: 1.1, 2.1, 3.1, 5.1, 8.1, 9.1, 11.1_

  - [x] 10.2 Wire all modules together in the DOMContentLoaded listener
    - Call `Theme.init()`, `Greeting.init()`, `Timer.init()`, `Todo.init()`, `Links.init()` in order
    - Confirm no module leaks globals; each IIFE exposes only its public API
    - Verify the early-paint `<script>` in `<head>` reads `theme` before any stylesheet renders
    - _Requirements: 9.4, 11.2, 11.3_

  - [ ]* 10.3 Write integration smoke tests
    - Use Playwright to load the page with empty LocalStorage; verify all four widgets render
    - Seed LocalStorage with tasks, links, name, theme, duration; reload; verify all data restored with no flash
    - Verify no horizontal scrollbar at 320 px, 768 px, 1280 px, and 2560 px viewport widths
    - Verify `DOMContentLoaded` fires within 2 seconds
    - _Requirements: 11.1, 11.2, 11.3_

- [-] 11. Final checkpoint — Ensure all tests pass
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for a faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at logical breaks
- Property tests (Properties 1–8) validate universal correctness guarantees; unit tests cover specific examples and boundaries
- The early-paint theme script in `<head>` is critical — it must run before the first stylesheet link to prevent a flash of the wrong colour scheme (Requirement 9.4)
- All modules use IIFEs with no `import`/`export`; wiring happens in a single `DOMContentLoaded` listener at the bottom of `js/app.js`
- `AudioContext` is created lazily on the first `Timer.start()` call to satisfy browser autoplay policies

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2.1"] },
    { "id": 2, "tasks": ["2.2", "3.1"] },
    { "id": 3, "tasks": ["3.2", "3.3"] },
    { "id": 4, "tasks": ["4.1"] },
    { "id": 5, "tasks": ["4.2", "4.3", "4.4"] },
    { "id": 6, "tasks": ["5"] },
    { "id": 7, "tasks": ["6.1"] },
    { "id": 8, "tasks": ["6.2", "6.3", "7.1"] },
    { "id": 9, "tasks": ["7.2", "7.3", "7.4", "7.5"] },
    { "id": 10, "tasks": ["8.1"] },
    { "id": 11, "tasks": ["8.2", "8.3", "8.4", "9"] },
    { "id": 12, "tasks": ["10.1", "10.2"] },
    { "id": 13, "tasks": ["10.3"] },
    { "id": 14, "tasks": ["11"] }
  ]
}
```
