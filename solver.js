export const createEmptyTableau = (constraints, variables) => {
    const tableau = [];

    for (let rowIndex = 0; rowIndex <= constraints.length; rowIndex++)
        tableau.push(Array(constraints.length + variables.length + 1).fill(0));

    return tableau;
};

const formatNumber = (number) => Math.round(number * 1000) / 1000;

const getColumnName = (variables, columnIndex) => {
    if (columnIndex < variables.length)
        return variables[columnIndex];

    return `s${columnIndex - variables.length}`;
};

const getRowName = (tableau, rowIndex) => {
    if (rowIndex === tableau.length - 1)
        return "the objective row";

    return `row ${rowIndex + 1}`;
};

export const buildFilledTableau = (tableau, objective, constraints, variables, visualizationEvents) => {
    visualizationEvents.push({ type: "code", line: 2, text: "Building the initial tableau" });

    const columnCount = variables.length + constraints.length + 1;

    visualizationEvents.push({ type: "code", line: 3, text: `Adding one row for each of the ${constraints.length} constraints` });

    for (let constraintIndex = 0; constraintIndex < constraints.length; constraintIndex++) {
        const constraint = constraints[constraintIndex];
        const tableauRow = tableau[constraintIndex];

        for (const term of constraint.expression.terms) {
            tableauRow[variables.indexOf(term.variable)] = term.coefficient;

            visualizationEvents.push({
                type: "set",
                row: constraintIndex,
                column: variables.indexOf(term.variable),
                value: term.coefficient,
                text: `Setting coefficient of ${term.variable} in constraint ${constraintIndex + 1} to ${term.coefficient}`,
            });
        }

        tableauRow[variables.length + constraintIndex] = 1;

        visualizationEvents.push({
            type: "set",
            row: constraintIndex,
            column: variables.length + constraintIndex,
            value: 1,
            text: `Initializing slack variable for constraint ${constraintIndex + 1}`,
        });

        tableauRow[columnCount - 1] = constraint.constant;

        visualizationEvents.push({
            type: "set",
            row: constraintIndex,
            column: -1,
            value: constraint.constant,
            text: `Setting constant of constraint ${constraintIndex + 1} to ${constraint.constant}`,
        });
    }

    visualizationEvents.push({ type: "code", line: 4, text: "Adding the objective row using the negated objective coefficients" });

    const objectiveRow = tableau[tableau.length - 1];

    for (const term of objective.terms) {
        objectiveRow[variables.indexOf(term.variable)] = -term.coefficient;

        visualizationEvents.push({
            type: "set",
            row: -1,
            column: variables.indexOf(term.variable),
            value: -term.coefficient,
            text: `Setting coefficient of ${term.variable} in objective to ${-term.coefficient}`,
        });
    }
};

const identifyPivotColumn = (objectiveRow, visualizationEvents) => {
    let pivotColumn = undefined;

    for (let columnIndex = 0; columnIndex < objectiveRow.length - 1; columnIndex++) {
        visualizationEvents.push({
            type: "check",
            row: -1,
            column: columnIndex,
            text: `Checking if objective entry ${formatNumber(objectiveRow[columnIndex])} in column ${columnIndex + 1} is negative`,
        });

        if (objectiveRow[columnIndex] >= 0)
            continue;

        if (pivotColumn === undefined) {
            pivotColumn = columnIndex;
            continue;
        }

        visualizationEvents.push({
            type: "compare",
            row1: -1,
            column1: columnIndex,
            row2: -1,
            column2: pivotColumn,
            text: `Comparing current pivot ${formatNumber(objectiveRow[pivotColumn])} with candidate pivot ${formatNumber(objectiveRow[columnIndex])}`,
        });

        if (objectiveRow[columnIndex] < objectiveRow[pivotColumn])
            pivotColumn = columnIndex;
    }

    return pivotColumn;
};

const EPSILON = 1e-9;

const identifyPivotRow = (tableau, pivotColumn, visualizationEvents) => {
    const columnCount = tableau[0].length;

    let pivotRow = undefined;
    let bestRatio = Infinity;

    for (let rowIndex = 0; rowIndex < tableau.length - 1; rowIndex++) {
        visualizationEvents.push({ type: "code", line: 11, text: `Ratio test: examining row ${rowIndex + 1}` });

        const entry = tableau[rowIndex][pivotColumn];

        visualizationEvents.push({
            type: "check",
            row: rowIndex,
            column: pivotColumn,
            text: `Checking if the entry ${formatNumber(entry)} in row ${rowIndex + 1} is positive`,
        });

        if (entry <= EPSILON)
            continue;

        visualizationEvents.push({
            type: "code",
            line: 12,
            text: `Dividing the constant ${formatNumber(tableau[rowIndex][columnCount - 1])} of row ${rowIndex + 1} by its entry ${formatNumber(entry)}`,
        });

        const ratio = tableau[rowIndex][columnCount - 1] / entry;

        if (pivotRow === undefined) {
            visualizationEvents.push({
                type: "check",
                row: rowIndex,
                column: -1,
                text: `Computing ratio ${formatNumber(ratio)} for row ${rowIndex + 1}`,
            });
        } else {
            visualizationEvents.push({
                type: "compare",
                row1: rowIndex,
                column1: -1,
                row2: pivotRow,
                column2: -1,
                text: `Comparing current best ratio ${formatNumber(bestRatio)} with candidate ratio ${formatNumber(ratio)}`,
            });
        }

        if (ratio < bestRatio) {
            pivotRow = rowIndex;
            bestRatio = ratio;
        }
    }

    if (pivotRow !== undefined) {
        visualizationEvents.push({ type: "code", line: 14, text: "Choosing the row with the smallest ratio as the leaving row" });

        visualizationEvents.push({
            type: "pivotRow",
            row: pivotRow,
            text: `Selected row ${pivotRow + 1} as the pivot row with ratio ${formatNumber(bestRatio)}`,
        });
    }

    return pivotRow;
};

export const solveSystem = (tableau, variables, visualizationEvents) => {
    const objectiveRow = tableau[tableau.length - 1];
    const columnCount = objectiveRow.length;

    visualizationEvents.push({
        type: "code",
        line: 5,
        text: tableau.length > 1
            ? `Starting with the slack variables s0 to s${tableau.length - 2} as the basis`
            : "Starting with an empty basis since there are no constraints",
    });

    const basis = [];

    for (let rowIndex = 0; rowIndex < tableau.length - 1; rowIndex++)
        basis.push(variables.length + rowIndex);

    while (true) {
        visualizationEvents.push({ type: "code", line: 7, text: "Starting the next iteration of the simplex loop" });

        visualizationEvents.push({ type: "code", line: 8, text: "Searching the objective row for the most negative entry" });

        const pivotColumn = identifyPivotColumn(objectiveRow, visualizationEvents);

        if (pivotColumn !== undefined) {
            visualizationEvents.push({
                type: "pivotColumn",
                column: pivotColumn,
                text: `Selected column ${pivotColumn + 1} (${getColumnName(variables, pivotColumn)}) as the pivot column`,
            });
        }

        visualizationEvents.push({
            type: "code",
            line: 9,
            text: pivotColumn === undefined
                ? "No negative entries remain in the objective row, so the current solution is optimal"
                : `${getColumnName(variables, pivotColumn)} has a negative entry, so the solution can still improve`,
        });

        if (pivotColumn === undefined)
            break;

        const pivotRow = identifyPivotRow(tableau, pivotColumn, visualizationEvents);

        visualizationEvents.push({
            type: "code",
            line: 13,
            text: pivotRow === undefined
                ? `No row has a positive entry in the ${getColumnName(variables, pivotColumn)} column, so the problem is unbounded`
                : `Row ${pivotRow + 1} passed the ratio test, so the problem is not unbounded`,
        });

        if (pivotRow === undefined)
            return { status: "unbounded" };

        visualizationEvents.push({ type: "code", line: 16, text: `Locating the pivot element at row ${pivotRow + 1}, column ${pivotColumn + 1}` });

        const pivotElement = tableau[pivotRow][pivotColumn];

        visualizationEvents.push({
            type: "check",
            row: pivotRow,
            column: pivotColumn,
            text: `Pivot element is ${formatNumber(pivotElement)}`,
        });

        visualizationEvents.push({ type: "code", line: 17, text: `Dividing the pivot row by the pivot element ${formatNumber(pivotElement)}` });

        for (let columnIndex = 0; columnIndex < objectiveRow.length; columnIndex++) {
            const newValue = tableau[pivotRow][columnIndex] / pivotElement;
            tableau[pivotRow][columnIndex] = newValue;

            visualizationEvents.push({
                type: "set",
                row: pivotRow,
                column: columnIndex,
                value: newValue,
                text: `Dividing entry in column ${columnIndex + 1} of the pivot row by the pivot element ${formatNumber(pivotElement)}`,
            });
        }

        for (let rowIndex = 0; rowIndex < tableau.length; rowIndex++) {
            let rowText = `Eliminating the pivot column entry ${formatNumber(tableau[rowIndex][pivotColumn])} from ${getRowName(tableau, rowIndex)}`;

            if (rowIndex === pivotRow)
                rowText = `Skipping row ${rowIndex + 1} since it is the pivot row`;
            else if (tableau[rowIndex][pivotColumn] === 0)
                rowText = `Skipping ${getRowName(tableau, rowIndex)} since its pivot column entry is already 0`;

            visualizationEvents.push({ type: "code", line: 18, text: rowText });

            if (rowIndex === pivotRow)
                continue;

            const factor = tableau[rowIndex][pivotColumn];

            if (factor === 0)
                continue;

            visualizationEvents.push({
                type: "code",
                line: 19,
                text: `Scaling the pivot row by ${formatNumber(factor)} to cancel the pivot column entry of ${getRowName(tableau, rowIndex)}`,
            });

            for (let columnIndex = 0; columnIndex < columnCount; columnIndex++) {
                const newValue = tableau[rowIndex][columnIndex] - factor * tableau[pivotRow][columnIndex];
                tableau[rowIndex][columnIndex] = newValue;
            }

            visualizationEvents.push({
                type: "updateRow",
                row: rowIndex,
                values: [...tableau[rowIndex]],
                text: `Subtracting ${formatNumber(factor)} times the pivot row from ${getRowName(tableau, rowIndex)}`,
            });

            visualizationEvents.push({ type: "code", line: 20, text: `The pivot column entry of ${getRowName(tableau, rowIndex)} is now 0` });
        }

        visualizationEvents.push({
            type: "code",
            line: 21,
            text: `${getColumnName(variables, pivotColumn)} enters the basis in row ${pivotRow + 1}, replacing ${getColumnName(variables, basis[pivotRow])}`,
        });

        basis[pivotRow] = pivotColumn;

        visualizationEvents.push({
            type: "clearPivot",
            text: "Finished this pivot, clearing the pivot row and column",
        });
    }

    visualizationEvents.push({ type: "code", line: 23, text: "Reading the solution from the final tableau" });

    const solution = Array(variables.length).fill(0);

    for (let rowIndex = 0; rowIndex < basis.length; rowIndex++) {

        if (basis[rowIndex] < variables.length) {
            visualizationEvents.push({
                type: "code",
                line: 24,
                text: `Row ${rowIndex + 1} has a 1 in the ${variables[basis[rowIndex]]} column, so ${variables[basis[rowIndex]]} is basic`,
            });

            visualizationEvents.push({
                type: "basicVariable",
                row: rowIndex,
                column: basis[rowIndex],
                text: `${variables[basis[rowIndex]]} equals row ${rowIndex + 1}'s constant ${formatNumber(tableau[rowIndex][columnCount - 1])}`,
            });

            solution[basis[rowIndex]] = tableau[rowIndex][columnCount - 1];
        } else {
            visualizationEvents.push({
                type: "code",
                line: 25,
                text: `Row ${rowIndex + 1} holds slack variable ${getColumnName(variables, basis[rowIndex])}, so it does not set a decision variable`,
            });
        }
    }

    visualizationEvents.push({ type: "code", line: 26, text: `The optimal value is the objective row's constant, ${formatNumber(objectiveRow[columnCount - 1])}` });

    return { status: "optimal", value: objectiveRow[columnCount - 1], solution, visualizationEvents };
};
