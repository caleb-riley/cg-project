import { Parser } from "./parser.js";
import { createEmptyTableau, buildFilledTableau, solveSystem } from "./solver.js";
import { populateTableauElement, visualizeEvents, stopVisualization, bindPlaybackControls } from "./visualization.js";
import { setupSolutionGraph, setSolutionGraphVisible, bindGraphControls } from "./graph.js";
import { generateRandomSystem, MIN_VARIABLE_COUNT, MAX_VARIABLE_COUNT, MIN_CONSTRAINT_COUNT, MAX_CONSTRAINT_COUNT } from "./generator.js";

const INITIAL_OBJECTIVE = "5*x1+4*x2+3*x3+7*x4";

const INITIAL_CONSTRAINTS = [
    "x1+x2+x3+x4<=20",
    "2*x1+x2+3*x3+x4<=20",
    "x1+2*x2+3*x4<=22",
    "3*x1+x3+2*x4<=26"
];

const parseUserInputs = (objectionFunctionInput, constraintContainer) => {
    const objectiveFunctionParser = new Parser(objectionFunctionInput.value);
    const objectiveFunction = objectiveFunctionParser.parseExpression();

    if (objectiveFunction === undefined || !objectiveFunctionParser.isAtEnd())
        return { error: "Could not parse the objective function" };

    const constraints = [];

    for (let constraintIndex = 0; constraintIndex < constraintContainer.children.length; constraintIndex++) {
        const constraintParser = new Parser(constraintContainer.children[constraintIndex].value);
        const constraint = constraintParser.parseInequality();

        if (constraint === undefined)
            return { error: `Could not parse constraint ${constraintIndex + 1}` };

        constraints.push(constraint);
    }

    const variables = new Set();

    for (const term of objectiveFunction.terms)
        variables.add(term.variable);

    for (const constraint of constraints) {
        for (const term of constraint.expression.terms)
            variables.add(term.variable);
    }

    const sortedVariables = [...variables].sort((v1, v2) => v1.localeCompare(v2));

    return { objectiveFunction, constraints, sortedVariables };
};

const addConstraint = (constraintContainer) => {
    const constraintElement = document.createElement("input");
    constraintElement.type = "text";
    constraintElement.id = `constraint-${constraintContainer.children.length}`;
    constraintElement.placeholder = "Enter constraint";

    constraintContainer.appendChild(constraintElement);
    constraintContainer.style.display = "flex";

    return constraintElement;
};

const deleteConstraint = (constraintContainer) => {
    if (constraintContainer.lastElementChild !== null)
        constraintContainer.lastElementChild.remove();

    if (constraintContainer.children.length === 0)
        constraintContainer.style.display = "none";
};

const bindConstraintEvents = () => {
    const constraintContainer = document.getElementById("constraint-container");
    const addConstraintButton = document.getElementById("add-constraint");
    const deleteConstraintButton = document.getElementById("delete-constraint");

    addConstraintButton.addEventListener("click", () => addConstraint(constraintContainer));
    deleteConstraintButton.addEventListener("click", () => deleteConstraint(constraintContainer));
};

const populateInitialInputs = () => {
    const constraintContainer = document.getElementById("constraint-container");
    const objectiveFunctionInput = document.getElementById("objective-function");

    objectiveFunctionInput.value = INITIAL_OBJECTIVE;

    for (const initialConstraint of INITIAL_CONSTRAINTS) {
        const constraintElement = addConstraint(constraintContainer);
        constraintElement.value = initialConstraint;
    }
};

const readCountInput = (countInput, min, max) => {
    const count = Number.parseInt(countInput.value);

    if (Number.isNaN(count))
        return min;

    return Math.min(Math.max(count, min), max);
};

const onGenerateSystemClicked = () => {
    const objectiveFunctionInput = document.getElementById("objective-function");
    const constraintContainer = document.getElementById("constraint-container");
    const variableCountInput = document.getElementById("variable-count");
    const constraintCountInput = document.getElementById("constraint-count");

    const variableCount = readCountInput(variableCountInput, MIN_VARIABLE_COUNT, MAX_VARIABLE_COUNT);
    const constraintCount = readCountInput(constraintCountInput, MIN_CONSTRAINT_COUNT, MAX_CONSTRAINT_COUNT);

    variableCountInput.value = variableCount;
    constraintCountInput.value = constraintCount;

    const { objectiveFunction, constraints } = generateRandomSystem(variableCount, constraintCount);

    objectiveFunctionInput.value = objectiveFunction;

    while (constraintContainer.children.length > 0)
        deleteConstraint(constraintContainer);

    for (const constraint of constraints) {
        const constraintElement = addConstraint(constraintContainer);
        constraintElement.value = constraint;
    }

    document.getElementById("input-error").style.display = "none";
};

const onSolveSystemClicked = () => {
    const objectionFunctionInput = document.getElementById("objective-function");
    const constraintContainer = document.getElementById("constraint-container");
    const solutionContent = document.getElementById("solution-content");
    const inputError = document.getElementById("input-error");

    stopVisualization();

    solutionContent.style.display = "none";
    setSolutionGraphVisible(false);

    const { error, objectiveFunction, constraints, sortedVariables } = parseUserInputs(objectionFunctionInput, constraintContainer);

    if (error !== undefined) {
        document.getElementById("tableau-section").style.display = "none";

        inputError.innerText = error;
        inputError.style.display = "block";

        return;
    }

    inputError.style.display = "none";

    const tableau = createEmptyTableau(constraints, sortedVariables);

    populateTableauElement(tableau, sortedVariables);

    document.getElementById("tableau-section").style.display = "block";

    const visualizationEvents = [];

    buildFilledTableau(tableau, objectiveFunction, constraints, sortedVariables, visualizationEvents);
    const result = solveSystem(tableau, sortedVariables, visualizationEvents);

    const dimensions = { rows: tableau.length, columns: tableau[0].length };

    if (result.status === "unbounded") {
        solutionContent.innerText = "System is unbounded";
        solutionContent.style.color = "red";

        visualizeEvents(visualizationEvents, dimensions, (isComplete) => {
            solutionContent.style.display = isComplete ? "block" : "none";
        });
    } else {
        const variableValues = result.solution;
        const optimalValue = result.value;

        let solutionText = `Solution: optimal = ${optimalValue}`;

        for (let variableIndex = 0; variableIndex < sortedVariables.length; variableIndex++)
            solutionText += `, ${sortedVariables[variableIndex]} = ${variableValues[variableIndex]}`;

        solutionContent.innerText = solutionText;
        solutionContent.style.color = "white";

        setupSolutionGraph(objectiveFunction, constraints, sortedVariables, variableValues);

        visualizeEvents(result.visualizationEvents, dimensions, (isComplete) => {
            solutionContent.style.display = isComplete ? "block" : "none";
            setSolutionGraphVisible(isComplete);
        });
    }
};

export const bindInterfaceEvents = () => {
    const solveSystemButton = document.getElementById("solve-system");
    const generateSystemButton = document.getElementById("generate-system");

    bindConstraintEvents();
    bindPlaybackControls();
    bindGraphControls();
    populateInitialInputs();

    solveSystemButton.addEventListener("click", onSolveSystemClicked);
    generateSystemButton.addEventListener("click", onGenerateSystemClicked);
};
