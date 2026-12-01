/* =============================================================================
   Storage module
   Thin wrapper around localStorage. Every call is guarded by try/catch so the
   rest of the app never has to handle storage exceptions directly.
   Requirements: 10.1, 10.2
   ============================================================================= */
const Storage = (() => {
  let _unavailable = false;

  /**
   * Read a value from localStorage.
   * Returns the parsed value, or null if the key is absent or an error occurs.
   * @param {string} key
   * @returns {any|null}
   */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return null;
      return JSON.parse(raw);
    } catch (_err) {
      return null;
    }
  }

  /**
   * Write a value to localStorage.
   * Returns true on success, false on failure (and marks storage as unavailable).
   * @param {string} key
   * @param {any} value
   * @returns {boolean}
   */
  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (_err) {
      _unavailable = true;
      return false;
    }
  }

  /**
   * Remove a key from localStorage.
   * Silently swallows any exception.
   * @param {string} key
   * @returns {void}
   */
  function remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (_err) {
      // Nothing to do — key may already be gone or storage is broken.
    }
  }

  /**
   * Returns false if any previous set() call threw, true otherwise.
   * @returns {boolean}
   */
  function isAvailable() {
    return !_unavailable;
  }

  return { get, set, remove, isAvailable };
})();

/* =============================================================================
   Theme module
   Reads, applies, toggles, and persists the light/dark colour scheme.
   Requirements: 9.1, 9.2, 9.3, 9.4, 9.5
   ============================================================================= */
const Theme = (() => {
  const STORAGE_KEY = 'theme';
  const DEFAULT_THEME = 'light';

  /** Icons displayed on the toggle button for each theme. */
  const ICONS = { light: '🌙', dark: '☀️' };

  /**
   * Return the currently active theme by reading the body class list.
   * Falls back to the default if the class is absent.
   * @returns {'light'|'dark'}
   */
  function current() {
    return document.body.classList.contains('dark-theme') ? 'dark' : 'light';
  }

  /**
   * Apply a theme: toggle the `dark-theme` class on <body>, persist to
   * Storage, and update the toggle button's aria-label and icon.
   * @param {'light'|'dark'} theme
   */
  function _apply(theme) {
    document.body.classList.toggle('dark-theme', theme === 'dark');
    Storage.set(STORAGE_KEY, theme);

    const btn = document.getElementById('theme-toggle');
    if (btn) {
      // Show the icon for the *opposite* theme (what the button will switch to)
      const nextTheme = theme === 'dark' ? 'light' : 'dark';
      btn.textContent = ICONS[nextTheme];
      btn.setAttribute(
        'aria-label',
        theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'
      );
    }
  }

  /**
   * Read stored theme from LocalStorage and apply it.
   * Falls back to the light theme if nothing is stored (Requirement 9.5).
   * Called once on DOMContentLoaded.
   * @returns {void}
   */
  function init() {
    const stored = Storage.get(STORAGE_KEY);
    const theme =
      stored === 'dark' || stored === 'light' ? stored : DEFAULT_THEME;
    _apply(theme);
  }

  /**
   * Flip the active theme, persist it, and update the toggle indicator.
   * Requirement 9.2 (applied within 100 ms) is naturally satisfied because
   * setAttribute on <html> is synchronous.
   * @returns {void}
   */
  function toggle() {
    const next = current() === 'dark' ? 'light' : 'dark';
    _apply(next);
  }

  return { init, toggle, current };
})();

/* =============================================================================
   Greeting module
   Displays the current time (12-hour + AM/PM), full date, contextual greeting
   text, and an optional personalised name stored under the key `user_name`.
   The clock ticks once per wall-clock minute (synchronised to minute boundaries).
   Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 1.8, 2.1, 2.2, 2.3,
                 2.4, 2.5, 2.6, 2.7
   ============================================================================= */

/**
 * Pure helper — maps an integer hour (0–23) to a contextual greeting string.
 * Covers all 24 hours with no gaps and no overlaps (Design Property 4).
 *
 * Bands:
 *   05–11 → "Good morning"
 *   12–17 → "Good afternoon"
 *   18–20 → "Good evening"
 *   21–04 → "Good night"
 *
 * @param {number} hour  Integer in range 0–23.
 * @returns {'Good morning'|'Good afternoon'|'Good evening'|'Good night'}
 */
function getGreetingText(hour) {
  if (hour >= 5 && hour <= 11) return 'Good morning';
  if (hour >= 12 && hour <= 17) return 'Good afternoon';
  if (hour >= 18 && hour <= 20) return 'Good evening';
  return 'Good night'; // 21–23 and 0–4
}

const Greeting = (() => {
  const NAME_KEY = 'user_name';
  let _intervalId = null;

  // ── DOM helpers ────────────────────────────────────────────────────────────

  function _el(id) {
    return document.getElementById(id);
  }

  // ── Rendering helpers ──────────────────────────────────────────────────────

  /**
   * Format a Date to a 12-hour time string with AM/PM (e.g. "9:05 AM").
   * Requirement 1.1
   * @param {Date} now
   * @returns {string}
   */
  function _formatTime(now) {
    let hours = now.getHours();
    const minutes = now.getMinutes();
    const ampm = hours >= 12 ? 'PM' : 'AM';
    hours = hours % 12 || 12; // Convert 0 → 12
    const mm = String(minutes).padStart(2, '0');
    return `${hours}:${mm} ${ampm}`;
  }

  /**
   * Format a Date to a full date string (e.g. "Monday, 14 July 2025").
   * Requirement 1.2
   * @param {Date} now
   * @returns {string}
   */
  function _formatDate(now) {
    return now.toLocaleDateString('en-GB', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }

  /**
   * Build the greeting text, appending the stored name if present.
   * Requirements 2.4, 2.5
   * @param {Date} now
   * @returns {string}
   */
  function _buildGreeting(now) {
    const base = getGreetingText(now.getHours());
    const storedName = Storage.get(NAME_KEY);
    if (storedName && typeof storedName === 'string' && storedName.trim().length > 0) {
      return `${base}, ${storedName.trim()}!`;
    }
    return base;
  }

  /**
   * Push the current time, date, and greeting into the DOM.
   * @param {Date} now
   */
  function _render(now) {
    const timeEl = _el('greeting-time');
    const dateEl = _el('greeting-date');
    const textEl = _el('greeting-text');

    if (timeEl) timeEl.textContent = _formatTime(now);
    if (dateEl) dateEl.textContent = _formatDate(now);
    if (textEl) textEl.textContent = _buildGreeting(now);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Start the greeting widget: render immediately, then schedule ticks at each
   * wall-clock minute boundary.
   * Requirements: 1.1, 1.2, 1.3
   */
  function init() {
    const now = new Date();
    _render(now);

    // Schedule first tick at the next wall-clock minute boundary.
    // delay = milliseconds remaining in the current minute
    const secondsElapsed = now.getSeconds();
    const msElapsed = now.getMilliseconds();
    const msUntilNextMinute = (60 - secondsElapsed) * 1000 - msElapsed;

    setTimeout(() => {
      tick();
      // After the first aligned tick, repeat every 60 seconds.
      _intervalId = setInterval(tick, 60_000);
    }, msUntilNextMinute);
  }

  /**
   * Update the time display and re-evaluate the greeting text band.
   * Called by the internal timer; also callable externally for testing.
   * Requirements: 1.3, 1.8
   */
  function tick() {
    _render(new Date());
  }

  /**
   * Validate, persist, and display a user name.
   * Returns { ok: true } on success, { ok: false, error: string } on failure.
   * Requirements: 2.1, 2.2, 2.3
   * @param {string} name
   * @returns {{ ok: boolean, error?: string }}
   */
  function saveName(name) {
    if (typeof name !== 'string') {
      return { ok: false, error: 'Name must be a string.' };
    }
    const trimmed = name.trim();
    if (trimmed.length === 0) {
      return { ok: false, error: 'Name must not be empty.' };
    }
    if (trimmed.length > 50) {
      return { ok: false, error: 'Name must be 50 characters or fewer.' };
    }
    Storage.set(NAME_KEY, trimmed);
    // Re-render greeting text to reflect the saved name immediately.
    _render(new Date());
    return { ok: true };
  }

  /**
   * Remove the stored user name and revert the greeting to the plain text form.
   * Requirements: 2.6, 2.7
   */
  function clearName() {
    Storage.remove(NAME_KEY);
    _render(new Date());
  }

  return { init, tick, saveName, clearName };
})();

/* =============================================================================
   Timer module
   Pomodoro countdown timer with IDLE → RUNNING → PAUSED → IDLE state machine
   and a DONE terminal state. Configurable duration 1–90 minutes stored under
   `timer_duration`. Audio tone via Web Audio API on session end.
   Requirements: 3.1–3.7, 4.1–4.5
   ============================================================================= */
const Timer = (() => {
  const DURATION_KEY = 'timer_duration';
  const DEFAULT_DURATION_MINS = 25;

  // State machine
  const STATE = { IDLE: 'IDLE', RUNNING: 'RUNNING', PAUSED: 'PAUSED', DONE: 'DONE' };
  let _state = STATE.IDLE;

  // Time tracking — anti-drift via endTime (Design: Error Handling / Timer drift)
  let _configuredMins = DEFAULT_DURATION_MINS; // currently configured session length
  let _remainingMs = DEFAULT_DURATION_MINS * 60 * 1000; // time left when paused/idle
  let _endTime = 0;      // Date.now() + remainingMs at the moment RUNNING starts
  let _intervalId = null;

  // Web Audio context — created lazily on first start() (must be inside a user gesture)
  let _audioCtx = null;

  // ── DOM helpers ────────────────────────────────────────────────────────────

  function _el(id) { return document.getElementById(id); }

  // ── Rendering ─────────────────────────────────────────────────────────────

  /**
   * Format milliseconds to "MM:SS".
   * @param {number} ms
   * @returns {string}
   */
  function _msToDisplay(ms) {
    const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
    const m = Math.floor(totalSeconds / 60);
    const s = totalSeconds % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  /**
   * Push current remaining time to the display element.
   * @param {number} ms
   */
  function _renderDisplay(ms) {
    const el = _el('timer-display');
    if (el) el.textContent = _msToDisplay(ms);
  }

  /**
   * Update Start/Stop button disabled states to reflect the current state.
   * - Start disabled in RUNNING (Req 3.6)
   * - Stop disabled in IDLE and PAUSED (Req 3.7)
   */
  function _updateButtons() {
    const startBtn = _el('timer-start-btn');
    const stopBtn  = _el('timer-stop-btn');
    if (startBtn) startBtn.disabled = (_state === STATE.RUNNING || _state === STATE.DONE);
    if (stopBtn)  stopBtn.disabled  = (_state === STATE.IDLE || _state === STATE.PAUSED || _state === STATE.DONE);
  }

  /**
   * Show or hide the session-end alert.
   * @param {boolean} visible
   */
  function _showAlert(visible) {
    const el = _el('timer-alert');
    if (el) el.hidden = !visible;
  }

  // ── Audio ─────────────────────────────────────────────────────────────────

  /**
   * Play a 440 Hz sine wave for 1.5 seconds (Req 3.5, Design: Audio tone).
   * Uses the lazily-created AudioContext so the browser permission is satisfied.
   */
  function _playTone() {
    try {
      if (!_audioCtx) return; // Should never happen — created on start()
      const osc = _audioCtx.createOscillator();
      const gain = _audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, _audioCtx.currentTime);
      // Fade out gently to avoid a click artefact
      gain.gain.setValueAtTime(0.3, _audioCtx.currentTime);
      gain.gain.linearRampToValueAtTime(0, _audioCtx.currentTime + 1.5);
      osc.connect(gain);
      gain.connect(_audioCtx.destination);
      osc.start(_audioCtx.currentTime);
      osc.stop(_audioCtx.currentTime + 1.5);
    } catch (_err) {
      // Audio failure is non-fatal; alert is still shown
    }
  }

  // ── Internal tick ─────────────────────────────────────────────────────────

  /**
   * Called every second while RUNNING.
   * Recomputes remaining time against endTime to prevent drift.
   */
  function _tick() {
    const remaining = _endTime - Date.now();
    if (remaining <= 0) {
      // Session complete
      _clearInterval();
      _remainingMs = 0;
      _state = STATE.DONE;
      _renderDisplay(0);
      _updateButtons();
      _showAlert(true);
      _playTone();
    } else {
      _remainingMs = remaining;
      _renderDisplay(remaining);
    }
  }

  function _clearInterval() {
    if (_intervalId !== null) {
      clearInterval(_intervalId);
      _intervalId = null;
    }
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Initialise the timer widget: load persisted duration and render display.
   * Called once on DOMContentLoaded.
   */
  function init() {
    const stored = Storage.get(DURATION_KEY);
    if (typeof stored === 'number' && Number.isInteger(stored) && stored >= 1 && stored <= 90) {
      _configuredMins = stored;
    }
    _remainingMs = _configuredMins * 60 * 1000;

    const durationInput = _el('timer-duration-input');
    if (durationInput) durationInput.value = _configuredMins;

    _renderDisplay(_remainingMs);
    _updateButtons();
    _showAlert(false);
  }

  /**
   * Start (or resume) the countdown.
   * Creates AudioContext lazily (this call IS the user gesture — Req 3.2).
   * State: IDLE → RUNNING, PAUSED → RUNNING
   */
  function start() {
    if (_state === STATE.RUNNING || _state === STATE.DONE) return;

    // Lazy AudioContext creation (Design: Audio context section)
    if (!_audioCtx) {
      try {
        _audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (_err) {
        // Audio unavailable; continue without it
      }
    }

    _state = STATE.RUNNING;
    _endTime = Date.now() + _remainingMs;
    _showAlert(false);
    _intervalId = setInterval(_tick, 1000);
    _updateButtons();
  }

  /**
   * Pause the countdown, preserving remaining time.
   * State: RUNNING → PAUSED (Req 3.3)
   */
  function stop() {
    if (_state !== STATE.RUNNING) return;
    _clearInterval();
    // Snapshot remaining time accurately at pause moment
    _remainingMs = Math.max(0, _endTime - Date.now());
    _state = STATE.PAUSED;
    _renderDisplay(_remainingMs);
    _updateButtons();
  }

  /**
   * Stop the countdown and restore the configured duration.
   * Works from any state (Req 3.4).
   * State: * → IDLE
   */
  function reset() {
    _clearInterval();
    _state = STATE.IDLE;
    _remainingMs = _configuredMins * 60 * 1000;
    _renderDisplay(_remainingMs);
    _updateButtons();
    _showAlert(false);
  }

  /**
   * Validate and persist a new session duration.
   * If the timer is currently RUNNING, stops it and applies the new duration (Req 4.5).
   * @param {number} mins  Must be an integer 1–90 (Req 4.1, 4.4)
   * @returns {{ ok: boolean, error?: string }}
   */
  function setDuration(mins) {
    // Validate: must be an integer in 1–90
    if (
      typeof mins !== 'number' ||
      !Number.isInteger(mins) ||
      mins < 1 ||
      mins > 90
    ) {
      return { ok: false, error: 'Duration must be a whole number between 1 and 90.' };
    }

    // If currently running, stop first (Req 4.5)
    if (_state === STATE.RUNNING) {
      _clearInterval();
    }

    _configuredMins = mins;
    _remainingMs = mins * 60 * 1000;
    _state = STATE.IDLE;

    Storage.set(DURATION_KEY, mins); // persist (Req 4.2)

    _renderDisplay(_remainingMs);
    _updateButtons();
    _showAlert(false);

    return { ok: true };
  }

  return { init, start, stop, reset, setDuration };
})();

/* =============================================================================
   Todo module
   Task list with add / edit / complete / delete, duplicate prevention, and
   LocalStorage persistence.  Each task is a plain object { id, text, completed }.
   Requirements: 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5,
                 7.1, 7.2, 7.3, 7.4
   ============================================================================= */
const Todo = (() => {
  const STORAGE_KEY = 'tasks';
  const MAX_TASKS = 100;
  const MAX_TEXT_LEN = 200;

  /** In-memory task list; kept in insertion order. */
  let _tasks = [];

  // ── Persistence ────────────────────────────────────────────────────────────

  function _load() {
    const stored = Storage.get(STORAGE_KEY);
    _tasks = Array.isArray(stored) ? stored : [];
  }

  function _save() {
    Storage.set(STORAGE_KEY, _tasks);
  }

  // ── DOM helpers ────────────────────────────────────────────────────────────

  function _el(id) { return document.getElementById(id); }

  // ── Duplicate check ────────────────────────────────────────────────────────

  /**
   * Returns true if `text` (trimmed, lowercased) matches any task in `list`.
   * Pass `excludeId` to skip the task being edited.
   * @param {string} text
   * @param {string|null} excludeId
   * @returns {boolean}
   */
  function _isDuplicate(text, excludeId) {
    const normalised = text.trim().toLowerCase();
    return _tasks.some(
      (t) => t.id !== excludeId && t.text.trim().toLowerCase() === normalised
    );
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  /**
   * Build and return an <li> element for a single task.
   * Uses a closure over the task id for event wiring.
   * @param {{ id: string, text: string, completed: boolean }} task
   * @returns {HTMLLIElement}
   */
  function _buildItem(task) {
    const li = document.createElement('li');
    li.classList.add('todo-item');
    li.dataset.id = task.id;
    if (task.completed) li.classList.add('todo-completed');

    // ── Complete button ──────────────────────────────────────────────────────
    const completeBtn = document.createElement('button');
    completeBtn.type = 'button';
    completeBtn.className = 'todo-btn-complete';
    completeBtn.setAttribute(
      'aria-label',
      task.completed ? 'Mark as incomplete' : 'Mark as complete'
    );
    completeBtn.textContent = task.completed ? '✅' : '⬜';
    completeBtn.addEventListener('click', () => Todo.toggle(task.id));

    // ── Item body (text + inline error) ─────────────────────────────────────
    const body = document.createElement('div');
    body.className = 'todo-item-body';

    const textSpan = document.createElement('span');
    textSpan.className = 'todo-text';
    textSpan.textContent = task.text;

    const errorP = document.createElement('p');
    errorP.className = 'todo-item-error error-msg';
    errorP.setAttribute('role', 'alert');
    errorP.setAttribute('aria-live', 'polite');
    errorP.hidden = true;

    body.appendChild(textSpan);
    body.appendChild(errorP);

    // ── Edit button ──────────────────────────────────────────────────────────
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'todo-btn-edit';
    editBtn.setAttribute('aria-label', 'Edit task');
    editBtn.textContent = '✏️';

    editBtn.addEventListener('click', () => {
      _startInlineEdit(li, task.id, task.text);
    });

    // ── Delete button ────────────────────────────────────────────────────────
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'todo-btn-delete';
    deleteBtn.setAttribute('aria-label', 'Delete task');
    deleteBtn.textContent = '🗑️';
    deleteBtn.addEventListener('click', () => Todo.delete(task.id));

    li.appendChild(completeBtn);
    li.appendChild(body);
    li.appendChild(editBtn);
    li.appendChild(deleteBtn);

    return li;
  }

  /**
   * Replace the task text span and edit button with an inline input + save button.
   * On Enter or Save: validate, call Todo.edit, re-render on success.
   * @param {HTMLLIElement} li
   * @param {string} id
   * @param {string} currentText
   */
  function _startInlineEdit(li, id, currentText) {
    // Find existing elements inside li
    const body    = li.querySelector('.todo-item-body');
    const textSpan = li.querySelector('.todo-text');
    const editBtn  = li.querySelector('.todo-btn-edit');
    const errorP   = li.querySelector('.todo-item-error');

    // Replace text span with input
    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'todo-edit-input';
    input.maxLength = MAX_TEXT_LEN;
    input.value = currentText;
    textSpan.replaceWith(input);
    input.focus();
    input.select();

    // Replace edit button with save button
    const saveBtn = document.createElement('button');
    saveBtn.type = 'button';
    saveBtn.className = 'todo-btn-save';
    saveBtn.setAttribute('aria-label', 'Save task');
    saveBtn.textContent = '💾';
    editBtn.replaceWith(saveBtn);

    function _doSave() {
      const result = Todo.edit(id, input.value);
      if (!result.ok) {
        // Show inline error on the item
        if (errorP) {
          errorP.textContent = result.error || 'Invalid task text.';
          errorP.hidden = false;
        }
      }
      // On success, _render() will rebuild the entire list; nothing more to do here.
    }

    saveBtn.addEventListener('click', _doSave);

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        _doSave();
      }
    });

    // Clear inline error when user modifies input (Requirement 7.4)
    input.addEventListener('input', () => {
      if (errorP) {
        errorP.textContent = '';
        errorP.hidden = true;
      }
    });
  }

  /**
   * Re-render the entire task list from _tasks.
   * Clears the <ul> and rebuilds it in insertion order (Requirement 5.3).
   */
  function _render() {
    const ul = _el('todo-list');
    if (!ul) return;
    ul.innerHTML = '';
    _tasks.forEach((task) => {
      ul.appendChild(_buildItem(task));
    });
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Load tasks from LocalStorage and render the list.
   * Called once on DOMContentLoaded.
   */
  function init() {
    _load();
    _render();
  }

  /**
   * Add a new task.
   * Validates non-empty trimmed text, length ≤200, no duplicates, list size ≤100.
   * @param {string} text
   * @returns {{ ok: boolean, error?: string }}
   */
  function add(text) {
    if (typeof text !== 'string') {
      return { ok: false, error: 'Task text must be a string.' };
    }
    const trimmed = text.trim();
    if (trimmed.length === 0) {
      return { ok: false, error: 'Task must not be empty.' };
    }
    if (trimmed.length > MAX_TEXT_LEN) {
      return { ok: false, error: `Task must be ${MAX_TEXT_LEN} characters or fewer.` };
    }
    if (_tasks.length >= MAX_TASKS) {
      return { ok: false, error: `The list is full (maximum ${MAX_TASKS} tasks).` };
    }
    if (_isDuplicate(trimmed, null)) {
      return { ok: false, error: 'This task already exists.' };
    }

    const task = { id: Date.now().toString(), text: trimmed, completed: false };
    _tasks.push(task);
    _save();
    _render();
    return { ok: true };
  }

  /**
   * Edit an existing task's text.
   * Validates non-empty trimmed text and no duplicates among other tasks.
   * @param {string} id
   * @param {string} newText
   * @returns {{ ok: boolean, error?: string }}
   */
  function edit(id, newText) {
    if (typeof newText !== 'string') {
      return { ok: false, error: 'Task text must be a string.' };
    }
    const trimmed = newText.trim();
    if (trimmed.length === 0) {
      return { ok: false, error: 'Task must not be empty.' };
    }
    if (trimmed.length > MAX_TEXT_LEN) {
      return { ok: false, error: `Task must be ${MAX_TEXT_LEN} characters or fewer.` };
    }
    if (_isDuplicate(trimmed, id)) {
      return { ok: false, error: 'This task already exists.' };
    }

    const task = _tasks.find((t) => t.id === id);
    if (!task) {
      return { ok: false, error: 'Task not found.' };
    }

    task.text = trimmed;
    _save();
    _render();
    return { ok: true };
  }

  /**
   * Toggle the completion state of a task.
   * Applies / removes the strikethrough class and persists.
   * Requirements: 6.2, 6.3
   * @param {string} id
   */
  function toggle(id) {
    const task = _tasks.find((t) => t.id === id);
    if (!task) return;
    task.completed = !task.completed;
    _save();
    _render();
  }

  /**
   * Remove a task from the list and from LocalStorage.
   * Requirement: 6.4
   * @param {string} id
   */
  function del(id) {
    const idx = _tasks.findIndex((t) => t.id === id);
    if (idx === -1) return;
    _tasks.splice(idx, 1);
    _save();
    _render();
  }

  return { init, add, edit, toggle, delete: del };
})();

/* =============================================================================
   Links module
   Quick-link panel: add / delete, URL + label validation, LocalStorage sync.
   Each link opens in a new tab.
   Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7
   ============================================================================= */
const Links = (() => {
  const STORAGE_KEY = 'quick_links';
  const MAX_LINKS = 20;
  const MAX_LABEL_LEN = 50;

  /** In-memory link list; kept in insertion order. */
  let _links = [];

  // ── Persistence ────────────────────────────────────────────────────────────

  function _load() {
    const stored = Storage.get(STORAGE_KEY);
    _links = Array.isArray(stored) ? stored : [];
  }

  function _save() {
    Storage.set(STORAGE_KEY, _links);
  }

  // ── DOM helpers ────────────────────────────────────────────────────────────

  function _el(id) { return document.getElementById(id); }

  // ── URL validation ─────────────────────────────────────────────────────────

  /**
   * Returns true if url starts with http:// or https:// (case-insensitive).
   * @param {string} url
   * @returns {boolean}
   */
  function _isValidUrl(url) {
    const lower = url.trim().toLowerCase();
    return lower.startsWith('http://') || lower.startsWith('https://');
  }

  // ── Rendering ─────────────────────────────────────────────────────────────

  /**
   * Build and return a wrapper element for a single quick link.
   * The anchor opens the URL in a new tab (Requirement 8.3).
   * @param {{ id: string, url: string, label: string }} link
   * @returns {HTMLDivElement}
   */
  function _buildItem(link) {
    const wrapper = document.createElement('div');
    wrapper.className = 'link-item';
    wrapper.dataset.id = link.id;

    // Anchor — labeled button that opens URL in a new tab
    const anchor = document.createElement('a');
    anchor.className = 'link-anchor';
    anchor.href = link.url;
    anchor.target = '_blank';
    anchor.rel = 'noopener noreferrer';
    anchor.textContent = link.label;

    // Delete button
    const deleteBtn = document.createElement('button');
    deleteBtn.type = 'button';
    deleteBtn.className = 'link-btn-delete';
    deleteBtn.setAttribute('aria-label', `Delete link ${link.label}`);
    deleteBtn.textContent = '✕';
    deleteBtn.addEventListener('click', () => Links.delete(link.id));

    wrapper.appendChild(anchor);
    wrapper.appendChild(deleteBtn);
    return wrapper;
  }

  /**
   * Re-render the entire links container from _links (Requirement 8.4).
   */
  function _render() {
    const container = _el('links-container');
    if (!container) return;
    container.innerHTML = '';
    _links.forEach((link) => {
      container.appendChild(_buildItem(link));
    });
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Load links from LocalStorage and render them.
   * Called once on DOMContentLoaded (Requirement 8.4).
   */
  function init() {
    _load();
    _render();
  }

  /**
   * Add a new quick link.
   * Validates label (non-empty, ≤50 chars) and URL (must start with http:// or https://).
   * Enforces max 20 links.
   * Returns separate error keys for label and url so the caller can show distinct messages.
   * Requirements: 8.1, 8.2, 8.6, 8.7
   * @param {string} label
   * @param {string} url
   * @returns {{ ok: boolean, errors?: { label?: string, url?: string }, maxReached?: boolean }}
   */
  function add(label, url) {
    const errors = {};

    const trimmedLabel = typeof label === 'string' ? label.trim() : '';
    const trimmedUrl   = typeof url   === 'string' ? url.trim()   : '';

    // Validate label
    if (trimmedLabel.length === 0) {
      errors.label = 'Label must not be empty.';
    } else if (trimmedLabel.length > MAX_LABEL_LEN) {
      errors.label = `Label must be ${MAX_LABEL_LEN} characters or fewer.`;
    }

    // Validate URL
    if (trimmedUrl.length === 0) {
      errors.url = 'URL must not be empty.';
    } else if (!_isValidUrl(trimmedUrl)) {
      errors.url = 'URL must start with http:// or https://';
    }

    if (Object.keys(errors).length > 0) {
      return { ok: false, errors };
    }

    // Enforce max 20 links (Requirement 8.7)
    if (_links.length >= MAX_LINKS) {
      return { ok: false, maxReached: true };
    }

    const link = { id: Date.now().toString(), url: trimmedUrl, label: trimmedLabel };
    _links.push(link);
    _save();
    _render();
    return { ok: true };
  }

  /**
   * Remove a quick link by id (Requirement 8.5).
   * @param {string} id
   */
  function del(id) {
    const idx = _links.findIndex((l) => l.id === id);
    if (idx === -1) return;
    _links.splice(idx, 1);
    _save();
    _render();
  }

  return { init, add, delete: del };
})();

/* =============================================================================
   DOMContentLoaded — wiring
   Initialise the Theme and Greeting modules and connect all controls.
   Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 10.2,
                 1.1–1.8, 2.1–2.7
   ============================================================================= */
document.addEventListener('DOMContentLoaded', () => {
  // Theme
  Theme.init();

  const themeToggleBtn = document.getElementById('theme-toggle');
  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => Theme.toggle());
  }

  // Storage warning banner
  if (!Storage.isAvailable()) {
    const banner = document.getElementById('storage-warning');
    if (banner) banner.hidden = false;
  }

  const dismissBtn = document.getElementById('storage-warning-dismiss');
  if (dismissBtn) {
    dismissBtn.addEventListener('click', () => {
      const banner = document.getElementById('storage-warning');
      if (banner) banner.hidden = true;
    });
  }

  // Greeting
  Greeting.init();

  const nameInput = document.getElementById('greeting-name-input');
  const saveBtn   = document.getElementById('greeting-save-btn');
  const clearBtn  = document.getElementById('greeting-clear-btn');
  const errorEl   = document.getElementById('greeting-name-error');

  /**
   * Shared save handler: validates via Greeting.saveName and displays any error.
   */
  function _handleSave() {
    if (!nameInput) return;
    const result = Greeting.saveName(nameInput.value);
    if (result.ok) {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    } else {
      if (errorEl) {
        errorEl.textContent = result.error || 'Invalid name.';
        errorEl.hidden = false;
      }
    }
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', _handleSave);
  }

  if (nameInput) {
    // Save on Enter key (Requirement 2.2)
    nameInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        _handleSave();
      }
    });
    // Clear error when the user modifies the input
    nameInput.addEventListener('input', () => {
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      Greeting.clearName();
      if (nameInput) nameInput.value = '';
      if (errorEl) {
        errorEl.textContent = '';
        errorEl.hidden = true;
      }
    });
  }

  // ── Timer ──────────────────────────────────────────────────────────────────
  Timer.init();

  const timerStartBtn    = document.getElementById('timer-start-btn');
  const timerStopBtn     = document.getElementById('timer-stop-btn');
  const timerResetBtn    = document.getElementById('timer-reset-btn');
  const timerSetBtn      = document.getElementById('timer-set-btn');
  const timerDurationInput = document.getElementById('timer-duration-input');
  const timerDurationError = document.getElementById('timer-duration-error');

  if (timerStartBtn) {
    timerStartBtn.addEventListener('click', () => Timer.start());
  }

  if (timerStopBtn) {
    timerStopBtn.addEventListener('click', () => Timer.stop());
  }

  if (timerResetBtn) {
    timerResetBtn.addEventListener('click', () => Timer.reset());
  }

  /**
   * Shared duration-set handler: parse, validate via Timer.setDuration,
   * show/clear inline error.
   */
  function _handleSetDuration() {
    if (!timerDurationInput) return;
    const raw = timerDurationInput.value.trim();
    const parsed = Number(raw);
    // Pass to Timer.setDuration — it validates integer 1–90
    const result = Timer.setDuration(Number.isInteger(parsed) ? parsed : NaN);
    if (result.ok) {
      if (timerDurationError) {
        timerDurationError.textContent = '';
        timerDurationError.hidden = true;
      }
      // Keep input in sync with accepted value (Req 4.4)
      timerDurationInput.value = parsed;
    } else {
      if (timerDurationError) {
        timerDurationError.textContent = result.error || 'Invalid duration.';
        timerDurationError.hidden = false;
      }
      // Revert input to previously configured value (Req 4.4)
      const stored = Storage.get('timer_duration');
      timerDurationInput.value =
        typeof stored === 'number' ? stored : 25;
    }
  }

  if (timerSetBtn) {
    timerSetBtn.addEventListener('click', _handleSetDuration);
  }

  if (timerDurationInput) {
    // Allow setting duration with Enter key
    timerDurationInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        _handleSetDuration();
      }
    });
    // Clear error when user modifies the input (mirrors Greeting pattern)
    timerDurationInput.addEventListener('input', () => {
      if (timerDurationError) {
        timerDurationError.textContent = '';
        timerDurationError.hidden = true;
      }
    });
  }

  // ── Todo ───────────────────────────────────────────────────────────────────
  // Requirements: 5.1–5.4, 6.1–6.5, 7.1–7.4
  Todo.init();

  const todoInput    = document.getElementById('todo-input');
  const todoAddBtn   = document.getElementById('todo-add-btn');
  const todoAddError = document.getElementById('todo-add-error');

  /**
   * Shared add handler: validate via Todo.add, show/clear inline error.
   */
  function _handleTodoAdd() {
    if (!todoInput) return;
    const result = Todo.add(todoInput.value);
    if (result.ok) {
      todoInput.value = '';
      if (todoAddError) {
        todoAddError.textContent = '';
        todoAddError.hidden = true;
      }
    } else {
      if (todoAddError) {
        todoAddError.textContent = result.error || 'Could not add task.';
        todoAddError.hidden = false;
      }
    }
  }

  if (todoAddBtn) {
    todoAddBtn.addEventListener('click', _handleTodoAdd);
  }

  if (todoInput) {
    // Add on Enter key (Requirement 5.1)
    todoInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        _handleTodoAdd();
      }
    });
    // Clear error when user modifies input (Requirement 7.4)
    todoInput.addEventListener('input', () => {
      if (todoAddError) {
        todoAddError.textContent = '';
        todoAddError.hidden = true;
      }
    });
  }

  // ── Links ──────────────────────────────────────────────────────────────────
  // Requirements: 8.1–8.7
  Links.init();

  const linksLabelInput = document.getElementById('links-label-input');
  const linksUrlInput   = document.getElementById('links-url-input');
  const linksAddBtn     = document.getElementById('links-add-btn');
  const linksLabelError = document.getElementById('links-label-error');
  const linksUrlError   = document.getElementById('links-url-error');
  const linksMaxError   = document.getElementById('links-max-error');

  /**
   * Clear all links error messages.
   */
  function _clearLinksErrors() {
    if (linksLabelError) { linksLabelError.textContent = ''; linksLabelError.hidden = true; }
    if (linksUrlError)   { linksUrlError.textContent = '';   linksUrlError.hidden = true; }
    if (linksMaxError)   { linksMaxError.textContent = '';   linksMaxError.hidden = true; }
  }

  /**
   * Shared add-link handler: validate via Links.add, show/clear inline errors.
   * Requirements: 8.1, 8.2, 8.6, 8.7
   */
  function _handleLinksAdd() {
    _clearLinksErrors();

    const label = linksLabelInput ? linksLabelInput.value : '';
    const url   = linksUrlInput   ? linksUrlInput.value   : '';

    const result = Links.add(label, url);

    if (result.ok) {
      // Clear inputs on success
      if (linksLabelInput) linksLabelInput.value = '';
      if (linksUrlInput)   linksUrlInput.value   = '';
    } else if (result.maxReached) {
      // Max 20 links reached (Requirement 8.7)
      if (linksMaxError) {
        linksMaxError.textContent = 'Maximum number of links (20) reached.';
        linksMaxError.hidden = false;
      }
    } else if (result.errors) {
      // Separate inline messages per field (Requirement 8.6)
      if (result.errors.label && linksLabelError) {
        linksLabelError.textContent = result.errors.label;
        linksLabelError.hidden = false;
      }
      if (result.errors.url && linksUrlError) {
        linksUrlError.textContent = result.errors.url;
        linksUrlError.hidden = false;
      }
    }
  }

  if (linksAddBtn) {
    linksAddBtn.addEventListener('click', _handleLinksAdd);
  }

  // Clear label error when user modifies the label input
  if (linksLabelInput) {
    linksLabelInput.addEventListener('input', () => {
      if (linksLabelError) { linksLabelError.textContent = ''; linksLabelError.hidden = true; }
      if (linksMaxError)   { linksMaxError.textContent = '';   linksMaxError.hidden = true; }
    });
  }

  // Clear URL error when user modifies the URL input
  if (linksUrlInput) {
    linksUrlInput.addEventListener('input', () => {
      if (linksUrlError) { linksUrlError.textContent = ''; linksUrlError.hidden = true; }
      if (linksMaxError) { linksMaxError.textContent = ''; linksMaxError.hidden = true; }
    });
  }
});
