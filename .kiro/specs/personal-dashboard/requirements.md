# Requirements Document

## Introduction

A personal dashboard web app built with HTML, CSS, and vanilla JavaScript (no frameworks). It runs entirely in the browser and uses LocalStorage for all data persistence. The dashboard provides four core widgets — a greeting with time/date, a Pomodoro focus timer, a to-do list, and a quick links panel — plus three optional enhancements: light/dark theme toggle, custom user name in the greeting, and duplicate task prevention.

The app ships as a single HTML file with one CSS file (`css/style.css`) and one JavaScript file (`js/app.js`). It must work as a standalone web page or as a browser extension in Chrome, Firefox, Edge, and Safari.

## Glossary

- **Dashboard**: The main HTML page that hosts all widgets.
- **Widget**: A self-contained UI section (Greeting, Timer, To-Do List, Quick Links).
- **LocalStorage**: The browser's `window.localStorage` API used as the sole persistence layer.
- **Pomodoro Timer**: A countdown timer defaulting to 25 minutes, used for focused work sessions.
- **Task**: A to-do item with a text label and a completion state.
- **Quick Link**: A user-saved URL with a display label that opens in a new browser tab.
- **Theme**: The color scheme of the Dashboard — either light or dark.
- **User_Name**: An optional display name entered by the user, stored in LocalStorage.
- **Greeting_Widget**: The section showing the current time, date, and a contextual greeting message.
- **Timer_Widget**: The Pomodoro countdown timer section.
- **Todo_Widget**: The to-do list section.
- **Links_Widget**: The quick links section.

---

## Requirements

### Requirement 1: Greeting Widget — Time and Date Display

**User Story:** As a user, I want to see the current time and date when I open the dashboard, so that I have immediate temporal context without checking another app.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Greeting_Widget SHALL display the current local time in 12-hour format with AM/PM suffix (e.g., "9:05 AM").
2. WHEN the Dashboard loads, THE Greeting_Widget SHALL display the current local date including the full weekday name, day, month, and year (e.g., "Monday, 14 July 2025").
3. WHILE the Dashboard is open, THE Greeting_Widget SHALL update the displayed time once per minute, synchronized to the start of each wall-clock minute, without requiring a page reload.
4. WHEN the Dashboard loads and the local hour is between 05:00 and 11:59, THE Greeting_Widget SHALL display the greeting text "Good morning".
5. WHEN the Dashboard loads and the local hour is between 12:00 and 17:59, THE Greeting_Widget SHALL display the greeting text "Good afternoon".
6. WHEN the Dashboard loads and the local hour is between 18:00 and 20:59, THE Greeting_Widget SHALL display the greeting text "Good evening".
7. WHEN the Dashboard loads and the local hour is between 21:00 and 04:59, THE Greeting_Widget SHALL display the greeting text "Good night".
8. WHILE the Dashboard is open, THE Greeting_Widget SHALL update the greeting text to match the current time-of-day band each time the displayed time updates.

---

### Requirement 2: Custom Name in Greeting

**User Story:** As a user, I want to set my name so that the greeting addresses me personally, making the dashboard feel more welcoming.

#### Acceptance Criteria

1. THE Greeting_Widget SHALL display a text input field and a save control that allow the user to enter or edit a User_Name of up to 50 characters.
2. WHEN the user activates the save control or presses Enter while the User_Name input is focused, and the input contains between 1 and 50 characters, THE Dashboard SHALL persist the User_Name in LocalStorage under the key `user_name`.
3. IF the user activates the save control or presses Enter while the User_Name input is focused and the input exceeds 50 characters, THEN THE Dashboard SHALL not persist the value and SHALL display an inline validation message indicating the name must be 50 characters or fewer.
4. WHEN the Dashboard loads and a User_Name is present in LocalStorage under the key `user_name`, THE Greeting_Widget SHALL display the greeting in the form "[greeting text], [User_Name]!" (e.g., "Good morning, Alex!").
5. WHEN the Dashboard loads and no User_Name is stored in LocalStorage under the key `user_name`, THE Greeting_Widget SHALL display only the greeting text without a name suffix.
6. THE Greeting_Widget SHALL display a clear control that removes the saved User_Name.
7. WHEN the user activates the clear control, THE Dashboard SHALL remove the `user_name` entry from LocalStorage and THE Greeting_Widget SHALL revert to displaying only the greeting text.

---

### Requirement 3: Pomodoro Focus Timer

**User Story:** As a user, I want a Pomodoro countdown timer so that I can structure focused work sessions.

#### Acceptance Criteria

1. WHEN the Dashboard loads, THE Timer_Widget SHALL display a countdown initialized to 25:00 (minutes:seconds).
2. WHEN the user activates the Start control while the timer is idle or paused, THE Timer_Widget SHALL begin counting down one second per real-world second from the currently displayed remaining time.
3. WHILE the timer is counting down, WHEN the user activates the Stop control, THE Timer_Widget SHALL pause the countdown and preserve the remaining time in the display.
4. WHEN the user activates the Reset control, THE Timer_Widget SHALL stop the countdown regardless of whether the timer is active or paused, and SHALL restore the display to the configured session duration.
5. WHEN the countdown reaches 00:00, THE Timer_Widget SHALL stop counting down and SHALL display a visible alert message within the Timer_Widget and play a brief audio tone lasting between 1 and 3 seconds to notify the user that the session has ended.
6. WHILE the timer is counting down, THE Timer_Widget SHALL disable the Start control to prevent duplicate timers from being started.
7. WHILE the timer is idle or paused, THE Timer_Widget SHALL disable the Stop control.

---

### Requirement 4: Configurable Pomodoro Duration

**User Story:** As a user, I want to change the Pomodoro session length so that I can adapt it to my personal focus habits.

#### Acceptance Criteria

1. THE Timer_Widget SHALL provide an input control that allows the user to set the session duration in whole minutes, within the range of 1 to 90 minutes inclusive.
2. WHEN the user submits a valid duration value while the timer is not counting down, THE Timer_Widget SHALL update the countdown display to reflect the new duration in MM:SS format and SHALL persist the duration in LocalStorage.
3. WHEN the Dashboard loads and a custom duration is stored in LocalStorage, THE Timer_Widget SHALL initialize the countdown to that stored duration instead of the default 25 minutes.
4. IF the user submits a duration value outside the range of 1 to 90 minutes or a non-numeric value, THEN THE Timer_Widget SHALL display an inline validation message, SHALL retain the previously configured duration on the countdown display, and SHALL revert the input control to the previously configured duration value.
5. WHEN the user submits a valid duration value while the timer is counting down, THE Timer_Widget SHALL stop the active countdown, apply the new duration, reset the display to the new duration in MM:SS format, and persist the duration in LocalStorage.

---

### Requirement 5: To-Do List — Add and Display Tasks

**User Story:** As a user, I want to add tasks to a list so that I can track what I need to accomplish during the day.

#### Acceptance Criteria

1. THE Todo_Widget SHALL provide a text input, accepting between 1 and 200 characters, and a submission control for entering a new Task.
2. WHEN the user submits task text that is non-empty after leading and trailing whitespace is removed, THE Todo_Widget SHALL add the Task to the list using the trimmed text, display it in the Todo_Widget, and persist the updated task list in LocalStorage, provided the total number of stored Tasks does not exceed 100; IF the total would exceed 100, THEN THE Todo_Widget SHALL not add the Task and SHALL display an inline message indicating the list is full.
3. WHEN the Dashboard loads, THE Todo_Widget SHALL retrieve all Tasks previously saved in LocalStorage and display them in the order they were originally added.
4. IF the user submits task text that is empty or contains only whitespace characters, THEN THE Todo_Widget SHALL not add a Task and SHALL display an inline prompt indicating that the field must not be empty.

---

### Requirement 6: To-Do List — Edit, Complete, and Delete Tasks

**User Story:** As a user, I want to manage existing tasks so that I can keep the list accurate as my work evolves.

#### Acceptance Criteria

1. WHEN the user activates the edit control for a Task, THE Todo_Widget SHALL replace the task text with an inline editable field pre-filled with the current task text, and SHALL save the updated text to LocalStorage when the user presses Enter or activates an explicit Save control.
2. WHEN the user activates the complete control for an incomplete Task, THE Todo_Widget SHALL mark the Task as done, apply a strikethrough style to the task text, and persist the updated completion state in LocalStorage.
3. WHEN the user activates the complete control for a completed Task, THE Todo_Widget SHALL mark the Task as incomplete, remove the strikethrough style from the task text, and persist the updated state in LocalStorage.
4. WHEN the user activates the delete control for a Task, THE Todo_Widget SHALL remove the Task from the list and from LocalStorage.
5. WHEN the user attempts to confirm an edit by pressing Enter or activating the Save control and the trimmed task text is empty, THE Todo_Widget SHALL not save the change and SHALL display an inline prompt indicating that the task text must not be empty.

---

### Requirement 7: Prevent Duplicate Tasks

**User Story:** As a user, I want the app to block me from adding a task I already have in the list, so that I avoid accidental duplicates.

#### Acceptance Criteria

1. WHEN the user submits a new task text that matches an existing Task text (case-insensitive, whitespace-trimmed comparison), THE Todo_Widget SHALL not add the Task and SHALL display an inline message indicating that the task already exists.
2. WHEN the user edits an existing Task and confirms a text that matches another existing Task text (case-insensitive, whitespace-trimmed comparison), THE Todo_Widget SHALL not save the change and SHALL display an inline message indicating that the task already exists.
3. WHEN the user submits a task text that is unique (case-insensitive, whitespace-trimmed) among existing Tasks, THE Todo_Widget SHALL add the Task normally as defined in Requirement 5.
4. WHEN a duplicate-task inline message is displayed and the user modifies the input field, THE Todo_Widget SHALL remove the inline message.

---

### Requirement 8: Quick Links

**User Story:** As a user, I want to save and access my favorite websites from the dashboard so that I can navigate to them in one click.

#### Acceptance Criteria

1. THE Links_Widget SHALL provide input controls for entering a URL and a display label for a new Quick Link, where the label accepts a maximum of 50 characters.
2. WHEN the user submits a valid URL and a non-empty label, THE Links_Widget SHALL add the Quick Link to the panel, display it as a labeled button or link, and persist the updated list in LocalStorage.
3. WHEN a displayed Quick Link is activated, THE Links_Widget SHALL open the associated URL in a new browser tab.
4. WHEN the Dashboard loads, THE Links_Widget SHALL retrieve and display all Quick Links previously saved in LocalStorage.
5. WHEN the user activates the delete control for a Quick Link, THE Links_Widget SHALL remove the Quick Link from the panel and from LocalStorage.
6. IF the user submits a Quick Link with an empty label or a URL that does not begin with `http://` or `https://`, THEN THE Links_Widget SHALL not add the Quick Link and SHALL display a separate inline validation message for each failing field (empty label, invalid URL).
7. IF the user submits a Quick Link and the stored Quick Links list already contains 20 entries, THEN THE Links_Widget SHALL not add the new Quick Link and SHALL display an inline message indicating the maximum number of links has been reached.

---

### Requirement 9: Light / Dark Theme Toggle

**User Story:** As a user, I want to switch between a light and a dark color scheme so that I can use the dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a toggle control that switches the active Theme between light and dark, and SHALL display a visible indicator of the currently active Theme on the toggle control.
2. WHEN the user activates the theme toggle, THE Dashboard SHALL apply the selected Theme to all visible elements, including any dynamically rendered content, within 100 milliseconds without a page reload.
3. WHEN the user activates the theme toggle, THE Dashboard SHALL persist the selected Theme in LocalStorage.
4. WHEN the Dashboard loads and a Theme is stored in LocalStorage, THE Dashboard SHALL apply the stored Theme before rendering any other content, preventing a flash of the wrong theme.
5. WHEN the Dashboard loads and no Theme is stored in LocalStorage, THE Dashboard SHALL apply the light Theme by default.

---

### Requirement 10: Data Persistence and Storage

**User Story:** As a user, I want my data to survive page reloads and browser restarts so that I do not lose tasks, links, or settings between sessions.

#### Acceptance Criteria

1. THE Dashboard SHALL use the browser LocalStorage API as the sole mechanism for persisting all user data.
2. IF LocalStorage is unavailable or throws an exception during a read or write operation, THEN THE Dashboard SHALL display a non-blocking warning message informing the user that data cannot be saved, and SHALL keep that message visible until the user dismisses it or the page is reloaded.
3. THE Dashboard SHALL not make any network requests for data storage or retrieval.

---

### Requirement 11: Responsive Layout and Performance

**User Story:** As a user, I want the dashboard to load quickly and look good on different screen sizes so that I can use it on any device without friction.

#### Acceptance Criteria

1. THE Dashboard SHALL render all widgets on viewport widths from 320px to 2560px such that no widget content is clipped, no horizontal scrollbar appears on the page, and all interactive controls are reachable without horizontal scrolling.
2. THE Dashboard SHALL fire the browser `DOMContentLoaded` event within 2 seconds when loaded with no network throttling and browser cache enabled.
3. THE Dashboard SHALL apply all theme, name, tasks, links, and timer duration data from LocalStorage before the first visible paint, so that the page does not visibly change state after appearing.
4. THE Dashboard SHALL consist of exactly one HTML file, one CSS file located at `css/style.css`, and one JavaScript file located at `js/app.js`, with no external runtime dependencies.
