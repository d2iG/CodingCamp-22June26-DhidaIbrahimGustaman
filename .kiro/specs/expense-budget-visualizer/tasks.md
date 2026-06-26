# Implementation Plan: Expense & Budget Visualizer

## Overview

This plan implements the Expense & Budget Visualizer as a plain HTML/CSS/Vanilla JS single-page app that runs from the `file://` protocol with no build step or external dependencies. The work is divided into 15 task groups following the MVC architecture described in the design document: project structure first, then the data/logic layer (`StorageManager`, `TransactionStore`, `Validator`), then each view component, then the controller, then CSS, and finally automated and manual tests.

## Tasks

- [x] 1. Set up project file structure
  - [x] 1.1 Create `index.html` at project root with semantic HTML5 skeleton
  - [x] 1.2 Create `css/app.css` with base styles and responsive layout rules
  - [x] 1.3 Create `js/app.js` as the single JavaScript file with top-level IIFE wrapper

- [x] 2. Implement `StorageManager`
  - [x] 2.1 Implement `StorageManager.isAvailable()` using a write/read/delete probe on `localStorage`
  - [x] 2.2 Implement `StorageManager.load()` — reads and JSON-parses the `expense_visualizer_transactions` key; returns `[]` on any error
  - [x] 2.3 Implement `StorageManager.save(transactions)` — serialises and writes the full array; returns `true` on success, `false` on failure (catches `QuotaExceededError` and other exceptions)
  - **Requirements**: 6.1, 6.2, 6.3

- [x] 3. Implement `TransactionStore`
  - [x] 3.1 Implement `TransactionStore.init()` — calls `StorageManager.load()` and populates `_transactions`; returns `true` on success
  - [x] 3.2 Implement `TransactionStore.getAll()` — returns a shallow copy sorted by `timestamp` descending (insertion order as tiebreaker)
  - [x] 3.3 Implement `TransactionStore.getExpenses()` — returns only transactions with `type === 'expense'`
  - [x] 3.4 Implement `TransactionStore.add(transaction)` — appends to `_transactions`, calls `StorageManager.save()`, rolls back on failure; returns `{success, error}`
  - [x] 3.5 Implement `TransactionStore.remove(id)` — removes the matching transaction, calls `StorageManager.save()`, rolls back on failure; returns `{success, error}`
  - [x] 3.6 Implement `TransactionStore.getSummary()` — returns `{balance, totalIncome, totalExpenses}` computed from `_transactions`
  - **Requirements**: 1.1, 1.2, 3.1, 3.6, 4.3, 4.4, 6.1, 6.2

- [x] 4. Implement `Validator`
  - [x] 4.1 Implement `Validator.validateDescription(value)` — returns `{valid: false}` for empty or whitespace-only strings and strings exceeding 100 characters; `{valid: true}` otherwise
  - [x] 4.2 Implement `Validator.validateAmount(value)` — returns `{valid: true}` for numeric values in [0, 999999999.99]; `{valid: false}` for empty, non-numeric, negative, or out-of-range values
  - [x] 4.3 Implement `Validator.validateType(value)` — accepts `'income'` or `'expense'` only
  - [x] 4.4 Implement `Validator.validateCategory(value)` — accepts exactly the six defined category labels
  - **Requirements**: 2.3, 2.4

- [x] 5. Build `index.html` DOM structure
  - [x] 5.1 Add `<header>` with app name and tagline
  - [x] 5.2 Add `<section id="balance-section">` with placeholders for balance, income, and expenses
  - [x] 5.3 Add `<section id="form-section">` containing `Transaction_Form` with description input (maxlength 100), amount input, type selector (income/expense), category selector (6 options), and submit button
  - [x] 5.4 Add `<section id="history-section">` containing the `Transaction_List` container
  - [x] 5.5 Add `<section id="chart-section">` containing `<canvas id="spending-chart">`
  - [x] 5.6 Add a notification/banner container for non-blocking messages
  - **Requirements**: 2.1, 2.6, 7.1, 8.1

- [x] 6. Implement `BalanceView`
  - [x] 6.1 Implement `BalanceView.render(summary)` — updates the balance, income, and expenses text in `#balance-section`, formatted to exactly two decimal places
  - **Requirements**: 1.1, 1.2
  
- [x] 7. Implement `FormView`
  - [x] 7.1 Implement `FormView.getFormData()` — reads raw values from all form fields and returns a `RawFormData` object
  - [x] 7.2 Implement `FormView.showError(field, message)` — inserts an error `<span>` adjacent to the specified field
  - [x] 7.3 Implement `FormView.clearErrors()` — removes all error spans from the form
  - [x] 7.4 Implement `FormView.reset()` — clears description and amount fields; resets type and category selectors to their default options
  - **Requirements**: 2.1, 2.3, 2.4, 2.5

- [x] 8. Implement `TransactionListView`
  - [x] 8.1 Implement `TransactionListView.render(transactions)` — generates list items for each transaction with description (truncated at 60 chars with ellipsis), amount (2 decimal places with currency symbol), category label, type label, date, and delete button; applies income/expense CSS class based on `type`
  - [x] 8.2 Render a placeholder message when `transactions` is empty
  - **Requirements**: 3.1, 3.2, 3.3, 3.4, 3.5, 4.1

- [x] 9. Implement `ChartView`
  - [x] 9.1 Define `ChartView.CATEGORY_COLORS` as a static constant mapping each of the 6 categories to a distinct, fixed color
  - [x] 9.2 Implement slice computation — group expenses by category, compute `total` and `percentage` per category
  - [x] 9.3 Implement `ChartView._drawPie(ctx, slices)` — draws proportional arc segments using the Canvas 2D API
  - [x] 9.4 Implement `ChartView._drawLegend(ctx, slices)` — draws the category legend with color swatches and labels alongside the pie
  - [x] 9.5 Implement `ChartView.render(expenses)` — orchestrates slice computation and canvas drawing; shows a placeholder message when no expense transactions have ever been recorded
  - **Requirements**: 5.1, 5.2, 5.3, 5.4, 5.5

- [x] 10. Implement `NotificationView`
  - [x] 10.1 Implement `NotificationView.showWarning(message)` — displays a non-blocking warning banner visible to the user
  - [x] 10.2 Implement `NotificationView.showError(message)` — displays a non-blocking error banner
  - [x] 10.3 Implement `NotificationView.dismiss()` — removes the currently displayed banner
  - **Requirements**: 4.4, 6.3

- [x] 11. Implement `AppController`
  - [x] 11.1 Implement `AppController.init()` — checks `StorageManager.isAvailable()`, calls `TransactionStore.init()`, shows storage warning via `NotificationView` if unavailable, attaches form submit and delete click event listeners, calls `_refreshAllViews()`3

- [x] 12. Implement CSS styling and responsive layout
  - [x] 12.1 Apply global base styles: minimum font size 16px, `box-sizing: border-box`, clean typography
  - [x] 12.2 Implement single-column stacked layout for viewports `< 600px`
  - [x] 12.3 Implement two-column grid layout (balance + form on left, history + chart on right) for viewports `≥ 600px`
  - [x] 12.4 Enforce `min-height: 44px; min-width: 44px` on all buttons and inputs for touch targets
  - [x] 12.5 Add income (green) and expense (red) color styles for transaction list items
  - [x] 12.6 Style the notification/warning banner to be visible but non-blocking
  - [x] 12.7 Ensure no horizontal overflow at any viewport width (320px–2560px)
  - **Requirements**: 7.1, 7.2, 7.3, 7.4, 7.5

- [x] 13. Manual and integration verification
  - [x] 13.1 Open app via `file://` protocol — confirm all interactive features respond correctly with no server
  - [x] 13.2 Confirm no `<script src="...cdn...">` tags are present in `index.html`
  - [x] 13.3 Resize viewport below and above 600px — confirm layout switches between single-column and multi-column
  - [x] 13.4 On a 375px viewport, confirm all tap targets are ≥ 44×44px
  - [x] 13.5 At 320px viewport width, confirm no horizontal scrollbar appears and no content overflows
  - [x] 13.6 Add and delete a transaction — confirm Balance_Display updates within 100ms
  - **Requirements**: 1.3, 5.3, 7.2, 7.3, 7.4, 8.2, 8.3

## Task Dependency Graph

```json
{
  "waves": [
    {
      "wave": 1,
      "tasks": ["1"],
      "description": "Project file structure — must be done first"
    },
    {
      "wave": 2,
      "tasks": ["2", "5"],
      "description": "StorageManager and index.html DOM — can proceed in parallel once structure exists"
    },
    {
      "wave": 3,
      "tasks": ["3"],
      "description": "TransactionStore — depends on StorageManager (task 2)"
    },
    {
      "wave": 4,
      "tasks": ["4", "6", "7", "8", "9", "10"],
      "description": "Validator and all View components — can all proceed in parallel once TransactionStore (3) and DOM (5) are ready"
    },
    {
      "wave": 5,
      "tasks": ["11", "12"],
      "description": "AppController and CSS styling — can proceed in parallel once all views and logic layer are complete"
    },
    {
      "wave": 6,
      "tasks": ["13", "14"],
      "description": "Property-based tests and unit tests — can proceed in parallel once full implementation is done"
    },
    {
      "wave": 7,
      "tasks": ["15"],
      "description": "Manual and integration verification — performed after all automated tests pass"
    }
  ]
}
```

## Notes

- All JavaScript must remain within a single `js/app.js` file. Do not use ES module `import`/`export` syntax — it is incompatible with the `file://` protocol without a server.
- Use `crypto.randomUUID()` for transaction IDs with a fallback (`Math.random().toString(36)`) for environments that do not support it.
- Amount arithmetic uses native `number` (float64) throughout. Apply `.toFixed(2)` only at render time — never store rounded values to avoid cumulative rounding errors.
- Property-based tests require a minimum of 100 iterations per property (fast-check default is sufficient).
- Each property test file must include a comment in the format: `// Feature: expense-budget-visualizer, Property N: <property_text>`
