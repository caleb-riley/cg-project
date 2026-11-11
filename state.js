const CELL_STYLES = {
    default: { backgroundColor: "transparent", textColor: "white" },
    set: { backgroundColor: "yellow", textColor: "black" },
    check: { backgroundColor: "#c64d02", textColor: "white" },
    compare: { backgroundColor: "#007e17", textColor: "white" },
    pivotColumn: { backgroundColor: "#1f4f99", textColor: "white" },
    pivotRow: { backgroundColor: "#6a1b9a", textColor: "white" },
    pivotElement: { backgroundColor: "#b03060", textColor: "white" },
    modifiedRow: { backgroundColor: "#00838f", textColor: "white" },
    basicVariable: { backgroundColor: "#b8860b", textColor: "white" },
};

const CELL_PROPERTIES = ["value", "backgroundColor", "textColor"];
const EXECUTION_PROPERTIES = ["line", "text"];

const normalizeIndex = (index, length) => {
    if (index < 0)
        return index + length;

    return index;
};

const getCellState = (stateTableau, rowIndex, columnIndex) => {
    rowIndex = normalizeIndex(rowIndex, stateTableau.length);
    columnIndex = normalizeIndex(columnIndex, stateTableau[0].length);

    return stateTableau[rowIndex][columnIndex];
};

const createExecutionTracker = (dimensions) => {
    const values = [];

    for (let rowIndex = 0; rowIndex < dimensions.rows; rowIndex++)
        values.push(Array(dimensions.columns).fill(0));

    return {
        line: 1,
        text: "Ready to run the simplex algorithm",
        values,
        pivotRow: undefined,
        pivotColumn: undefined,
        basicCells: [],
    };
};

const getCellStyle = (tracker, highlightedCells, highlightedRows, rowIndex, columnIndex) => {
    const highlightedCell = highlightedCells.find(cell => cell.row === rowIndex && cell.column === columnIndex);

    if (highlightedCell !== undefined)
        return highlightedCell.style;

    const highlightedRow = highlightedRows.find(row => row.row === rowIndex);

    if (highlightedRow !== undefined)
        return highlightedRow.style;

    const isBasicCell = tracker.basicCells.some(cell => cell.row === rowIndex && cell.column === columnIndex);

    if (isBasicCell)
        return CELL_STYLES.basicVariable;

    const isInPivotRow = rowIndex === tracker.pivotRow;
    const isInPivotColumn = columnIndex === tracker.pivotColumn;

    if (isInPivotRow && isInPivotColumn)
        return CELL_STYLES.pivotElement;

    if (isInPivotRow)
        return CELL_STYLES.pivotRow;

    if (isInPivotColumn)
        return CELL_STYLES.pivotColumn;

    return CELL_STYLES.default;
};

const createExecutionSnapshot = (tracker, highlightedCells, highlightedRows) => {
    const tableau = [];

    for (let rowIndex = 0; rowIndex < tracker.values.length; rowIndex++) {
        const row = [];

        for (let columnIndex = 0; columnIndex < tracker.values[rowIndex].length; columnIndex++) {
            const cellStyle = getCellStyle(tracker, highlightedCells, highlightedRows, rowIndex, columnIndex);

            row.push({
                value: tracker.values[rowIndex][columnIndex],
                backgroundColor: cellStyle.backgroundColor,
                textColor: cellStyle.textColor,
            });
        }

        tableau.push(row);
    }

    return { line: tracker.line, text: tracker.text, tableau };
};

export const createInitialExecutionState = (dimensions) => {
    return createExecutionSnapshot(createExecutionTracker(dimensions), [], []);
};

const calculateCellChanges = (cellState, updates) => {
    const changes = {};

    for (const property of CELL_PROPERTIES) {
        if (updates[property] !== undefined && cellState[property] !== updates[property])
            changes[property] = { from: cellState[property], to: updates[property] };
    }

    return changes;
};

const calculateStateDiff = (previousState, nextState) => {
    const diff = [];
    const executionChanges = {};

    for (const property of EXECUTION_PROPERTIES) {
        if (previousState[property] !== nextState[property])
            executionChanges[property] = { from: previousState[property], to: nextState[property] };
    }

    if (Object.keys(executionChanges).length > 0)
        diff.push(executionChanges);

    for (let rowIndex = 0; rowIndex < nextState.tableau.length; rowIndex++) {
        for (let columnIndex = 0; columnIndex < nextState.tableau[rowIndex].length; columnIndex++) {
            const previousCellState = previousState.tableau[rowIndex][columnIndex];
            const nextCellState = nextState.tableau[rowIndex][columnIndex];

            const cellChanges = calculateCellChanges(previousCellState, nextCellState);

            if (Object.keys(cellChanges).length > 0) {
                diff.push({
                    location: { row: rowIndex, column: columnIndex },
                    ...cellChanges,
                });
            }
        }
    }

    return diff;
};

export const applyDiff = (state, diff) => {
    for (const change of diff) {
        if (change.location !== undefined) {
            const cellState = getCellState(state.tableau, change.location.row, change.location.column);

            for (const property of CELL_PROPERTIES) {
                if (change[property] !== undefined)
                    cellState[property] = change[property].to;
            }
        } else {
            for (const property in change)
                state[property] = change[property].to;
        }
    }
};

export const revertDiff = (state, diff) => {
    for (let changeIndex = diff.length - 1; changeIndex >= 0; changeIndex--) {
        const change = diff[changeIndex];

        if (change.location !== undefined) {
            const cellState = getCellState(state.tableau, change.location.row, change.location.column);

            for (const property of CELL_PROPERTIES) {
                if (change[property] !== undefined)
                    cellState[property] = change[property].from;
            }
        } else {
            for (const property in change)
                state[property] = change[property].from;
        }
    }
};

export const computeEventDiffs = (events, dimensions) => {
    const tracker = createExecutionTracker(dimensions);
    const diffs = [];

    let previousState = createExecutionSnapshot(tracker, [], []);

    for (const event of events) {
        const highlightedCells = [];
        const highlightedRows = [];

        if (event.type === "code") {
            tracker.line = event.line;
        } else if (event.type === "set") {
            const rowIndex = normalizeIndex(event.row, dimensions.rows);
            const columnIndex = normalizeIndex(event.column, dimensions.columns);

            tracker.values[rowIndex][columnIndex] = event.value;

            highlightedCells.push({ row: rowIndex, column: columnIndex, style: CELL_STYLES.set });
        } else if (event.type === "check") {
            const rowIndex = normalizeIndex(event.row, dimensions.rows);
            const columnIndex = normalizeIndex(event.column, dimensions.columns);

            highlightedCells.push({ row: rowIndex, column: columnIndex, style: CELL_STYLES.check });
        } else if (event.type === "compare") {
            const rowIndex1 = normalizeIndex(event.row1, dimensions.rows);
            const columnIndex1 = normalizeIndex(event.column1, dimensions.columns);
            const rowIndex2 = normalizeIndex(event.row2, dimensions.rows);
            const columnIndex2 = normalizeIndex(event.column2, dimensions.columns);

            highlightedCells.push({ row: rowIndex1, column: columnIndex1, style: CELL_STYLES.compare });
            highlightedCells.push({ row: rowIndex2, column: columnIndex2, style: CELL_STYLES.compare });
        } else if (event.type === "pivotColumn") {
            tracker.pivotColumn = normalizeIndex(event.column, dimensions.columns);
        } else if (event.type === "pivotRow") {
            tracker.pivotRow = normalizeIndex(event.row, dimensions.rows);
        } else if (event.type === "updateRow") {
            const rowIndex = normalizeIndex(event.row, dimensions.rows);

            tracker.values[rowIndex] = [...event.values];

            highlightedRows.push({ row: rowIndex, style: CELL_STYLES.modifiedRow });
        } else if (event.type === "clearPivot") {
            tracker.pivotRow = undefined;
            tracker.pivotColumn = undefined;
        } else if (event.type === "basicVariable") {
            const rowIndex = normalizeIndex(event.row, dimensions.rows);
            const columnIndex = normalizeIndex(event.column, dimensions.columns);

            tracker.basicCells.push({ row: rowIndex, column: columnIndex });
            tracker.basicCells.push({ row: rowIndex, column: dimensions.columns - 1 });
        }

        if (event.text !== undefined)
            tracker.text = event.text;

        const nextState = createExecutionSnapshot(tracker, highlightedCells, highlightedRows);
        const diff = calculateStateDiff(previousState, nextState);

        if (diff.length > 0) {
            diffs.push(diff);
            previousState = nextState;
        }
    }

    return diffs;
};
