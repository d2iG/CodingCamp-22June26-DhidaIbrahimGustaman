# Design Document: Expense & Budget Visualizer

## Overview

The Expense & Budget Visualizer is a client-side single-page web application built with plain HTML, CSS, and Vanilla JavaScript. There is no build step, no server, and no external dependencies. The entire app is opened directly from the filesystem via the `file://` protocol.

The application enables users to:
- Record income and expense transactions (description, amount, type, category)
- Review a scrollable, reverse-chronological transaction history
- See a live-updating financial summary (balance, total income, total expenses)
- Visualize spending by category via a custom pie/donut chart drawn with the Canvas API
- Persist all data automatically using the browser's LocalStorage API

All UI updates are synchronous and event-driven — no virtual DOM, no reactive framework. A lightweight module pattern is used to organize the JavaScript into cohesive, single-responsibility units within the one allowed JS file.

---

## Architecture

The app follows a simple **Model → Controller → View** pattern, all contained within a single JavaScript file (`js/app.js`). There are no imports or modules (ES module `import/export` syntax is intentionally avoided to ensure `file://` compatibility).

```
┌────────────────────────────────────────────────────┐
│                   index.html                       │
│  ┌─────────────┐  ┌───────────────────────────┐   │
│  │  css/app.css│  │       js/app.js            │   │
│  └─────────────┘  │                            │   │
│                   │  ┌──────────────────────┐  │   │
│                   │  │  StorageManager      │  │   │
│                   │  │  (LocalStorage I/O)  │  │   │
│                   │  └──────────┬───────────┘  │   │
│                   │             │               │   │
│                   │  ┌──────────▼───────────┐  │   │
│                   │  │  TransactionStore    │  │   │
│                   │  │  (in-memory model)   │  │   │
│                   │  └──────────┬───────────┘  │   │
│                   │             │               │   │
│                   │  ┌──────────▼───────────┐  │   │
│                   │  │  AppController       │  │   │
│                   │  │  (event handling,    │  │   │
│                   │  │   orchestration)     │  │   │
│                   │  └──┬──────┬──────┬─────┘  │   │
│                   │     │      │      │         │   │
│                   │  ┌──▼──┐ ┌─▼──┐ ┌▼──────┐  │   │
│                   │  │Bal. │ │List│ │Chart  │  │   │
│                   │  │View │ │View│ │View   │  │   │
│                   │  └─────┘ └────┘ └───────┘  │   │
│                   └───────────────────────────┘   │
└────────────────────────────────────────────────────┘
```

**Data flow:**
1. User interacts with the DOM (form submit, delete button click)
2. `AppController` validates input, calls `TransactionStore` to mutate data
3. `TransactionStore` calls `StorageManager` to persist the change
4. `AppController` calls each View renderer to repaint the affected UI regions

**No global mutable state** is shared directly between views. All views read from `TransactionStore` exclusively.

---

## Components and Interfaces

### File Structure

```
project-root/
├── index.html
├── css/
│   └── app.css
└── js/
    └── app.js
```

### index.html

Declares the page skeleton with semantic HTML5. All interactive regions are pre-existing in the DOM (no dynamic element creation at the top level). Key landmark regions:

| Region | Element / ID | Role |
|---|---|---|
| Header / title | `<header>` | App name and tagline |
| Balance display | `<section id="balance-section">` | Balance, income, expense totals |
| Add transaction form | `<section id="form-section">` | `Transaction_Form` |
| Transaction list | `<section id="history-section">` | `Transaction_List` |
| Chart display | `<section id="chart-section">` | `Chart_Display` with `<canvas>` |

### css/app.css

Handles all visual styling and responsive layout. Two layout breakpoints:

| Viewport | Layout |
|---|---|
| `< 600px` | Single column, stacked sections |
| `≥ 600px` | Two-column grid (balance + form on left, history + chart on right) |

Minimum tap target size enforced via `min-height: 44px; min-width: 44px` on all buttons and inputs. Minimum font size of 16px enforced globally.

### js/app.js — Internal Modules (IIFE/object pattern)

The single JS file is structured as a series of plain object literals (namespace pattern), wrapped in a top-level IIFE or `window.onload` handler to avoid global scope pollution.

#### `StorageManager`

Handles all direct interaction with `window.localStorage`.

```javascript
StorageManager = {
  KEY: 'expense_visualizer_transactions',

  // Returns parsed array of transactions, or [] on parse failure / unavailability
  load(): Transaction[],

  // Writes the full transaction array. Returns true on success, false on failure.
  save(transactions: Transaction[]): boolean,

  // Returns true if localStorage is accessible
  isAvailable(): boolean
}
```

#### `TransactionStore`

In-memory model. Owns the canonical list of transactions for the current session.

```javascript
TransactionStore = {
  _transactions: Transaction[],

  // Initialise from StorageManager; returns true if loaded successfully
  init(): boolean,

  // Returns a shallow copy of all transactions (newest first)
  getAll(): Transaction[],

  // Returns only expense transactions
  getExpenses(): Transaction[],

  // Adds a transaction; persists; returns {success, error}
  add(transaction: Transaction): {success: boolean, error: string|null},

  // Removes by ID; persists; returns {success, error}
  remove(id: string): {success: boolean, error: string|null},

  // Computes { balance, totalIncome, totalExpenses }
  getSummary(): Summary
}
```

#### `Validator`

Pure validation functions — no side effects.

```javascript
Validator = {
  // Returns {valid: boolean, error: string|null}
  validateDescription(value: string): ValidationResult,
  validateAmount(value: string): ValidationResult,
  validateType(value: string): ValidationResult,
  validateCategory(value: string): ValidationResult
}
```

#### `BalanceView`

Renders `#balance-section` from a `Summary` object.

```javascript
BalanceView = {
  render(summary: Summary): void
}
```

#### `FormView`

Manages the transaction form: reads input values, shows/clears validation errors, resets fields.

```javascript
FormView = {
  getFormData(): RawFormData,
  showError(field: 'description'|'amount', message: string): void,
  clearErrors(): void,
  reset(): void
}
```

#### `TransactionListView`

Renders the `#history-section` list from a `Transaction[]` array.

```javascript
TransactionListView = {
  render(transactions: Transaction[]): void
}
```

#### `ChartView`

Draws the pie/donut chart onto `<canvas id="spending-chart">` using the Canvas 2D API.

```javascript
ChartView = {
  CATEGORY_COLORS: { [category: string]: string },  // fixed per-category colors
  render(expenses: Transaction[]): void,
  _drawPie(ctx: CanvasRenderingContext2D, slices: Slice[]): void,
  _drawLegend(ctx: CanvasRenderingContext2D, slices: Slice[]): void
}
```

Category-to-color mapping is defined as a static constant (not computed at runtime), ensuring consistent colors within a session and across re-renders.

#### `NotificationView`

Displays non-blocking error/warning banners.

```javascript
NotificationView = {
  showWarning(message: string): void,
  showError(message: string): void,
  dismiss(): void
}
```

#### `AppController`

Wires DOM events to store operations and view re-renders.

```javascript
AppController = {
  init(): void,                          // called on DOMContentLoaded
  _onFormSubmit(event: Event): void,
  _onDeleteClick(transactionId: string): void,
  _refreshAllViews(): void
}
```

---

## Data Models

### Transaction

```javascript
{
  id: string,          // UUID v4 or crypto.randomUUID() fallback
  description: string, // 1–100 characters, user-supplied
  amount: number,      // float ≥ 0, max 999999999.99
  type: 'income' | 'expense',
  category: 'Food' | 'Transport' | 'Entertainment' | 'Health' | 'Shopping' | 'Other',
  timestamp: number    // Date.now() at creation time (Unix ms)
}
```

### Summary

```javascript
{
  balance: number,       // totalIncome - totalExpenses
  totalIncome: number,   // sum of all income transaction amounts
  totalExpenses: number  // sum of all expense transaction amounts
}
```

### RawFormData

```javascript
{
  description: string,  // raw string from input, may be empty
  amount: string,       // raw string from input, may be empty or non-numeric
  type: string,         // 'income' | 'expense'
  category: string      // one of the six category labels
}
```

### ValidationResult

```javascript
{
  valid: boolean,
  error: string | null  // human-readable message if invalid, else null
}
```

### Slice (internal to ChartView)

```javascript
{
  category: string,
  total: number,
  color: string,
  percentage: number  // 0–100
}
```

### LocalStorage Layout

All transactions are stored under a single key as a JSON-serialised array:

| Key | Value |
|---|---|
| `expense_visualizer_transactions` | `JSON.stringify(Transaction[])` |

---

## Correctness Properties


*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Balance summary is the arithmetic sum of transactions

*For any* collection of transactions (including an empty collection), `getSummary()` SHALL return a `totalIncome` equal to the sum of all income transaction amounts, a `totalExpenses` equal to the sum of all expense transaction amounts, and a `balance` equal to `totalIncome - totalExpenses`.

**Validates: Requirements 1.1, 1.2**

---

### Property 2: Valid transaction add is a round-trip to storage

*For any* valid transaction (non-empty description ≤ 100 chars, amount in [0, 999,999,999.99], valid type and category), calling `TransactionStore.add()` followed by `StorageManager.load()` SHALL return a list that contains a transaction whose description, amount, type, and category match the input, and whose `id` is unique and whose `timestamp` is a valid Unix millisecond value.

**Validates: Requirements 2.2, 6.1**

---

### Property 3: Whitespace-only descriptions are invalid

*For any* string composed entirely of whitespace characters (including the empty string), `Validator.validateDescription()` SHALL return `valid: false`.

**Validates: Requirements 2.3**

---

### Property 4: Amount validation accepts valid range and rejects invalid inputs

*For any* numeric amount in the inclusive range [0, 999,999,999.99], `Validator.validateAmount()` SHALL return `valid: true`. *For any* amount that is negative, exceeds 999,999,999.99, is non-numeric, or is an empty string, `Validator.validateAmount()` SHALL return `valid: false`.

**Validates: Requirements 2.4**

---

### Property 5: Transaction list is always in reverse-chronological order

*For any* non-empty collection of transactions stored in `TransactionStore`, `getAll()` SHALL return them ordered by `timestamp` descending (largest timestamp first). When two transactions share the same timestamp, the one with the higher insertion index SHALL appear first.

**Validates: Requirements 3.1, 3.6**

---

### Property 6: Each rendered transaction item contains all required fields

*For any* transaction, the rendered list item HTML SHALL contain the transaction's description (truncated to 60 characters with a trailing ellipsis if the original is longer), the amount formatted to exactly two decimal places with a currency symbol, the category label, the type label, and a human-readable date derived from the transaction's timestamp.

**Validates: Requirements 3.2**

---

### Property 7: Rendered transaction items carry the correct type-based color class

*For any* transaction with `type = 'income'`, its rendered list item SHALL carry the income CSS class. *For any* transaction with `type = 'expense'`, its rendered list item SHALL carry the expense CSS class. The class assignment depends solely on the `type` field, regardless of the amount value.

**Validates: Requirements 3.3**

---

### Property 8: Deletion removes the target transaction and corrects the summary

*For any* store containing n ≥ 1 transactions, calling `TransactionStore.remove(id)` for any existing transaction id SHALL result in `getAll()` returning n − 1 transactions with no item matching that id, and `getSummary()` SHALL reflect the removal (i.e., the deleted transaction's amount is no longer counted toward income or expenses).

**Validates: Requirements 4.3**

---

### Property 9: Chart slices match per-category expense totals

*For any* collection of expense transactions, the slices produced for `ChartView.render()` SHALL have exactly one slice per distinct category present, and each slice's `total` SHALL equal the sum of all expense amounts for that category, and each slice's `percentage` SHALL equal `(categoryTotal / grandTotal) * 100`.

**Validates: Requirements 5.1**

---

### Property 10: Category colors are stable and mutually distinct

*For any* category label in {Food, Transport, Entertainment, Health, Shopping, Other}, `ChartView.CATEGORY_COLORS[category]` SHALL return the same color value on every access within a session. *For any* two distinct category labels, their assigned colors SHALL differ.

**Validates: Requirements 5.2**

---

### Property 11: LocalStorage persistence round-trip preserves all transaction data

*For any* collection of transactions written via `StorageManager.save()`, a subsequent call to `StorageManager.load()` SHALL return a collection with the same length and the same transaction field values (id, description, amount, type, category, timestamp) for every item.

**Validates: Requirements 6.1, 6.2**

---

## Error Handling

### LocalStorage Unavailable or Parse Failure (Requirement 6.3)

`StorageManager.load()` wraps `localStorage.getItem()` and `JSON.parse()` in a try/catch. On any exception (SecurityError, SyntaxError, QuotaExceededError, or unavailability), it returns an empty array `[]`. `StorageManager.isAvailable()` probes availability with a write/delete test on app startup.

`AppController.init()` checks `StorageManager.isAvailable()`. If `false`, or if `load()` returns `[]` due to a caught error (distinguished from genuinely empty storage by catching the exception), `NotificationView.showWarning()` is called with a storage-unavailable message. The app continues to function normally in-session with an empty in-memory store.

### LocalStorage Write Failure (Requirement 4.4)

`TransactionStore.remove()` and `TransactionStore.add()` call `StorageManager.save()` and check the boolean return. If `false`:
- The in-memory `_transactions` array is rolled back to its pre-operation state.
- `NotificationView.showError()` displays a non-blocking banner.
- For deletion failures, a `_storageBlocked` flag is set, preventing further delete operations until the next successful write. This flag is cleared on the next successful `save()` call.

### Form Validation Errors (Requirements 2.3, 2.4)

`AppController._onFormSubmit()` calls `Validator.validateDescription()` and `Validator.validateAmount()` before any store operation. On invalid input, `FormView.showError(field, message)` inserts an error `<span>` adjacent to the offending field, and the submit is aborted. Errors are cleared by `FormView.clearErrors()` on each subsequent submit attempt.

### Amount Precision

JavaScript floating-point arithmetic is used throughout. Amounts are stored and computed as `number` (float64). Formatting to two decimal places is done exclusively via `.toFixed(2)` at render time, never in storage. This avoids cumulative rounding errors from double-rounding stored values.

---

## Testing Strategy

### Applicability of Property-Based Testing

This feature contains substantial pure logic suitable for PBT:
- `getSummary()` — pure function over transaction arrays
- `Validator.*` — pure validation functions
- `getAll()` — ordering/filtering logic
- `StorageManager.save/load` — serialization round-trip
- `ChartView` slice computation — pure arithmetic

PBT is **not** applied to:
- DOM rendering (UI output) — use snapshot/example tests
- CSS responsive layout — manual/visual testing
- Timing requirements (100ms update) — example tests
- Structural file/DOM requirements — smoke tests

### Property-Based Testing Library

Use **[fast-check](https://github.com/dubzzz/fast-check)** (loaded via a local copy in `js/vendor/` for `file://` compatibility, or via a `<script>` tag pointing to a bundled UMD build). Minimum **100 iterations** per property test.

Each property test is tagged with a comment in the format:
```
// Feature: expense-budget-visualizer, Property N: <property_text>
```

### Unit / Example Tests

Use a minimal test harness (e.g., a 10-line `assert` wrapper, or [QUnit](https://qunitjs.com/) loaded locally). Cover:

| Test | Type | Requirement |
|---|---|---|
| Balance display shows 0.00/0.00/0.00 with no transactions | Edge Case | 1.4 |
| Form resets all fields after successful submission | Example | 2.5 |
| Form has exactly 6 category options | Smoke | 2.6 |
| Empty transaction list shows placeholder message | Edge Case | 3.4 |
| Delete prompts confirmation before proceeding | Example | 4.2 |
| Storage write failure restores transaction and blocks deletes | Example | 4.4 |
| Chart shows placeholder when no expense transactions exist | Edge Case | 5.4 |
| App initializes with empty list when LocalStorage is unavailable | Example | 6.3 |
| DOM renders correct structure (balance, form, list, chart elements) | Smoke | 8.1 |

### Integration / Manual Tests

| Test | Requirement |
|---|---|
| Open app from `file://` — all features functional | 8.2 |
| No `<script src="...cdn...">` tags present | 8.3 |
| Resize viewport below/above 600px — layout switches correctly | 7.3 |
| All tap targets ≥ 44×44px on 375px viewport | 7.2 |
| No horizontal scroll at 320px viewport | 7.4 |
| Balance display updates < 100ms after add/delete | 1.3, 5.3, 6.1 |
