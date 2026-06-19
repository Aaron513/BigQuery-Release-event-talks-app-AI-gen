# 🛰️ BigQuery Release Pulse

A sleek, modern web application built with **Python Flask** and **Vanilla web technologies (HTML5, JS, CSS3)** that fetches the live Google BigQuery release notes RSS feed, parses grouped updates into granular timeline entries, and provides an integrated, character-checked Twitter/X Intent composer.

---

## ⚡ Main Highlights

*   **Granular Parser:** Dom-traverses XML HTML contents to extract separate release updates (Features, Issues, Announcements) published on the same day.
*   **Cache Buffer (5-Min TTL):** Automatically caches the parsed list of updates in memory to minimize slow outbound requests to Google and bypass rate limits.
*   **Stats Dashboard Widget:** Renders real-time live updates count, features, issues, and announcements totals.
*   **Interactive Search & Filters:** Search inputs query notes content, dates, and types instantly, coupled with select filters.
*   **Simulated X Post Composer:** Pre-populates a simulated post preview. It counts links as exactly **23 characters** (replicating X's custom `t.co` link shortener rule) and alerts users when exceeding limits.
*   **Visual Aesthetics:** Midnight deep-space dark theme, backdrop blurs, radial glow blobs, skeletal shimmer states, and fluid CSS transitions.

---

## 📂 Project Structure

```text
├── app.py                  # Flask application backend (Feed fetching, XML/HTML Parsing, Caching)
├── templates/
│   └── index.html          # Dashboard layout structure, controls, and X composer modal
├── static/
│   ├── css/
│   │   └── style.css       # Design tokens, variables, keyframes, and layout configurations
│   └── js/
│       └── app.js          # State manager, search filter indexer, and X composer mechanics
├── .gitignore              # Ignored file profiles (cache, logs, virtual environments)
└── README.md               # User manual and project description
```

---

## 🛠️ Code Breakdown

*   **[app.py](file:///D:/agentic_ai_learning/agy-cli-projects/app.py):** Fetches `https://docs.cloud.google.com/feeds/bigquery-release-notes.xml` and implements BeautifulSoup elements traversal to segment feed data.
*   **[templates/index.html](file:///D:/agentic_ai_learning/agy-cli-projects/templates/index.html):** Builds controls, modal wrappers, dashboard counters, and placeholder shimmers.
*   **[static/css/style.css](file:///D:/agentic_ai_learning/agy-cli-projects/static/css/style.css):** Stylizes custom scrollbars, animated glow circles, card badges, and mobile styling.
*   **[static/js/app.js](file:///D:/agentic_ai_learning/agy-cli-projects/static/js/app.js):** Coordinates DOM listeners, searches regex strings, and handles copy/paste triggers.

---

## 🚀 Installation & Local Execution

### 1. Set Up Environment
Ensure you have Python 3.10+ installed. Install the application dependencies:
```bash
pip install Flask beautifulsoup4 requests
```

### 2. Start the Application
Run the Flask server inside the root folder:
```bash
python app.py
```

### 3. Open in Browser
Open your browser and navigate to:  
👉 **[http://127.0.0.1:5000](http://127.0.0.1:5000)**

---

## 🔄 How the XML Parser Works

BigQuery groups release notes by date (e.g. June 15, 2026) under a single entry. The contents look like this:
```html
<h3>Feature</h3>
<p>Use Gemini Cloud Assist to analyze your SQL queries...</p>
<h3>Issue</h3>
<p>Support for configuring daily token quotas...</p>
```

Our backend parser:
1. Locates all header tags (`<h3>`/`<h4>`).
2. Creates an iteration loop.
3. Steps through next-sibling nodes until it reaches the next header.
4. Bundles siblings into a standalone update, meaning single date listings are split into micro-timeline cards.

---

## 🐦 Twitter / X Composer Rules

Twitter limits posts to **280 characters** and converts all URLs (regardless of length) to a `t.co` link consuming exactly **23 characters**.
*   **Link Length Adjustment:** The JS regex matches hyperlinks inside drafts and calculates their length as exactly `23` rather than their raw string lengths.
*   **Circular Progress Ring:** Employs an SVG radial circle that calculates character quotas, shifting from **Cyan** ➡️ **Orange** ➡️ **Red** as constraints are neared/breached.
*   **Quick Hashtags:** Toggles tag chips (`#BigQuery`, `#GoogleCloud`, `#GCP`) to automatically insert or remove them without manual editing.
