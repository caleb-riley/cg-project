import { createInitialExecutionState, computeEventDiffs, applyDiff, revertDiff } from "./state.js";

export const sleep = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

const highlightLine = (lineNumber) => {
    document.querySelectorAll(".code-line.active").forEach(e => e.classList.remove("active"));

    document.getElementById(`line-${lineNumber}`)?.classList.add("active");
};

const roundToPlace = (number, place) => {
    const factor = Math.pow(10, place);

    return Math.round(number * factor) / factor;
};

export const populateTableauElement = (tableau, sortedVariables) => {
    const tableauElement = document.getElementById("tableau-table");

    tableauElement.replaceChildren();

    const slackVariables = [];

    for (let constraintIndex = 0; constraintIndex < tableau.length - 1; constraintIndex++)
        slackVariables.push(`s${constraintIndex}`);

    const variableRow = document.createElement("tr");

    for (const variable of [...sortedVariables, ...slackVariables, "RHS"]) {
        const tableData = document.createElement("td");
        tableData.innerText = variable;
        variableRow.appendChild(tableData);
    }

    tableauElement.appendChild(variableRow);

    for (let rowIndex = 0; rowIndex < tableau.length; rowIndex++) {
        const tableRow = document.createElement("tr");

        for (let columnIndex = 0; columnIndex < tableau[0].length; columnIndex++) {
            const cellValue = tableau[rowIndex][columnIndex];

            const tableData = document.createElement("td");
            tableData.innerText = roundToPlace(cellValue, 3).toString();
            tableData.id = `cell-${rowIndex}-${columnIndex}`;
            tableRow.appendChild(tableData);
        }

        tableauElement.appendChild(tableRow);
    }
};

const DEFAULT_STEPS_PER_SECOND = 10;

class Visualizer {
    constructor(initialState, diffs, stepsPerSecond, onStateChange) {
        this.state = initialState;
        this.diffs = diffs;
        this.position = 0;
        this.isPlaying = false;
        this.stepsPerSecond = stepsPerSecond;
        this.playbackId = 0;
        this.onStateChange = onStateChange;
    }

    isAtEnd() {
        return this.position === this.diffs.length;
    }

    applyNextDiff() {
        applyDiff(this.state, this.diffs[this.position]);

        this.position += 1;
    }

    revertPreviousDiff() {
        this.position -= 1;

        revertDiff(this.state, this.diffs[this.position]);
    }

    stepForward() {
        this.pause();

        if (this.isAtEnd())
            return;

        this.applyNextDiff();
        this.onStateChange();
    }

    stepBackward() {
        this.pause();

        if (this.position === 0)
            return;

        this.revertPreviousDiff();
        this.onStateChange();
    }

    seekTo(targetPosition) {
        this.pause();

        targetPosition = Math.max(0, Math.min(this.diffs.length, targetPosition));

        while (this.position < targetPosition)
            this.applyNextDiff();

        while (this.position > targetPosition)
            this.revertPreviousDiff();

        this.onStateChange();
    }

    pause() {
        if (!this.isPlaying)
            return;

        this.isPlaying = false;
        this.playbackId += 1;

        this.onStateChange();
    }

    async play() {
        if (this.isPlaying)
            return;

        if (this.isAtEnd())
            this.seekTo(0);

        this.isPlaying = true;
        this.playbackId += 1;

        const playbackId = this.playbackId;

        this.onStateChange();

        while (!this.isAtEnd()) {
            await sleep(1 / this.stepsPerSecond);

            if (playbackId !== this.playbackId)
                return;

            this.applyNextDiff();
            this.onStateChange();
        }

        this.isPlaying = false;

        this.onStateChange();
    }

    togglePlayback() {
        if (this.isPlaying)
            this.pause();
        else
            this.play();
    }
}

let activeVisualizer = undefined;

const renderVisualizerState = (visualizer) => {
    const executionLabel = document.getElementById("execution-label");
    const togglePlaybackButton = document.getElementById("toggle-playback");
    const seekSlider = document.getElementById("seek-slider");
    const stepCounter = document.getElementById("step-counter");

    const stateTableau = visualizer.state.tableau;

    for (let rowIndex = 0; rowIndex < stateTableau.length; rowIndex++) {
        for (let columnIndex = 0; columnIndex < stateTableau[rowIndex].length; columnIndex++) {
            const cellState = stateTableau[rowIndex][columnIndex];
            const cellElement = document.getElementById(`cell-${rowIndex}-${columnIndex}`);

            cellElement.innerText = roundToPlace(cellState.value, 3).toString();
            cellElement.style.backgroundColor = cellState.backgroundColor;
            cellElement.style.color = cellState.textColor;
        }
    }

    highlightLine(visualizer.state.line);

    executionLabel.innerText = `Step: ${visualizer.state.text}`;

    seekSlider.max = visualizer.diffs.length;
    seekSlider.value = visualizer.position;

    stepCounter.innerText = `${visualizer.position} / ${visualizer.diffs.length}`;
    togglePlaybackButton.innerText = visualizer.isPlaying ? "Pause" : "Play";
};

export const stopVisualization = () => {
    if (activeVisualizer === undefined)
        return;

    activeVisualizer.pause();
    activeVisualizer = undefined;

    document.getElementById("playback-controls").style.display = "none";
    document.getElementById("execution-label").style.display = "none";

    highlightLine(undefined);
};

export const bindPlaybackControls = () => {
    const stepBackwardButton = document.getElementById("step-backward");
    const togglePlaybackButton = document.getElementById("toggle-playback");
    const stepForwardButton = document.getElementById("step-forward");
    const speedSlider = document.getElementById("speed-slider");
    const speedLabel = document.getElementById("speed-label");
    const seekSlider = document.getElementById("seek-slider");

    speedSlider.value = DEFAULT_STEPS_PER_SECOND;
    speedLabel.innerText = `${DEFAULT_STEPS_PER_SECOND} steps/s`;

    stepBackwardButton.addEventListener("click", () => activeVisualizer?.stepBackward());
    togglePlaybackButton.addEventListener("click", () => activeVisualizer?.togglePlayback());
    stepForwardButton.addEventListener("click", () => activeVisualizer?.stepForward());

    speedSlider.addEventListener("input", () => {
        const stepsPerSecond = Number(speedSlider.value);

        speedLabel.innerText = `${stepsPerSecond} steps/s`;

        if (activeVisualizer !== undefined)
            activeVisualizer.stepsPerSecond = stepsPerSecond;
    });

    seekSlider.addEventListener("input", () => activeVisualizer?.seekTo(Number(seekSlider.value)));
};

export const visualizeEvents = (visualizationEvents, dimensions, onCompletionChange) => {
    stopVisualization();

    const speedSlider = document.getElementById("speed-slider");

    const diffs = computeEventDiffs(visualizationEvents, dimensions);
    const initialState = createInitialExecutionState(dimensions);

    const visualizer = new Visualizer(initialState, diffs, Number(speedSlider.value), () => {
        renderVisualizerState(visualizer);
        onCompletionChange(visualizer.isAtEnd());
    });

    activeVisualizer = visualizer;

    document.getElementById("playback-controls").style.display = "flex";
    document.getElementById("execution-label").style.display = "block";

    visualizer.play();
};
