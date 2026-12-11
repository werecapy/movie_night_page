// recipeGenerator.js
// Pulls a random recipe from TheMealDB (https://www.themealdb.com/api.php).
// Free and needs no sign-up: the public test key "1" goes right in the URL.
// Wrapped in an IIFE so its variable names can't clash with randomMovie.js or magic8Movie.js.

(() => {
  const MEALDB_KEY = "1"; // free test key. Supporters can swap in their own key here.
  const MEALDB_URL = `https://www.themealdb.com/api/json/v1/${MEALDB_KEY}`;

  async function getJson(path) {
    const response = await fetch(`${MEALDB_URL}/${path}`);
    if (!response.ok) {
      throw new Error(`MealDB request failed: ${response.status} ${response.statusText}`);
    }
    return response.json();
  }

  // TheMealDB stores ingredients as strIngredient1..20 and strMeasure1..20. Tidy them into a list.
  function parseMeal(meal) {
    const ingredients = [];
    for (let i = 1; i <= 20; i++) {
      const name = (meal[`strIngredient${i}`] || "").trim();
      const measure = (meal[`strMeasure${i}`] || "").trim();
      if (name) ingredients.push(measure ? `${measure} ${name}` : name);
    }
    return {
      title: meal.strMeal,
      category: meal.strCategory,
      area: meal.strArea,
      instructions: (meal.strInstructions || "").trim(),
      image: meal.strMealThumb,
      ingredients,
      source: meal.strSource || "",
      video: meal.strYoutube || "",
    };
  }

  async function getCategories() {
    const data = await getJson("categories.php");
    return data.categories.map((c) => c.strCategory);
  }

  /**
   * Get a random recipe, optionally limited to one category (e.g. "Dessert", "Seafood").
   * @param {string} [category] - leave empty for any category
   */
  async function getRandomRecipe(category = "") {
    if (!category) {
      const data = await getJson("random.php");
      return parseMeal(data.meals[0]);
    }

    // The category filter only returns names and thumbnails, so look up the full recipe afterwards.
    const list = await getJson(`filter.php?c=${encodeURIComponent(category)}`);
    if (!list.meals || list.meals.length === 0) {
      throw new Error(`No recipes found in "${category}".`);
    }
    const pick = list.meals[Math.floor(Math.random() * list.meals.length)];
    const full = await getJson(`lookup.php?i=${pick.idMeal}`);
    return parseMeal(full.meals[0]);
  }

  // Make the functions available to other scripts if you want them.
  window.getRandomRecipe = getRandomRecipe;
  window.getRecipeCategories = getCategories;

  // -------------------------------------------------------------------------
  // UI wiring
  // -------------------------------------------------------------------------

  const state = { recipe: null, locked: false, loading: false };
  const el = (id) => document.getElementById(id);

  function render() {
    const hasRecipe = Boolean(state.recipe);
    el("recipe-result").hidden = !hasRecipe;
    el("recipe-btn").textContent = state.loading
      ? "Cooking something up..."
      : hasRecipe ? "Reroll recipe" : "Get a recipe";
    el("recipe-btn").disabled = state.loading || (state.locked && hasRecipe);
    el("recipe-category").disabled = state.locked && hasRecipe;
    if (!hasRecipe) return;

    const r = state.recipe;
    el("recipe-image").src = r.image;
    el("recipe-image").alt = `Photo of ${r.title}`;
    el("recipe-title").textContent = r.title;
    el("recipe-meta").textContent = [r.category, r.area].filter(Boolean).join(" · ");

    const list = el("recipe-ingredients");
    list.replaceChildren(
      ...r.ingredients.map((text) => {
        const li = document.createElement("li");
        li.textContent = text;
        return li;
      })
    );

    el("recipe-instructions").textContent = r.instructions;

    const links = el("recipe-links");
    links.replaceChildren();
    for (const [label, url] of [["Video", r.video], ["Original source", r.source]]) {
      if (!url) continue;
      const a = document.createElement("a");
      a.href = url;
      a.textContent = label;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      links.appendChild(a);
    }

    const lockBtn = el("lock-recipe");
    lockBtn.setAttribute("aria-pressed", String(state.locked));
    lockBtn.textContent = state.locked ? "🔒 Recipe locked" : "🔓 Lock recipe";
  }

  async function generate() {
    if (state.loading) return;

    // A locked recipe stays put, so rerolling does nothing until it's unlocked.
    if (state.locked && state.recipe) return;

    state.loading = true;
    el("recipe-error").textContent = "";
    render();

    try {
      state.recipe = await getRandomRecipe(el("recipe-category").value);
    } catch (err) {
      el("recipe-error").textContent = `Something went wrong: ${err.message}`;
    } finally {
      state.loading = false;
      render();
    }
  }

  async function loadCategories() {
    const select = el("recipe-category");
    try {
      const categories = await getCategories();
      for (const name of categories) {
        const option = document.createElement("option");
        option.value = name;
        option.textContent = name;
        select.appendChild(option);
      }
    } catch (err) {
      console.warn("Couldn't load recipe categories.", err);
    }
  }

  document.addEventListener("DOMContentLoaded", () => {
    el("recipe-btn").addEventListener("click", generate);
    el("lock-recipe").addEventListener("click", () => {
      state.locked = !state.locked;
      render();
    });
    loadCategories();
  });
})();
