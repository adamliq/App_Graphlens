# Changelog

All notable changes to GraphLens are documented in this file.

## [1.26.0] - 2026-12-15

### Added

- **Hierarchy view.** A third toolbar view beside Graph and Table: the
  same canvas - selection, menus, details, expansion all unchanged -
  arranged in levels, top to bottom or left to right.
  - **Root: Automatic** - levels follow relationship direction (source
    above target), e.g. alert -> user -> host -> process reading
    downwards. Loops are broken where they close.
  - **A root node** - levels are hops from that node, direction
    ignored: everything one step from it, then two steps, and so on.
    Set it from the Root picker (**Selected: ...**) or a node's
    right-click menu (**Hierarchy from here**, in either canvas view).
    The root clears itself if the node leaves the graph.
  - A layered (Sugiyama-style) layout written for GraphLens
    (`shared/services/hierarchyLayout.js`, no new dependency): levels,
    waypoints for long edges, barycentre ordering to cut crossings, and
    gap-preserving placement that centres parents over children. Nodes
    and their labels never overlap; disconnected parts sit side by side.
  - Saved views remember it: a view saved from the Hierarchy view
    reopens there with the same direction and root (new `hierarchy`
    field in `graphlens_saved_views`, decoded defensively).

### Changed

- **Import..., Export... and Load from job... moved into one Data menu**
  on the toolbar, so the toolbar - now with three view buttons - still
  fits one row at 1440px (measured: 48px tall in Graph and Hierarchy
  views). Choosing an item returns focus to the Data button when its
  dialog closes, as the separate buttons did.
- The node right-click menu lost a duplicated divider.

### Tests

- `tests/unit/hierarchyLayout.test.js` (17): levels by direction and by
  hops, cycle breaking, no overlaps in either direction, parent centred
  over children, a tree drawn without crossings, disconnected parts,
  determinism, 400 nodes under 3s, and the placement solver.
- Saved-view round trip and untrusted-value handling for `hierarchy`;
  toolbar tests for the three views and the Hierarchy controls.
- Verified live on Splunk 10.6.1.1: a 14-node graph from the sample data
  in Graph, Hierarchy (automatic, rooted at J Smith, top-to-bottom and
  left-to-right) and Table views, with no overlapping nodes and no page
  errors.

## [1.25.2] - 2026-11-28

### Fixed

- **The app's build number now goes up with every release.**
  `default/app.conf` `[install] build` had been `1` in every release.
  Splunk Web uses it to cache-bust the app's static assets, so after an
  upgrade browsers could keep running the previous release's JavaScript
  until their cache expired or was cleared. It is now derived from the
  version (major*10000 + minor*100 + patch): `12502` for this release.
- **Browsers kept running the previous release's JavaScript after an
  upgrade.** The page templates load their bundles from fixed
  `/static/app/graphlens/...` paths, and Splunk Web serves those with
  `Cache-Control: max-age=31536000` (a year), so raising the build number
  alone would not have helped. `scripts/package_app.sh` now appends
  `?v=<build>` to each asset URL in the packaged templates. Verified live:
  after upgrading over 1.25.1 with a warm browser cache, an unstamped
  build still showed 1.25.1; the stamped package showed 1.25.2.
- **`package-lock.json` version** had been left at 1.16.0; it now matches.

### Changed

- `scripts/check_version.py` checks that every version string and the
  build number agree, and `npm run package` runs it before packaging and
  stops on a mismatch. DEVELOPMENT.md ("Bumping the version") lists the
  build number and lockfile.
- DEVELOPMENT.md item 1 records that a bare `${make_url(...)}` - removed
  in 1.0.1 as the cause of an HTTP 500 - rendered fine on Splunk 10.6.1.1;
  the Mako-free query string was chosen regardless.

### Tests

- `tests/unit/versionConsistency.test.js` checks the same in `npm test`.

## [1.25.1] - 2026-11-28

### Fixed

- **Relationships ingested the documented way had no searchable fields.**
  DATA_INGESTION.md option A - a scheduled search ending in `| collect`,
  the normal way to bring in real data - wrote to sourcetype
  `graphlens:relationship`. That sourcetype parses CSV at index time and
  turns automatic key=value extraction off (`KV_MODE = none`), so
  `collect`'s key="value" output came back with no `source_id`,
  `target_id` or any other field: searches and expansions over it found
  nothing. The same problem was already solved for Load demo data (its
  own `KV_MODE = auto` sourcetype) but never carried over to option A.
  - New sourcetype `graphlens:relationship:collected` (`KV_MODE = auto`)
    for `| collect` and HEC key=value / JSON events; option A and option
    C now use it. GraphLens searches by index only, so it needs no app
    change and can share an index with the other two sourcetypes.
  - DATA_INGESTION.md explains which sourcetype to use for which input
    and adds a check for empty fields; DATA_MODEL.md and props.conf's
    comments name all three sourcetypes.
- **Option A's example now sets `_time` and ISO-8601 dates.** `| collect`
  indexes an event at its own `_time`; after `stats` there is none, and
  it falls back to the search's *earliest* time (confirmed live: a 60-day
  search stamped events 60 days back, outside the default "Last 24
  hours"). The example now does `eval _time=last_seen`, so the toolbar
  range and Filter by activity time work on observed activity. It also
  formats `first_seen`/`last_seen` as ISO-8601 - `stats min(_time)` gives
  epoch seconds, which the details panel showed as a bare number and the
  activity-time filter couldn't read. And it notes that the search window
  should match the schedule, since GraphLens sums `event_count` across
  stored events.

### Tests

- `tests/unit/ingestionConfig.test.js` checks that every `| collect`
  in DATA_INGESTION.md writes to a `KV_MODE = auto` sourcetype, and that
  option A sets `_time` and ISO-8601 dates before `collect`.
- Verified live on Splunk 10.6.1.1 by running option A verbatim from
  DATA_INGESTION.md over backdated events, then searching, expanding and
  opening details in the Relationship Explorer. `collect`'s `_time`
  behaviour was also checked on Splunk 9.2.12, with the same result.

## [1.25.0] - 2026-11-28

Implements a controls/usability review, walked live with mouse and
keyboard against three tasks: find an entity and see what it connects to
(T1), check the evidence behind a relationship (T2), and trace how two
entities are connected (T3).

### Changed

- **Search results are keyboard-operable** (combobox pattern): ArrowUp/
  Down choose, Enter opens, Escape or a click elsewhere closes (the list
  used to stay open over the graph). The picked node is selected on the
  graph and focus moves to its **Expand** button. Keyboard T1: about 47
  key presses -> 9.
- **Path from here / Path to here** replace "Use as path endpoint"
  (which set the start once, then silently replaced the end), in the
  right-click menu and the details panel. Setting both ends finds the
  path at once, fits it into view and reports it in a strip at the top of
  the graph with Clear. T3: 6 actions (one a sidebar scroll) -> 4.
- **Hide can be undone**: an Undo banner, and a **Hidden nodes** sidebar
  section with Show / Show all (only Reset graph could restore a node
  before). Hiding the selected node clears the details panel, and a
  restored node returns to its previous position.
- **Table view rows are selectable** (click, or Enter on the first
  cell), with the selected row marked - the keyboard route to
  relationships (T2 by keyboard: impossible -> 14 key actions).
- **Right-click menus**: open at the node/relationship (they were placed
  against the canvas edge, off-screen once taller), take focus, move with
  arrow keys, and return focus to the graph. The graph is focusable and
  Shift+F10 / Menu key opens the menu for the selection.
- **Dialogs** open on their first useful control (Cancel for
  destructive confirms) and return focus to the button that opened them
  (it fell to the page body).
- **Supporting events** announce their result count, and **Open in
  Splunk Search** (supported but never wired up) opens the evidence
  search in the Search app.
- **Skip links** ("Skip to details", "Skip to graph") and labelled page
  regions; the sidebar sat 39 Tab presses between search and details.
- **Labels**: "Centre on selection" everywhere (was "Centre selected" /
  "Centre on screen"); the sidebar's "Time window" is now "Filter by
  activity time", and the toolbar range's tooltip says it applies to new
  searches only; Import..., Export..., Load from job... show they open a
  dialog first; a tip mentions double-click to expand.
- **Graph / Table** are pressed/unpressed toggle buttons (their ARIA tab
  role promised arrow-key switching they never had).
- **Narrow widths**: below 1100px the sidebar becomes a drawer opened by
  a **Filters** button (the graph was 302px wide at 800px; now 523px),
  and the details panel stacks label over value and its two path buttons
  instead of truncating them.
- **Targets**: type-filter rows are 26px tall with the whole row
  clickable; time sliders 24px.

### Tests

- New `tests/unit/controls.test.jsx`: search keyboard selection and
  closing, selectable table rows, Hidden nodes, path status, menu arrow
  keys. The render XSS test's tag check now ignores quoted attribute
  values (an escaped payload in an aria-label is text) while still
  catching real handler attributes.

## [1.24.1] - 2026-11-28

Found by re-auditing the released 1.24.0 package (a keyboard Tab sweep
and Windows forced-colours emulation, neither covered by the first
audit).

### Fixed

- **The selected Graph/Table button had no keyboard focus ring.** 1.24.0's
  pressed-state style replaced the component library's box-shadow, which
  is also where its focus ring lives; it was the only one of 44 Tab stops
  without a visible indicator (WCAG 2.4.7). The ring is restored on
  keyboard focus.
- **Forced-colours (high-contrast) mode emptied the legend.** The browser
  removed the type swatches' and status samples' colours while the graph
  canvas kept its own, so nothing linked canvas colours/shapes to types.
  Swatches and samples now keep their colours (`forced-color-adjust:
  none`), and the selected view button gets a thick system-colour border
  in that mode (otherwise only its bold label showed it was selected).

## [1.24.0] - 2026-11-27

Fixes every finding from a colour, border and shading audit of 1.23.0
(measured with computed styles against WCAG 2.2 AA).

### Fixed

- **Selected and pinned stay visible on a highlighted path.** The path
  highlight replaced both borders, so neither showed. Each status now has
  its own channel: selected is a dark ring outside the node, pinned a
  double border, on-path a green dashed border (double if pinned), high
  risk a red glow behind the node.
- **Selection is visible against every colour.** The orange selection
  border was 2.71:1 against the canvas and identical to the "process"
  type colour; the dark ring is ~17:1. A selected relationship keeps its
  colour and gets a dark outline instead of turning orange.
- **The risk halo no longer tints the node.** It was drawn over the node
  (a yellow node looked orange); it is now a glow behind it, at 3.65:1.
- **Text contrast (WCAG 1.4.3).**
  - Hint/empty-state text (`#8a8a8a`, 3.45:1) is now `#6b7378` (4.83:1).
  - The search placeholder is 4.83:1 (was 3.39:1).
  - A high risk score is `#b3261e` (6.54:1, was 4.44:1) with a "High"
    tag, so it doesn't rely on colour.
  - Reset graph's hover text is 5.01:1 (was 3.58:1).
- **Graph colours reach 3:1 (WCAG 1.4.11).** The automatic palette is
  regenerated at ~3.6:1 against the canvas (several colours were
  1.7-2.3:1), without greens near the path colour or the risk red. The
  default relationship colour is `#767676` (was 2.66:1).
- **Type isn't shown by colour alone (WCAG 1.4.1).** Every node type has
  a shape - configured, or automatic - and the legend and filters show it.
  A configured type keeps its colour unless another visible type has the
  same colour and shape (it used to change between graphs).
- **Bundled type colours and shapes** (`lookups/*_seed.csv`) are all
  >= 3:1, no two node types share a colour and shape, and the unsupported
  `cylinder` shape is gone. Existing installs keep their loaded colours
  until the seed searches are re-run (see INSTALL.md).
- **CSV preview cells** have a 3.39:1 border (was 1.39:1) and the app
  font.
- **The Graph/Table switch** shows the current view as a neutral pressed
  state instead of the green fill used by action buttons.
- **Undo, Dismiss and Clear** are outlined buttons instead of text-only.
- **Legend types** show "Select" on hover and focus; a hidden type in the
  filters is struck through.
- **One keyboard focus ring** (2px `#006eaa`, 5.51:1) for every control
  GraphLens styles itself - there were five, one only a 6% tint.
- **Native checkboxes and sliders** use the app's green.
- **Tables** (table view, supporting events, CSV preview, Help) share one
  style: darker header rule (3.39:1), visible zebra stripe, no hover tint
  (the rows aren't clickable, and a blue hover looked like a selection).
- **Greys** come from one set of tokens matching the Splunk UI ones.

### Tests

- Every palette, status and seed colour is checked at >= 3:1 against the
  canvas; seeds must use supported shapes and unique colour+shape pairs;
  automatic shapes and the colour+shape resolution are covered.

## [1.23.0] - 2026-11-27

### Changed (visual only - no behaviour, search or permission changes)

- **One font everywhere.** Splunk Web sets no font on the app's page
  root, so headings, labels, details, the empty state and the Health,
  Configuration and Help pages rendered in the browser's serif font next
  to sans-serif Splunk components. A new shared `base.css` sets the
  Splunk font stack on every page.
- **Right-click menus** now have a border, shadow and rounded corners
  (they were a borderless white box on a near-white canvas), an icon per
  item, and dividers between graph actions, view actions and
  investigation actions. The node/relationship name heads the menu,
  cut short with an ellipsis if long.
- **Details panels** show the name and id, then a two-column
  label/value grid instead of one indented value per line, and their
  actions as a full-width primary button, the two long actions full
  width, and Pin/Hide/Edit in one row - all with icons. Save/Cancel in
  edit mode are a matching pair.
- **Toolbar** is grouped (find | view | data) with dividers, and Reset
  graph sits on the far right as an outlined destructive button.
  Recalculate layout, Fit to screen and Centre selected are icon buttons
  with tooltips, the layout dropdown reads "Layout: cose", and the
  search box is narrower with its spinner shown inside the Search
  button - so the toolbar fits one row at 1440px wide (whole groups wrap
  on narrower screens).
- **Collapsible sidebar sections.** Each left-sidebar panel can be
  collapsed from its heading; the filters and legend start open, the
  rest collapsed. Node types, Relationship types and Saved views show a
  count. The open/closed state is remembered in the browser
  (`localStorage`, see PRIVACY.md), and Use as path endpoint opens Path
  finder automatically.
- **Canvas.** Fitting a small graph no longer zooms past 1.75x (a single
  node used to be zoomed 4x, with a 40px label); long relationship
  labels are cut with an ellipsis.
- **Supporting events** heading matches the other section headings and
  shows the event count.
- **Banners** (errors, the undo notice, configuration status) have a
  leading icon, and their buttons wrap cleanly in the narrow sidebar.
- **Tables** (table view, supporting events, CSV import preview) share
  one style: sticky header, alternating row shading, hover highlight.

### Tests

- `xssRender.test.jsx` now inspects every real tag in the rendered
  markup (none may be a script/img/iframe or carry an event-handler
  attribute) and checks the payload never appears verbatim, since the
  panels now legitimately render icon `<svg>`s; a new case proves the
  checker flags raw payload markup.

## [1.22.0] - 2026-11-27

### Fixed

- **Labels are no longer double-escaped.** Node/edge labels and
  descriptions were HTML-escaped when stored and then rendered as text,
  so "AT&T" was displayed as "AT&amp;T" - in the details panels, the
  table view, the undo banner, on the canvas and in exports - and every
  Save of an edit escaped it once more ("AT&amp;amp;T", ...). Display
  text is now stored as plain text: `graphTransformer.js` only strips
  control characters and caps the length (`safeLabel`, and a new
  `safeDescription` that keeps newlines/tabs). It is still never
  interpreted as HTML - nothing in `src/` contains an HTML sink, React
  escapes text content, and Cytoscape draws labels on a canvas - and the
  tests now prove that directly (see Security below).
- **Older exports still import correctly.** Re-importing a JSON export
  made by a version before 1.22.0 (`metadata.appVersion`) decodes its
  escaped labels back to the original text, so an old "AT&amp;T" file
  comes back as "AT&T". Files without a version are left untouched.
- **The undo snapshot is discarded by every action that replaces the
  graph.** 1.21.0 cleared it on Reset graph, Import and Load from job,
  but not when picking a search result, loading a query result onto the
  canvas or loading a saved view - so Undo could restore an old node's
  data into a new graph that reused its id.
- **Reopening Edit after Undo shows the current values.** The details
  panels kept the form from before the Undo; Edit now re-reads the
  node/edge each time it opens.

### Added

- **"Discard your edits?" confirmation** before picking a search result,
  loading a query result onto the canvas or loading a saved view - but
  only once the current graph holds an on-canvas edit (edits are never
  saved anywhere, so these are the actions that could silently lose
  one). Without an edit they run immediately, as before. Reuses
  1.21.0's `ConfirmDialog.jsx`.

### Security

- `tests/security/xss.test.js` rewritten around the plain-text
  guarantee: labels are stored verbatim, a static scan of `src/` fails on
  any HTML sink (`dangerouslySetInnerHTML`, `innerHTML`, `outerHTML`,
  `insertAdjacentHTML`, `document.write`, `DOMParser`, `eval`,
  HTML-label Cytoscape extensions), and the JSON export carries payloads
  only as string data. New `tests/security/xssRender.test.jsx` renders
  the real details panels, undo banner and table view with the payload
  set and checks the produced markup. CSV formula-injection defanging is
  unchanged.

## [1.21.0] - 2026-11-27

### Added

- **Confirm-before-discard guard** on Reset graph, Import and Load from
  job - each one replaces the whole canvas with no way back, and since
  1.19.0's on-canvas editing that can silently discard an edit along
  with everything else. A new `ConfirmDialog.jsx` (a plain
  `@splunk/react-ui` Modal) now asks first, but only when the canvas
  already has at least one node - an empty canvas has nothing to lose,
  so the action still runs immediately with no dialog to click through.
- **Right-click context menu extended to edges.** The node context menu
  (1.20.0) now has an edge counterpart, `EdgeContextMenu.jsx`, with its
  one action - View supporting events - the same single action
  `EdgeDetailsPanel.jsx` itself offers beyond editing. `GraphCanvas.jsx`'s
  `contextMenu` state is now kind-based (`'node'|'edge'`) so one slot
  drives whichever of the two menus a right-click actually opens.
- **Single-level undo for an edit.** Saving a node/edge edit (1.19.0) now
  shows an "Edited "&lt;label&gt;"" banner (`EditUndoNotification.jsx`)
  with an Undo button that reverts that one save, restoring the
  node/edge's data exactly as it stood just before - through the same
  `updateNodeData`/`updateEdgeData` reducer action the edit itself used,
  no new write path. Only the single most recent edit is kept (a second
  edit, or dismissing the banner, discards it), and it is discarded
  outright by Reset graph, Import or Load from job, since restoring a
  stale snapshot into an unrelated new graph that happens to reuse the
  same id could otherwise silently corrupt it.
- No new capability for any of the three: the confirm guard and the
  context menu both reuse actions already available to every
  viewer-tier user, and undo reuses the same reducer action and
  capability (`graphlens_edit_graph_data`) the edit itself already
  required.

## [1.20.0] - 2026-11-25

### Added

- **Right-click context menu for a node.** GraphCanvas previously had no
  response at all to a right-click; it now listens for Cytoscape's
  `cxttap` event and opens a new `NodeContextMenu.jsx` (a
  `@splunk/react-ui` Popover+Menu anchored to the canvas) with Expand/
  Collapse, Pin/Unpin, Hide, Centre on screen, View supporting events
  and Use as path endpoint - the exact same handlers `App.jsx` already
  passes to `NodeDetailsPanel.jsx` for those actions, not a second
  implementation of any of them. Right-clicking also selects the node,
  so the details panel and the menu always agree on which node is being
  acted on.
- The canvas's native browser right-click menu is now suppressed
  everywhere over it (node, edge, or empty background), not just where
  our own menu appears, so right-clicking never shows a mismatched
  browser menu alongside or instead of GraphLens's own.
- No new capability: every action in the menu was already available to
  any viewer-tier user from the details panel with no capability check
  of its own.

## [1.19.0] - 2026-11-25

### Added

- **New `graphlens_edit_graph_data` capability**, granted at the analyst
  tier by default (unlike `graphlens_use_search_source`, which stays
  withheld) because editing only changes a user's own session-only,
  in-browser view of data their own search permissions already
  surfaced - it cannot affect any other user, persist anywhere, or
  widen what GraphLens itself trusts.
- **On-canvas property editing**: the Details panel for a selected
  node/edge gains an Edit button (gated by the new capability) for
  label, type, group, description, risk score, event count and a few
  other fields. Saving reuses `graphTransformer.js`'s new
  `sanitizeNodeEdit`/`sanitizeEdgeEdit`, which apply the exact same
  label-escaping/risk-score-clamping/event-count-clamping every other
  node/edge admission path already applies, then
  `graphStateReducer.js`'s new `updateNodeData`/`updateEdgeData`.
  `id`/`source`/`target` are never editable.
- **A pre-import CSV table editor**: with the new capability, picking a
  CSV file for Import opens a review table (`CsvImportPreviewDialog.jsx`)
  instead of loading it straight onto the canvas, letting a user fix a
  cell before clicking Load. `importService.js`'s `parseImportedGraphCsv`
  is split into a new `parseCsvRowObjects` (tokenize + header-apply) and
  the classification step that already existed, so the preview dialog
  gets the same rows a direct CSV import would, just before
  classification instead of after. Bounded to the first 200 rows for
  editing, the same way every other view in this app is bounded; rows
  beyond that still load, unedited. Without the capability, CSV import
  behaves exactly as it did in 1.18.0.
- Both features are strictly session-only (same as the 1.9.0 per-type
  colour overrides): nothing is ever written to Splunk, so - honestly
  documented in SECURITY.md, "Editing graph data" - this is the one
  capability in the app with no corresponding server-side REST call to
  enforce it against; it is a UI convenience, same spirit as every other
  "convenience, not the security boundary" feature here, just without a
  backstop because there is nothing for Splunk's own RBAC to intercept.
- Audited the same way as other graph actions (`edit_node`/`edit_edge`
  in `graphlens_audit_log`), with the node/edge id only - never the
  edited values.

## [1.18.0] - 2026-11-25

### Added

- **Toolbar Import now also accepts a CSV file**, alongside the existing
  GraphLens JSON export - a new, independent file shape detected
  automatically by file extension (falling back to content sniffing for
  a file matching neither `.json` nor `.csv`). The CSV must already be
  shaped to the relationship schema documented on the Help page (the
  same schema an index, lookup, saved search, Table Dataset or Load
  from job already produces, and the one the bundled sample data ships
  as) - not the different column names `exportNodesAsCsv`/
  `exportEdgesAsCsv` write, which remain one-way.
- `importService.js`'s new `parseImportedGraphCsv` reuses two existing
  pieces rather than inventing new ones: a small, dependency-free
  RFC4180-ish CSV tokenizer (handling quoted fields, embedded
  commas/newlines, doubled-quote escaping - confirmed against the
  bundled sample data's own quoted LDAP distinguished names) turns the
  file into plain row objects, and `jobResultsService.js`'s
  `classifyJobResultRows` (1.17.0) then classifies them into node
  rows/edge rows exactly as it already does for "Load from job" - so a
  CSV import and a job import behave identically once rows exist as
  plain objects, and this adds no third row-classification scheme.
- No new setting or capability: CSV import is gated by the same
  `enableExport` flag Import/Export/Load from job already share, and
  goes through the same `transformRowsToGraph` validation/escaping/
  limit enforcement every other relationship source does.

## [1.17.0] - 2026-11-25

### Added

- **"Load from job" toolbar action** - loads the results of a search job
  that already exists (one you dispatched, or one shared with you - in
  Splunk Web's own Search app, for example) onto the canvas, given only
  its job id (sid). Unlike index/lookup/saved_search/dataset, this is a
  one-time action, not a persistent relationship data source: a job's
  results are themselves ephemeral (Splunk expires them on its own TTL
  once a job finishes, unless pinned or scheduled), unlike an index, a
  lookup, a saved search or a dataset's name. Reuses the exact same
  poll/results/cancel machinery `dispatchSavedSearch`/`dispatchAdHocSearch`
  already use (`searchService.js`'s new `attachToJob`), just skipping the
  "start a new job" step - and reuses the same "classify raw rows, then
  hand them to `transformRowsToGraph`" pipeline `importService.js`
  already uses for an imported file - so this does not add a new SPL
  template, server-side component, or bypass the existing row-validation
  pipeline.
- Does not grant access to any job the current user could not already
  see: GraphLens never dispatches anything here, it only reads the
  status/results endpoints of a job id you give it, which enforce
  Splunk's own job-level sharing ACL exactly as they would for any other
  REST caller - the same "UI convenience, not the security boundary"
  pattern used throughout this app.
- Gated by the same `settings.enableExport` flag Import/Export already
  share (not a new capability or setting) - "Load from job" is
  thematically a sibling "bring external data onto canvas" action.
- A job's results can be shaped either as a one-hop expansion's edge rows
  or a plain entity list's node rows, or a mix of both run together - the
  new `jobResultsService.js`'s `classifyJobResultRows` inspects each raw
  row's own fields to split them accordingly (mirroring
  `importService.js`'s defensive stance toward a parsed JSON file: rows
  matching neither shape are silently dropped and counted, never passed
  through partially.

## [1.16.0] - 2026-11-25

### Added

- **"Table Dataset" relationship data source** - a fourth alternative to
  Index, Lookup and Saved search, for relationship data maintained
  through Splunk's own Datasets feature (Settings > Datasets > Create
  Table View) rather than a lookup table or hand-written saved search.
  GraphLens runs it as `| from datamodel:"<name>"` - a Table Dataset is
  itself stored as a single-object data model under the hood (confirmed
  live: Splunk Web's own Datasets listing query only recognises
  `inputlookup-table`, `inputlookup-transform` and `datamodel` as dataset
  `eai:type`s, no separate "table dataset" type exists). `| datamodel
  "<name>" search` was tried first and rejected after live testing showed
  its output fields come back prefixed with the model's object name (e.g.
  `Audit.user`, not `user`), which would have silently broken every field
  this app expects; `| from datamodel:"<name>"` returns flat, unprefixed
  names instead, confirmed live.
- Gated by the **same `graphlens_use_search_source` capability** saved
  search mode already uses (1.14.0) rather than a new one - both carry
  the identical trust characteristic (GraphLens does not review the
  named object's own content), so sharing one capability avoids
  fragmenting an already-narrow permission by which Splunk feature
  authored the content rather than by actual risk. See SECURITY.md's
  "Saved search as a relationship data source" (now covers both) for the
  full reasoning.
- A data model's own `modelName` (what `relationship_dataset` must hold)
  is always machine-id-shaped, confirmed distinct from its separate,
  free-text display title - `DATASET_NAME_PATTERN` is as strict as the
  index/lookup grammars rather than the wider one saved-search names use.
- The Configuration page's Load demo data button (1.13.0) is disabled
  with an explanation in Table Dataset mode too, same as saved-search
  mode - there is no bundled relationship data to load into a dataset you
  authored yourself.
- New DATA_INGESTION.md section F and CONFIGURATION.md updates documenting
  the new option; ARCHITECTURE.md's "How searches retrieve relationships"
  and KNOWN_LIMITATIONS.md updated accordingly.

Full npm test (409 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures, same 8-warning profile as prior releases).
Version bumped to 1.16.0.

## [1.15.0] - 2026-11-25

### Added

- **Relationship row/event schema table on the Help page**, under
  "Loading your own data": the full flat field list (`edge_id`,
  `source_id`/`source_type`/`source_label`, `target_id`/`target_type`/
  `target_label`, `relationship_type`/`relationship_label`, `event_count`,
  `first_seen`/`last_seen`, `risk_score`, `source_index`/
  `source_sourcetype`, `evidence_reference`), each marked required or
  not, with notes - the same shape every relationship source (index,
  lookup, saved search) must already produce, previously only documented
  in DATA_MODEL.md outside the app. Explicitly distinguished from the
  separate nested node/edge JSON shapes DATA_MODEL.md also documents for
  curated KV Store metadata, to avoid conflating the two.
- "Where the relationship data comes from" and "Loading your own data"
  reworded to cover all three relationship-source modes evenly (index,
  lookup, saved search) now that saved-search mode exists (1.14.0).

Full npm test (386 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures, same 8-warning profile as 1.13.0/1.14.0).
Version bumped to 1.15.0.

## [1.14.0] - 2026-11-25

### Added

- **"Saved search" relationship data source** - a third alternative to
  Index and Lookup, for relationship data better expressed as an
  already-authored search (a join across several indexes, a data model
  search, etc) than as either of those. GraphLens runs it with `|
  savedsearch "<name>"` (the name is double-quoted and escaped, since real
  saved search names commonly have spaces, unlike the stricter bare
  index/lookup identifier grammars) as a third alternative generating
  clause alongside `search index=...` and `| inputlookup <name>` - no new
  SPL template shape, just a third branch of the same
  `buildRelationshipSourceLines` helper every relationship-reading
  template already goes through.
- **New `graphlens_use_search_source` capability**, gating both setting
  `relationship_source_type` to `saved_search` and changing
  `relationship_saved_search` once it is - kept separate from
  `graphlens_manage_config` (which still gates every other Configuration
  page setting) because pointing GraphLens at a saved search means
  trusting that search's own author and content entirely, the same way
  Lookup mode already means trusting a configured lookup's content.
  Deliberately **not granted to any example role by default**, including
  `role_graphlens_admin` - see SECURITY.md's new "Saved search as a
  relationship data source" section and ADMIN_GUIDE.md.
- The Configuration page's Load demo data button (1.13.0) is disabled
  with an explanation in Saved search mode - there is no bundled
  relationship data to load into a search you authored yourself.
- New DATA_INGESTION.md section E and CONFIGURATION.md section documenting
  the new option; ARCHITECTURE.md's "How searches retrieve relationships"
  and KNOWN_LIMITATIONS.md updated accordingly.

Full npm test (386 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures, same 8-warning profile as 1.13.0). Version
bumped to 1.14.0.

## [1.13.0] - 2026-11-25

### Added

- **"Load demo data" button on the Configuration page**, gated by the
  `graphlens_manage_collections` capability. Seeds the bundled sample
  node/relationship type KV Store collections and a small set of sample
  relationships, automating the manual steps DATA_INGESTION.md/INSTALL.md
  already documented rather than introducing a new one:
  - Type lookups: the same `| inputlookup ... | outputlookup ...` lines
    an administrator previously had to paste in by hand.
  - Relationships, lookup mode: `| outputlookup` into the configured
    relationship lookup (replaces its entire contents, same as that
    command always does).
  - Relationships, index mode: re-ingested as real events into the
    configured index via `| collect`, under a dedicated
    `graphlens:relationship:demo` sourcetype (`default/props.conf`,
    `KV_MODE=auto`) rather than `graphlens:relationship` itself - two
    other designs (posting raw CSV text to Splunk's `receivers/simple`
    endpoint; `| collect` straight into `graphlens:relationship`) were
    each tried and rejected after live testing showed neither actually
    produced searchable fields. The live search templates never filter by
    sourcetype, only index, so this is found transparently alongside
    everything else.
  - Each sample row's `source_index`/`source_sourcetype` are rewritten to
    the administrator's actually-configured index at load time, so "View
    supporting events" resolves correctly even when that default has been
    changed.
  - Writes one `load_demo_data` audit log entry, same as every other
    tracked action.
  - New `lookups/graphlens_sample_relationships.csv` (also written by
    `scripts/generate_sample_data.py`, so it can never drift from
    `sample_data/graphlens_relationships_sample.csv`) and a matching
    `transforms.conf` stanza.
  - See CONFIGURATION.md's new "Demo data" section and
    ARCHITECTURE.md's new "How 'Load demo data' works" section.

Full npm test (364 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures), 8 warnings (one new: `check_hostnames_and_ips`
on the new bundled `lookups/graphlens_sample_relationships.csv` - a
documentation-range IP already shipped harmlessly elsewhere in this app;
see APPINSPECT.md). Version bumped to 1.13.0.

## [1.12.0] - 2026-11-21

### Changed

- **Added icons to the rest of the toolbar's buttons and dropdowns**,
  matching the Graph/Table toggle's icons added in 1.11.0:
  `EntitySearch`'s Search button, the time range dropdown's presets,
  the layout dropdown's options, Recalculate layout, Fit to screen,
  Centre selected, Reset graph, Import and Export each now carry a
  `@splunk/react-icons` glyph alongside their existing label. Purely
  cosmetic - no behaviour change, no new dependency (same
  `@splunk/react-icons` package declared in 1.11.0).

Full npm test (355 tests) and lint (0 warnings) pass; AppInspect
re-run clean (0 errors/failures, same 7-warning profile as prior
releases). Version bumped to 1.12.0.

## [1.11.0] - 2026-11-21

### Changed

- **Renamed the toolbar's Diagram/Text toggle to Graph/Table** (matching
  Neo4j Bloom's own naming more closely) and gave each button an icon
  (`@splunk/react-icons`'s `ChartLinkGraph` and `Table`) alongside its
  label. Purely a rename/polish of 1.10.0's toggle - the underlying
  `canvasViewMode` state values changed from `'diagram'`/`'text'` to
  `'graph'`/`'table'` to match, with no behaviour change.
- `@splunk/react-icons` is now a declared direct dependency (it was
  already bundled as a transitive dependency of `@splunk/react-ui`
  before this release, so this adds no new code to the bundle - just a
  direct import of two icons already shipping). THIRDPARTY.md updated
  accordingly.
- Refreshed `npm audit`: 0 known vulnerabilities in the runtime
  dependency set (patched transitive `browserslist`/
  `baseline-browser-mapping`/`moment` versions picked up via `npm audit
  fix`); 3 moderate, dev-only findings remain in `rimraf`'s own
  transitive `glob`/`minimatch`, fixable only via a breaking `rimraf`
  major-version bump, deferred - see THIRDPARTY.md.

Full npm test (355 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures, same 7-warning profile as prior releases).
Version bumped to 1.11.0.

## [1.10.0] - 2026-11-21

### Changed

- **Moved the Diagram/Text toggle from the query panel to the main
  toolbar**, per direct feedback after 1.9.0 shipped: it now switches
  the main canvas itself, not just a query result's own preview.
  Toolbar buttons **Diagram** (the canvas, as before) and **Text** (new
  `GraphTableView.jsx` - two plain tables, Nodes and Relationships) both
  read the identical `renderable.nodes`/`renderable.edges` the canvas
  itself renders, so the two views can never disagree about what is
  currently in the graph. Text is read-only; the layout-specific toolbar
  buttons (layout dropdown, Recalculate layout, Fit to screen, Centre
  selected) are disabled while it is shown, and switching to it
  unmounts the Cytoscape canvas (rather than only hiding it) and clears
  the app's canvas reference, so every action that depends on it (legend
  click-to-select, Fit to screen, PNG export) correctly sees "no canvas"
  instead of a stale handle to a destroyed instance.
- 1.9.0's query-panel Diagram/Text tabs and `QueryResultPreview.jsx` are
  removed; the query panel is back to always showing its JSON result
  preview plus **Load onto canvas**, as it was before 1.9.0.

Full npm test (355 tests) and lint (0 warnings) pass; AppInspect re-run
clean (0 errors/failures, same 7-warning profile as prior releases).
Version bumped to 1.10.0.

## [1.9.0] - 2026-11-21

### Added

- **Diagram/Text toggle for graph query results**, inspired by Neo4j
  Bloom's result-view tabs. The query panel's result now defaults to a
  small **Diagram** preview - a read-only, independent Cytoscape
  instance rendered right there in the panel, styled identically to the
  main canvas (same stylesheet, layout, and per-type colours) - with a
  **Text** tab for the same result as JSON (the panel's previous, only
  view). Neither tab touches the main canvas; **Load onto canvas**
  remains the only way a query result replaces what it shows.
- New `shared/.../QueryResultPreview.jsx`; `GraphCanvas.jsx` now exports
  its `STYLESHEET`/`LAYOUT_OPTIONS` constants so the preview can reuse
  them directly rather than duplicating styling.

Version bumped to 1.9.0. Full npm test (355 tests) and lint (0
warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.8.0] - 2026-11-21

### Added

- **Multi-select and bulk actions.** Hold Shift and drag a box around
  several nodes, or click a node type in the legend to select every
  visible node of that type - either way, the details panel is replaced
  by a new bulk-actions panel (Pin all, Unpin all, Hide all, Expand all,
  Clear selection), each one just the identical single-node action
  already used elsewhere, looped over the selection. An ordinary
  click-and-drag still pans the canvas exactly as before; box-selection
  is opt-in via Shift specifically so it could never regress that.
- **Time slicer**: a new filter in the left-hand panel - two sliders
  bounding which nodes/edges are shown by their own first-seen/last-seen
  span, over whatever is already loaded. Purely a client-side filter,
  identical in kind to the existing Risk filter; it never changes what
  gets searched, and an element with no time data of its own is never
  hidden by it. Gated by a new `enable_time_slicer` setting (default
  `true`).
- **Session-only colour overrides**: a new left-hand panel lets you
  restyle a node or relationship type's colour for the current browser
  tab only - never written to KV Store or browser storage, never visible
  to anyone else, gone on reload, and never affecting the curated
  colours an administrator maintains. Gated by a new
  `enable_style_overrides` setting (default `true`).
- **Saved views**, fully implemented for the first time (the setting,
  capability and KV Store collection already existed as unused
  scaffolding before this release - see below). The left-hand panel's
  new **Saved views** section saves the current graph as a named
  "recipe" - which single node it started from and which of its
  neighbours were expanded, in order - and loads it back later by
  re-dispatching the same `buildExpandNodeSpl` searches a live
  exploration already uses, so a loaded view always shows current data
  rather than a frozen picture (Export/Import remains the way to keep an
  exact, unchanging copy). Only works for a graph that started from a
  single search result - one built via Import or the query panel's "Load
  onto canvas" has no single starting node this feature's schema could
  name, and is refused with a clear message. Private to the user who
  saved it in this release (the collection's `sharing` column exists for
  a future shared-views release, but nothing here sets it to anything but
  `"private"` - a UI convention, not a KV Store ACL, the same as the
  audit log's existing precedent).
- New `shared/services/savedViewsService.js` (the KV Store CRUD plus the
  pure, independently-tested `findSingleRootNodeId`/`encodeSavedView`/
  `decodeSavedView` functions) and a narrow `replaceState` escape hatch
  added to `useGraphState.js`, used only by the saved-view replay (which
  must compose several `mergeExpansion` steps itself before any one of
  them can safely reach React state, then commit the whole result in one
  dispatch - see ARCHITECTURE.md for why).
- New `run_graph_query`-style audit action `load_view`, alongside the
  pre-existing (previously unused) `save_view`/`delete_view`.
- 11 new unit tests (355 total): `savedViewsService.test.js` plus new
  `selectRenderableElements` time-window cases in
  `graphStateReducer.test.js`.

Version bumped to 1.8.0 (new features). Full npm test (355 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.7.3] - 2026-11-21

### Fixed

- **Repeating a field name in a graph query silently discarded data.**
  This grammar has no field aliases, so a field's name doubles as its
  key in the result tree. A query following the same relationship type
  twice with different filters - e.g. `FRIEND_OF(direction: OUTGOING)
  { id }` and `FRIEND_OF(direction: INCOMING) { id }` in the same
  selection set - resolved both, but the second silently overwrote the
  first under the shared `FRIEND_OF` key, so the result looked complete
  while quietly missing one of the two lists. The same happened for an
  accidentally-repeated scalar field. A repeated field name within one
  selection set is now rejected up front, before any search runs, with
  a message explaining there are no aliases and pointing at the
  workaround: give each relationship field its own name and an explicit
  `type` argument naming the real relationship type.
- 4 new unit tests (344 total).

Version bumped to 1.7.3 (another fix found in a third self-review pass
over 1.7.0's query language). Full npm test (344 tests) and lint (0
warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.7.2] - 2026-11-21

### Fixed

- **A query-language argument given the wrong kind of value was
  silently ignored instead of rejected.** `graphQueryExecutor.js`'s
  argument helpers returned `undefined` (falling back to a default)
  whenever an argument was *present but the wrong type* - not only when
  it was absent - so e.g. `node(search: "a", type: host)` (a bare word
  instead of `type: "host"`) silently dropped the type filter with no
  explanation, and a quoted-string `direction` or a stringy `limit` were
  silently defaulted the same way. These now throw a clear
  `GraphLensValidationError` naming the argument and the kind of value
  it needs.
- **The whole query is now validated before any search is dispatched,
  not just as each field is reached.** Every argument's type (not only
  field names and the overall depth, as before) is checked up front, at
  every nesting level, so a malformed argument anywhere in the tree -
  even several relationship hops deep - is caught before the first
  search runs, rather than after some of its siblings have already been
  dispatched.

### Changed

- **Independent query branches now resolve concurrently.** Different
  root matches from a broad `search`, different relationship fields on
  the same node, and different neighbours matched by the same field are
  now resolved via `Promise.all` instead of one at a time, which can
  meaningfully speed up broad or deep queries. Confirmed safe without
  locking: the executor's shared state is only ever touched
  synchronously between `await` points (see ARCHITECTURE.md), and the
  full unit test suite (asserting on tree shape, dispatch counts, and
  budget/truncation accounting) passes unchanged.
- 5 new unit tests (340 total).

Version bumped to 1.7.2 (more fixes/polish to 1.7.0's query language,
found in a second self-review pass). Full npm test (340 tests) and lint
(0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.7.1] - 2026-11-21

### Fixed

- **An `id`-rooted graph query dispatched the same expansion search
  twice.** `graphQueryExecutor.js`'s root resolver dispatched
  `buildExpandNodeSpl` directly to resolve a `node(id: "...")` root, but
  never recorded that expansion in the per-execution cache - so a query
  that also followed any relationship field from that same root
  (`node(id: "...") { ... someRelationship { ... } }`) triggered a
  second, identical dispatch for the exact same node when that field was
  processed, wasting a search and a slot of the query's expansion
  budget. The root resolver now routes through the same
  once-per-node `expandNodeOnce` cache every relationship field already
  used, so the root's own expansion is reused rather than repeated.
- **Hitting a configured graph-size limit during a query didn't mark
  the result as truncated.** `transformRowsToGraph`'s own diagnostics
  (set when a search returns more nodes/edges than `max_visible_nodes`/
  `max_visible_edges` allow) were discarded at every call site in the
  executor - only exceeding the query-wide expansion budget
  (`MAX_QUERY_EXPANSIONS`) set `diagnostics.truncated`. A query that
  silently dropped nodes/edges because it hit a graph-size limit
  therefore reported no truncation at all. Now folded into the same
  `diagnostics.truncated` flag the panel already surfaces.
- 2 new unit tests covering both (335 total).

Version bumped to 1.7.1 (bug fixes to 1.7.0's query language, found in
a self-review immediately after that release). Full npm test (335
tests) and lint (0 warnings) pass; AppInspect re-run clean (0
errors/failures, same 7-warning profile as prior releases).

## [1.7.0] - 2026-11-21

### Added

- **Query language**: a new **Query** section in the Relationship
  Explorer's left-hand panel, where a restricted, GraphQL-like syntax
  lets you describe a starting node and which of its relationships to
  follow in one request (e.g.
  `{ node(search: "alice") { id FRIEND_OF(direction: OUTGOING) { id } } }`),
  instead of searching and clicking Expand repeatedly. Run it, then
  **Load onto canvas** to replace the current graph with the result -
  the same `loadSnapshot` action the Import feature (1.5.0) already
  uses. See USER_GUIDE.md ("Query language") for the syntax and a
  worked example.
- New `shared/services/graphQueryLanguage.js` - a hand-rolled tokenizer
  and recursive-descent parser for the grammar (not the `graphql` npm
  package: the supported subset is small and fixed, and this project
  already hand-writes its own narrow parsers/validators rather than
  adding a general-purpose parsing dependency - see `splSafety.js`).
  Throws a clear, position-aware error on malformed query text.
- New `shared/services/graphQueryExecutor.js` - resolves a parsed query
  **entirely by reusing the two existing, already-reviewed templates**
  every other action already dispatches (`buildInitialEntitySearchSpl`
  for the root field, `buildExpandNodeSpl` - at most once per distinct
  node - for every relationship field under it). Relationship-type and
  direction selection is applied client-side against rows those
  searches already returned, exactly like the existing
  `hiddenRelationshipTypes` filter - **no new SPL shape or injection
  surface is introduced**. Bounded by a static check against
  `max_expansion_depth`, a hard per-execution dispatch ceiling
  (`MAX_QUERY_EXPANSIONS`), ancestor-path cycle detection, and each
  relationship field's own `limit` clamped against
  `max_expansion_neighbours`. See ARCHITECTURE.md and SECURITY.md for
  the full design, and `tests/unit/graphQueryLanguage.test.js` /
  `tests/unit/graphQueryExecutor.test.js` (33 new tests, including a
  dedicated case confirming a crafted `id` argument is rejected by the
  existing identifier validator before any search is ever dispatched).
- New `enable_graph_query` setting (`[features]` stanza, default
  `true`) and matching Configuration page toggle - gates the panel with
  no new capability, since every search the feature can run is one a
  user's existing permissions already allow them to run by hand.
- New `run_graph_query` audit action, recording only a node/edge count
  and a truncation flag - never the query text itself, the same
  precedent the entity search box's own audit record already sets for
  the raw search term.

Version bumped to 1.7.0 (new feature). Full npm test (333 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.5] - 2026-11-21

### Fixed

- **Node labels hardened with the same background as edge labels.** Node
  labels sit below the node on the plain canvas, not on the node's own
  fill, so they were never exposed to the per-type-colour contrast
  problem edge labels had (1.6.4) - but in a dense graph a curved edge
  can still pass directly under where a label lands, and nothing stopped
  that from eventually causing the same kind of illegibility. Gave node
  labels the identical canvas-coloured background
  (`text-background-color`/`-opacity`/`-shape`/`-padding`) - a no-op on
  the common case, since it already matches the plain canvas, confirmed
  live with the J Smith sample node: its own risk halo visibly passes
  under its label, and the label stays perfectly legible.
- Rechecked parallel edges while verifying this (the bundled sample data
  already has two: `AUTHENTICATED_TO` and `OWNS` both between the same
  two nodes) - Cytoscape's own "bundled bezier" curve style already fans
  these apart automatically, confirmed live that both labels render
  distinctly with no overlap. Nothing to fix there.

Version bumped to 1.6.5 (defensive hardening, requested as part of a
label readability/visibility recheck). Full npm test (300 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.4] - 2026-11-21

### Fixed

- **Edge labels showed dark font on a dark edge line** - reported
  directly. Edge labels are drawn directly on top of the edge's own
  line, whose colour varies per relationship type (up to 19 colours,
  several fairly dark since 1.6.0's palette expansion), but the label
  used a single fixed dark colour (`#4a4a4a`) with no background -
  readable against a light line, close to illegible against a dark one.
  Fixed by giving every edge label a solid background matching the plain
  canvas colour (`text-background-color`/`-opacity`/`-shape`/`-padding`),
  so legibility no longer depends on guessing a label colour that
  contrasts with whatever colour the line underneath happens to be.
  Confirmed live against a relationship type deliberately chosen to hash
  to the darkest colour in the palette (`#9B277E`, luminance 0.099) -
  the label is now clearly legible, at every rotation and in every
  selection/path-highlight state (neither touches label styling, so both
  inherit the same fix).
- Checked node labels too: already unaffected, since `text-valign:
  bottom` positions them below the node on the plain canvas, never on a
  coloured shape.

Version bumped to 1.6.4 (bug fix only). Full npm test (300 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.3] - 2026-11-21

### Fixed

- **Node/Edge details panels showed risk score as plain text**, even for
  a risk ≥ 70 node/edge, which has had a dedicated red halo on the
  canvas since 1.6.0 - the two places a user reads the same risk score
  disagreed on how much attention it deserved. Both panels
  (`NodeDetailsPanel.jsx`/`EdgeDetailsPanel.jsx`) now render a high risk
  score in the same red (`STATUS_COLORS.risk`) and bold, confirmed live.
- Rechecked colour/layout again on this pass: no further issues found
  against the bundled sample data.

Version bumped to 1.6.3 (bug fix only). Full npm test (300 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.2] - 2026-11-21

### Fixed

- Rechecked layout/colour after 1.6.1, cycling through all five layouts
  (cose, concentric, breadthfirst, circle, grid) live against the bundled
  sample data. Four were already clean; **concentric** still showed
  residual crowding between an edge label and the node label directly
  below it on a small, low-degree-variance graph (its rings collapse
  close together in that case, and `minNodeSpacing`'s 10px default cushion
  wasn't enough even with `nodeDimensionsIncludeLabels` on). Bumped
  `minNodeSpacing` to 28px for the concentric layout only; confirmed live
  the crowding is reduced.
- No other layout or colour issues found on this pass - also re-confirmed
  Cytoscape's own resize handling is unaffected and unrelated page errors
  seen during verification are pre-existing Splunk Web platform noise
  (home-page cards/DMC/federated-analytics config polling during login),
  not GraphLens's own code.

Version bumped to 1.6.2 (bug fix only). Full npm test (300 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.1] - 2026-11-21

### Fixed

- **Node/edge labels routinely overlapped each other** - every layout
  (cose, concentric, breadthfirst, circle, grid) defaults Cytoscape's
  `nodeDimensionsIncludeLabels` option to `false` (confirmed by reading
  Cytoscape's own layout source), so overlap-avoidance spacing only ever
  considered each node's own circle, never its label text below it -
  visible in earlier screenshots (e.g. a "Finance Admins" node label
  overlapping an adjacent "Authenticated to" edge label). Set
  `nodeDimensionsIncludeLabels: true` for all five layouts
  (`GraphCanvas.jsx`), confirmed live against the bundled sample data:
  labels are now clearly separated with no overlap, at both a 3-node and
  a 4-node graph size.
- Checked Cytoscape's own resize handling while auditing this (a
  `ResizeObserver` plus a window `resize` listener, both wired internally
  since recent Cytoscape core versions) - already correct, nothing to fix
  there.

Version bumped to 1.6.1 (bug fix only). Full npm test (300 tests) and
lint (0 warnings) pass; AppInspect re-run clean (0 errors/failures, same
7-warning profile as prior releases).

## [1.6.0] - 2026-11-21

### Fixed

- **Uncurated node/relationship types never actually rendered with
  per-type colours on the canvas at all** - every node/edge rendered the
  single flat default colour (`#5A2BE2`/`#9B9B9B`) regardless of type,
  confirmed live by sampling rendered pixel colours directly: four
  different sample-data node types (user, alert, host, group) all came
  back as the exact same `#5A2BE2`. Root cause: `graphTransformer.js` only
  ever set a node/edge's `color` field from curated KV Store config
  (`typeConfig.color`), never falling back to `colorForType()` the way the
  legend/filter swatches already did - so an uncurated install's legend
  promised per-type colours the canvas was not actually drawing. Fixed by
  computing collision-resolved `{type: color}` maps in
  `RelationshipExplorer/App.jsx` (from the same `deriveNodeTypeList`/
  `deriveRelationshipTypeList` the legend uses) and applying them to every
  node/edge passed to `GraphCanvas` - the legend and the canvas are now
  guaranteed to agree, by construction.
- **`colorForType()`'s 10-colour palette collided constantly** - computed
  directly: `user`, `group`, `ip`, `AUTHENTICATED_TO` and `OWNS` all hashed
  to the identical colour; `alert`, `host` and `MEMBER_OF` to another.
  Expanded to a 19-colour palette (`typeConfigService.js`) and added
  `resolveDistinctColors()`, a second deterministic pass
  `deriveNodeTypeList`/`deriveRelationshipTypeList` now run over whatever
  types are actually visible at once, reassigning any duplicate to the
  next unused palette colour - the set on screen right now is guaranteed
  collision-free up to 19 distinct types, not just unlikely to collide.
- **Selecting or pinning a high-risk node silently hid its risk
  indicator** - risk (red border, risk score ≥ 70), pinned (blue double
  border) and selected (orange border) all fought over the single
  `border-color` style property in `GraphCanvas.jsx`'s Cytoscape
  stylesheet; whichever selector was declared later won outright,
  confirmed live: pinning or selecting a risk-78 sample node made its red
  border vanish completely. Fixed by moving risk onto Cytoscape's
  independent `overlay-*` style channel (a halo around the node, core
  Cytoscape.js functionality, not an extension) so it now stays visible
  regardless of pinned/selected state - pin/select keep using
  `border-color` as before, now uncontested.
- **Path-highlighting overwrote a node's fill colour**, losing its
  type-colour identity for exactly the nodes being inspected, and reused
  the same orange as node selection (`node:selected`'s border), so a
  selected node on a highlighted path showed an invisible border against
  its own now-identically-orange fill. Fixed: path-highlight now uses its
  own colour (`#1f9e54`, a green not used anywhere else) and a dashed
  border/style only, never `background-color`.

### Added

- Legend gained an "Indicators" section explaining what the risk halo,
  pinned border, selected border and path-highlight border mean - none of
  this was documented anywhere in the UI before.
- The four status colours are centralised as `STATUS_COLORS` in
  `GraphCanvas.jsx` and deliberately excluded from
  `typeConfigService.js`'s type-colour palette, so a type's own colour can
  never coincidentally look like one of these states.

Version bumped to 1.6.0 (multiple real bugs fixed, not a patch). Full npm
test (300 tests, up from 291 - new `tests/unit/typeConfigService.test.js`)
and lint (0 warnings) pass.

## [1.5.0] - 2026-11-21

### Added

- **Import button**, alongside the existing Export button on the
  Relationship Explorer toolbar. Pick a JSON file previously produced by
  Export > JSON (graph) and GraphLens loads it back onto the canvas,
  replacing the current graph - a convenience for resuming or sharing a
  specific graph snapshot. The file is read entirely client-side via the
  browser's `FileReader` API; nothing is uploaded anywhere, and this is
  not a way to bring Splunk data into GraphLens (see DATA_INGESTION.md for
  that).
- New `shared/services/importService.js` (`parseImportedGraphJson`) -
  the exact counterpart to `exportService.js`'s `exportGraphAsJson`,
  translating the exported JSON shape back into the raw node/edge "row"
  shape `graphTransformer.transformRowsToGraph` expects, so an imported
  file goes through the identical validation/escaping/dedup/limit
  pipeline a live search result does - nothing from a file is trusted any
  more than that.
- New `loadGraphSnapshot` in `graphStateReducer.js` - replaces the whole
  graph with an imported (or any other) node/edge set, bounded by the same
  `maxVisibleNodes`/`maxVisibleEdges` limits as every other admission
  path, and a new `import_graph` audit action.
- Import is gated by the existing `enableExport` feature flag (no new
  setting or capability) - Import and Export are presented as one
  paired feature.
- Help page and USER_GUIDE.md updated with an "Import" section.

Version bumped to 1.5.0 (new feature). Full npm test (280 tests, up from
269 - new `tests/unit/importService.test.js`, `loadGraphSnapshot` cases in
`graphStateReducer.test.js`, and an import-pipeline case in
`tests/security/xss.test.js`) and lint (0 warnings) pass.

## [1.4.0] - 2026-11-21

### Added

- **Help page now mirrors DATA_INGESTION.md, CONFIGURATION.md and
  SECURITY.md**, not just USER_GUIDE.md: three new sections - "Loading
  your own data", "Administrator settings", "Security model" - condense
  those documents' content directly into the in-app Help page
  (`graphlens_help` view), the same pattern already used for the rest of
  the page. These three files were already shipped as flat files inside
  the installed app package by `scripts/package_app.sh` (so they were
  always readable from the installed app's own directory), but this is
  the first release where their content is also visible from within
  GraphLens's own UI, without opening package files directly. Each new
  section ends by pointing at its source document's full version for
  further detail.

Version bumped to 1.4.0 (new content/capability, not a patch - the Help
page itself was unchanged structurally, but gains real new sections).
Full npm test (269 tests) and lint (0 warnings) pass.

## [1.3.0] - 2026-11-21

### Added

- **Lookup-table relationship data source.** The Configuration page's
  "Relationship data source" setting now offers a choice between **Index**
  (the existing, time-series behaviour) and **Lookup (static table)**: in
  lookup mode, every relationship-reading search/expansion reads a Splunk
  lookup table via `| inputlookup <name>` instead of `search index=...` -
  no index, ingestion pipeline, or scheduled search required. See
  DATA_INGESTION.md option D for how to set one up, and the Help page's
  new "Where the relationship data comes from" section.
- New `relationship_source_type` (`index`/`lookup`) and `relationship_lookup`
  settings in `graphlens_settings.conf` (`[search]` stanza), editable from
  the Configuration page alongside the existing `relationship_index`.
- `shared/utilities/splSafety.js` gained `LOOKUP_NAME_PATTERN` and
  `safeLookupNameOrFallback`, mirroring the existing index/sourcetype
  validation, since a lookup name is likewise spliced unquoted into SPL.

### Fixed

- **The Configuration page's "Relationship index" setting silently did
  nothing.** Every relationship-reading template in `splTemplates.js`
  actually used a hardcoded `graphlens_relationship_index` macro
  (`index=graphlens_relationships`, in `default/macros.conf`) - changing
  the setting had no effect on any search, because nothing read it back
  into the macro. Discovered while building the lookup-mode feature above.
  Fixed by making the generating clause of every relationship-reading
  template dynamic: built client-side (`buildRelationshipSourceLines` in
  `splTemplates.js`) from a `source` argument that `configService.js`'s
  new `relationshipSourceFromSettings()` derives from the Configuration
  page's current settings, for both index and lookup mode. The
  `graphlens_relationship_index` macro itself is unchanged and kept, since
  `graphlens_graph_statistics` (never dispatched from the UI - see
  KNOWN_LIMITATIONS.md) still uses it.
- **`edge_id` was never actually derived when a data source omits it**,
  despite DATA_INGESTION.md and DATA_MODEL.md documenting that as
  supported ("edge_id can be omitted - GraphLens derives one
  deterministically from source_id + target_id + relationship_type if
  it's missing"). No such derivation existed anywhere in `splTemplates.js`.
  Every template that groups by edge_id (`buildExpandNodeSpl`,
  `buildEdgeDetailsSpl`, `buildClusterExpandSpl`, and the `dc(edge_id)` in
  `buildNodeDetailsSpl`) therefore silently dropped every such row - `stats
  ... by` over a field entirely ABSENT from a row returns zero rows for
  it, not rows grouped under an empty value, the exact same class of bug
  previously fixed for `evidence_reference` (see 1.0.x history above).
  Discovered live while verifying the lookup-mode feature above (a minimal
  2-row test lookup with no edge_id column returned zero results from
  expand), then confirmed the same bug independently reproduces in index
  mode too, with a real CSV-ingested event (`splunk add oneshot`, not
  `collect`, which does not produce the CSV shape `INDEXED_EXTRACTIONS =
  csv` needs). Fixed with a new `DERIVE_EDGE_ID_LINE` eval
  (`splTemplates.js`) run before any such `stats`, in both index and
  lookup mode, for every affected template.

### Verified

Against a disposable, bare Splunk Docker instance (no GraphLens app
installed, so nothing else could be influencing the result): `|
inputlookup <name>` dispatches successfully as the sole leading
(generating) command via `/services/search/jobs` the same way `search
index=...` does; a `| search <filter>` stage and a bracketed `append [ |
inputlookup ... ]` subsearch both behave identically to their index-mode
equivalents. This avoided repeating this project's recurring pattern of
shipping an SPL-dispatch assumption that turns out wrong against a live
instance. See ARCHITECTURE.md, "How searches retrieve relationships."

A second live check, this time against an actual GraphLens 1.3.0 install
(fresh `splunk/splunk` container, package built/AppInspect-clean, app
installed and restarted): a bare `| inputlookup <name>` (no `.csv`
extension) fails with "requires a .csv or KV store lookup definition"
unless a matching **lookup definition** (Settings > Lookups > Lookup
table definitions) exists - merely uploading the CSV file is not enough.
Confirmed this is handled correctly end-to-end once a lookup definition is
created: the Configuration page's "Relationship lookup" field saves and
loads via `configs/conf-graphlens_settings`, and switching to lookup mode
correctly drives entity search, node details via `append [ | inputlookup
... ]`, and one-hop expansion against a 2-row/3-node test lookup, with
identical result shapes to index mode. DATA_INGESTION.md, the `.conf.spec`
file, CONFIGURATION.md and the Configuration page's own field label were
all updated to say "lookup definition name," not "lookup table name," to
head this off before an administrator hits it.

A third live check specifically targeted the `edge_id` derivation fix,
reproducing it both ways before confirming the fix: in lookup mode (a
2-row test lookup with no `edge_id` column) and in index mode (a real
CSV-shaped event via `splunk add oneshot`, not `| collect`, which writes
auto-kv-style raw text that this sourcetype's `KV_MODE = none` /
`INDEXED_EXTRACTIONS = csv` config does not parse the same way - a
methodology trap worth remembering for future verification). Both
reproduced the identical "zero rows" failure pre-fix and both returned the
correct row, with a sensible derived `edge_id`
(`user:jsmith_AUTHENTICATED_TO_host:server01`), post-fix.

Version bumped to 1.3.0 (new feature + two bug fixes, not a patch). Full
npm test (new lookup-mode, `LOOKUP_NAME_PATTERN`/`safeLookupNameOrFallback`,
and edge_id-derivation tests added - 269 tests total) and lint (0
warnings) pass. AppInspect re-run clean (0 errors/failures, 7 warnings,
same profile as 1.2.0 - see APPINSPECT.md).

## [1.2.0] - 2026-11-21

### Added

- **A fourth page, Help** (`graphlens_help` view / `HelpPage`), reachable
  from the nav tabs on every page. A static, no-search, no-capability
  reference page condensing USER_GUIDE.md for in-app reading - searching,
  expanding, filters, legend, evidence, path finder, export, graph limits,
  resetting. Unlike the other three pages, it dispatches no searches and
  checks no capability, since every user who can open the app at all
  should be able to read it.
- `shared/components/PageNav.jsx` and `default/data/ui/nav/default.xml`
  updated to include it alongside Relationship Explorer, Health and
  Configuration.

Verified end-to-end against a live Splunk instance: the Help page loads
(HTTP 200, zero page errors), shows the correct version, and the nav tabs
correctly link all four pages together.

Version bumped to 1.2.0 (new feature, not a patch). Full npm test (254
tests) and lint (0 warnings) pass; AppInspect re-run clean (0 errors/
failures, 7 warnings, same profile as 1.1.4) - as expected,
`check_for_custom_mako_templates` now also names `Help.html`, alongside
the other three - see APPINSPECT.md.

## [1.1.4] - 2026-11-20

Fixes a genuine readability bug flagged directly: the toolbar (search box,
time range, layout, "Recalculate layout"/"Fit to screen"/"Centre
selected"/"Export" buttons) was very hard to read - all of those controls
rendered with near-white text (`rgb(250, 250, 250)`) and a faint
semi-transparent white border on GraphLens's own white page background.

### Root cause

GraphLens never wrapped its React tree in `@splunk/themes`'
`SplunkThemeProvider`. Confirmed directly from that package's own type
declarations: "`SplunkThemeProvider` defaults to `prisma` `dark`
`compact`, unless the properties have already been set" - so every
`@splunk/react-ui` component was rendering against that library's dark
theme defaults while sitting on GraphLens's hardcoded light/white CSS.
Verified by reading the actual theme tokens (`@splunk/themes/getTheme`):
the faint white border was `interactiveColorBorder`'s dark-theme value,
not a bug in any individual component.

### Fixed

- All three pages now wrap their root component in
  `<SplunkThemeProvider family="enterprise" colorScheme="light"
  density="comfortable">`, matching the classic Splunk Enterprise light
  theme GraphLens's own CSS already assumes. `@splunk/themes` is now an
  explicit direct dependency (it was previously only a transitive one
  pulled in by `@splunk/react-ui`) - see THIRDPARTY.md.
- Verified against a live instance, before/after: every previously
  near-invisible toolbar control (`Last 24 hours`, `Layout`/`cose`,
  `Recalculate layout`, `Fit to screen`, `Centre selected`, `Export`) now
  renders with dark text (`#3c444d`) and a visible border (`#818d99`) on
  white, matching the enterprise/light theme's actual design tokens. The
  "Search" button's own pale-green appearance in an early check turned
  out to be its correctly-styled *disabled* state (empty search box, not
  a bug) - confirmed it renders solid `#1a8929` with white text, good
  contrast, once a search term is typed.

Version bumped to 1.1.4. Full npm test (254 tests) and lint (0
warnings) pass; AppInspect re-run clean (0 errors/failures, 7 warnings,
same as 1.1.3).

## [1.1.3] - 2026-11-20

Found by checking what a user actually sees above GraphLens's own
content: there is no Splunk Web chrome (no app switcher, no header, no
nav) around any of the three pages, and - because GraphLens had no
navigation of its own either - no way to move between Relationship
Explorer, Health and Configuration at all once you had landed on one of
them, other than editing the URL by hand. This has been true since 1.0.0.

### Root cause (not a regression, a platform characteristic)

Confirmed by reading Splunk's own
`appserver/mrsparkle/controllers/view.py` on a live Splunk Enterprise
10.6.1 (build 1) instance: a `type="html"` custom view (what all three of
GraphLens's views are, in `default/data/ui/views/*.xml`) is
*unconditionally* served through `bypass_module_system()`'s fast path,
which never renders Splunk's own app-switcher/nav chrome around the page
- regardless of what the view's own Mako template inherits from. Changing
the templates to inherit from `//layout/view.html` instead of
`//layout/base.html` would not fix this; it would break rendering outright,
since that template requires `VIEW`/`APP`/`modules` context the fast path
never supplies. There is no way to get Splunk's own chrome for a
`type="html"` view; see KNOWN_LIMITATIONS.md.

### Added

- GraphLens now provides its own in-app navigation
  (`shared/components/PageNav.jsx`, a `@splunk/react-ui` `TabBar`) at the
  top of all three pages, linking to the other two. `getAppViewUrl()`
  (`shared/utilities/restClient.js`) builds each link from `window.$C`
  (Splunk's own injected runtime config), the same pattern already used
  for `getSplunkdPath()`.

## [1.1.2] - 2026-11-16

Found by actually opening the Relationship Explorer against the live
1.1.1 RBAC data (not just confirming it existed in the index, as 1.1.1's
own verification did) - searching for a role and clicking Expand silently
did nothing. The underlying expand search was dispatching and "succeeding"
(confirmed in the audit log), but returning zero rows.

### Fixed

- **Expanding or viewing details on any node/edge with no
  `evidence_reference` returned zero results**, not just for the RBAC
  model collector's own data but for any current or future data source
  that leaves this optional field unset. Root cause: `evidence_reference`
  with an empty-string value is not merely empty in an indexed CSV event
  (`INDEXED_EXTRACTIONS = csv`) - the field does not exist on the event at
  all, because Splunk's CSV field extraction never creates a field for an
  empty cell. `stats ... by` grouping on a field that is entirely absent
  from every matching event returns zero result rows (confirmed against a
  live instance), not rows grouped under an empty value. This was latent
  in `buildExpandNodeSpl`/`buildEdgeDetailsSpl`
  (`shared/services/splTemplates.js`) since 1.0.1 - it never fired before
  because the only prior data producer (`scripts/generate_sample_data.py`)
  always populated `evidence_reference` with at least the edge's own id.
  1.1.0's RBAC model collector was the first real data source to leave it
  genuinely unset (correctly, since RBAC edges have no underlying raw
  event to drill into), which is what exposed the bug. Fixed by adding
  `| fillnull value="" evidence_reference` immediately before the `stats`
  in both templates, so the field always exists for grouping purposes
  regardless of what any data source does or doesn't set. Two regression
  tests pin the fillnull's presence and ordering.

## [1.1.1] - 2026-11-16

Fixes found by actually installing 1.1.0 into a live Splunk Enterprise
10.6.1 (build 1) Docker container and enabling the RBAC model collector
as a real scripted input - not just unit tests or a simulated stdin feed
(see DEVELOPMENT.md). Two real bugs would have made the collector
silently produce no data on every real installation; both are fixed here,
and the live check also led to a more precise, least-privilege setup
recommendation.

### Fixed

- **`passAuth = splunk-system-user` is not a real account.** 1.1.0
  shipped this as the collector's authentication mechanism, assuming it
  was a universal reserved value. It is not - Splunk's own
  `inputs.conf.spec` says `passAuth` names a real, existing user account,
  and no such account exists on a default install. The scripted input ran
  (confirmed in `_internal`) but every single invocation failed with "no
  session key on stdin." Fixed by removing the default entirely - there is
  no safe universal value - and requiring an administrator to set
  `passAuth` explicitly via `local/inputs.conf` when enabling the input
  (see RBAC_MODEL.md, "Setup").
- **Session key stdin format was wrong.** `read_session_key()` assumed
  splunkd writes `sessionKey=<key>` as a line to the script's stdin. A
  live probe of the actual bytes splunkd sends showed this is wrong too -
  it is the raw session key with no prefix and no trailing newline. Fixed
  to read stdin directly.
- **Successful runs were indistinguishable from errors in `_internal`.**
  The collector logged a "collected RBAC model: ..." summary to stderr on
  every successful run; splunkd's `ExecProcessor` tags *any* stderr output
  from a scripted input as `log_level=ERROR`, regardless of content, so
  every normal, successful daily run looked like a recurring error to
  anyone watching `index=_internal log_level=ERROR`. Fixed by only logging
  genuine failures.

### Changed

- **More precise, least-privilege `passAuth` guidance.** 1.1.0's
  documentation said the collector needs "admin-equivalent" access.
  Tested against a live instance: a dedicated account holding only
  `edit_roles` and `change_authentication` - not `admin_all_objects` - is
  sufficient for the collector to run end-to-end. RBAC_MODEL.md and
  SECURITY.md now recommend creating exactly that dedicated role/account
  instead of pointing `passAuth` at an actual administrator's own login.

## [1.1.0] - 2026-11-08

### Added

- **RBAC model collector** (`bin/graphlens_rbac_collector.py`, disabled by
  default). A new scripted input that snapshots this Splunk instance's own
  roles, capabilities, per-role index access, role inheritance, and - where
  SAML or LDAP is configured - which identity-provider groups map to which
  roles, and feeds it into the Relationship Explorer as ordinary graph
  data. New node types `saml_group`/`ldap_group` and relationship types
  `CAN_SEARCH`/`INHERITS_FROM` (the `role`/`privilege`/`index`/
  `identity_provider` node types and `GRANTS`/`HAS_ROLE`/
  `AUTHENTICATES_VIA` relationship types already existed). See
  RBAC_MODEL.md for the data model and setup, and SECURITY.md's "RBAC
  model collector" section for why this is off by default and what to
  consider before enabling it - this is the app's first and only piece of
  server-side code and its only component that runs with elevated,
  system-level privilege rather than the requesting user's own session.
  The role/capability/index REST calls this relies on were verified
  against a live Splunk Enterprise 10.6.1 (build 1) instance; the
  SAML/LDAP group-mapping path was not (no SAML/LDAP provider was
  available to test against) - see KNOWN_LIMITATIONS.md.
- `DATA_INGESTION.md`: a guide for loading your own relationship data into
  GraphLens (index schema, ingestion paths, KV Store type registration,
  evidence wiring).

## [1.0.1] - 2026-11-08

Fixes found and verified by installing the built package into a real
Splunk Enterprise 10.6.1 (build 1) Docker container and exercising it end to end
(search, expand, evidence, Configuration, Health) - not just unit tests.
See DEVELOPMENT.md for the full verification notes.

### Fixed

- **HTTP 500 opening the app.** The Relationship Explorer, Health and
  Configuration view templates used `${make_url(...)}` to build their
  CSS/JS asset URLs, assuming Splunk's Mako rendering environment provides
  `make_url` as a bare template global. It does not, and the resulting
  `NameError` caused every view to fail to render. The templates now use a
  hardcoded absolute static path (`/static/app/graphlens/...`) instead,
  which requires no Mako-provided helper at all. See DEVELOPMENT.md item 1.
- **Every search, KV Store write and configuration save failed with "CSRF
  validation failed".** Splunk Web's CSRF check
  (`splunk.appserver.mrsparkle.lib.util.is_xhr`) only reads the CSRF token
  from the `X-Splunk-Form-Key` header when the request also carries
  `X-Requested-With: XMLHttpRequest`; without it, Splunk falls back to
  expecting the token as a `splunk_form_key` POST body parameter instead,
  which GraphLens never sent. Fixed by adding that header to every request
  in `utilities/restClient.js`'s shared `splunkFetch`.
- **Every parameterised search failed** (`| head $safe_result_limit$` and
  similar errored with "The argument must be a positive number or a
  boolean expression."). The saved searches in `default/savedsearches.conf`
  relied on `args.<token>` substitution into `$token$` placeholders on
  `/dispatch` - confirmed against a live instance, Splunk accepts those
  args but never substitutes them into the saved search's own SPL text;
  the dispatched job still contains the literal `$token$` string.
  Replaced with ad-hoc dispatch (`services/search/jobs`) of a complete SPL
  string built from a fixed template in the new
  `shared/services/splTemplates.js`, using the same validated/escaped
  values as before. `default/savedsearches.conf` now only contains the two
  searches with no dynamic token (`graphlens_graph_statistics`,
  `graphlens_health`).
- **The server-side identifier validation guard failed to parse**
  ("Error in 'where'/'EvalCommand' command: The expression is malformed.
  Expected )."). Two designs were tried and found broken on a live
  instance: an `iseval=1` macro (rejected by the search parser outright),
  and a plain-substitution macro taking the identifier as a macro *call
  argument* (Splunk's macro-argument parser does not respect quoting when
  the argument contains a colon, which every GraphLens identifier has,
  e.g. `user:jsmith`). Fixed by making `graphlens_id_pattern` a
  no-argument macro holding only the regex, applied as
  `` match("<id>", `graphlens_id_pattern`) `` so the identifier is never
  passed as a macro argument. See `default/macros.conf`.
- **Entity search failed to match on a node's identifier value.** The
  search term was only prefix-matched against `node_id` (e.g. searching
  "jsmith" would not match `user:jsmith`, which starts with "user:"), so a
  user had to already know the exact `type:` prefix or the precise label
  text. Changed to a substring match on both `node_id` and `node_label`.

### Changed

- Bumped to 1.0.1 (`app.manifest`, `app.conf`, `package.json` kept in
  sync).
- Resolved a newly-disclosed transitive `fast-uri` advisory via
  `npm audit fix` (back to 0 known vulnerabilities).

### Verified but not a defect

- KV Store collection reads (`graphlens_node_types`,
  `graphlens_relationship_types`, `graphlens_audit_log`) returned
  transient HTTP 503s for a few seconds immediately after a fresh
  container start, before resolving on their own. The app degraded
  gracefully (empty state, no crash) rather than erroring, which is the
  intended behaviour - see `typeConfigService.js`'s try/catch-and-fall-back
  pattern.

## [1.0.0] - 2026-07-17

Initial release.

### Added

- Interactive, Cytoscape.js-based relationship graph explorer (Relationship
  Explorer page): entity search, lazy one-hop expansion, reference-counted
  collapse, node/edge selection, pin/unpin, hide, node-type and
  relationship-type filters, risk-score and minimum-event-count filters,
  time-range selector, five built-in Cytoscape layouts, fit/centre/reset,
  client-side shortest-path finder over the visible graph, JSON/CSV/PNG
  export, graph-size limit banner, empty and error states.
- Supporting-event drilldown for both nodes and edges through a bounded,
  pre-approved search template.
- Administrator Configuration page for graph limits, search defaults and
  feature toggles, backed by `graphlens_settings.conf`.
- Health page summarising recent audited actions from the
  `graphlens_audit_log` KV Store collection.
- KV Store collections for curated node/edge metadata, node/relationship
  type display configuration, saved graph views, annotations and the audit
  log.
- Example roles and capabilities (`graphlens_viewer`, `graphlens_analyst`,
  `graphlens_admin`) in `authorize.conf`.
- Synthetic sample data covering security investigation, Splunk
  knowledge-object lineage, logging catalogue, application dependency and
  identity relationship use cases.
- Full documentation set (see README.md for the index).

### Known limitations

See KNOWN_LIMITATIONS.md.
