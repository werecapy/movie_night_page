exports.handler = async (event) => {
  const query = event.queryStringParameters.query || "";

  const url =
    `https://api.themoviedb.org/3/search/movie` +
    `?api_key=${process.env.TMDB_API_KEY}` +
    `&query=${encodeURIComponent(query)}`;

  const response = await fetch(url);
  const data = await response.json();

  return {
    statusCode: 200,
    body: JSON.stringify(data),
  };
};