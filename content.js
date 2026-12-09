const DESCRIPTION_PARAGRAPHS = [
    "Linear programming provides a systematic way to optimize several variables under a set of constraints. This has several applications, including resource allocation in finance, where you can maximize profits while minimizing the use of valuable resources such as time, money, and materials. It is used by thousands of major corporations to streamline supply chains, cut transportation and fuel costs, and manage inventory. It replaces the guesswork within these domains, solving constrained systems in a fraction of the time it took prior to its discovery.",
    "This project is an interactive web-based pedagogical aid designed to support understanding of linear programming and how it relates to optimizing linear expressions under certain constraints. The application will allow the user to input a list of linear equations, along with the constraints a potential solution must adhere to, and display a visual representation of the algorithm's execution, listing each step of the process and highlighting the changes in a geometric output. The application will parse the user's input into a more interpretable intermediate format and feed these inputs into the underlying algorithm of choice to solve it. To aid in understanding of the linear programming algorithm, pseudocode will be displayed on the page adjacent to the standard output, highlighting the current step that is being executed.",
    "Linear constraints can be interpreted as half-spaces in whatever dimensions we're working in, and the feasible region is simply the intersection of these half-spaces. The optimum value always lies on a vertex of the feasible region, which drastically shrinks the set of points we need to check. The simplex algorithm walks along the vertices of the feasible region, improving the objective at each iteration until we have reached the optimum value. The tableau is simply an easy way to keep track of the work required for this process.",
];

const ASSUMPTION_ENTRIES = [
    "The objective function is always maximized. To minimize an objective, negate its coefficients and maximize that instead.",
    "Every constraint uses the less than or equal to (<=) operator. Greater than or equal to and equality constraints are not supported.",
    "Every variable is assumed to be non-negative, so the constraints x >= 0 are implied and do not need to be entered.",
    "Every constraint constant must be non-negative. The algorithm starts at the origin with the slack variables as the basis, which is only a valid starting solution when the origin satisfies every constraint. There is no first phase to find a different starting solution.",
    "The entering column is chosen using the most negative objective entry (Dantzig's rule) without any anti-cycling rule, so degenerate systems where a constant reaches 0 could cycle forever in theory.",
    "Inputs must follow a fixed format: coefficients are written as 2*x1, variables only appear on the left side, a single number appears on the right side, and parentheses are not supported.",
];

const IMPLEMENTATION_ENTRIES = [
    "The solver does not draw anything itself. Instead it records a list of visualization events (setting a cell, checking or comparing cells, choosing the pivot row and column, updating a row, and marking basic variables) alongside the line of pseudocode being executed. The visualization is completely separate from the algorithm.",
    "Before playback, the events are converted into a list of differences between consecutive states. Each difference stores both the old and new value of every changed property, so stepping forward applies a difference and stepping backward reverts it. This allows stepping backward and seeking to any step without running the algorithm again.",
    "The inputs are read by a hand-written recursive descent parser that converts each expression into a list of terms, each with a coefficient and a variable. Variables are collected from the objective function and every constraint, then sorted to decide the column order of the tableau.",
    "The solution graph shows a two-dimensional slice of the problem, with the user choosing which two variables are shown on the axes. Constraints that hold with equality at the optimum are marked as binding, constraints that do not involve either chosen variable are grayed out, and the view is centered on the optimal solution.",
    "Random systems are generated using only non-negative coefficients, with every variable given a positive coefficient in at least one constraint. Since every variable is non-negative, the origin is always a valid starting solution and the system can never be unbounded. Constants are at least 10 to avoid degenerate systems, and at most 9 variables are allowed since variables are sorted as text, which would place x10 before x2.",
];

const REFERENCE_ENTRIES = [
    { title: "Linear Programming Wikipedia Page", link: "https://en.wikipedia.org/wiki/Linear_programming" },
    { title: "MIT Linear Programming Lecture Notes", link: "https://math.mit.edu/~goemans/18310S15/lpnotes310.pdf" },
    { title: "Simplex Algorithm Wikipedia Page", link: "https://en.wikipedia.org/wiki/Simplex_algorithm" },
    { title: "Cambridge Simplex Algorithm Lecture Notes", link: "https://www.cl.cam.ac.uk/teaching/2324/RandAlgthm/1up/lec7_simplex.pdf" },
    { title: "Purdue Simplex Algorithm Lecture Notes", link: "https://www.pnw.edu/wp-content/uploads/2020/03/attendance5-1.pdf" },
];

const PSEUDOCODE = `SIMPLEX(objective, constraints):
    build tableau:
        one row per constraint: coefficients | slack identity column | constant
        objective row: negated objective coefficients | zeros | 0
    basis ← the slack variables (one per constraint row)

    loop:
        choose entering column: most negative entry in the objective row
        if none is negative → STOP, current solution is optimal

        ratio test: for each constraint row with a positive entry in the entering column,
            ratio ← row constant / entry
        if no row qualifies → STOP, problem is unbounded
        choose leaving row: smallest ratio

        pivot element ← entry at (leaving row, entering column)
        divide the leaving row by the pivot element
        for every other row, including the objective row:
            subtract (that row's entry in the entering column) * leaving row
            → entering column becomes 0 everywhere except 1 in the leaving row
        basis[leaving row] ← entering variable

    read solution:
        each basic variable = constant in its row
        every non-basic variable = 0
        optimal value = constant in the objective row`;

const addDescriptionParagraphs = () => {
    const descriptionContainer = document.getElementById("description-container");

    for (const paragraphText of DESCRIPTION_PARAGRAPHS) {
        const paragraphElement = document.createElement("p");

        paragraphElement.innerText = paragraphText;
        paragraphElement.style.textAlign = "justify";

        descriptionContainer.appendChild(paragraphElement);
    }
};

const addListEntries = (containerId, entries) => {
    const listContainer = document.getElementById(containerId);

    for (const entryText of entries) {
        const listItem = document.createElement("li");

        listItem.innerText = entryText;
        listItem.style.textAlign = "justify";

        listContainer.appendChild(listItem);
    }
};

const addReferenceEntries = () => {
    const referenceContainer = document.getElementById("reference-container");

    for (const referenceEntry of REFERENCE_ENTRIES) {
        const linkElement = document.createElement("a");
        linkElement.setAttribute("href", referenceEntry.link);
        linkElement.setAttribute("target", "_blank");
        linkElement.innerText = referenceEntry.title;

        const listItem = document.createElement("li");
        listItem.appendChild(linkElement);

        referenceContainer.appendChild(listItem);
    }
};

const createPseudocodeDisplay = () => {
    const pseudocodeContainer = document.getElementById("pseudocode-container");
    const lines = PSEUDOCODE.split("\n");

    for (let lineIndex = 0; lineIndex < lines.length; lineIndex++) {
        const lineElement = document.createElement("span");

        lineElement.className = "code-line";
        lineElement.id = `line-${lineIndex + 1}`;
        lineElement.innerHTML = lines[lineIndex] || " ";

        pseudocodeContainer.appendChild(lineElement);
    }
};

export const setupContent = () => {
    addDescriptionParagraphs();
    addListEntries("assumption-container", ASSUMPTION_ENTRIES);
    addListEntries("implementation-container", IMPLEMENTATION_ENTRIES);
    addReferenceEntries();
    createPseudocodeDisplay();
};
