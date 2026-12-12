exports.handler = async (event) => {
  const token = process.env.TMDB_API_READ_KEY;
  if (!token) {
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "TMDB_API_READ_KEY is not configured for this function." }),
    };
  }

  const params = event.queryStringParameters || {};
  const allowedParams = [
    "language",
    "include_adult",
    "sort_by",
    "vote_average.gte",
    "vote_average.lte",
    "vote_count.gte",
    "page",
  ];
  const query = new URLSearchParams();
  for (const key of allowedParams) {
    if (params[key]) query.set(key, params[key]);
  }

  const response = await fetch(
    `https://api.themoviedb.org/3/discover/movie?${query}`,
    {
      headers: {
        accept: "application/json",
        Authorization: `Bearer ${token}`,
      },
    }
  );

  return {
    statusCode: response.status,
    headers: { "Content-Type": "application/json" },
    body: await response.text(),
  };
};