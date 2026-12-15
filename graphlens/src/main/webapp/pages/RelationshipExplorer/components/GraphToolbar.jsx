import React, { useRef } from 'react';
import PropTypes from 'prop-types';
import Button from '@splunk/react-ui/Button';
import Select from '@splunk/react-ui/Select';
import Dropdown from '@splunk/react-ui/Dropdown';
import Menu from '@splunk/react-ui/Menu';
import Tooltip from '@splunk/react-ui/Tooltip';
import ChartLinkGraph from '@splunk/react-icons/ChartLinkGraph';
import Table from '@splunk/react-icons/Table';
import NodeTree from '@splunk/react-icons/NodeTree';
import ArrowDown from '@splunk/react-icons/ArrowDown';
import ArrowRight from '@splunk/react-icons/ArrowRight';
import Layout from '@splunk/react-icons/Layout';
import ArrowClockwise from '@splunk/react-icons/ArrowClockwise';
import ArrowsFourCorners from '@splunk/react-icons/ArrowsFourCorners';
import NodesCentered from '@splunk/react-icons/NodesCentered';
import TrashCanCross from '@splunk/react-icons/TrashCanCross';
import ArrowCircleInRight from '@splunk/react-icons/ArrowCircleInRight';
import ArrowCircleOutRight from '@splunk/react-icons/ArrowCircleOutRight';
import MagnifierClock from '@splunk/react-icons/MagnifierClock';
import Filter from '@splunk/react-icons/Filter';
import Cylinder from '@splunk/react-icons/Cylinder';
import EntitySearch from './EntitySearch';
import TimeRangeSelector from './TimeRangeSelector';
import { CYTOSCAPE_LAYOUTS } from './GraphCanvas';

export default function GraphToolbar({
  isSearching,
  searchResults,
  onSearch,
  onPickResult,
  earliest,
  latest,
  onTimeRangeChange,
  viewMode,
  onViewModeChange,
  layoutName,
  onLayoutChange,
  hierarchyDirection,
  onHierarchyDirectionChange,
  hierarchyRootLabel,
  selectedNodeLabel,
  canUseSelectionAsRoot,
  onHierarchyRootChange,
  onRecalculateLayout,
  onFit,
  onCenterSelected,
  onReset,
  onExportOpen,
  exportEnabled,
  onImportClick,
  importEnabled,
  onLoadFromJobOpen,
  loadFromJobEnabled,
  filtersDrawerOpen,
  onToggleFiltersDrawer,
}) {
  // 1.26.0: the Hierarchy view is the same canvas, so every canvas action
  // stays available there; only the Table view disables them.
  const viewDisabled = viewMode === 'table';
  const hasDataActions = importEnabled || exportEnabled || loadFromJobEnabled;
  // 1.26.0: Import / Export / Load from job share one Data menu, freeing
  // the room the Hierarchy view's tab and controls need so the toolbar
  // still fits one row at 1440px. A menu choice puts focus back on the
  // Data button before the action runs, so the dialog it opens returns
  // focus there when it closes (App.jsx rememberFocus).
  const dataButtonRef = useRef(null);
  const fromDataMenu = (fn) => () => {
    if (dataButtonRef.current) dataButtonRef.current.focus();
    fn();
  };
  // 1.23.0: grouped (find | view | data), separated by thin dividers, with
  // the destructive Reset graph pushed to the far right. Each group wraps
  // as a unit on a narrow screen rather than splitting mid-group. The
  // three canvas view actions are icon-only (with a tooltip and an
  // accessible name) so the whole toolbar fits on one row at common
  // laptop widths.
  return (
    <div className="graphlens-toolbar" role="toolbar" aria-label="Graph controls">
      {/*
        1.25.0: shown only at narrow widths (CSS), where the sidebar becomes
        a drawer over the graph instead of a fixed column.
      */}
      <Button
        label="Filters"
        icon={<Filter />}
        className="graphlens-filters-toggle"
        aria-expanded={filtersDrawerOpen}
        aria-controls="graphlens-filters-region"
        onClick={onToggleFiltersDrawer}
      />
      <div className="graphlens-toolbar-group">
        <EntitySearch isLoading={isSearching} results={searchResults} onSearch={onSearch} onPickResult={onPickResult} />
        <TimeRangeSelector earliest={earliest} latest={latest} onChange={onTimeRangeChange} />
      </div>
      <span className="graphlens-toolbar-divider" aria-hidden="true" />
      <div className="graphlens-toolbar-group">
        {/*
          1.24.0: the selected view is a neutral "pressed" state rather than
          the green primary fill every call-to-action button uses.
          1.25.0: a pair of toggle buttons (aria-pressed) rather than ARIA
          tabs - the tab role promised arrow-key switching it never had.
        */}
        <div role="group" aria-label="Graph view" className="graphlens-toolbar-tabs">
          <Button
            label="Graph"
            icon={<ChartLinkGraph />}
            appearance="secondary"
            className="graphlens-view-tab"
            aria-pressed={viewMode === 'graph'}
            onClick={() => onViewModeChange('graph')}
          />
          <Button
            label="Hierarchy"
            icon={<NodeTree />}
            appearance="secondary"
            className="graphlens-view-tab"
            aria-pressed={viewMode === 'hierarchy'}
            onClick={() => onViewModeChange('hierarchy')}
          />
          <Button
            label="Table"
            icon={<Table />}
            appearance="secondary"
            className="graphlens-view-tab"
            aria-pressed={viewMode === 'table'}
            onClick={() => onViewModeChange('table')}
          />
        </div>
        {viewMode === 'hierarchy' ? (
          <>
            {/*
              1.26.0: the Hierarchy view's own controls take the Layout
              picker's place - its levels come either from relationship
              direction (Automatic) or from hop count to a chosen root.
            */}
            <div role="group" aria-label="Hierarchy direction" className="graphlens-toolbar-tabs">
              <Tooltip content="Top to bottom">
                <Button
                  icon={<ArrowDown />}
                  aria-label="Top to bottom"
                  appearance="secondary"
                  className="graphlens-view-tab"
                  aria-pressed={hierarchyDirection === 'TB'}
                  onClick={() => onHierarchyDirectionChange('TB')}
                />
              </Tooltip>
              <Tooltip content="Left to right">
                <Button
                  icon={<ArrowRight />}
                  aria-label="Left to right"
                  appearance="secondary"
                  className="graphlens-view-tab"
                  aria-pressed={hierarchyDirection === 'LR'}
                  onClick={() => onHierarchyDirectionChange('LR')}
                />
              </Tooltip>
            </div>
            {/*
              The option descriptions explain the two kinds of level. (A
              tooltip on the picker stayed open while it had focus and
              covered the direction buttons - found live.)
            */}
            <Select
              inputId="graphlens-hierarchy-root"
              prefixLabel="Root"
              aria-label="Hierarchy root"
              className="graphlens-hierarchy-root-select"
              value={hierarchyRootLabel ? 'current' : 'auto'}
              onChange={(e, { value }) => {
                if (value === 'auto') onHierarchyRootChange(null);
                else if (value === 'selection') onHierarchyRootChange('selection');
              }}
            >
              <Select.Option label="Automatic" value="auto" description="Levels follow relationship direction" descriptionPosition="bottom" />
              {hierarchyRootLabel && (
                <Select.Option label={hierarchyRootLabel} value="current" description="Levels are hops from this node" descriptionPosition="bottom" />
              )}
              <Select.Option
                label={selectedNodeLabel ? `Selected: ${selectedNodeLabel}` : 'Selected node'}
                value="selection"
                description={canUseSelectionAsRoot ? 'Make it the root' : (selectedNodeLabel ? 'Already the root' : 'Select a node on the graph first')}
                descriptionPosition="bottom"
                disabled={!canUseSelectionAsRoot}
              />
            </Select>
          </>
        ) : (
          <Select
            inputId="graphlens-layout-select"
            prefixLabel="Layout"
            aria-label="Layout"
            value={layoutName}
            onChange={(e, { value }) => onLayoutChange(value)}
            disabled={viewDisabled}
          >
            {CYTOSCAPE_LAYOUTS.map((l) => <Select.Option key={l} label={l} value={l} icon={<Layout />} />)}
          </Select>
        )}
        <Tooltip content="Recalculate layout">
          <Button icon={<ArrowClockwise />} aria-label="Recalculate layout" onClick={onRecalculateLayout} disabled={viewDisabled} />
        </Tooltip>
        <Tooltip content="Fit to screen">
          <Button icon={<ArrowsFourCorners />} aria-label="Fit to screen" onClick={onFit} disabled={viewDisabled} />
        </Tooltip>
        <Tooltip content="Centre on selection">
          <Button icon={<NodesCentered />} aria-label="Centre on selection" onClick={onCenterSelected} disabled={viewDisabled} />
        </Tooltip>
      </div>
      {hasDataActions && (
        <>
          <span className="graphlens-toolbar-divider" aria-hidden="true" />
          <div className="graphlens-toolbar-group">
            {/* 1.25.0: "..." marks items that open a dialog or file picker first. */}
            <Dropdown toggle={<Button label="Data" icon={<Cylinder />} isMenu elementRef={dataButtonRef} />}>
              <Menu className="graphlens-data-menu">
                {importEnabled && <Menu.Item startAdornment={<ArrowCircleInRight />} onClick={fromDataMenu(onImportClick)}>Import…</Menu.Item>}
                {exportEnabled && <Menu.Item startAdornment={<ArrowCircleOutRight />} onClick={fromDataMenu(onExportOpen)}>Export…</Menu.Item>}
                {loadFromJobEnabled && <Menu.Item startAdornment={<MagnifierClock />} onClick={fromDataMenu(onLoadFromJobOpen)}>Load from job…</Menu.Item>}
              </Menu>
            </Dropdown>
          </div>
        </>
      )}
      <span className="graphlens-toolbar-spacer" />
      <Button label="Reset graph" icon={<TrashCanCross />} onClick={onReset} appearance="destructiveSecondary" className="graphlens-reset-button" />
    </div>
  );
}

GraphToolbar.propTypes = {
  isSearching: PropTypes.bool.isRequired,
  searchResults: PropTypes.array.isRequired,
  onSearch: PropTypes.func.isRequired,
  onPickResult: PropTypes.func.isRequired,
  earliest: PropTypes.string.isRequired,
  latest: PropTypes.string.isRequired,
  onTimeRangeChange: PropTypes.func.isRequired,
  viewMode: PropTypes.oneOf(['graph', 'hierarchy', 'table']).isRequired,
  onViewModeChange: PropTypes.func.isRequired,
  layoutName: PropTypes.string.isRequired,
  onLayoutChange: PropTypes.func.isRequired,
  hierarchyDirection: PropTypes.oneOf(['TB', 'LR']),
  onHierarchyDirectionChange: PropTypes.func,
  hierarchyRootLabel: PropTypes.string,
  selectedNodeLabel: PropTypes.string,
  canUseSelectionAsRoot: PropTypes.bool,
  onHierarchyRootChange: PropTypes.func,
  onRecalculateLayout: PropTypes.func.isRequired,
  onFit: PropTypes.func.isRequired,
  onCenterSelected: PropTypes.func.isRequired,
  onReset: PropTypes.func.isRequired,
  onExportOpen: PropTypes.func.isRequired,
  exportEnabled: PropTypes.bool.isRequired,
  onImportClick: PropTypes.func.isRequired,
  importEnabled: PropTypes.bool.isRequired,
  onLoadFromJobOpen: PropTypes.func.isRequired,
  loadFromJobEnabled: PropTypes.bool.isRequired,
  filtersDrawerOpen: PropTypes.bool,
  onToggleFiltersDrawer: PropTypes.func,
};

GraphToolbar.defaultProps = {
  filtersDrawerOpen: false,
  onToggleFiltersDrawer: () => {},
  hierarchyDirection: 'TB',
  onHierarchyDirectionChange: () => {},
  hierarchyRootLabel: null,
  selectedNodeLabel: null,
  canUseSelectionAsRoot: false,
  onHierarchyRootChange: () => {},
};
