<!--
@author Sathis Kumar Chandran <sathiskumarc0304@gmail.com>
GitHub: sathiskumar-c
-->

# Testing

The repository uses Vitest with Testing Library and jsdom.

```bash
npm test
npm run test:watch
npm run test:coverage
```

The suite covers data validation, JSON structure, date and currency utilities,
pagination, filters, sorting, calendar and time pickers, shared admin
components, routing, reservation and billing flows, the public pages, and the
callback widget. The production build is also used to validate JSON, CSS, and
static asset integration because those files do not have executable code lines
for JavaScript coverage.

Coverage is reported in `coverage/` and is intentionally ignored by Git.

Both `npm test` and `npm run test:coverage` fail if overall statement, branch, function, or line
coverage drops below 100%. Every JavaScript/JSX file in `src/` (including the
application entry point) and every JavaScript maintenance script in `scripts/`
is included, whether or not a test imports it. No application files are excluded.
JSON files are checked as data rather than counted as executable lines. Build
configuration, stylesheets, documentation and binary assets do not contribute
to the JavaScript coverage percentage.

Tests assert saved reservation IDs and values, billing calculations, navigation,
filters, exports, picker interactions, callback delivery outcomes, and failure
handling. External email, browser printing and downloads are mocked so tests
cannot send messages or open real print dialogs. Form calculation tests replace
only the date/time picker with an input adapter; separate tests exercise the real
picker. Component cleanup runs after every test to prevent DOM leakage.

Open `coverage/index.html` after running coverage for the file-by-file report.
Coverage measures executed code; it does not guarantee that all bugs are absent.
