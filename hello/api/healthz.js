export default function health(request, response) {
  response.setHeader("Cache-Control", "no-store");
  response.setHeader("Content-Type", "application/json");
  const commit = process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 8);
  const ready = Boolean(process.env.NUANCE_API_KEY?.trim() && commit);
  response.statusCode = ready ? 200 : 503;
  response.end(JSON.stringify({ ready, commit }));
}
