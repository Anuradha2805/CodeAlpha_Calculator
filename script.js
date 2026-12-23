/**
 * Minimalist Calculator — Vanilla JavaScript Engine
 *
 * Features:
 * - Safe recursive-descent expression parser (no eval / Function constructor)
 * - Standard arithmetic precedence (* and / before + and -)
 * - Unary minus support (e.g., -5 + 3, 6 * -2) and percentage operator (50% = 0.5)
 * - Floating-point rounding cleanup (0.1 + 0.2 -> 0.3)
 * - Real-time preview calculation while typing
 * - Explicit edge-case handling (division by zero, invalid expressions, overflow)
 * - Full keyboard navigation with visual button press feedback
 * - Persistent light/dark theme and calculation history via localStorage
 */

"use strict";

/* ==========================================================================
   Core Tokenizer & Recursive-Descent Evaluator
   (Exported when running inside Node.js for automated unit testing)
   ========================================================================== */

const OPERATORS = new Set(["+", "-", "*", "/"]);

const DISPLAY_SYMBOLS = {
  "+": "+",
  "-": "−",
  "*": "×",
  "/": "÷",
};

/**
 * Convert an internal expression string (using *, /, -) into a clean
 * typographic expression string for display (using ×, ÷, −).
 */
function formatExpression(expr) {
  if (!expr) return "";
  return expr.replace(/([+\-*/])/g, (match, op, offset) => {
    // Keep a unary minus attached tightly to its operand for readability.
    const prev = expr[offset - 1];
    const isUnaryMinus = op === "-" && (offset === 0 || OPERATORS.has(prev));
    if (isUnaryMinus) return "−";
    return ` ${DISPLAY_SYMBOLS[op]} `;
  }).trim();
}

/**
 * Clean up floating-point noise and format numbers cleanly for display.
 */
function formatResult(value) {
  if (!Number.isFinite(value)) {
    throw new Error("Result out of range");
  }

  // Normalize -0 to 0.
  const cleanZero = Object.is(value, -0) || Math.abs(value) === 0 ? 0 : value;

  // Use precision cleanup to turn 0.30000000000000004 into 0.3.
  const rounded = Number(cleanZero.toPrecision(12));

  // Switch to scientific notation only for very large or tiny magnitudes.
  const abs = Math.abs(rounded);
  if (abs !== 0 && (abs >= 1e12 || abs < 1e-8)) {
    return rounded.toExponential(6).replace(/\.?0+(e)/, "$1");
  }

  return String(rounded);
}

/**
 * Tokenize an arithmetic expression into numbers, operators, and '%'.
 */
function tokenize(rawExpr) {
  const expr = rawExpr.replace(/\s+/g, "");
  const tokens = [];
  let i = 0;

  while (i < expr.length) {
    const ch = expr[i];

    // Check for unary minus at start of expression or immediately after an operator.
    const prev = tokens[tokens.length - 1];
    const isUnaryMinus =
      ch === "-" && (!prev || prev.type === "operator");

    if (isUnaryMinus || /[0-9.]/.test(ch)) {
      let numStr = "";
      if (isUnaryMinus) {
        numStr += "-";
        i += 1;
      }

      let hasDot = false;
      let digitCount = 0;

      while (i < expr.length && (/[0-9]/.test(expr[i]) || expr[i] === ".")) {
        if (expr[i] === ".") {
          if (hasDot) throw new Error("Invalid expression");
          hasDot = true;
        } else {
          digitCount += 1;
        }
        numStr += expr[i];
        i += 1;
      }

      if (digitCount === 0) {
        throw new Error("Invalid expression");
      }

      tokens.push({ type: "number", value: Number(numStr) });
      continue;
    }

    if (OPERATORS.has(ch)) {
      tokens.push({ type: "operator", value: ch });
      i += 1;
      continue;
    }

    if (ch === "%") {
      tokens.push({ type: "percent" });
      i += 1;
      continue;
    }

    throw new Error("Invalid expression");
  }

  return tokens;
}

/**
 * Safely evaluate a tokenized arithmetic expression using recursive descent.
 * Grammar:
 *   expr   := term (('+' | '-') term)*
 *   term   := factor (('*' | '/') factor)*
 *   factor := number ('%')*
 */
function evaluateExpression(rawExpr) {
  if (!rawExpr || !rawExpr.trim()) {
    throw new Error("Invalid expression");
  }

  const tokens = tokenize(rawExpr);
  if (tokens.length === 0) {
    throw new Error("Invalid expression");
  }

  let pos = 0;

  function peek() {
    return tokens[pos];
  }

  function consume() {
    return tokens[pos++];
  }

  function parseFactor() {
    const token = peek();
    if (!token || token.type !== "number") {
      throw new Error("Invalid expression");
    }

    consume();
    let value = token.value;

    // Support postfix percentage (e.g., 50% -> 0.5).
    while (peek() && peek().type === "percent") {
      consume();
      value /= 100;
    }

    return value;
  }

  function parseTerm() {
    let left = parseFactor();

    while (peek() && peek().type === "operator" && (peek().value === "*" || peek().value === "/")) {
      const op = consume().value;
      const right = parseFactor();

      if (op === "*") {
        left *= right;
      } else {
        if (right === 0) {
          throw new Error("Cannot divide by zero");
        }
        left /= right;
      }
    }

    return left;
  }

  function parseExpr() {
    let left = parseTerm();

    while (peek() && peek().type === "operator" && (peek().value === "+" || peek().value === "-")) {
      const op = consume().value;
      const right = parseTerm();
      left = op === "+" ? left + right : left - right;
    }

    return left;
  }

  const result = parseExpr();

  // Reject any unexpected leftover tokens.
  if (pos !== tokens.length) {
    throw new Error("Invalid expression");
  }

  if (!Number.isFinite(result)) {
    throw new Error("Result out of range");
  }

  return result;
}

/**
 * Extract the trailing number segment of an expression string (after the last operator).
 */
function getCurrentNumberSegment(expr) {
  let i = expr.length - 1;
  while (i >= 0 && !OPERATORS.has(expr[i])) {
    i -= 1;
  }
  return expr.slice(i + 1);
}

/**
 * Check whether the expression currently contains at least one binary operator
 * or percentage suffix (so a live preview is meaningful to display).
 */
function hasComputableOperation(expr) {
  try {
    const tokens = tokenize(expr);
    if (tokens.length < 2) return false;
    return tokens.some((t) => t.type === "operator" || t.type === "percent");
  } catch {
    return false;
  }
}

/* ==========================================================================
   Browser UI Controller
   ========================================================================== */

if (typeof document !== "undefined") {
  const STORAGE_KEYS = {
    theme: "codealpha_calc_theme",
    history: "codealpha_calc_history",
  };
  const MAX_HISTORY = 20;

  // DOM References
  const expressionDisplay = document.getElementById("expressionDisplay");
  const resultDisplay = document.getElementById("resultDisplay");
  const keypad = document.querySelector(".calc-keypad");
  const themeToggle = document.getElementById("themeToggle");
  const moonIcon = document.getElementById("moonIcon");
  const sunIcon = document.getElementById("sunIcon");
  const historyToggle = document.getElementById("historyToggle");
  const historyPanel = document.getElementById("historyPanel");
  const historyList = document.getElementById("historyList");
  const historyEmpty = document.getElementById("historyEmpty");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");

  // Application State
  let expression = "";
  let lastResult = null;
  let justEvaluated = false;
  let hasError = false;
  let history = loadHistory();

  /* ------------------------ Persistence Helpers ------------------------ */

  function loadTheme() {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.theme);
      if (saved === "light" || saved === "dark") return saved;
    } catch {
      // Ignore storage access errors in restricted browsing modes.
    }
    return window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches
      ? "dark"
      : "light";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    const isDark = theme === "dark";
    moonIcon.hidden = isDark;
    sunIcon.hidden = !isDark;
    themeToggle.setAttribute(
      "aria-label",
      isDark ? "Switch to light theme" : "Switch to dark theme"
    );
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute("content", isDark ? "#121110" : "#f3f0ea");
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage write errors.
    }
  }

  function loadHistory() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.history);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed.slice(0, MAX_HISTORY) : [];
    } catch {
      return [];
    }
  }

  function saveHistory() {
    try {
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(history));
    } catch {
      // Ignore storage write errors.
    }
  }

  /* ------------------------ Display & Rendering ------------------------ */

  function scrollDisplaysToEnd() {
    expressionDisplay.scrollLeft = expressionDisplay.scrollWidth;
    resultDisplay.scrollLeft = resultDisplay.scrollWidth;
  }

  function updateActiveOperatorHighlight() {
    const lastChar = expression.slice(-1);
    document.querySelectorAll(".key--operator").forEach((btn) => {
      btn.classList.toggle("is-active", !justEvaluated && !hasError && btn.dataset.value === lastChar);
    });
  }

  function renderDisplay({ mainText, isPreview = false, isError = false, exprText } = {}) {
    expressionDisplay.textContent = exprText !== undefined ? exprText : formatExpression(expression);

    const displayValue = mainText !== undefined ? mainText : "0";
    resultDisplay.textContent = displayValue;

    resultDisplay.classList.toggle("is-preview", isPreview);
    resultDisplay.classList.toggle("is-error", isError);
    resultDisplay.classList.toggle("is-compact", !isError && !isPreview && displayValue.length > 11);

    updateActiveOperatorHighlight();
    scrollDisplaysToEnd();
  }

  function updateLiveView() {
    if (!expression) {
      renderDisplay({ mainText: "0", exprText: "" });
      return;
    }

    // Show a subtle live preview when the expression contains a complete operation.
    if (hasComputableOperation(expression)) {
      const lastChar = expression.slice(-1);
      // Avoid throwing errors while user is still typing after an operator (e.g., "5 + ").
      if (!OPERATORS.has(lastChar)) {
        try {
          const previewVal = formatResult(evaluateExpression(expression));
          renderDisplay({
            mainText: `= ${previewVal}`,
            isPreview: true,
            exprText: formatExpression(expression),
          });
          return;
        } catch (err) {
          // Display division-by-zero immediately in real time as helpful feedback.
          if (err.message === "Cannot divide by zero") {
            renderDisplay({
              mainText: "Cannot divide by zero",
              isError: true,
              exprText: formatExpression(expression),
            });
            return;
          }
        }
      }
    }

    // Default: show the current expression prominently on the main line.
    renderDisplay({
      mainText: formatExpression(expression),
      exprText: "",
    });
  }

  function renderHistory() {
    historyList.innerHTML = "";
    const hasItems = history.length > 0;
    historyEmpty.hidden = hasItems;
    clearHistoryBtn.hidden = !hasItems;

    history.forEach((entry) => {
      const li = document.createElement("li");
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "history-item";
      btn.title = "Use this result";

      const exprSpan = document.createElement("span");
      exprSpan.className = "history-expr";
      exprSpan.textContent = `${entry.expr} =`;

      const resSpan = document.createElement("span");
      resSpan.className = "history-res";
      resSpan.textContent = entry.result;

      btn.append(exprSpan, resSpan);
      btn.addEventListener("click", () => {
        expression = entry.rawResult;
        lastResult = entry.rawResult;
        justEvaluated = true;
        hasError = false;
        renderDisplay({ mainText: entry.result, exprText: `${entry.expr} =` });
      });

      li.appendChild(btn);
      historyList.appendChild(li);
    });
  }

  function addHistoryEntry(displayExpr, formattedResult, rawResult) {
    history.unshift({ expr: displayExpr, result: formattedResult, rawResult });
    if (history.length > MAX_HISTORY) history.length = MAX_HISTORY;
    saveHistory();
    renderHistory();
  }

  /* ------------------------ Input Action Handlers ------------------------ */

  function handleClear() {
    expression = "";
    lastResult = null;
    justEvaluated = false;
    hasError = false;
    renderDisplay({ mainText: "0", exprText: "" });
  }

  function handleDelete() {
    if (hasError) {
      handleClear();
      return;
    }

    if (justEvaluated) {
      // Allow stepping back by removing one character from the result.
      expression = lastResult !== null ? lastResult.slice(0, -1) : "";
      justEvaluated = false;
      lastResult = null;
      updateLiveView();
      return;
    }

    expression = expression.slice(0, -1);
    updateLiveView();
  }

  function handleDigit(digit) {
    if (hasError || justEvaluated) {
      expression = "";
      hasError = false;
      justEvaluated = false;
      lastResult = null;
    }

    const segment = getCurrentNumberSegment(expression);

    // Prevent writing digits directly after '%' without an operator.
    if (segment.endsWith("%")) {
      expression += `*${digit}`;
    } else if (segment === "0") {
      // Replace redundant leading zero with the new digit.
      expression = expression.slice(0, -1) + digit;
    } else if (segment === "-0") {
      expression = expression.slice(0, -1) + digit;
    } else {
      expression += digit;
    }

    updateLiveView();
  }

  function handleDecimal() {
    if (hasError || justEvaluated) {
      expression = "0.";
      hasError = false;
      justEvaluated = false;
      lastResult = null;
      updateLiveView();
      return;
    }

    const segment = getCurrentNumberSegment(expression);
    if (segment.endsWith("%")) {
      expression += "*0.";
    } else if (segment === "") {
      expression += "0.";
    } else if (!segment.includes(".")) {
      expression += ".";
    }

    updateLiveView();
  }

  function handleOperator(op) {
    if (hasError) {
      handleClear();
      return;
    }

    if (justEvaluated) {
      expression = lastResult !== null ? lastResult : "";
      justEvaluated = false;
    }

    if (expression === "") {
      // Only unary minus is valid on an empty expression.
      if (op === "-") {
        expression = "-";
        updateLiveView();
      }
      return;
    }

    // Do not allow replacing a solitary unary minus with another operator.
    if (expression === "-") {
      if (op !== "-") return;
      return;
    }

    const lastChar = expression.slice(-1);
    if (OPERATORS.has(lastChar)) {
      // Replace the trailing operator with the newly selected one.
      expression = expression.slice(0, -1) + op;
    } else if (lastChar === ".") {
      // Remove dangling decimal before appending operator.
      expression = expression.slice(0, -1) + op;
    } else {
      expression += op;
    }

    updateLiveView();
  }

  function handlePercent() {
    if (hasError) return;

    if (justEvaluated && lastResult !== null) {
      expression = lastResult;
      justEvaluated = false;
    }

    const lastChar = expression.slice(-1);
    if (!expression || OPERATORS.has(lastChar) || lastChar === ".") {
      return;
    }

    expression += "%";
    updateLiveView();
  }

  function handleEquals() {
    if (hasError) return;

    if (!expression) {
      renderDisplay({ mainText: "0", exprText: "" });
      return;
    }

    // Trim a dangling trailing operator only if there is a valid expression before it?
    // Better: show an explicit "Invalid expression" error for incomplete expressions.
    const lastChar = expression.slice(-1);
    if (OPERATORS.has(lastChar)) {
      hasError = true;
      justEvaluated = false;
      renderDisplay({
        mainText: "Invalid expression",
        isError: true,
        exprText: formatExpression(expression),
      });
      return;
    }

    try {
      const numericResult = evaluateExpression(expression);
      const formatted = formatResult(numericResult);
      const displayExpr = formatExpression(expression);

      // Record history only when an actual calculation occurred.
      if (!justEvaluated && hasComputableOperation(expression)) {
        addHistoryEntry(displayExpr, formatted, formatted);
      }

      lastResult = formatted;
      expression = formatted;
      justEvaluated = true;
      hasError = false;

      renderDisplay({
        mainText: formatted,
        exprText: `${displayExpr} =`,
      });
    } catch (err) {
      hasError = true;
      justEvaluated = false;
      renderDisplay({
        mainText: err.message || "Invalid expression",
        isError: true,
        exprText: formatExpression(expression),
      });
    }
  }

  /* ------------------------ Event Wiring ------------------------ */

  function flashButton(selector) {
    const btn = document.querySelector(selector);
    if (!btn) return;
    btn.classList.add("is-pressed");
    window.setTimeout(() => btn.classList.remove("is-pressed"), 120);
  }

  keypad.addEventListener("click", (event) => {
    const btn = event.target.closest("button[data-action]");
    if (!btn) return;

    const { action, value } = btn.dataset;
    switch (action) {
      case "digit":
        handleDigit(value);
        break;
      case "decimal":
        handleDecimal();
        break;
      case "operator":
        handleOperator(value);
        break;
      case "percent":
        handlePercent();
        break;
      case "clear":
        handleClear();
        break;
      case "delete":
        handleDelete();
        break;
      case "equals":
        handleEquals();
        break;
    }
  });

  // Full keyboard support
  document.addEventListener("keydown", (event) => {
    // Allow normal browser shortcuts (Ctrl/Cmd/Alt combinations).
    if (event.ctrlKey || event.metaKey || event.altKey) return;

    const { key } = event;

    if (/^[0-9]$/.test(key)) {
      event.preventDefault();
      handleDigit(key);
      flashButton(`[data-key="${key}"]`);
    } else if (key === ".") {
      event.preventDefault();
      handleDecimal();
      flashButton('[data-key="."]');
    } else if (OPERATORS.has(key)) {
      event.preventDefault();
      handleOperator(key);
      flashButton(`[data-key="${key}"]`);
    } else if (key === "%") {
      event.preventDefault();
      handlePercent();
      flashButton('[data-key="%"]');
    } else if (key === "Enter" || key === "=") {
      event.preventDefault();
      handleEquals();
      flashButton('[data-key="Enter"]');
    } else if (key === "Backspace") {
      event.preventDefault();
      handleDelete();
      flashButton('[data-key="Backspace"]');
    } else if (key === "Escape" || key === "Delete" || key.toLowerCase() === "c") {
      event.preventDefault();
      handleClear();
      flashButton('[data-key="Escape"]');
    }
  });

  // Theme switcher
  themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });

  // History drawer toggle & clear
  historyToggle.addEventListener("click", () => {
    const isHidden = historyPanel.hidden;
    historyPanel.hidden = !isHidden;
    historyToggle.setAttribute("aria-expanded", String(isHidden));
  });

  clearHistoryBtn.addEventListener("click", () => {
    history = [];
    saveHistory();
    renderHistory();
  });

  // Initialize UI
  applyTheme(loadTheme());
  renderHistory();
  renderDisplay({ mainText: "0", exprText: "" });
}

/* Expose pure math helpers for Node.js verification tests */
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    tokenize,
    evaluateExpression,
    formatResult,
    formatExpression,
    hasComputableOperation,
  };
}
