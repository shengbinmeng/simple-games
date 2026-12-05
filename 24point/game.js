(() => {
  const numbersElement = document.querySelector("#numbers");
  const statusElement = document.querySelector("#status");
  const solutionElement = document.querySelector("#solution");
  const undoButton = document.querySelector("#undo");
  const operationButtons = [...document.querySelectorAll("[data-operation]")];

  let tiles = [];
  let selectedIndices = [];
  let selectedOperation = null;
  let history = [];
  let won = false;

  function gcd(a, b) {
    a = a < 0n ? -a : a;
    b = b < 0n ? -b : b;
    while (b !== 0n) [a, b] = [b, a % b];
    return a || 1n;
  }

  function rational(numerator, denominator = 1n) {
    if (denominator < 0n) {
      numerator = -numerator;
      denominator = -denominator;
    }
    const divisor = gcd(numerator, denominator);
    return { n: numerator / divisor, d: denominator / divisor };
  }

  function calculate(left, right, operation) {
    switch (operation) {
      case "+":
        return rational(left.n * right.d + right.n * left.d, left.d * right.d);
      case "−":
        return rational(left.n * right.d - right.n * left.d, left.d * right.d);
      case "×":
        return rational(left.n * right.n, left.d * right.d);
      case "÷":
        if (right.n === 0n) return null;
        return rational(left.n * right.d, left.d * right.n);
      default:
        return null;
    }
  }

  function canMake24(values) {
    if (values.length === 1) return values[0].n === 24n * values[0].d;

    for (let i = 0; i < values.length; i += 1) {
      for (let j = i + 1; j < values.length; j += 1) {
        const remaining = values.filter((_, index) => index !== i && index !== j);
        const left = values[i];
        const right = values[j];
        const results = [
          calculate(left, right, "+"),
          calculate(left, right, "−"),
          calculate(right, left, "−"),
          calculate(left, right, "×"),
          calculate(left, right, "÷"),
          calculate(right, left, "÷"),
        ];

        if (results.some((result) => result && canMake24([...remaining, result]))) return true;
      }
    }
    return false;
  }

  function makePuzzle() {
    for (let attempt = 0; attempt < 500; attempt += 1) {
      const values = Array.from({ length: 4 }, () => 1 + Math.floor(Math.random() * 13));
      const fractions = values.map((value) => rational(BigInt(value)));
      if (canMake24(fractions)) return values;
    }
    return [1, 3, 4, 6];
  }

  function valueText(value) {
    return value.n % value.d === 0n ? String(value.n / value.d) : `${value.n}/${value.d}`;
  }

  function updateStatus() {
    if (won) {
      statusElement.textContent = "Puzzle complete.";
    } else if (selectedIndices.length === 0) {
      statusElement.textContent = "Choose a number to start.";
    } else if (selectedOperation === null) {
      statusElement.textContent = "Choose an operation.";
    } else {
      statusElement.textContent = "Choose another number.";
    }
  }

  function render() {
    numbersElement.replaceChildren();
    tiles.forEach((tile, index) => {
      const button = document.createElement("button");
      button.className = "number-tile";
      button.type = "button";
      button.textContent = valueText(tile.value);
      button.setAttribute("aria-label", `Number ${valueText(tile.value)}`);
      button.setAttribute("aria-pressed", String(selectedIndices.includes(index)));
      button.classList.toggle("selected", selectedIndices.includes(index));
      button.disabled = won;
      button.addEventListener("click", () => selectTile(index));
      numbersElement.append(button);
    });
    if (won) {
      const winMessage = document.createElement("p");
      winMessage.className = "win-message";
      winMessage.textContent = "You win!";
      numbersElement.append(winMessage);
    }

    operationButtons.forEach((button) => {
      const selected = button.dataset.operation === selectedOperation;
      button.disabled = won || selectedIndices.length !== 1;
      button.setAttribute("aria-pressed", String(selected));
      button.classList.toggle("selected", selected);
    });
    undoButton.disabled = history.length === 0;
    solutionElement.hidden = !won;
    if (won) solutionElement.textContent = `${tiles[0].expression} = 24`;
    updateStatus();
  }

  function selectTile(index) {
    if (won) return;
    if (selectedIndices.length === 0) {
      selectedIndices = [index];
    } else if (selectedOperation === null) {
      selectedIndices = selectedIndices[0] === index ? [] : [index];
    } else if (selectedIndices[0] === index) {
      selectedOperation = null;
    } else {
      applyOperation(index);
      return;
    }
    render();
  }

  function selectOperation(operation) {
    if (selectedIndices.length !== 1 || won) return;
    selectedOperation = selectedOperation === operation ? null : operation;
    render();
  }

  function applyOperation(secondIndex) {
    if (selectedIndices.length !== 1 || selectedOperation === null || won) return;
    const [firstIndex] = selectedIndices;
    const first = tiles[firstIndex];
    const second = tiles[secondIndex];
    const result = calculate(first.value, second.value, selectedOperation);

    if (!result) {
      statusElement.textContent = "You can't divide by zero. Choose another operation.";
      return;
    }

    history.push(tiles.slice());
    const nextTiles = tiles.filter((_, index) => index !== firstIndex && index !== secondIndex);
    nextTiles.splice(Math.min(firstIndex, secondIndex), 0, {
      value: result,
      expression: `(${first.expression} ${selectedOperation} ${second.expression})`,
    });
    tiles = nextTiles;
    selectedIndices = [];
    selectedOperation = null;
    won = tiles.length === 1 && tiles[0].value.n === 24n * tiles[0].value.d;
    render();
  }

  function newPuzzle() {
    tiles = makePuzzle().map((number) => ({
      value: rational(BigInt(number)),
      expression: String(number),
    }));
    selectedIndices = [];
    selectedOperation = null;
    history = [];
    won = false;
    render();
  }

  operationButtons.forEach((button) => {
    button.addEventListener("click", () => selectOperation(button.dataset.operation));
  });
  document.querySelector("#new-puzzle").addEventListener("click", newPuzzle);
  undoButton.addEventListener("click", () => {
    const previousTiles = history.pop();
    if (!previousTiles) return;
    tiles = previousTiles;
    selectedIndices = [];
    selectedOperation = null;
    won = false;
    render();
  });

  newPuzzle();
})();
