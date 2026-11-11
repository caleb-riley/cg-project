const SVG_NAMESPACE = "http://www.w3.org/2000/svg";

const GRAPH_SIZE = 520;
const GRAPH_MARGIN = 60;
const PLOT_SIZE = GRAPH_SIZE - 2 * GRAPH_MARGIN;

const GRID_LINE_COUNT = 10;
const EPSILON = 1e-6;

const SOLUTION_RADIUS = 6;

let activeGraphProblem = undefined;

const formatNumber = (number) => Math.round(number * 1000) / 1000;

const getCoefficient = (expression, variable) => {
    let coefficient = 0;

    for (const term of expression.terms) {
        if (term.variable === variable)
            coefficient = term.coefficient;
    }

    return coefficient;
};

const createSvgElement = (tagName, attributes) => {
    const element = document.createElementNS(SVG_NAMESPACE, tagName);

    for (const name in attributes)
        element.setAttribute(name, attributes[name]);

    return element;
};

const createSvgText = (x, y, text, color) => {
    const textElement = createSvgElement("text", { x, y, fill: color, "font-size": 12, "text-anchor": "middle" });
    textElement.textContent = text;

    return textElement;
};

const drawLine = (plotElement, viewport, horizontalCoefficient, verticalCoefficient, constant, color, dashed) => {
    let start = undefined, end = undefined;

    if (Math.abs(verticalCoefficient) > Math.abs(horizontalCoefficient)) {
        start = { x: viewport.minX, y: (constant - horizontalCoefficient * viewport.minX) / verticalCoefficient };
        end = { x: viewport.maxX, y: (constant - horizontalCoefficient * viewport.maxX) / verticalCoefficient };
    } else {
        start = { x: (constant - verticalCoefficient * viewport.minY) / horizontalCoefficient, y: viewport.minY };
        end = { x: (constant - verticalCoefficient * viewport.maxY) / horizontalCoefficient, y: viewport.maxY };
    }

    plotElement.appendChild(createSvgElement("line", {
        x1: viewport.toScreenX(start.x),
        y1: viewport.toScreenY(start.y),
        x2: viewport.toScreenX(end.x),
        y2: viewport.toScreenY(end.y),
        stroke: color,
        "stroke-width": 2,
        "stroke-dasharray": dashed ? "6 4" : "none",
    }));
};

const createViewport = (optimum) => {
    const radius = Math.max(Math.abs(optimum.x), Math.abs(optimum.y), 1);

    const minX = optimum.x - radius;
    const minY = optimum.y - radius;

    return {
        minX,
        maxX: optimum.x + radius,
        minY,
        maxY: optimum.y + radius,
        toScreenX: (x) => (x - minX) / (2 * radius) * PLOT_SIZE,
        toScreenY: (y) => PLOT_SIZE - (y - minY) / (2 * radius) * PLOT_SIZE,
    };
};

const drawGrid = (graphElement, plotElement, viewport) => {
    for (let gridIndex = 0; gridIndex <= GRID_LINE_COUNT; gridIndex++) {
        const fraction = gridIndex / GRID_LINE_COUNT;
        const screenPosition = fraction * PLOT_SIZE;

        const horizontalValue = viewport.minX + fraction * (viewport.maxX - viewport.minX);
        const verticalValue = viewport.minY + fraction * (viewport.maxY - viewport.minY);

        plotElement.appendChild(createSvgElement("line", { x1: screenPosition, y1: 0, x2: screenPosition, y2: PLOT_SIZE, stroke: "#555" }));
        plotElement.appendChild(createSvgElement("line", { x1: 0, y1: PLOT_SIZE - screenPosition, x2: PLOT_SIZE, y2: PLOT_SIZE - screenPosition, stroke: "#555" }));

        graphElement.appendChild(createSvgText(GRAPH_MARGIN + screenPosition, GRAPH_MARGIN + PLOT_SIZE + 15, formatNumber(horizontalValue), "white"));
        graphElement.appendChild(createSvgText(GRAPH_MARGIN - 18, GRAPH_MARGIN + PLOT_SIZE - screenPosition + 4, formatNumber(verticalValue), "white"));
    }
};

const renderSolutionGraph = () => {
    const graphElement = document.getElementById("solution-graph");
    const legendElement = document.getElementById("graph-legend");
    const horizontalSelector = document.getElementById("horizontal-variable");
    const verticalSelector = document.getElementById("vertical-variable");

    graphElement.replaceChildren();
    legendElement.replaceChildren();

    if (activeGraphProblem === undefined)
        return;

    const { objectiveFunction, constraints, sortedVariables, solution } = activeGraphProblem;

    const horizontalIndex = Number(horizontalSelector.value);
    const verticalIndex = Number(verticalSelector.value);

    const horizontalVariable = sortedVariables[horizontalIndex];
    const verticalVariable = sortedVariables[verticalIndex];

    const optimum = { x: solution[horizontalIndex], y: solution[verticalIndex] };
    const viewport = createViewport(optimum);

    graphElement.setAttribute("width", GRAPH_SIZE);
    graphElement.setAttribute("height", GRAPH_SIZE);

    const plotElement = createSvgElement("svg", { x: GRAPH_MARGIN, y: GRAPH_MARGIN, width: PLOT_SIZE, height: PLOT_SIZE });
    graphElement.appendChild(plotElement);

    drawGrid(graphElement, plotElement, viewport);

    graphElement.appendChild(createSvgText(GRAPH_MARGIN + PLOT_SIZE / 2, GRAPH_SIZE - 5, horizontalVariable, "white"));
    graphElement.appendChild(createSvgText(10, GRAPH_MARGIN + PLOT_SIZE / 2 + 4, verticalVariable, "white"));

    for (let constraintIndex = 0; constraintIndex < constraints.length; constraintIndex++) {
        const constraint = constraints[constraintIndex];

        const horizontalCoefficient = getCoefficient(constraint.expression, horizontalVariable);
        const verticalCoefficient = getCoefficient(constraint.expression, verticalVariable);

        let constant = constraint.constant;

        for (let variableIndex = 0; variableIndex < sortedVariables.length; variableIndex++) {
            if (variableIndex !== horizontalIndex && variableIndex !== verticalIndex)
                constant -= getCoefficient(constraint.expression, sortedVariables[variableIndex]) * solution[variableIndex];
        }

        const legendEntry = document.createElement("p");

        if (horizontalCoefficient === 0 && verticalCoefficient === 0) {
            legendEntry.innerText = `C${constraintIndex + 1}: does not involve ${horizontalVariable} or ${verticalVariable}`;
            legendEntry.style.color = "gray";
            legendElement.appendChild(legendEntry);
            continue;
        }

        const isBinding = Math.abs(horizontalCoefficient * optimum.x + verticalCoefficient * optimum.y - constant) < EPSILON;
        const color = isBinding ? "gold" : "gray";

        drawLine(plotElement, viewport, horizontalCoefficient, verticalCoefficient, constant, color, false);

        const leftTerm = `${formatNumber(horizontalCoefficient)}*${horizontalVariable}`;
        const rightTerm = `${formatNumber(verticalCoefficient)}*${verticalVariable}`;

        legendEntry.innerText = `C${constraintIndex + 1}: ${leftTerm} + ${rightTerm} <= ${formatNumber(constant)}${isBinding ? " (binding)" : ""}`;
        legendEntry.style.color = color;
        legendElement.appendChild(legendEntry);
    }

    const objectiveHorizontalCoefficient = getCoefficient(objectiveFunction, horizontalVariable);
    const objectiveVerticalCoefficient = getCoefficient(objectiveFunction, verticalVariable);
    const objectiveValue = objectiveHorizontalCoefficient * optimum.x + objectiveVerticalCoefficient * optimum.y;

    if (objectiveHorizontalCoefficient !== 0 || objectiveVerticalCoefficient !== 0)
        drawLine(plotElement, viewport, objectiveHorizontalCoefficient, objectiveVerticalCoefficient, objectiveValue, "#89b4fa", true);

    const leftTerm = `${formatNumber(objectiveHorizontalCoefficient)}*${horizontalVariable}`;
    const rightTerm = `${formatNumber(objectiveVerticalCoefficient)}*${verticalVariable}`;

    const objectiveEntry = document.createElement("p");
    objectiveEntry.innerText = `Objective: ${leftTerm} + ${rightTerm} = ${formatNumber(objectiveValue)}`;
    objectiveEntry.style.color = "#89b4fa";
    legendElement.appendChild(objectiveEntry);

    plotElement.appendChild(createSvgElement("circle", {
        cx: viewport.toScreenX(optimum.x),
        cy: viewport.toScreenY(optimum.y),
        r: SOLUTION_RADIUS,
        fill: "red",
    }));
};

const populateVariableSelector = (selector, sortedVariables, selectedIndex) => {
    selector.replaceChildren();

    for (let variableIndex = 0; variableIndex < sortedVariables.length; variableIndex++) {
        const optionElement = document.createElement("option");
        optionElement.value = variableIndex;
        optionElement.innerText = sortedVariables[variableIndex];

        selector.appendChild(optionElement);
    }

    selector.value = selectedIndex;
};

const updateDisabledOptions = () => {
    const horizontalSelector = document.getElementById("horizontal-variable");
    const verticalSelector = document.getElementById("vertical-variable");

    for (const option of horizontalSelector.options)
        option.disabled = option.value === verticalSelector.value;

    for (const option of verticalSelector.options)
        option.disabled = option.value === horizontalSelector.value;
};

const onVariableSelectionChanged = () => {
    updateDisabledOptions();
    renderSolutionGraph();
};

const swapVariables = () => {
    const horizontalSelector = document.getElementById("horizontal-variable");
    const verticalSelector = document.getElementById("vertical-variable");

    const horizontalValue = horizontalSelector.value;

    horizontalSelector.value = verticalSelector.value;
    verticalSelector.value = horizontalValue;

    onVariableSelectionChanged();
};

export const setSolutionGraphVisible = (isVisible) => {
    const graphPanel = document.getElementById("graph-panel");

    graphPanel.style.display = isVisible && activeGraphProblem !== undefined ? "flex" : "none";
};

export const setupSolutionGraph = (objectiveFunction, constraints, sortedVariables, solution) => {
    setSolutionGraphVisible(false);

    if (sortedVariables.length < 2) {
        activeGraphProblem = undefined;
        return;
    }

    activeGraphProblem = { objectiveFunction, constraints, sortedVariables, solution };

    populateVariableSelector(document.getElementById("horizontal-variable"), sortedVariables, 0);
    populateVariableSelector(document.getElementById("vertical-variable"), sortedVariables, 1);

    onVariableSelectionChanged();
};

export const bindGraphControls = () => {
    document.getElementById("horizontal-variable").addEventListener("change", onVariableSelectionChanged);
    document.getElementById("vertical-variable").addEventListener("change", onVariableSelectionChanged);
    document.getElementById("swap-variables").addEventListener("click", swapVariables);
};
