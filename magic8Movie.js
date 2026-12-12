// magic8Movie.js
// Shakes a Magic 8 Ball, works out whether the fortune is good, bad or neutral,
// then picks a good, bad or ok movie to match.
//
// Requires randomMovie.js and recipeGenerator.js to be loaded first.
// The UI lives in index.html; this file holds the logic and wires up the buttons.

// The 20 classic answers, sorted by connotation.
// Connotation -> movie quality: positive = good movie, neutral = ok movie, negative = bad movie.
const FORTUNES = {
  positive: [
    "It is certain", "It is decidedly so", "Without a doubt", "Yes definitely",
    "You may rely on it", "As I see it, yes", "Most likely", "Outlook good",
    "Yes", "Signs point to yes",
  ],
  neutral: [
    "Reply hazy, try again", "Ask again later", "Better not tell you now",
    "Cannot predict now", "Concentrate and ask again",
  ],
  negative: [
    "Don't count on it", "My reply is no", "My sources say no",
    "Outlook not so good", "Very doubtful",
  ],
};

const CONNOTATION_TO_QUALITY = { positive: "good", neutral: "ok", negative: "bad" };

// ---------------------------------------------------------------------------
// Fortune helpers
// ---------------------------------------------------------------------------

function normalize(text) {
  return String(text).toLowerCase().replace(/[^a-z0-9 ]/g, "").trim();
}

// Build a lookup so API answers can be classified even if punctuation differs.
const CONNOTATION_LOOKUP = {};
for (const [connotation, answers] of Object.entries(FORTUNES)) {
  for (const answer of answers) {
    CONNOTATION_LOOKUP[normalize(answer)] = connotation;
  }
}

function getConnotation(fortune) {
  return CONNOTATION_LOOKUP[normalize(fortune)] || "neutral"; // unknown answers count as neutral
}

// ---------------------------------------------------------------------------
// App state
// ---------------------------------------------------------------------------

const state = {
  fortune: null,
  connotation: null,
  movie: null,
  connotationLocked: false,
  movieLocked: false,
  loading: false,
};

// ---------------------------------------------------------------------------
// Main action: select a ball answer (respects locks)
// ---------------------------------------------------------------------------

async function shake(fortune) {
  if (state.loading || !fortune) return;
  setLoading(true);
  setError("");

  try {
    state.fortune = fortune;
    state.connotation = getConnotation(fortune);

    // Keep a locked movie; otherwise pick one matching the selected fortune.
    if (!state.movieLocked || !state.movie) {
      const quality = CONNOTATION_TO_QUALITY[state.connotation];
      state.movie = await getRandomMovie(quality);
    }

    await window.generateRecipeForMovie();
  } catch (err) {
    setError(`Something went wrong: ${err.message}`);
  } finally {
    setLoading(false);
    render();
  }
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

const $ = (id) => document.getElementById(id);

function setLoading(isLoading) {
  state.loading = isLoading;
  document.querySelectorAll('.magic8 input[name="answer"]').forEach((input) => {
    input.disabled = isLoading;
  });
}

function setError(message) {
  $("error").textContent = message;
}

function render() {
  const hasResult = Boolean(state.fortune);
  $("result").hidden = !hasResult;
  if (!hasResult) return;

  // Fortune + connotation
  $("fortune").textContent = state.fortune;
  $("connotation").dataset.connotation = state.connotation;

  // Movie
  if (state.movie) {
    $("poster").src = state.movie.poster;
    $("poster").alt = `Poster for ${state.movie.title}`;
    $("movie-title").textContent = `${state.movie.title} (${state.movie.year})`;
    $("movie-stars").textContent = `${state.movie.stars} / 5 stars`;
    $("movie-blurb").textContent = state.movie.blurb;
  }

  // Lock buttons
  updateLockButton("lock-connotation", state.connotationLocked, "fortune");
  updateLockButton("lock-movie", state.movieLocked, "movie");
}

function updateLockButton(id, locked, label) {
  const btn = $(id);
  btn.setAttribute("aria-pressed", String(locked));
  btn.textContent = locked ? `🔒 ${label} locked` : `🔓 Lock ${label}`;
}

function getAnswerText(input) {
  return input.nextElementSibling.innerText.replace(/\s+/g, " ").trim();
}

function restoreSelectedAnswer() {
  const inputs = document.querySelectorAll('.magic8 input[name="answer"]');
  for (const input of inputs) {
    if (normalize(getAnswerText(input)) === normalize(state.fortune)) {
      input.checked = true;
      return;
    }
  }
}

function selectAnswer(input) {
  const fortune = getAnswerText(input);
  const connotation = getConnotation(fortune);
  if (state.connotationLocked && connotation !== state.connotation) {
    setError("Unlock the fortune to choose a different kind of answer.");
    restoreSelectedAnswer();
    return;
  }
  shake(fortune);
}

// ---------------------------------------------------------------------------
// Wire up the ball answers and lock buttons
// ---------------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
  document.querySelectorAll('.magic8 input[name="answer"]').forEach((input) => {
    input.addEventListener("change", () => selectAnswer(input));
  });

  $("lock-connotation").addEventListener("click", () => {
    state.connotationLocked = !state.connotationLocked;
    render();
  });

  $("lock-movie").addEventListener("click", () => {
    state.movieLocked = !state.movieLocked;
    render();
  });
});
