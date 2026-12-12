export default async (req) => {
  const url = new URL(req.url);
  const query = url.searchParams.get("query");

  if (!query) {
    return Response.json({ error: "Missing query" }, { status: 400 });
  }

  const tmdbUrl = `https://api.themoviedb.org/3/search/movie?query=${encodeURIComponent(query)}`;

  const response = await fetch(tmdbUrl, {
    headers: {
      accept: "application/json",
      Authorization: `Bearer ${Netlify.env.get("TMDB_API_READ_KEY")}`,
    },
  });

  const data = await response.json();
  return Response.json(data, { status: response.status });
};