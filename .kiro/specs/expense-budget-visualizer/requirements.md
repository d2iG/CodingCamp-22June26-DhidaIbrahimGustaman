# Requirements Document

## Introduction

The Expense & Budget Visualizer is a mobile-friendly single-page web application that helps users track their daily personal spending. It provides a real-time overview of the user's total balance, a scrollable transaction history list, and an interactive chart that visualizes spending broken down by category. All data is stored locally in the browser using the LocalStorage API — no server or account required. The app is built with plain HTML, CSS, and Vanilla JavaScript, and must work on modern browsers on both mobile and desktop devices.

## Glossary

- **App**: The Expense & Budget Visualizer single-page web application
- **Transaction**: A single record of income or expense entered by the user, containing an amount, description, category, type (income or expense), and timestamp
- **Balance**: The calculated total derived by subtracting the sum of all expense transactions from the sum of all income transactions
- **Category**: A label assigned to a transaction to group spending (e.g., Food, Transport, Entertainment, Health, Shopping, Other)
- **Chart**: A visual representation (pie or donut chart) of spending totals grouped by category
- **LocalStorage**: The browser's client-side key-value storage API used to persist transaction data between sessions
- **Transaction_Form**: The UI form component used to add new transactions
- **Transaction_List**: The UI component displaying the chronological history of all transactions
- **Balance_Display**: The UI component showing the current total balance, total income, and total expenses
- **Chart_Display**: The UI component rendering the spending-by-category visualization

---

## Requirements

### Requirement 1: Display Financial Summary

**User Story:** As a user, I want to see my current balance, total income, and total expenses at a glance, so that I can quickly understand my financial position.

#### Acceptance Criteria

1. THE Balance_Display SHALL show the current balance calculated as total income minus total expenses, formatted to exactly two decimal places (e.g., 0.00, -15.50).
2. THE Balance_Display SHALL show the total sum of all income transactions in a labeled "Income" area and the total sum of all expense transactions in a separate labeled "Expenses" area, each formatted to exactly two decimal places.
3. WHEN a transaction is added or deleted and the data actually changes, THE Balance_Display SHALL update the displayed balance, total income, and total expenses within 100ms without requiring a page reload.
4. WHEN no transactions exist, THE Balance_Display SHALL display a balance of 0.00, total income of 0.00, and total expenses of 0.00. WHERE data is corrupted and non-zero totals are calculated despite a zero transaction count, THE Balance_Display SHALL display the actual calculated totals.

---

### Requirement 2: Add Transactions

**User Story:** As a user, I want to add income and expense transactions with a description, amount, and category, so that I can record my financial activity.

#### Acceptance Criteria

1. THE Transaction_Form SHALL provide a text input for description (max 100 characters), a numeric input for amount, a selector for transaction type (income or expense), and a selector for category.
2. WHEN the user submits the Transaction_Form with all required fields filled and valid, THE App SHALL create a new Transaction record with a unique ID and timestamp, and save it to LocalStorage.
3. IF the user submits the Transaction_Form with an empty description field, THEN THE Transaction_Form SHALL display an inline validation error message adjacent to the description field and prevent submission.
4. IF the user submits the Transaction_Form with an empty amount field, a negative amount, or an amount exceeding 999,999,999.99, THEN THE Transaction_Form SHALL display an inline validation error message adjacent to the amount field and prevent submission. An amount of exactly zero SHALL be accepted as a valid transaction.
5. WHEN a transaction is successfully added, THE Transaction_Form SHALL reset all fields completely: the description field to empty, the amount field to empty, the type selector to its default option, and the category selector to its default option.
6. THE Transaction_Form SHALL provide the following selectable categories: Food, Transport, Entertainment, Health, Shopping, and Other.

---

### Requirement 3: Display Transaction History

**User Story:** As a user, I want to see a list of all my past transactions, so that I can review my spending history.

#### Acceptance Criteria

1. THE Transaction_List SHALL display all stored transactions, without pagination or truncation, in a scrollable list ordered in reverse chronological order (newest first).
2. THE Transaction_List SHALL display each transaction's description (truncated at 60 characters with ellipsis if longer), amount formatted to two decimal places with a currency symbol, category label, type label, and date.
3. THE Transaction_List SHALL visually distinguish income transactions from expense transactions using different colors (green for income, red for expense), based on the transaction's type field regardless of the sign of the amount.
4. WHEN no transactions exist, THE Transaction_List SHALL display a message indicating that no transactions have been recorded yet.
5. WHEN a new transaction is added, THE Transaction_List SHALL update to include the new transaction at position 1 (top of the list) without requiring a page reload.
6. WHEN two transactions share the same date, THE Transaction_List SHALL order them by insertion order, with the most recently inserted transaction appearing first.

---

### Requirement 4: Delete Transactions

**User Story:** As a user, I want to delete individual transactions, so that I can correct mistakes or remove outdated entries.

#### Acceptance Criteria

1. THE Transaction_List SHALL provide a clearly labeled delete control for each transaction item.
2. WHEN the user activates the delete control for a transaction, THE App SHALL display a confirmation prompt before deletion proceeds.
3. WHEN the user confirms deletion, THE App SHALL remove that transaction from LocalStorage, then update the Transaction_List to remove the deleted item, update the Balance_Display to reflect the revised totals, and update the Chart_Display to reflect the revised category totals — all without requiring a page reload.
4. IF writing the updated transaction list to LocalStorage fails after deletion, THE App SHALL display a non-blocking error message, restore the transaction to LocalStorage, and restore the transaction to the Transaction_List so the displayed state matches LocalStorage. WHEN a storage failure occurs, THE App SHALL block further delete operations until the storage issue is resolved.

---

### Requirement 5: Visualize Spending by Category

**User Story:** As a user, I want to see a chart of my spending broken down by category, so that I can understand where my money is going.

#### Acceptance Criteria

1. THE Chart_Display SHALL render a pie chart that groups expense transactions by their category label and displays each category's total expenditure as a proportional slice.
2. THE Chart_Display SHALL assign a distinct color to each spending category label, and that color SHALL remain the same for that category label across all re-renders within the same browser session.
3. WHEN a transaction is added or deleted, THE Chart_Display SHALL re-render to reflect the current expense totals by category within 100ms.
4. WHEN all expense transactions are deleted, THE Chart_Display MAY retain the previously rendered pie chart or switch to a placeholder message. WHERE no expense transactions have ever been recorded, THE Chart_Display SHALL display a placeholder message indicating there is no spending data to visualize.
5. THE Chart_Display SHALL be implemented without any external charting library. Any technique using plain HTML, CSS, the HTML Canvas API, or inline SVG is acceptable.

---

### Requirement 6: Persist Data Across Sessions

**User Story:** As a user, I want my transaction data to be saved automatically so that my records are available the next time I open the app.

#### Acceptance Criteria

1. WHEN a transaction is added or deleted, THE App SHALL write the complete updated transaction list to LocalStorage within 100 milliseconds.
2. WHEN the App loads in the browser, THE App SHALL read all previously stored transactions from LocalStorage and fully restore the Transaction_List, Balance_Display, and Chart_Display before any user interaction is possible.
3. IF LocalStorage is unavailable, returns a parse error, or a write operation fails (e.g., storage quota exceeded), THEN THE App SHALL initialize with or retain an empty transaction list and display a warning message that is visible to the user but does not prevent further use of the app. WHERE LocalStorage is available and data loads successfully, THE App SHALL not prevent usage.

---

### Requirement 7: Mobile-Friendly Responsive Layout

**User Story:** As a user on a mobile device, I want the app to be easy to use on a small screen, so that I can track expenses on the go.

#### Acceptance Criteria

1. THE App SHALL render a layout free of clipped or overlapping content, with all text at a minimum size of 16 CSS pixels, on viewport widths from 320px to 2560px.
2. THE App SHALL use touch-friendly interactive controls with tap targets of at least 44x44 CSS pixels for all buttons and form inputs.
3. IF the viewport width is below 600px, THEN THE App SHALL display a single-column layout; IF the viewport width is 600px or above, THEN THE App SHALL display a multi-column layout.
4. THE App SHALL NOT cause any horizontal scrollbar to appear or any content to overflow horizontally at any viewport width.
5. THE App SHALL ensure all primary navigation options and interactive controls are reachable on viewports narrower than 600px, presented via stacked layout or a toggleable menu.

---

### Requirement 8: Single-File Project Structure

**User Story:** As a developer, I want the project organized into clearly separated HTML, CSS, and JavaScript files, so that the codebase is clean and maintainable.

#### Acceptance Criteria

1. THE App SHALL be structured with exactly one HTML file at the project root, exactly one CSS file inside a `css/` folder, and exactly one JavaScript file inside a `js/` folder.
2. THE App SHALL function correctly — meaning all interactive features respond as specified, all styles are applied, and all content loads — when opened directly in a browser as a local file (via `file://` protocol) without requiring a local server.
3. THE App SHALL NOT depend on any external JavaScript frameworks, CSS frameworks, or third-party libraries loaded from a CDN or bundled locally, except for minimal dependencies such as CSS reset stylesheets or essential polyfills for browser compatibility.
4. THE App SHALL reference all internal assets (CSS, JS) using relative paths, so that no resource reference fails when the HTML file is opened from any directory via the `file://` protocol.
