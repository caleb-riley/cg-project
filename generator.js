export const MIN_VARIABLE_COUNT = 2;
export const MAX_VARIABLE_COUNT = 9;

export const MIN_CONSTRAINT_COUNT = 1;
export const MAX_CONSTRAINT_COUNT = 8;

const MAX_COEFFICIENT = 5;

const MIN_CONSTANT = 10;
const MAX_CONSTANT = 40;

const randomInteger = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

const createVariableNames = (variableCount) => {
    const variables = [];

    for (let variableIndex = 0; variableIndex < variableCount; variableIndex++)
        variables.push(`x${variableIndex + 1}`);

    return variables;
};

const formatExpression = (coefficients, variables) => {
    const terms = [];

    for (let variableIndex = 0; variableIndex < variables.length; variableIndex++) {
        const coefficient = coefficients[variableIndex];

        if (coefficient === 0)
            continue;

        if (coefficient === 1)
            terms.push(variables[variableIndex]);
        else
            terms.push(`${coefficient}*${variables[variableIndex]}`);
    }

    return terms.join("+");
};

const generateObjectiveCoefficients = (variableCount) => {
    const coefficients = [];

    for (let variableIndex = 0; variableIndex < variableCount; variableIndex++)
        coefficients.push(randomInteger(1, MAX_COEFFICIENT));

    return coefficients;
};

const generateConstraintCoefficients = (variableCount, constraintCount) => {
    const coefficientRows = [];

    for (let constraintIndex = 0; constraintIndex < constraintCount; constraintIndex++) {
        const coefficients = [];

        for (let variableIndex = 0; variableIndex < variableCount; variableIndex++)
            coefficients.push(randomInteger(0, MAX_COEFFICIENT));

        if (coefficients.every(coefficient => coefficient === 0))
            coefficients[randomInteger(0, variableCount - 1)] = randomInteger(1, MAX_COEFFICIENT);

        coefficientRows.push(coefficients);
    }

    for (let variableIndex = 0; variableIndex < variableCount; variableIndex++) {
        const isBounded = coefficientRows.some(coefficients => coefficients[variableIndex] > 0);

        if (!isBounded)
            coefficientRows[randomInteger(0, constraintCount - 1)][variableIndex] = randomInteger(1, MAX_COEFFICIENT);
    }

    return coefficientRows;
};

export const generateRandomSystem = (variableCount, constraintCount) => {
    const variables = createVariableNames(variableCount);

    const objectiveFunction = formatExpression(generateObjectiveCoefficients(variableCount), variables);

    const constraints = [];

    for (const coefficients of generateConstraintCoefficients(variableCount, constraintCount))
        constraints.push(`${formatExpression(coefficients, variables)}<=${randomInteger(MIN_CONSTANT, MAX_CONSTANT)}`);

    return { objectiveFunction, constraints };
};
