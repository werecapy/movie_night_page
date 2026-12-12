// magic8Movie.js
// Shakes a Magic 8 Ball, works out whether the fortune is good, bad or neutral,
// then picks a good, bad or ok movie to match.
//
// Requires randomMovie.js and recipeGenerator.js to be loaded first.
// The UI lives in index.html; this file holds the logic and wires up the buttons.

const EIGHT_BALL_URL = "https://eightballapi.com/api"; // free, no key needed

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
const MAX_REROLL_ATTEMPTS = 15; // how many times we re-shake to match a locked connotation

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

function randomLocalFortune(connotation) {
  const pool = connotation ? FORTUNES[connotation] : Object.values(FORTUNES).flat();
  return pool[Math.floor(Math.random() * pool.length)];
}

// Fetch one fortune from the 8 ball API. Falls back to a local answer if the API is down.
async function fetchFortune() {
  try {
    const response = await fetch(EIGHT_BALL_URL);
    if (!response.ok) throw new Error(`8 ball request failed: ${response.status}`);
    const data = await response.json();
    const text = data.reading || data.answer;
    if (!text) throw new Error("Unexpected 8 ball response");
    return text;
  } catch (err) {
    console.warn("8 ball API unavailable, using a local fortune instead.", err);
    return randomLocalFortune();
  }
}

// Get a fortune, optionally forcing a specific connotation (used when the connotation is locked).
async function getFortune(lockedConnotation = null) {
  if (!lockedConnotation) {
    const fortune = await fetchFortune();
    return { fortune, connotation: getConnotation(fortune) };
  }

  for (let i = 0; i < MAX_REROLL_ATTEMPTS; i++) {
    const fortune = await fetchFortune();
    if (getConnotation(fortune) === lockedConnotation) {
      return { fortune, connotation: lockedConnotation };
    }
  }
  // Couldn't hit the locked connotation in time, so use a matching local fortune.
  return { fortune: randomLocalFortune(lockedConnotation), connotation: lockedConnotation };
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
// Main action: shake the ball (respects locks)
// ---------------------------------------------------------------------------

async function shake() {
  if (state.loading) return;
  setLoading(true);
  setError("");

  try {
    // 1. Fortune + connotation (a locked connotation only allows fortunes that match it)
    if (!state.connotationLocked || !state.connotation) {
      const result = await getFortune();
      state.fortune = result.fortune;
      state.connotation = result.connotation;
    } else {
      const result = await getFortune(state.connotation);
      state.fortune = result.fortune;
    }

    // 2. Movie (a locked movie is kept, otherwise pull one that matches the connotation)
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
  $("shake-btn").disabled = isLoading;
  $("shake-btn").textContent = isLoading
    ? "Shaking..."
    : state.fortune ? "Reroll" : "Shake the 8 ball";
}

function setError(message) {
  $("error").textContent = message;
}

function render() {
  const hasResult = Boolean(state.fortune);
  $("result").hidden = !hasResult;
  $("shake-btn").textContent = hasResult ? "Reroll" : "Shake the 8 ball";
  if (!hasResult) return;

  // Fortune + connotation
  $("fortune").textContent = state.fortune;
  const quality = CONNOTATION_TO_QUALITY[state.connotation];
  $("connotation").textContent =
    `${state.connotation} fortune, so you get a ${quality} movie`;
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
  updateLockButton("lock-connotation", state.connotationLocked, "connotation");
  updateLockButton("lock-movie", state.movieLocked, "movie");
}

function updateLockButton(id, locked, label) {
  const btn = $(id);
  btn.setAttribute("aria-pressed", String(locked));
  btn.textContent = locked ? `🔒 ${label} locked` : `🔓 Lock ${label}`;
}

// ---------------------------------------------------------------------------
// Wire up the buttons
// ---------------------------------------------------------------------------

document.addEventListener("DOMContentLoaded", () => {
  $("shake-btn").addEventListener("click", shake);

  $("lock-connotation").addEventListener("click", () => {
    state.connotationLocked = !state.connotationLocked;
    render();
  });

  $("lock-movie").addEventListener("click", () => {
    state.movieLocked = !state.movieLocked;
    render();
  });
});
