# CodeAlpha Calculator

A clean, modern, and fully responsive **Calculator Web Application** built using semantic **HTML5**, **CSS3**, and **Vanilla JavaScript** — featuring a minimalist warm-neutral design, real-time expression evaluation, full keyboard support, calculation history, and light/dark themes.

## Features

- **Core Arithmetic Operations:** Addition (`+`), Subtraction (`−`), Multiplication (`×`), Division (`÷`), Percentage (`%`), and decimal arithmetic.
- **Safe Expression Evaluator:** Custom recursive-descent parser (no `eval()` or `Function()` constructor) with standard operator precedence, unary minus support, and floating-point precision cleanup (e.g., `0.1 + 0.2 = 0.3`).
- **Real-Time Calculations:** Live muted preview updates automatically as you type valid expressions before pressing `=`.
- **Smart Input & Edge-Case Handling:**
  - Explicit handling for **division by zero** (`Cannot divide by zero`) and **invalid/incomplete expressions**.
  - Prevents duplicate decimal points in a single number, redundant leading zeros, and stacked operators.
  - Supports continuing calculations directly from the previous result.
- **Full Keyboard Support:**
  - `0–9` — enter digits
  - `.` — decimal point
  - `+`, `-`, `*`, `/`, `%` — arithmetic operations
  - `Enter` or `=` — evaluate expression
  - `Backspace` — delete last character (`DEL`)
  - `Esc`, `Delete`, or `C` — clear all (`C`)
  - Includes subtle press animations matching each physical key press.
- **Minimalist Warm UI & Themes:** Clean off-white / white / charcoal / warm-terracotta palette (no blue shades), toggleable **Light** and **Dark** themes persisted via `localStorage`.
- **Calculation History Drawer:** Stores the last 20 calculations locally; click any entry to reuse its result.
- **Fully Responsive & Accessible:** Adapts smoothly across mobile, tablet, and desktop screens with `aria-live` updates, semantic buttons, visible focus outlines, and `prefers-reduced-motion` support.

## Technologies Used

- **HTML5** — semantic markup and accessibility attributes
- **CSS3** — CSS custom properties (design tokens), CSS Grid, responsive media queries, subtle transitions
- **Vanilla JavaScript (ES6+)** — recursive-descent parser, DOM state management, keyboard handling, `localStorage`

*(No frameworks, build tools, or external JavaScript dependencies.)*

## Folder Structure

```text
CodeAlpha_Calculator/
├── index.html      # Semantic markup and accessible calculator layout
├── style.css       # Minimalist warm-neutral styles, themes, and responsiveness
├── script.js       # Expression parser, live preview, keyboard & history logic
├── .gitignore      # Excludes OS, editor, and temporary files
└── README.md       # Project documentation
```

## How to Run Locally

This project runs directly in any modern web browser with no installation required.

1. **Clone the repository:**
   ```bash
   git clone https://github.com/Anuradha2805/CodeAlpha_Calculator.git
   cd CodeAlpha_Calculator
   ```
2. **Open in your browser:**
   - Double-click `index.html`, **or**
   - Serve it locally with Python:
     ```bash
     python3 -m http.server 8080
     ```
     and visit `http://localhost:8080`.

## GitHub Repository

- **Source Code:** https://github.com/Anuradha2805/CodeAlpha_Calculator

## Screenshots

*Open `index.html` in a browser to preview the Light (Warm Alabaster) and Dark (Obsidian) minimalist themes across mobile, tablet, and desktop viewports.*
