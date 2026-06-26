/**
 * js/app.js — Expense & Budget Visualizer
 *
 * Single JavaScript file for the entire application.
 * No ES module import/export — compatible with file:// protocol.
 *
 * Internal module structure (namespace object pattern inside IIFE):
 *   StorageManager      — LocalStorage I/O                   (tasks 2.x)
 *   TransactionStore    — In-memory data model               (tasks 3.x)
 *   Validator           — Pure input validation              (tasks 4.x)
 *   BalanceView         — Balance/income/expense display     (task  6.x)
 *   FormView            — Transaction form management        (tasks 7.x)
 *   TransactionListView — Transaction history list           (tasks 8.x)
 *   ChartView           — Canvas pie/donut chart             (tasks 9.x)
 *   NotificationView    — Non-blocking warning/error banners (tasks 10.x)
 *   AppController       — Event wiring & orchestration       (tasks 11.x)
 *
 * Entry point: AppController.init() is called on DOMContentLoaded.
 */
(function () {
    'use strict';

    // ---------------------------------------------------------------------------
    // StorageManager — handles all window.localStorage interaction
    // ---------------------------------------------------------------------------
    var StorageManager = {
        KEY: 'expense_visualizer_transactions',
        CATEGORIES_KEY: 'expense_visualizer_categories',
        THEME_KEY: 'expense_visualizer_theme',

        // Returns true if localStorage is accessible (write/read/delete probe)
        isAvailable: function () {
            var testKey = '__storage_test__';
            try {
                localStorage.setItem(testKey, '1');
                localStorage.getItem(testKey);
                localStorage.removeItem(testKey);
                return true;
            } catch (e) {
                return false;
            }
        },

        // Reads JSON from localStorage; returns [] on any error
        load: function () {
            try {
                var raw = localStorage.getItem(this.KEY);
                if (raw === null) return [];
                var parsed = JSON.parse(raw);
                return Array.isArray(parsed) ? parsed : [];
            } catch (e) {
                return [];
            }
        },

        // Writes transaction array. Returns true on success.
        save: function (transactions) {
            try {
                localStorage.setItem(this.KEY, JSON.stringify(transactions));
                return true;
            } catch (e) {
                return false;
            }
        },

        // Loads custom categories array; returns [] on error
        loadCategories: function () {
            try {
                var raw = localStorage.getItem(this.CATEGORIES_KEY);
                if (raw === null) return [];
                var parsed = JSON.parse(raw);
                return Array.isArray(parsed) ? parsed : [];
            } catch (e) {
                return [];
            }
        },

        // Saves custom categories array
        saveCategories: function (categories) {
            try {
                localStorage.setItem(this.CATEGORIES_KEY, JSON.stringify(categories));
                return true;
            } catch (e) {
                return false;
            }
        },

        // Loads saved theme preference ('light' or 'dark')
        loadTheme: function () {
            try {
                return localStorage.getItem(this.THEME_KEY) || 'light';
            } catch (e) {
                return 'light';
            }
        },

        // Saves theme preference
        saveTheme: function (theme) {
            try {
                localStorage.setItem(this.THEME_KEY, theme);
            } catch (e) { /* ignore */ }
        }
    };

    // ---------------------------------------------------------------------------
    // TransactionStore — in-memory model; owns the canonical transaction list
    // Implementation: tasks 3.x
    // ---------------------------------------------------------------------------
    var TransactionStore = {
        _transactions: [],
        _storageBlocked: false,

        // Loads transactions from StorageManager into _transactions; returns true on success
        init: function () {
            this._transactions = StorageManager.load();
            return true;
        },

        // Returns a shallow copy of _transactions sorted by timestamp descending.
        // Tiebreaker: higher insertion index (more recently added) comes first.
        getAll: function () {
            var copy = this._transactions.slice().map(function (t, i) {
                return { t: t, _origIndex: i };
            });
            copy.sort(function (a, b) {
                if (b.t.timestamp !== a.t.timestamp) return b.t.timestamp - a.t.timestamp;
                return b._origIndex - a._origIndex;
            });
            return copy.map(function (item) { return item.t; });
        },

        // Returns all transactions (all are expenses)
        getExpenses: function () {
            return this._transactions.slice();
        },
        // Appends transaction to _transactions, persists via StorageManager.
        // Rolls back (pop) if save fails. Returns {success, error}.
        add: function (transaction) {
            this._transactions.push(transaction);
            var saved = StorageManager.save(this._transactions);
            if (saved) {
                return { success: true, error: null };
            } else {
                this._transactions.pop();
                return { success: false, error: 'Failed to save transaction to storage' };
            }
        },
        // Removes the transaction with the given id; persists; rolls back on failure.
        // Returns {success, error}.
        remove: function (id) {
            var index = -1;
            for (var i = 0; i < this._transactions.length; i++) {
                if (this._transactions[i].id === id) { index = i; break; }
            }
            if (index === -1) {
                return { success: false, error: 'Transaction not found' };
            }
            var removed = this._transactions[index];
            this._transactions.splice(index, 1);
            var saved = StorageManager.save(this._transactions);
            if (saved) {
                this._storageBlocked = false;
                return { success: true, error: null };
            } else {
                this._transactions.splice(index, 0, removed);
                this._storageBlocked = true;
                return { success: false, error: 'Failed to save after deletion' };
            }
        },

        // Removes all transactions and persists. Returns {success, error}.
        clearAll: function () {
            var previous = this._transactions.slice();
            this._transactions = [];
            var saved = StorageManager.save(this._transactions);
            if (saved) {
                this._storageBlocked = false;
                return { success: true, error: null };
            } else {
                this._transactions = previous;
                return { success: false, error: 'Failed to clear transaction history' };
            }
        },

        // Returns {balance, totalIncome, totalExpenses} computed from _transactions
        // All transactions are expenses; totalIncome is always 0.
        getSummary: function () {
            var totalExpenses = this._transactions.reduce(function (sum, t) {
                return sum + t.amount;
            }, 0);
            return { balance: -totalExpenses, totalIncome: 0, totalExpenses: totalExpenses };
        },
    };

    // ---------------------------------------------------------------------------
    // CategoryManager — manages the category list (built-in + custom)
    // ---------------------------------------------------------------------------
    var CategoryManager = {
        DEFAULT_COLORS: {
            'Food': '#2FCC71',
            'Transport': '#3498DB',
            'Fun': '#E67E23'
        },
        // Auto-assign colors for custom categories from a palette
        EXTRA_COLORS: ['#9B59B6', '#1ABC9C', '#F39C12', '#E91E63', '#00BCD4', '#FF5722', '#8BC34A', '#607D8B'],
        _customCategories: [],

        init: function () {
            this._customCategories = StorageManager.loadCategories();
        },

        getAll: function () {
            var defaults = Object.keys(this.DEFAULT_COLORS);
            var all = defaults.slice();
            for (var i = 0; i < this._customCategories.length; i++) {
                if (all.indexOf(this._customCategories[i]) === -1) {
                    all.push(this._customCategories[i]);
                }
            }
            return all;
        },

        getColor: function (category) {
            if (this.DEFAULT_COLORS[category]) return this.DEFAULT_COLORS[category];
            // Assign a stable color based on category name hash
            var idx = 0;
            for (var i = 0; i < category.length; i++) { idx += category.charCodeAt(i); }
            return this.EXTRA_COLORS[idx % this.EXTRA_COLORS.length];
        },

        add: function (name) {
            var trimmed = name.trim();
            if (!trimmed || trimmed.length > 30) return { success: false, error: 'New category name must be 1–30 characters' };
            var all = this.getAll();
            for (var i = 0; i < all.length; i++) {
                if (all[i].toLowerCase() === trimmed.toLowerCase()) {
                    return { success: false, error: 'Category already exists' };
                }
            }
            this._customCategories.push(trimmed);
            StorageManager.saveCategories(this._customCategories);
            return { success: true, name: trimmed };
        },

        remove: function (name) {
            var idx = this._customCategories.indexOf(name);
            if (idx === -1) return { success: false, error: 'Category not found' };
            this._customCategories.splice(idx, 1);
            StorageManager.saveCategories(this._customCategories);
            return { success: true };
        },

        isValid: function (value) {
            return this.getAll().indexOf(value) !== -1;
        }
    };

    // ---------------------------------------------------------------------------
    // Validator — pure validation functions, no side effects
    // ---------------------------------------------------------------------------
    var Validator = {
        // Validates the description field.
        // Returns {valid: false, error: '...'} for empty/whitespace or >100 chars;
        // {valid: true, error: null} otherwise.
        validateDescription: function (value) {
            if (typeof value !== 'string' || value.trim().length === 0) {
                return { valid: false, error: 'Description is required.' };
            }
            if (value.trim().length > 100) {
                return { valid: false, error: 'Description must be 100 characters or fewer' };
            }
            return { valid: true, error: null };
        },
        // Validates the amount field.
        // Returns {valid: false, error: '...'} for empty, non-numeric, negative, or
        // out-of-range (> 999999999.99) values; {valid: true, error: null} otherwise.
        // A value of exactly 0 is valid.
        validateAmount: function (value) {
            if (typeof value !== 'string' || value.trim().length === 0) {
                return { valid: false, error: 'Amount is required' };
            }
            var num = parseFloat(value);
            if (isNaN(num)) {
                return { valid: false, error: 'Amount must be a valid number' };
            }
            if (num < 0) {
                return { valid: false, error: 'Amount cannot be negative' };
            }
            if (num > 999999999.99) {
                return { valid: false, error: 'Amount exceeds the maximum allowed value' };
            }
            return { valid: true, error: null };
        },
        // Validates the category field.
        // Accepts exactly: 'Food', 'Transport', 'Entertainment', 'Health', 'Shopping', 'Other'.
        // Returns {valid: false, error: '...'} for any other value;
        // {valid: true, error: null} otherwise.
        validateCategory: function (value) {
            if (CategoryManager.isValid(value)) {
                return { valid: true, error: null };
            }
            return { valid: false, error: 'Please select a valid category' };
        },
    };

    // ---------------------------------------------------------------------------
    // BalanceView — renders #balance-section from a Summary object
    // Implementation: task 6.x
    // ---------------------------------------------------------------------------
    var BalanceView = {
        render: function (summary) {
            document.getElementById('balance-total').textContent = '$' + summary.totalExpenses.toFixed(2);
        }
    };

    // ---------------------------------------------------------------------------
    // FormView — reads form inputs, shows/clears validation errors, resets fields
    // Implementation: tasks 7.x
    // ---------------------------------------------------------------------------
    var FormView = {
        getFormData: function () {
            return {
                description: document.getElementById('description').value,
                amount: document.getElementById('amount').value,
                category: document.getElementById('category').value
            };
        },
        showError: function (field, message) {
            var input = document.getElementById(field);
            // Remove any existing error for this field first
            var existing = input.parentNode.querySelector('.field-error');
            if (existing) existing.parentNode.removeChild(existing);
            var span = document.createElement('span');
            span.className = 'field-error';
            span.setAttribute('role', 'alert');
            span.textContent = message;
            input.parentNode.appendChild(span);
        },
        clearErrors: function () {
            var errors = document.querySelectorAll('#transaction-form .field-error');
            for (var i = 0; i < errors.length; i++) {
                errors[i].parentNode.removeChild(errors[i]);
            }
        },
        reset: function () {
            document.getElementById('description').value = '';
            document.getElementById('amount').value = '';
            document.getElementById('category').selectedIndex = 0;
        }
    };

    // ---------------------------------------------------------------------------
    // TransactionListView — renders the #history-section list
    // ---------------------------------------------------------------------------
    var TransactionListView = {
        render: function (transactions) {
            var list = document.getElementById('transaction-list');
            list.innerHTML = '';
            if (!transactions || transactions.length === 0) {
                var li = document.createElement('li');
                li.className = 'empty-message';
                li.textContent = 'No transactions recorded yet.';
                list.appendChild(li);
                return;
            }
            for (var i = 0; i < transactions.length; i++) {
                var t = transactions[i];
                var description = t.description.length > 60
                    ? t.description.substring(0, 60) + '...'
                    : t.description;
                var li = document.createElement('li');
                li.className = 'transaction-item';
                li.innerHTML =
                    '<div class="transaction-details">' +
                    '<div class="transaction-description">' + this._escapeHtml(description) + '</div>' +
                    '<div class="transaction-amount">$' + t.amount.toFixed(2) + '</div>' +
                    '<span class="transaction-category">' + this._escapeHtml(t.category) + '</span>' +
                    '</div>' +
                    '<button class="btn-delete" type="button" data-id="' + this._escapeHtml(t.id) + '" aria-label="Delete transaction">Delete</button>';
                list.appendChild(li);
            }
        },
        _escapeHtml: function (str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
    };

    // ---------------------------------------------------------------------------
    // ChartView — draws pie/donut chart on <canvas id="spending-chart">
    // Implementation: tasks 9.x
    // ---------------------------------------------------------------------------
    var ChartView = {
        render: function (expenses) {
            var canvas = document.getElementById('spending-chart');
            var placeholder = document.getElementById('chart-placeholder');
            var legendEl = document.getElementById('chart-legend');
            if (!expenses || expenses.length === 0) {
                if (canvas) canvas.style.display = 'none';
                if (placeholder) placeholder.style.display = '';
                if (legendEl) legendEl.innerHTML = '';
                return;
            }
            if (placeholder) placeholder.style.display = 'none';
            if (canvas) canvas.style.display = '';
            var ctx = canvas.getContext('2d');
            var slices = this._computeSlices(expenses);
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            this._drawPie(ctx, slices, canvas);
            if (legendEl) {
                legendEl.innerHTML = '';
                for (var i = 0; i < slices.length; i++) {
                    var item = document.createElement('div');
                    item.className = 'chart-legend-item';
                    item.innerHTML =
                        '<span class="chart-legend-swatch" style="background:' + slices[i].color + '"></span>' +
                        '<span>' + slices[i].category + '</span>';
                    legendEl.appendChild(item);
                }
            }
        },
        _computeSlices: function (expenses) {
            var totals = {};
            for (var i = 0; i < expenses.length; i++) {
                var cat = expenses[i].category;
                totals[cat] = (totals[cat] || 0) + expenses[i].amount;
            }
            var grandTotal = 0;
            for (var cat in totals) { grandTotal += totals[cat]; }
            var slices = [];
            for (var cat in totals) {
                slices.push({
                    category: cat,
                    total: totals[cat],
                    color: CategoryManager.getColor(cat),
                    percentage: grandTotal > 0 ? (totals[cat] / grandTotal) * 100 : 0
                });
            }
            return slices;
        },
        _drawPie: function (ctx, slices, canvas) {
            if (!slices || slices.length === 0) return;
            var cx = canvas.width / 2;
            var cy = canvas.height / 2;
            var radius = Math.min(canvas.width, canvas.height) * 0.42;
            var startAngle = -Math.PI / 2;
            for (var i = 0; i < slices.length; i++) {
                var slice = slices[i];
                var sliceAngle = (slice.percentage / 100) * 2 * Math.PI;
                ctx.beginPath();
                ctx.moveTo(cx, cy);
                ctx.arc(cx, cy, radius, startAngle, startAngle + sliceAngle);
                ctx.closePath();
                ctx.fillStyle = slice.color;
                ctx.fill();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 2;
                ctx.stroke();
                startAngle += sliceAngle;
            }
        },
    };

    // ---------------------------------------------------------------------------
    // NotificationView — displays non-blocking error/warning banners
    // Implementation: tasks 10.x
    // ---------------------------------------------------------------------------
    var NotificationView = {
        showWarning: function (message) {
            this._show(message, 'warning');
        },
        showError: function (message) {
            this._show(message, 'error');
        },
        dismiss: function () {
            var container = document.getElementById('notification-container');
            if (container) container.innerHTML = '';
        },
        _show: function (message, type) {
            var container = document.getElementById('notification-container');
            if (!container) return;
            container.innerHTML = '';
            var div = document.createElement('div');
            div.className = 'notification ' + type;
            div.innerHTML = '<span>' + this._escapeHtml(message) + '</span>' +
                '<button class="btn-dismiss" type="button" aria-label="Dismiss">&#x2715;</button>';
            var self = this;
            div.querySelector('.btn-dismiss').addEventListener('click', function () {
                self.dismiss();
            });
            container.appendChild(div);
        },
        _escapeHtml: function (str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
    };

    // ---------------------------------------------------------------------------
    // ThemeController — dark/light mode toggle
    // ---------------------------------------------------------------------------
    var ThemeController = {
        _current: 'light',

        init: function () {
            this._current = StorageManager.loadTheme();
            this._apply(this._current);
            var btn = document.getElementById('theme-toggle');
            if (btn) {
                btn.addEventListener('click', function () {
                    ThemeController.toggle();
                });
            }
        },

        toggle: function () {
            this._current = this._current === 'light' ? 'dark' : 'light';
            this._apply(this._current);
            StorageManager.saveTheme(this._current);
        },

        _apply: function (theme) {
            document.documentElement.setAttribute('data-theme', theme);
            var icon = document.querySelector('.theme-icon');
            if (icon) icon.textContent = theme === 'dark' ? '☀️' : '🌙';
        }
    };

    // ---------------------------------------------------------------------------
    // CategoryView — manages the category <select> and "add category" UI
    // ---------------------------------------------------------------------------
    var CategoryView = {
        // Rebuilds the category <select> options from CategoryManager
        renderSelect: function () {
            var select = document.getElementById('category');
            if (!select) return;
            var current = select.value;
            select.innerHTML = '';
            var categories = CategoryManager.getAll();
            for (var i = 0; i < categories.length; i++) {
                var opt = document.createElement('option');
                opt.value = categories[i];
                opt.textContent = categories[i];
                select.appendChild(opt);
            }
            if (current && CategoryManager.isValid(current)) {
                select.value = current;
            }
        },

        // Renders custom category tags with delete buttons
        renderTags: function () {
            var container = document.getElementById('custom-category-tags');
            if (!container) return;
            container.innerHTML = '';
            var customs = CategoryManager._customCategories;
            for (var i = 0; i < customs.length; i++) {
                var name = customs[i];
                var tag = document.createElement('span');
                tag.className = 'category-tag';
                tag.innerHTML =
                    '<span>' + this._escapeHtml(name) + '</span>' +
                    '<button type="button" class="btn-delete-category" data-category="' + this._escapeHtml(name) + '" aria-label="Delete category ' + this._escapeHtml(name) + '">&#x2715;</button>';
                container.appendChild(tag);
            }
        },

        // Wires the "Add" button and tag delete clicks
        init: function () {
            var btn = document.getElementById('btn-add-category');
            var input = document.getElementById('new-category-input');
            if (btn && input) {
                btn.addEventListener('click', function () {
                    CategoryView._onAddCategory();
                });
                input.addEventListener('keydown', function (e) {
                    if (e.key === 'Enter') {
                        e.preventDefault();
                        CategoryView._onAddCategory();
                    }
                });
            }
            // Delegated delete on the tags container
            var container = document.getElementById('custom-category-tags');
            if (container) {
                container.addEventListener('click', function (e) {
                    var btn = e.target.closest('.btn-delete-category');
                    if (btn) {
                        var catName = btn.getAttribute('data-category');
                        CategoryView._onDeleteCategory(catName);
                    }
                });
            }
        },

        _onAddCategory: function () {
            var input = document.getElementById('new-category-input');
            if (!input) return;
            var result = CategoryManager.add(input.value);
            if (!result.success) {
                NotificationView.showError(result.error);
                window.scrollTo({ top: 0, behavior: 'smooth' });
                return;
            }
            input.value = '';
            CategoryView.renderSelect();
            CategoryView.renderTags();
            var select = document.getElementById('category');
            if (select) select.value = result.name;
        },

        _onDeleteCategory: function (name) {
            ConfirmDialog.show(
                'Delete category "' + name + '" ?',
                function () {
                    CategoryManager.remove(name);
                    CategoryView.renderSelect();
                    CategoryView.renderTags();
                }
            );
        },

        _escapeHtml: function (str) {
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }
    };

    // ---------------------------------------------------------------------------
    // SortController — manages sort state and applies sort to transaction arrays
    // ---------------------------------------------------------------------------
    var SortController = {
        _field: 'amount',   // 'amount' | 'category'
        _dir: 'desc',     // 'asc' | 'desc'

        init: function () {
            var self = this;
            var btns = document.querySelectorAll('.sort-btn');
            for (var i = 0; i < btns.length; i++) {
                btns[i].addEventListener('click', function () {
                    var field = this.getAttribute('data-sort');
                    if (self._field === field) {
                        self._dir = self._dir === 'desc' ? 'asc' : 'desc';
                    } else {
                        self._field = field;
                        self._dir = 'desc';
                    }
                    self._updateButtons();
                    AppController._refreshAllViews();
                });
            }
        },

        sort: function (transactions) {
            var field = this._field;
            var dir = this._dir;
            var sorted = transactions.slice();
            sorted.sort(function (a, b) {
                var valA, valB;
                if (field === 'amount') {
                    valA = a.amount;
                    valB = b.amount;
                } else if (field === 'category') {
                    valA = a.category.toLowerCase();
                    valB = b.category.toLowerCase();
                } else {
                    valA = a.timestamp;
                    valB = b.timestamp;
                }
                if (valA < valB) return dir === 'asc' ? -1 : 1;
                if (valA > valB) return dir === 'asc' ? 1 : -1;
                return 0;
            });
            return sorted;
        },

        _updateButtons: function () {
            var btns = document.querySelectorAll('.sort-btn');
            for (var i = 0; i < btns.length; i++) {
                var btn = btns[i];
                var field = btn.getAttribute('data-sort');
                var arrow = btn.querySelector('.sort-arrow');
                if (field === this._field) {
                    btn.classList.add('active');
                    arrow.textContent = this._dir === 'asc' ? '↑' : '↓';
                } else {
                    btn.classList.remove('active');
                    arrow.textContent = '↓';
                }
            }
        }
    };

    // ---------------------------------------------------------------------------
    // ConfirmDialog — custom "Dhida says" modal replacing window.confirm
    // ---------------------------------------------------------------------------
    var ConfirmDialog = {
        _callback: null,

        show: function (message, onConfirm) {
            this._callback = onConfirm;
            document.getElementById('modal-message').textContent = message;
            var modal = document.getElementById('confirm-modal');
            modal.style.display = 'flex';
            document.getElementById('modal-confirm').focus();
        },

        _close: function () {
            document.getElementById('confirm-modal').style.display = 'none';
            this._callback = null;
        },

        init: function () {
            var self = this;
            document.getElementById('modal-confirm').addEventListener('click', function () {
                var cb = self._callback;
                self._close();
                if (cb) cb();
            });
            document.getElementById('modal-cancel').addEventListener('click', function () {
                self._close();
            });
            // Close on overlay click
            document.getElementById('confirm-modal').addEventListener('click', function (e) {
                if (e.target === this) self._close();
            });
            // Close on Escape
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape') self._close();
            });
        }
    };

    // ---------------------------------------------------------------------------
    // AppController — wires DOM events to store operations and view re-renders
    // ---------------------------------------------------------------------------
    var AppController = {
        init: function () {
            // 1. Init theme
            ThemeController.init();

            // 2. Init custom confirm dialog
            ConfirmDialog.init();

            // 3. Init sort controller
            SortController.init();

            // 2. Check LocalStorage availability
            if (!StorageManager.isAvailable()) {
                NotificationView.showWarning('LocalStorage is unavailable. Your data will not be saved');
            }

            // 3. Init categories (loads custom ones from storage)
            CategoryManager.init();
            CategoryView.init();
            CategoryView.renderSelect();
            CategoryView.renderTags();

            // 4. Load persisted transactions into the in-memory store
            TransactionStore.init();

            // 5. Attach submit listener to the transaction form
            var form = document.getElementById('transaction-form');
            if (form) {
                form.addEventListener('submit', function (event) {
                    AppController._onFormSubmit(event);
                });
            }

            // 6. Attach delegated click listener on #transaction-list for delete buttons
            var list = document.getElementById('transaction-list');
            if (list) {
                list.addEventListener('click', function (event) {
                    var target = event.target;
                    if (target && target.classList.contains('btn-delete')) {
                        var id = target.getAttribute('data-id');
                        if (id) AppController._onDeleteClick(id);
                    }
                });
            }

            // 7. Attach click listener for "Clear All" button
            var btnClearAll = document.getElementById('btn-clear-all');
            if (btnClearAll) {
                btnClearAll.addEventListener('click', function () {
                    AppController._onClearAll();
                });
            }

            // 8. Render the initial UI state from whatever is in the store
            this._refreshAllViews();
        },

        // Handles form submission: validates inputs, adds transaction, refreshes UI.
        _onFormSubmit: function (event) {
            event.preventDefault();
            FormView.clearErrors();

            var data = FormView.getFormData();
            var descResult = Validator.validateDescription(data.description);
            var amtResult = Validator.validateAmount(data.amount);

            var valid = true;
            if (!descResult.valid) {
                FormView.showError('description', descResult.error);
                valid = false;
            }
            if (!amtResult.valid) {
                FormView.showError('amount', amtResult.error);
                valid = false;
            }

            if (!valid) return;

            // Build the transaction object (Req 2.2)
            var id = (typeof crypto !== 'undefined' && crypto.randomUUID)
                ? crypto.randomUUID()
                : 'txn-' + Date.now() + '-' + Math.random().toString(36).slice(2, 9);

            var transaction = {
                id: id,
                description: data.description.trim(),
                amount: parseFloat(data.amount),
                type: 'expense',
                category: data.category,
                timestamp: Date.now()
            };

            var result = TransactionStore.add(transaction);
            if (!result.success) {
                NotificationView.showError(result.error || 'Failed to save transaction');
                return;
            }

            // Reset form after successful add (Req 2.5)
            FormView.reset();
            this._refreshAllViews();
        },

        // Handles "Clear All": confirmation prompt → wipe all → refresh
        _onClearAll: function () {
            if (TransactionStore._transactions.length === 0) return;
            ConfirmDialog.show(
                'Are you sure you want to delete ALL transactions history ?',
                function () {
                    var result = TransactionStore.clearAll();
                    if (!result.success) {
                        NotificationView.showError(result.error || 'Failed to clear history');
                    }
                    AppController._refreshAllViews();
                }
            );
        },

        // Handles delete: confirmation prompt → remove → refresh
        _onDeleteClick: function (transactionId) {
            if (TransactionStore._storageBlocked) {
                NotificationView.showError('Delete operations are blocked due to a storage error. Please reload the page');
                return;
            }
            ConfirmDialog.show(
                'Are you sure you want to delete that transaction history ?',
                function () {
                    var result = TransactionStore.remove(transactionId);
                    if (!result.success) {
                        NotificationView.showError(result.error || 'Failed to delete transaction');
                    }
                    AppController._refreshAllViews();
                }
            );
        },

        // Re-renders all views from current store state
        _refreshAllViews: function () {
            var summary = TransactionStore.getSummary();
            BalanceView.render(summary);

            var all = SortController.sort(TransactionStore.getAll());
            TransactionListView.render(all);

            var expenses = TransactionStore.getExpenses();
            ChartView.render(expenses);
        }
    };

    // ---------------------------------------------------------------------------
    // Entry point
    // ---------------------------------------------------------------------------
    document.addEventListener('DOMContentLoaded', function () {
        AppController.init();
    });

})();
