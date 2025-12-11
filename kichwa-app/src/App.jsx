// src/App.jsx
import { useState } from "react";
import { categories, allWordsFlat } from "./vocab";

/* ========= UTILIDADES ========= */

function shuffle(array) {
  const copy = [...array];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function getRandomOptions(correct, all, count = 4) {
  const others = all.filter((w) => w.spanish !== correct.spanish);
  const shuffledOthers = shuffle(others);
  const options = [correct, ...shuffledOthers.slice(0, count - 1)];
  return shuffle(options);
}

function normalizeKichwa(str) {
  return str.replace(/\s+/g, "").toUpperCase();
}

// Para decidir qué letras se revelan en el juego de "Completar palabras"
function getRevealMask(solution) {
  return solution.split("").map((_, idx) => idx % 3 === 0); // revela posiciones 0,3,6,...
}

/**
 * Sopa de letras:
 * - Calcula tamaño del tablero en función del tamaño de las palabras.
 * - Coloca UNA letra por celda.
 */
function generateWordSearch(words, baseSize = 10) {
  const cleaned = [];

  words.forEach((w) => {
    const text = w.kichwa.toUpperCase().replace(/[^A-ZÑ]/g, "");
    if (!text) return;
    cleaned.push({ ...w, clean: text });
  });

  if (cleaned.length === 0) {
    return {
      grid: [],
      infos: [],
    };
  }

  const maxLen = cleaned.reduce(
    (max, w) => Math.max(max, w.clean.length),
    0
  );
  const size = Math.max(baseSize, maxLen + 2); // tablero se expande si hace falta

  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );

  const infos = [];
  const directions = [
    { dr: 0, dc: 1 }, // derecha
    { dr: 1, dc: 0 }, // abajo
    { dr: 1, dc: 1 }, // diagonal
  ];

  let wordId = 0;

  cleaned.forEach((w) => {
    const letters = w.clean.split("");
    let placed = false;
    let coords = [];

    for (let attempt = 0; attempt < 60 && !placed; attempt++) {
      const dir = directions[Math.floor(Math.random() * directions.length)];
      const maxRow = dir.dr === 0 ? size : size - letters.length;
      const maxCol = dir.dc === 0 ? size : size - letters.length;
      if (maxRow <= 0 || maxCol <= 0) break;

      const row = Math.floor(Math.random() * maxRow);
      const col = Math.floor(Math.random() * maxCol);

      let canPlace = true;
      const temp = [];

      for (let i = 0; i < letters.length; i++) {
        const r = row + dir.dr * i;
        const c = col + dir.dc * i;
        const existing = grid[r][c];
        if (existing && existing !== letters[i]) {
          canPlace = false;
          break;
        }
        temp.push({ r, c });
      }

      if (!canPlace) continue;

      temp.forEach(({ r, c }, idx) => {
        grid[r][c] = letters[idx]; // UNA letra por celda
      });
      coords = temp;
      placed = true;
    }

    if (placed && coords.length > 0) {
      infos.push({
        id: wordId++,
        kichwa: w.kichwa,
        spanish: w.spanish,
        coords,
      });
    }
  });

  const alphabet = "KICHUAWSPTRMNQLOBAFDEG";
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (!grid[r][c]) {
        const randomLetter =
          alphabet[Math.floor(Math.random() * alphabet.length)];
        grid[r][c] = randomLetter;
      }
    }
  }

  return { grid, infos };
}

/**
 * Crucigrama que intenta CRUZAR palabras:
 * - Primera palabra: horizontal al centro.
 * - Siguientes: intentan cruzar con alguna anterior.
 * - Si no pueden, se ponen horizontales en otra fila.
 */
function buildCrosswordLayout(solutions, baseSize = 11) {
  if (solutions.length === 0) {
    return {
      grid: [],
      positionsByWord: [],
    };
  }

  const maxLen = solutions.reduce(
    (max, s) => Math.max(max, s.length),
    0
  );
  const size = Math.max(baseSize, maxLen + 2);

  const grid = Array.from({ length: size }, () =>
    Array.from({ length: size }, () => null)
  );
  const positionsByWord = [];
  const orientations = []; // "H" u "V"

  // Primera palabra horizontal en el centro
  const first = solutions[0];
  const midRow = Math.floor(size / 2);
  const startCol = Math.max(0, Math.floor((size - first.length) / 2));
  positionsByWord[0] = [];
  for (let i = 0; i < first.length; i++) {
    const r = midRow;
    const c = startCol + i;
    grid[r][c] = { wordIndex: 0, charIndex: i, char: first[i] };
    positionsByWord[0][i] = { r, c };
  }
  orientations[0] = "H";

  // Intentar cruzar las siguientes palabras
  for (let wIndex = 1; wIndex < solutions.length; wIndex++) {
    const word = solutions[wIndex];
    let placed = false;
    positionsByWord[wIndex] = [];

    outer: for (let prev = 0; prev < wIndex; prev++) {
      const prevWord = solutions[prev];

      for (let i = 0; i < word.length; i++) {
        for (let j = 0; j < prevWord.length; j++) {
          if (word[i] !== prevWord[j]) continue;
          const crossCoord = positionsByWord[prev][j];
          if (!crossCoord) continue;

          let rowStart, colStart, orientation;

          if (orientations[prev] === "H") {
            orientation = "V";
            rowStart = crossCoord.r - i;
            colStart = crossCoord.c;
          } else {
            orientation = "H";
            rowStart = crossCoord.r;
            colStart = crossCoord.c - i;
          }

          let fits = true;
          const tempCoords = [];

          for (let k = 0; k < word.length; k++) {
            const r = orientation === "H" ? rowStart : rowStart + k;
            const c = orientation === "H" ? colStart + k : colStart;

            if (r < 0 || r >= size || c < 0 || c >= size) {
              fits = false;
              break;
            }

            const cell = grid[r][c];
            if (cell) {
              const isCrossSpot =
                r === crossCoord.r && c === crossCoord.c;
              if (!isCrossSpot || cell.char !== word[k]) {
                fits = false;
                break;
              }
            }
            tempCoords.push({ r, c });
          }

          if (!fits) continue;

          tempCoords.forEach(({ r, c }, idx) => {
            grid[r][c] = {
              wordIndex: wIndex,
              charIndex: idx,
              char: word[idx],
            };
            positionsByWord[wIndex][idx] = { r, c };
          });
          orientations[wIndex] = orientation;
          placed = true;
          break outer;
        }
      }
    }

    // Si no pudo cruzarse, se ubica horizontal en una fila libre
    if (!placed) {
      let placedHorizontal = false;
      for (let row = 1; row < size - 1 && !placedHorizontal; row++) {
        for (let col = 1; col <= size - word.length - 1; col++) {
          let fits = true;
          for (let k = 0; k < word.length; k++) {
            if (grid[row][col + k]) {
              fits = false;
              break;
            }
          }
          if (!fits) continue;

          positionsByWord[wIndex] = [];
          for (let k = 0; k < word.length; k++) {
            const r = row;
            const c = col + k;
            grid[r][c] = {
              wordIndex: wIndex,
              charIndex: k,
              char: word[k],
            };
            positionsByWord[wIndex][k] = { r, c };
          }
          orientations[wIndex] = "H";
          placedHorizontal = true;
        }
      }
    }
  }

  return { grid, positionsByWord };
}

/* ========= APP PRINCIPAL ========= */

function App() {
  // vista: home | cards | quiz | match | sopa | crucigrama | fill | result
  const [view, setView] = useState("home");
  const [selectedCategoryId, setSelectedCategoryId] = useState(null);

  // Quiz
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizScore, setQuizScore] = useState(0);
  const [selectedAnswer, setSelectedAnswer] = useState(null);
  const [quizAttempts, setQuizAttempts] = useState(0);

  // Cards
  const [flipIndex, setFlipIndex] = useState(null);

  // Emparejar
  const [matchPairs, setMatchPairs] = useState([]);
  const [matchSpanishOrder, setMatchSpanishOrder] = useState([]);
  const [selectedKichwaId, setSelectedKichwaId] = useState(null);
  const [selectedSpanishId, setSelectedSpanishId] = useState(null);
  const [matchedIds, setMatchedIds] = useState([]);
  const [matchScore, setMatchScore] = useState(0);
  const [matchAttempts, setMatchAttempts] = useState(0);
  const [matchErrorPair, setMatchErrorPair] = useState(null);

  // Sopa de letras
  const [wordSearchGrid, setWordSearchGrid] = useState([]);
  const [wordSearchInfos, setWordSearchInfos] = useState([]);
  const [wordSearchFoundIds, setWordSearchFoundIds] = useState([]);
  const [wordSearchSelection, setWordSearchSelection] = useState([]);

  // Crucigrama
  const [crossWords, setCrossWords] = useState([]);
  const [crossGrid, setCrossGrid] = useState([]);
  const [crossPositions, setCrossPositions] = useState([]);
  const [crossInputs, setCrossInputs] = useState({});
  const [crossResults, setCrossResults] = useState({});

  // Completar palabras
  const [fillIndex, setFillIndex] = useState(0);
  const [fillLetters, setFillLetters] = useState([]);
  const [fillScore, setFillScore] = useState(0);
  const [fillAttempts, setFillAttempts] = useState(0);
  const [fillFeedback, setFillFeedback] = useState(null);

  const currentCategory = selectedCategoryId
    ? categories.find((c) => c.id === selectedCategoryId)
    : null;

  const currentWords = currentCategory ? currentCategory.words : [];

  /* ---- Navegación ---- */

  const handleSelectCategory = (id) => {
    setSelectedCategoryId(id);
    setView("cards");

    // Reset de estados
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedAnswer(null);
    setQuizAttempts(0);

    resetMatchState();
    resetWordSearchState();
    resetCrosswordState();
    resetFillState();
  };

  const handleBackToCategories = () => {
    setSelectedCategoryId(null);
    setView("home");
  };

  const goBackToCategoryView = () => {
    setView("cards");
    setSelectedAnswer(null);
    setMatchErrorPair(null);
  };

  /* ---- Quiz ---- */

  const handleStartQuiz = () => {
    setQuizIndex(0);
    setQuizScore(0);
    setSelectedAnswer(null);
    setQuizAttempts(0);
    setView("quiz");
  };

  const handleAnswer = (option, correct) => {
    if (selectedAnswer) return; // solo una vez por pregunta

    setSelectedAnswer(option.spanish);
    setQuizAttempts((a) => a + 1);

    if (option.spanish === correct.spanish) {
      setQuizScore((s) => s + 1);
    }
  };

  const handleNextQuestion = () => {
    const lastIndex = currentWords.length - 1;
    if (quizIndex >= lastIndex) {
      setView("result");
    } else {
      setQuizIndex((i) => i + 1);
      setSelectedAnswer(null);
    }
  };

  /* ---- Emparejar ---- */

  const resetMatchState = () => {
    setMatchPairs([]);
    setMatchSpanishOrder([]);
    setSelectedKichwaId(null);
    setSelectedSpanishId(null);
    setMatchedIds([]);
    setMatchScore(0);
    setMatchAttempts(0);
    setMatchErrorPair(null);
  };

  const handleStartMatchGame = () => {
    if (!currentCategory) return;
    const pairs = currentCategory.words.map((w, index) => ({
      id: index,
      kichwa: w.kichwa,
      spanish: w.spanish,
    }));
    setMatchPairs(pairs);
    setMatchSpanishOrder(shuffle(pairs.map((p) => p.id)));
    setMatchedIds([]);
    setSelectedKichwaId(null);
    setSelectedSpanishId(null);
    setMatchScore(0);
    setMatchAttempts(0);
    setMatchErrorPair(null);
    setView("match");
  };

  const handleKichwaClick = (id) => {
    if (matchedIds.includes(id)) return;
    setSelectedKichwaId(id);
    setMatchErrorPair(null);
  };

  const handleSpanishClick = (id) => {
    if (matchedIds.includes(id)) return;

    const alreadySelectedKichwa = selectedKichwaId;
    setSelectedSpanishId(id);

    if (alreadySelectedKichwa == null) return;

    setMatchAttempts((n) => n + 1);

    if (alreadySelectedKichwa === id) {
      setMatchedIds((prev) => [...prev, id]);
      setMatchScore((s) => s + 1);
      setTimeout(() => {
        setSelectedKichwaId(null);
        setSelectedSpanishId(null);
      }, 300);
    } else {
      setMatchErrorPair({ kichwaId: alreadySelectedKichwa, spanishId: id });
      setTimeout(() => {
        setSelectedKichwaId(null);
        setSelectedSpanishId(null);
        setMatchErrorPair(null);
      }, 450);
    }
  };

  /* ---- Sopa de letras ---- */

  const resetWordSearchState = () => {
    setWordSearchGrid([]);
    setWordSearchInfos([]);
    setWordSearchFoundIds([]);
    setWordSearchSelection([]);
  };

  const handleStartWordSearch = () => {
    if (!currentCategory) return;
    const sample = currentCategory.words.slice(0, 6); // hasta 6 palabras
    const { grid, infos } = generateWordSearch(sample, 10);
    setWordSearchGrid(grid);
    setWordSearchInfos(infos);
    setWordSearchFoundIds([]);
    setWordSearchSelection([]);
    setView("sopa");
  };

  const handleToggleCell = (r, c) => {
    const key = `${r}-${c}`;
    let newSelection;
    if (wordSearchSelection.includes(key)) {
      newSelection = wordSearchSelection.filter((k) => k !== key);
    } else {
      newSelection = [...wordSearchSelection, key];
    }

    let newFound = [...wordSearchFoundIds];
    const selSet = new Set(newSelection);

    wordSearchInfos.forEach((info) => {
      if (newFound.includes(info.id)) return;
      const coordKeys = info.coords.map(({ r, c }) => `${r}-${c}`);
      if (coordKeys.length === 0) return;

      const allIn = coordKeys.every((k) => selSet.has(k));
      if (allIn) {
        newFound.push(info.id);
        coordKeys.forEach((k) => selSet.delete(k));
      }
    });

    newSelection = Array.from(selSet);
    setWordSearchSelection(newSelection);
    setWordSearchFoundIds(newFound);
  };

  /* ---- Crucigrama ---- */

  const resetCrosswordState = () => {
    setCrossWords([]);
    setCrossGrid([]);
    setCrossPositions([]);
    setCrossInputs({});
    setCrossResults({});
  };

  const handleStartCrossword = () => {
    if (!currentCategory) return;
    const sample = currentCategory.words.slice(0, 5);
    const words = sample.map((w, index) => ({
      id: index,
      spanish: w.spanish,
      solution: normalizeKichwa(w.kichwa),
    }));
    setCrossWords(words);
    const { grid, positionsByWord } = buildCrosswordLayout(
      words.map((w) => w.solution),
      11
    );
    setCrossGrid(grid);
    setCrossPositions(positionsByWord);
    setCrossInputs({});
    setCrossResults({});
    setView("crucigrama");
  };

  const handleChangeCrossCell = (r, c, value) => {
    const letter = value.slice(-1).toUpperCase();
    const key = `${r}-${c}`;
    setCrossInputs((prev) => ({ ...prev, [key]: letter }));
  };

  const handleCheckCrossword = () => {
    const newResults = {};
    crossWords.forEach((w, wordIndex) => {
      const coords = crossPositions[wordIndex] || [];
      let typed = "";
      coords.forEach(({ r, c }) => {
        const key = `${r}-${c}`;
        typed += (crossInputs[key] || "").toUpperCase();
      });
      newResults[wordIndex] =
        typed.length === w.solution.length && typed === w.solution;
    });
    setCrossResults(newResults);
  };

  /* ---- Completar palabras ---- */

  const resetFillState = () => {
    setFillIndex(0);
    setFillLetters([]);
    setFillScore(0);
    setFillAttempts(0);
    setFillFeedback(null);
  };

  const initFillForIndex = (idx, wordsArray) => {
    const w = wordsArray[idx];
    if (!w) {
      setFillLetters([]);
      return;
    }
    const solution = normalizeKichwa(w.kichwa);
    const mask = getRevealMask(solution);
    const lettersArr = solution.split("").map((ch, i) => (mask[i] ? ch : ""));
    setFillLetters(lettersArr);
  };

  const handleStartFillGame = () => {
    if (!currentCategory) return;
    resetFillState();
    initFillForIndex(0, currentWords);
    setView("fill");
  };

  const handleFillInputChange = (index, value) => {
    const letter = value.slice(-1).toUpperCase();
    setFillLetters((prev) => {
      const copy = [...prev];
      copy[index] = letter;
      return copy;
    });
  };

  const handleFillCheck = () => {
    const current = currentWords[fillIndex];
    if (!current || fillLetters.length === 0) return;

    const solution = normalizeKichwa(current.kichwa);
    const mask = getRevealMask(solution);
    const letters = solution.split("");
    const userWord = letters
      .map((ch, idx) => (mask[idx] ? ch : (fillLetters[idx] || "")))
      .join("");

    setFillAttempts((a) => a + 1);

    if (userWord === solution) {
      setFillScore((s) => s + 1);
      setFillFeedback({
        correct: true,
        message: "¡Muy bien! Completaste correctamente la palabra en kichwa.",
      });
    } else {
      setFillFeedback({
        correct: false,
        message: `La forma correcta es: "${current.kichwa}".`,
      });
    }
  };

  const handleFillNext = () => {
    const next = fillIndex + 1;
    if (next >= currentWords.length) {
      setView("cards");
      resetFillState();
      return;
    }
    setFillIndex(next);
    setFillFeedback(null);
    initFillForIndex(next, currentWords);
  };

  /* ---- Datos derivados ---- */

  const currentQuestion =
    view === "quiz" && currentWords.length > 0
      ? currentWords[quizIndex]
      : null;

  const quizOptions =
    view === "quiz" && currentQuestion
      ? getRandomOptions(currentQuestion, allWordsFlat)
      : [];

  return (
    <div className="app-root">
      <div className="app-container fade-in-up">
        <div className="background-orbit orbit-1" />
        <div className="background-orbit orbit-2" />

        <header className="header">
          <div>
            <h1 className="title">Aprende Kichwa</h1>
            <p className="subtitle">
              Aplicación interactiva para aprender vocabulario básico en kichwa
              mediante tarjetas y minijuegos educativos.
            </p>
          </div>
          <div className="tag">
            <span>
              Tarjetas · Quiz · Emparejar · Sopa · Crucigrama · Completar
              palabras
            </span>
          </div>
        </header>

        {selectedCategoryId && (
          <button onClick={handleBackToCategories} className="back-button">
            <span className="back-circle">◀</span>
            Volver a lista de categorías
          </button>
        )}

        {view === "home" && (
          <CategoryGrid onSelectCategory={handleSelectCategory} />
        )}

        {view === "cards" && currentCategory && (
          <CategoryView
            category={currentCategory}
            flipIndex={flipIndex}
            setFlipIndex={setFlipIndex}
            onStartQuiz={handleStartQuiz}
            onStartMatch={handleStartMatchGame}
            onStartWordSearch={handleStartWordSearch}
            onStartCrossword={handleStartCrossword}
            onStartFill={handleStartFillGame}
          />
        )}

        {view === "quiz" && currentCategory && (
          <QuizView
            category={currentCategory}
            question={currentQuestion}
            options={quizOptions}
            quizIndex={quizIndex}
            total={currentWords.length}
            score={quizScore}
            attempts={quizAttempts}
            selectedAnswer={selectedAnswer}
            onAnswer={handleAnswer}
            onNext={handleNextQuestion}
            onBack={goBackToCategoryView}
          />
        )}

        {view === "match" && currentCategory && (
          <MatchView
            category={currentCategory}
            pairs={matchPairs}
            spanishOrder={matchSpanishOrder}
            selectedKichwaId={selectedKichwaId}
            selectedSpanishId={selectedSpanishId}
            matchedIds={matchedIds}
            score={matchScore}
            attempts={matchAttempts}
            errorPair={matchErrorPair}
            onKichwaClick={handleKichwaClick}
            onSpanishClick={handleSpanishClick}
            onBack={goBackToCategoryView}
          />
        )}

        {view === "sopa" && currentCategory && (
          <WordSearchView
            category={currentCategory}
            grid={wordSearchGrid}
            infos={wordSearchInfos}
            foundIds={wordSearchFoundIds}
            selection={wordSearchSelection}
            onCellClick={handleToggleCell}
            onBack={goBackToCategoryView}
          />
        )}

        {view === "crucigrama" && currentCategory && (
          <CrosswordView
            category={currentCategory}
            words={crossWords}
            grid={crossGrid}
            inputs={crossInputs}
            results={crossResults}
            onChangeCell={handleChangeCrossCell}
            onCheck={handleCheckCrossword}
            onBack={goBackToCategoryView}
          />
        )}

        {view === "fill" && currentCategory && (
          <FillWordView
            category={currentCategory}
            currentWord={currentWords[fillIndex]}
            index={fillIndex}
            total={currentWords.length}
            letters={fillLetters}
            feedback={fillFeedback}
            onChange={handleFillInputChange}
            onCheck={handleFillCheck}
            onNext={handleFillNext}
            onBack={goBackToCategoryView}
          />
        )}

        {view === "result" && currentCategory && (
          <ResultView
            category={currentCategory}
            score={quizScore}
            total={currentWords.length}
            onRetry={() => {
              setView("quiz");
              setQuizIndex(0);
              setQuizScore(0);
              setSelectedAnswer(null);
              setQuizAttempts(0);
            }}
            onBack={goBackToCategoryView}
          />
        )}

        <footer className="footer">
          Proyecto educativo de vocabulario básico en kichwa.
        </footer>
      </div>
    </div>
  );
}

/* ========= COMPONENTES ========= */

function CategoryGrid({ onSelectCategory }) {
  const totalWords = categories.reduce((acc, c) => acc + c.words.length, 0);

  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Elige una temática</h2>
          <p className="section-text">
            Cada categoría agrupa palabras del kichwa relacionadas con la vida
            diaria y el entorno.
          </p>
        </div>
        <div className="stats-chip">
          <span>📚 Vocabulario total: {totalWords} palabras</span>
        </div>
      </div>
      <div className="category-grid">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onSelectCategory(cat.id)}
            className="category-card card-3d"
          >
            <div className="category-textile" />
            <div
              className="category-color"
              style={{
                background: `radial-gradient(circle at top, ${cat.color}, transparent 60%)`,
              }}
            />
            <div className="category-content">
              <h3 className="category-title">
                {cat.name}
                <span className="category-pill">10 palabras</span>
              </h3>
              <p className="category-description">{cat.description}</p>
              <div className="category-footer">
                <span>Entrar</span>
                <span className="arrow">▶</span>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

function CategoryView({
  category,
  flipIndex,
  setFlipIndex,
  onStartQuiz,
  onStartMatch,
  onStartWordSearch,
  onStartCrossword,
  onStartFill,
}) {
  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">{category.name}</h2>
          <p className="section-text">
            Explora las tarjetas: toca para alternar entre kichwa y español.
            Luego elige uno de los minijuegos para reforzar tu aprendizaje.
          </p>
        </div>
        <div className="section-actions">
          <span className="small-chip">
            🎯 Palabras en esta categoría: {category.words.length}
          </span>
          <button className="quiz-button" onClick={onStartQuiz}>
            🧠 Quiz
          </button>
          <button className="match-button" onClick={onStartMatch}>
            🔗 Emparejar
          </button>
          <button className="sopa-button" onClick={onStartWordSearch}>
            🧩 Sopa
          </button>
          <button className="cross-button" onClick={onStartCrossword}>
            ✏️ Crucigrama
          </button>
          <button className="fill-button" onClick={onStartFill}>
            ✍ Completar palabras
          </button>
        </div>
      </div>

      <div className="card-grid">
        {category.words.map((w, idx) => {
          const flipped = flipIndex === idx;
          return (
            <button
              key={idx}
              onClick={() => setFlipIndex(flipped ? null : idx)}
              className="word-card card-3d"
            >
              <div
                className="word-card-bar"
                style={{
                  background: `linear-gradient(135deg, ${category.color}, transparent)`,
                }}
              />
              <div
                className={
                  "word-card-inner " +
                  (flipped ? "word-card-inner-flipped" : "")
                }
              >
                <div className="word-card-face word-card-face-front">
                  <span className="word-card-label">Kichwa</span>
                  <p className="word-card-text">{w.kichwa}</p>
                  <span className="word-card-hint">
                    Toca para ver el significado en español
                  </span>
                </div>
                <div className="word-card-face word-card-face-back">
                  <span className="word-card-label">Español</span>
                  <p className="word-card-text">{w.spanish}</p>
                  <span className="word-card-hint">
                    Toca para volver a ver en kichwa
                  </span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/* ---- Quiz ---- */

function QuizView({
  category,
  question,
  options,
  quizIndex,
  total,
  score,
  attempts,
  selectedAnswer,
  onAnswer,
  onNext,
  onBack,
}) {
  if (!question) return null;

  const progressPercent = Math.round(((quizIndex + 1) / total) * 100);
  const isCorrectSelection =
    selectedAnswer && selectedAnswer === question.spanish;

  let feedbackText = "";
  let feedbackEmoji = "";

  if (selectedAnswer) {
    if (isCorrectSelection) {
      feedbackText = "¡Muy bien! Has elegido la opción correcta.";
      feedbackEmoji = "🎉";
    } else {
      feedbackText = `No es la correcta. La respuesta era: "${question.spanish}".`;
      feedbackEmoji = "💡";
    }
  }

  const precision = attempts > 0 ? Math.round((score / attempts) * 100) : 0;

  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Quiz: {category.name}</h2>
          <p className="section-text">
            Elige el significado correcto en español. Si te equivocas, tu opción
            va en rojo; si aciertas, se pondrá en verde.
          </p>
        </div>
        <div className="quiz-info">
          <span className="chip">
            Pregunta {quizIndex + 1} de {total}
          </span>
          <span className="chip chip-score">
            ⭐ Puntaje: {score} / {total} · 🎯 Precisión: {precision}%
          </span>
        </div>
      </div>

      <div className="progress-bar-outer">
        <div
          className="progress-bar-inner"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="quiz-card">
        <p className="quiz-label">¿Qué significa en español?</p>
        <p className="quiz-question">{question.kichwa}</p>

        <div className="quiz-options">
          {options.map((opt, idx) => {
            const isCorrect = opt.spanish === question.spanish;
            const isSelected = selectedAnswer === opt.spanish;

            let className = "quiz-option";

            if (!selectedAnswer) {
              // Antes de responder
              className += " quiz-option-default";
            } else {
              // Después de responder
              if (isSelected && isCorrect) {
                className += " quiz-option-correct";
              } else if (isSelected && !isCorrect) {
                className += " quiz-option-wrong";
              } else {
                className += " quiz-option-disabled";
              }
            }

            return (
              <button
                key={idx}
                className={className}
                onClick={() => onAnswer(opt, question)}
                disabled={!!selectedAnswer}
              >
                {opt.spanish}
              </button>
            );
          })}
        </div>

        {selectedAnswer && (
          <div className="quiz-feedback">
            <span className="quiz-feedback-emoji">{feedbackEmoji}</span>
            <p className="quiz-feedback-text">{feedbackText}</p>
          </div>
        )}

        <div className="quiz-actions quiz-actions-double">
          <button className="back-mini" onClick={onBack}>
            ◀ Volver a juegos de esta categoría
          </button>
          <button
            onClick={onNext}
            disabled={!selectedAnswer}
            className="next-button"
          >
            {quizIndex + 1 === total ? "Ver resultado" : "Siguiente pregunta"}
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---- Emparejar ---- */

function MatchView({
  category,
  pairs,
  spanishOrder,
  selectedKichwaId,
  selectedSpanishId,
  matchedIds,
  score,
  attempts,
  errorPair,
  onKichwaClick,
  onSpanishClick,
  onBack,
}) {
  const total = pairs.length;
  const percentage = attempts > 0 ? Math.round((score / attempts) * 100) : 0;
  const allMatched = matchedIds.length === total;

  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Emparejar: {category.name}</h2>
          <p className="section-text">
            Haz clic primero en una palabra en kichwa y luego en su equivalente
            en español. Verde si aciertas, rojo si te equivocas.
          </p>
        </div>
        <div className="section-actions">
          <span className="small-chip">
            ✅ Aciertos: {score} / {total}
          </span>
          <span className="small-chip">🎯 Precisión: {percentage}%</span>
        </div>
      </div>

      <div className="match-grid">
        <div className="match-column match-column-kichwa">
          <h3 className="match-title">Kichwa</h3>
          {pairs.map((p) => {
            const isMatched = matchedIds.includes(p.id);
            const isSelected = selectedKichwaId === p.id;
            const isError =
              errorPair && errorPair.kichwaId === p.id && !isMatched;

            let className = "match-item";
            if (isMatched) className += " match-item-matched";
            else if (isError) className += " match-item-error";
            else if (isSelected) className += " match-item-selected";

            return (
              <button
                key={p.id}
                className={className}
                onClick={() => onKichwaClick(p.id)}
                disabled={isMatched}
              >
                <span className="match-dot">●</span>
                <span>{p.kichwa}</span>
              </button>
            );
          })}
        </div>
        <div className="match-column match-column-spanish">
          <h3 className="match-title">Español</h3>
          {spanishOrder.map((id) => {
            const pair = pairs.find((p) => p.id === id);
            const isMatched = matchedIds.includes(id);
            const isSelected = selectedSpanishId === id;
            const isError =
              errorPair && errorPair.spanishId === id && !isMatched;

            let className = "match-item";
            if (isMatched) className += " match-item-matched";
            else if (isError) className += " match-item-error";
            else if (isSelected) className += " match-item-selected";

            return (
              <button
                key={id}
                className={className}
                onClick={() => onSpanishClick(id)}
                disabled={isMatched}
              >
                <span className="match-dot match-dot-spanish">◆</span>
                <span>{pair.spanish}</span>
              </button>
            );
          })}
        </div>
      </div>

      {allMatched && (
        <div className="match-complete">
          <span className="match-complete-emoji">🎉</span>
          <p className="match-complete-text">
            ¡Has emparejado todas las palabras de esta categoría!
          </p>
        </div>
      )}

      <div className="quiz-actions">
        <button className="back-mini" onClick={onBack}>
          ◀ Volver a juegos de esta categoría
        </button>
      </div>
    </div>
  );
}

/* ---- Sopa de letras ---- */

function WordSearchView({
  category,
  grid,
  infos,
  foundIds,
  selection,
  onCellClick,
  onBack,
}) {
  const size = grid.length || 0;

  const foundCellSet = new Set();
  foundIds.forEach((id) => {
    const info = infos.find((i) => i.id === id);
    if (!info) return;
    info.coords.forEach(({ r, c }) => {
      foundCellSet.add(`${r}-${c}`);
    });
  });

  const selectionSet = new Set(selection);

  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Sopa de letras: {category.name}</h2>
          <p className="section-text">
            Haz clic en los cuadros para seleccionar las letras de una palabra.
            Cuando coincida con una palabra del listado, se marcará como
            encontrada.
          </p>
        </div>
      </div>

      <div className="wordsearch-layout">
        <div className="wordsearch-grid">
          {size > 0 &&
            grid.map((row, r) => (
              <div key={r} className="wordsearch-row">
                {row.map((letter, c) => {
                  const key = `${r}-${c}`;
                  const isFound = foundCellSet.has(key);
                  const isSelected = selectionSet.has(key);
                  let cls = "wordsearch-cell";
                  if (isFound) cls += " wordsearch-cell-found";
                  else if (isSelected) cls += " wordsearch-cell-selected";

                  return (
                    <button
                      key={key}
                      className={cls}
                      onClick={() => onCellClick(r, c)}
                    >
                      {letter}
                    </button>
                  );
                })}
              </div>
            ))}
        </div>
        <div className="wordsearch-side">
          <h3 className="match-title">Lista de palabras</h3>
          <p className="wordsearch-text">
            Cuando encuentres una palabra, sus letras quedarán en verde y aquí
            se marcará como encontrada.
          </p>
          <div className="wordsearch-list">
            {infos.map((w) => {
              const isFound = foundIds.includes(w.id);
              return (
                <div
                  key={w.id}
                  className={
                    "wordsearch-word" +
                    (isFound ? " wordsearch-word-found" : "")
                  }
                >
                  <span>{w.kichwa}</span>
                  <span className="wordsearch-word-translation">
                    {w.spanish}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      <div className="quiz-actions">
        <button className="back-mini" onClick={onBack}>
          ◀ Volver a juegos de esta categoría
        </button>
      </div>
    </div>
  );
}

/* ---- Crucigrama ---- */

function CrosswordView({
  category,
  words,
  grid,
  inputs,
  results,
  onChangeCell,
  onCheck,
  onBack,
}) {
  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Crucigrama: {category.name}</h2>
          <p className="section-text">
            Completa las palabras en kichwa en el tablero. El número en la
            esquina indica dónde empieza cada palabra según las pistas. Las
            palabras intentan cruzarse como en un crucigrama real.
          </p>
        </div>
      </div>

      <div className="wordsearch-layout">
        <div className="cross-grid">
          {grid.map((row, r) => (
            <div key={r} className="cross-grid-row">
              {row.map((cell, c) => {
                if (!cell) {
                  return (
                    <div key={`${r}-${c}`} className="cross-empty-cell" />
                  );
                }
                const key = `${r}-${c}`;
                const value = inputs[key] || "";
                const wordIndex = cell.wordIndex;
                const isChecked = results[wordIndex] !== undefined;
                const isCorrect = results[wordIndex];

                const isStart = cell.charIndex === 0;
                const number = wordIndex + 1;

                let className = "cross-box-input";
                if (isChecked) {
                  className += isCorrect
                    ? " cross-box-correct"
                    : " cross-box-wrong";
                }

                return (
                  <div key={key} className="cross-cell-wrapper">
                    {isStart && (
                      <span className="cross-cell-number">{number}</span>
                    )}
                    <input
                      className={className}
                      maxLength={1}
                      value={value}
                      onChange={(e) => onChangeCell(r, c, e.target.value)}
                    />
                  </div>
                );
              })}
            </div>
          ))}
        </div>

        <div className="wordsearch-side">
          <h3 className="match-title">Pistas</h3>
          <p className="wordsearch-text">
            Cada número marca el inicio de una palabra en el tablero.
          </p>
          <ul className="cross-clue-list">
            {words.map((w, index) => (
              <li key={w.id} className="cross-clue-item">
                <span className="cross-number">{index + 1}.</span>{" "}
                <span className="cross-spanish">{w.spanish}</span>{" "}
                <span className="cross-hint">
                  ({w.solution.length} letras)
                </span>
              </li>
            ))}
          </ul>

          <div className="cross-actions">
            <button className="quiz-button" onClick={onCheck}>
              ✅ Revisar respuestas
            </button>
            <button className="back-mini" onClick={onBack}>
              ◀ Volver a juegos de esta categoría
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- Completar palabras ---- */

function FillWordView({
  category,
  currentWord,
  index,
  total,
  letters,
  feedback,
  onChange,
  onCheck,
  onNext,
  onBack,
}) {
  if (!currentWord) return null;

  const solution = normalizeKichwa(currentWord.kichwa);
  const solutionLetters = solution.split("");
  const mask = getRevealMask(solution); // mismas letras reveladas que en la lógica del App

  return (
    <div className="section">
      <div className="section-header">
        <div>
          <h2 className="section-title">Completar palabras: {category.name}</h2>
          <p className="section-text">
            Algunas letras ya están escritas. Completa las letras faltantes de
            la palabra en kichwa.
          </p>
        </div>
        <div className="quiz-info">
          <span className="chip">
            Palabra {index + 1} de {total}
          </span>
        </div>
      </div>

      <div className="quiz-card">
        <p className="quiz-label">Significado en español</p>
        <p className="quiz-question">{currentWord.spanish}</p>

        <p className="quiz-label" style={{ marginTop: "10px" }}>
          Completa la palabra en kichwa:
        </p>

        <div className="fill-letter-row">
          {solutionLetters.map((letter, i) => {
            const revealed = mask[i];
            const value = revealed ? letter : (letters[i] || "");

            if (revealed) {
              return (
                <div key={i} className="fill-letter-box fill-letter-box-fixed">
                  {letter}
                </div>
              );
            }

            return (
              <input
                key={i}
                className="fill-letter-box fill-letter-box-input"
                maxLength={1}
                value={value}
                onChange={(e) => onChange(i, e.target.value)}
              />
            );
          })}
        </div>

        {feedback && (
          <div
            className={
              "quiz-feedback " +
              (feedback.correct ? "quiz-feedback-ok" : "quiz-feedback-bad")
            }
          >
            <span className="quiz-feedback-emoji">
              {feedback.correct ? "✅" : "⚠️"}
            </span>
            <p className="quiz-feedback-text">{feedback.message}</p>
          </div>
        )}

        <div className="quiz-actions quiz-actions-double">
          <button className="back-mini" onClick={onBack}>
            ◀ Volver a juegos de esta categoría
          </button>
          <div>
            <button
              className="match-button"
              type="button"
              onClick={onCheck}
              style={{ marginRight: "8px" }}
            >
              ✔ Comprobar
            </button>
            <button className="next-button" type="button" onClick={onNext}>
              {index + 1 === total
                ? "Finalizar y volver"
                : "Siguiente palabra"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ---- Resultado Quiz ---- */

function ResultView({ category, score, total, onRetry, onBack }) {
  const ratio = score / total;
  const percentage = Math.round(ratio * 100);

  let message = "";
  let emoji = "";

  if (ratio === 1) {
    message = "¡Excelente! Has respondido correctamente todas las preguntas.";
    emoji = "🏆";
  } else if (ratio >= 0.7) {
    message =
      "Muy buen resultado. Repasa algunas tarjetas y vuelve a intentarlo para llegar al 100%.";
    emoji = "🌟";
  } else if (ratio >= 0.4) {
    message =
      "Vas avanzando. Revisa el vocabulario y juega nuevamente el quiz para reforzar.";
    emoji = "📘";
  } else {
    message =
      "Recuerda que el objetivo es aprender. Revisa las tarjetas y vuelve a intentarlo con calma.";
    emoji = "🌱";
  }

  return (
    <div className="section">
      <h2 className="section-title">Resultado – {category.name}</h2>
      <div className="result-card">
        <p className="quiz-label">Tu puntaje en el quiz:</p>
        <p className="result-score result-score-pop">
          {score} / {total} ({percentage}%)
        </p>
        <p className="result-emoji">{emoji}</p>
        <p className="section-text">{message}</p>
        <div className="quiz-actions quiz-actions-double">
          <button className="back-mini" onClick={onBack}>
            ◀ Volver a juegos de esta categoría
          </button>
          <button className="quiz-button" onClick={onRetry}>
            🔁 Volver a jugar este quiz
          </button>
        </div>
      </div>
    </div>
  );
}

export default App;
