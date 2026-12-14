import { access, writeFile } from "node:fs/promises";

const token = process.env.TMDB_READ_TOKEN;
if (!token) throw new Error("TMDB_READ_TOKEN is required to refresh the catalog.");

const output = new URL("../site/catalog.js", import.meta.url);
const today = new Date();
const start = new Date(today);
start.setUTCDate(start.getUTCDate() - 180);
const isoDate = (date) => date.toISOString().slice(0, 10);
const earliest = isoDate(start);
const latest = isoDate(today);

async function tmdb(path, params) {
  const url = new URL(path, "https://api.themoviedb.org/3/");
  url.search = new URLSearchParams(params);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) throw new Error(`TMDB returned HTTP ${response.status} for ${path}.`);
  return response.json();
}

async function discover(animation) {
  const pages = await Promise.all([1, 2].map((page) => tmdb("discover/movie", {
    language: "en-US",
    page,
    include_adult: "false",
    include_video: "false",
    sort_by: "popularity.desc",
    "primary_release_date.gte": earliest,
    "primary_release_date.lte": latest,
    "vote_count.gte": 20,
    ...(animation ? { with_genres: 16 } : {})
  })));
  return pages.flatMap(({ results }) => results)
    .filter((film) => film.release_date >= earliest && film.release_date <= latest)
    .filter((film) => film.title && film.overview);
}

async function storePoster(poster) {
  const path = new URL(`../site/assets/posters/${poster}`, import.meta.url);
  if (await access(path).then(() => true, () => false)) return true;
  try {
    const response = await fetch(`https://image.tmdb.org/t/p/w500/${poster}`, {
      signal: AbortSignal.timeout(8_000)
    });
    if (!response.ok || !response.headers.get("content-type")?.startsWith("image/")) return false;
    await writeFile(path, Buffer.from(await response.arrayBuffer()));
    return true;
  } catch {
    return false;
  }
}

const [popular, animated] = await Promise.all([discover(false), discover(true)]);
const ranked = new Map([...popular, ...animated].map((film) => [film.id, film]));
const animationIds = new Set(animated.slice(0, 8).map((film) => film.id));
const main = [...ranked.values()].sort((a, b) => b.popularity - a.popularity);
const selection = [
  ...main.filter((film) => !animationIds.has(film.id)).slice(0, 16),
  ...main.filter((film) => animationIds.has(film.id))
].sort((a, b) => b.popularity - a.popularity);

if (selection.length < 4 || !selection.some((film) => film.genre_ids.includes(16))) {
  throw new Error("TMDB returned too few recent titles to replace the catalog.");
}

const localized = [];
for (let index = 0; index < selection.length; index += 4) {
  const batch = selection.slice(index, index + 4);
  localized.push(...await Promise.all(batch.map(async (film) => {
    const { translations } = await tmdb(`movie/${film.id}/translations`);
    const uz = translations.find((entry) => entry.iso_639_1 === "uz" && entry.iso_3166_1 === "UZ") ||
      translations.find((entry) => entry.iso_639_1 === "uz");
    const title = uz?.data?.title?.trim();
    const description = uz?.data?.overview?.trim();
    const poster = film.poster_path?.match(/^\/([\w-]+\.(?:jpg|png|webp))$/)?.[1] || "";
    const remotePoster = poster ? !(await storePoster(poster)) : false;
    return {
      id: film.id,
      title: title || film.title,
      originalTitle: title ? film.title : film.original_title,
      type: film.genre_ids.includes(16) ? "animation" : "film",
      date: film.release_date,
      poster,
      remotePoster,
      description: description || film.overview,
      lang: description ? "uz" : "en"
    };
  })));
}

const catalog = { source: "tmdb", updatedAt: latest, items: localized };
await writeFile(output, `window.KINO_CATALOG = ${JSON.stringify(catalog, null, 2)};\n`);
console.log(`Updated ${localized.length} titles for ${latest}.`);
