// randomMovie.js
// Pulls a random movie (title, blurb, year, star rating, poster) from The Movie Database (TMDB).
// Works in the browser and in Node 18+ (both have a built-in fetch).
//
// Get a free API key at https://www.themoviedb.org/settings/api

const API_KEY = "YOUR_API_KEY_HERE"; // <-- put your TMDB API key (v3 auth) here
const BASE_URL = "https://api.themoviedb.org/3";
const POSTER_BASE_URL = "https://image.tmdb.org/t/p/w500";

// TMDB rates movies 0-10. We convert to a 5-star scale (rating / 2).
// Adjust these ranges if you want to change what counts as good/ok/bad.
const QUALITY_RANGES = {
  good: { min: 7.0, max: 10 },  // 3.5 - 5.0 stars
  ok:   { min: 5.0, max: 6.9 }, // 2.5 - 3.45 stars
  bad:  { min: 1.0, max: 4.9 }, // 0.5 - 2.45 stars
};

// Require a minimum number of votes so the rating actually means something.
const MIN_VOTE_COUNT = 200;

// TMDB only serves up to 500 pages of discover results.
const MAX_PAGES = 500;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

async function discover(params) {
  const query = new URLSearchParams({
    api_key: API_KEY,
    language: "en-US",
    include_adult: "false",
    sort_by: "popularity.desc",
    ...params,
  });

  const response = await fetch(`${BASE_URL}/discover/movie?${query}`);
  if (!response.ok) {
    throw new Error(`TMDB request failed: ${response.status} ${response.statusText}`);
  }
  return response.json();
}

/**
 * Get a random movie.
 * @param {"good"|"ok"|"bad"} quality - which star-rating bucket to pull from
 * @returns {Promise<{title, blurb, year, stars, rating, poster}>}
 */
async function getRandomMovie(quality = "good") {
  const range = QUALITY_RANGES[String(quality).toLowerCase()];
  if (!range) {
    throw new Error('Quality must be "good", "ok", or "bad".');
  }

  const filters = {
    "vote_average.gte": range.min,
    "vote_average.lte": range.max,
    "vote_count.gte": MIN_VOTE_COUNT,
  };

  // Step 1: find out how many pages of results exist for this filter.
  const firstPage = await discover({ ...filters, page: 1 });
  const totalPages = Math.min(firstPage.total_pages, MAX_PAGES);
  if (totalPages === 0) {
    throw new Error(`No movies found for quality "${quality}".`);
  }

  // Step 2: jump to a random page and pick a random movie from it.
  const page = randomInt(1, totalPages);
  const data = page === 1 ? firstPage : await discover({ ...filters, page });

  // Skip entries that are missing a blurb or poster.
  const candidates = data.results.filter((m) => m.overview && m.poster_path);
  if (candidates.length === 0) {
    return getRandomMovie(quality); // unlucky page, try again
  }
  const movie = candidates[randomInt(0, candidates.length - 1)];

  return {
    title: movie.title,
    blurb: movie.overview,
    year: movie.release_date ? movie.release_date.slice(0, 4) : "Unknown",
    stars: Math.round((movie.vote_average / 2) * 10) / 10, // out of 5
    rating: movie.vote_average,                              // out of 10
    poster: `${POSTER_BASE_URL}${movie.poster_path}`,
  };
}

// ---------------------------------------------------------------------------
// Example usage
// ---------------------------------------------------------------------------

// Browser example: render a movie into the page.
// Needs an element like <div id="movie"></div> in your HTML.
async function showMovieInPage(quality) {
  const container = document.getElementById("movie");
  container.textContent = "Loading...";
  try {
    const movie = await getRandomMovie(quality);
    container.innerHTML = `
      <img src="${movie.poster}" alt="Poster for ${movie.title}" width="300">
      <h2>${movie.title} (${movie.year})</h2>
      <p>Rating: ${movie.stars} / 5 stars</p>
      <p>${movie.blurb}</p>
    `;
  } catch (err) {
    container.textContent = `Something went wrong: ${err.message}`;
  }
}

// Node example: run `node randomMovie.js good` (or ok / bad)
if (typeof process !== "undefined" && process.argv && process.argv[1]?.endsWith("randomMovie.js")) {
  const quality = process.argv[2] || "good";
  getRandomMovie(quality)
    .then((movie) => {
      console.log(`\n${movie.title} (${movie.year})`);
      console.log(`Stars: ${movie.stars} / 5`);
      console.log(`\n${movie.blurb}`);
      console.log(`\nPoster: ${movie.poster}\n`);
    })
    .catch((err) => console.error("Error:", err.message));
}
