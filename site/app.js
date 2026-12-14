"use strict";

const catalog = window.KINO_CATALOG;
const films = catalog.items;
const categories = { film: "Kino", animation: "Multfilm" };
const months = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];
function dateLabel(date) {
  const [year, month, day] = date.split("-").map(Number);
  return `${day}-${months[month - 1]}, ${year}`;
}
const byId = (id) => document.getElementById(id);
const search = byId("film-search");
const sort = byId("sort");
const cards = byId("cards");
const more = byId("more");
const filters = [...document.querySelectorAll("[data-filter]")];
let filter = "all";
let limit = 8;

function element(tag, text, className) {
  const node = document.createElement(tag);
  if (text) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function button(text, onClick, variant = "secondary") {
  const node = element("button", text, `button ${variant}`);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

function normalize(text) {
  return text.toLocaleLowerCase().normalize("NFKD").replace(/\p{M}|[‘’ʻʼ']/gu, "");
}

function card(film) {
  const fragment = byId("card-template").content.cloneNode(true);
  const image = fragment.querySelector("img");
  if (film.poster) {
    image.addEventListener("error", () => { image.hidden = true; }, { once: true });
    image.src = film.remotePoster
      ? `https://image.tmdb.org/t/p/w500/${film.poster}`
      : `./assets/posters/${film.poster}`;
  } else {
    image.hidden = true;
  }
  fragment.querySelector(".type").textContent = categories[film.type];
  const time = fragment.querySelector("time");
  time.dateTime = film.date;
  time.textContent = dateLabel(film.date);
  fragment.querySelector("h3").textContent = film.title;
  const description = fragment.querySelector(".description");
  description.textContent = film.description || "Ta’rif hozircha mavjud emas.";
  if (film.lang && film.lang !== "uz") description.lang = film.lang;
  fragment.querySelector(".watch").href = `https://www.themoviedb.org/movie/${film.id}/watch?locale=UZ`;
  const gameButton = fragment.querySelector(".quiz-button");
  gameButton.setAttribute("aria-label", `${film.title} uchun viktorina yaratish`);
  gameButton.addEventListener("click", () => openStudio(film));
  return fragment;
}

function renderCatalog() {
  const query = normalize(search.value.trim());
  const items = films.filter((film) =>
    (filter === "all" || film.type === filter) &&
    [film.title, film.originalTitle || ""].some((title) => normalize(title).includes(query))
  );
  if (sort.value === "latest") items.sort((a, b) => b.date.localeCompare(a.date));
  if (sort.value === "title") items.sort((a, b) => a.title.localeCompare(b.title, "uz"));
  cards.replaceChildren(...items.slice(0, limit).map(card));
  byId("results").textContent = `${items.length} ta film topildi.`;
  byId("empty").hidden = items.length > 0;
  more.hidden = items.length <= limit;
}

function resetCatalog() {
  limit = 8;
  renderCatalog();
}

for (const tab of filters) {
  tab.addEventListener("click", () => {
    filter = tab.dataset.filter;
    for (const candidate of filters) candidate.setAttribute("aria-pressed", candidate === tab);
    resetCatalog();
  });
}

search.addEventListener("input", resetCatalog);
sort.addEventListener("change", resetCatalog);
more.addEventListener("click", () => {
  const previousLimit = limit;
  limit += 8;
  renderCatalog();
  cards.children[previousLimit]?.querySelector(".watch").focus({ preventScroll: true });
});
byId("search-shortcut").addEventListener("click", (event) => {
  event.preventDefault();
  search.scrollIntoView({ block: "center" });
  search.focus({ preventScroll: true });
});
byId("catalog-caption").textContent = catalog.source === "tmdb"
  ? `TMDB mashhurlik reytingi · Yangilangan sana ${dateLabel(catalog.updatedAt)}`
  : `Tanlangan 2026-yil premyeralari · ${dateLabel(catalog.updatedAt)} holatiga`;
renderCatalog();

const dialog = byId("game");
const heading = byId("game-title");
const content = byId("game-content");
const storageKey = "kinoquest.quiz.v1";
const alphabet = ["A", "B", "C", "D"];
let activeFilm;
let draft;
let questionIndex;
let score;

function shuffle(items) {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const next = Math.floor(Math.random() * (index + 1));
    [result[index], result[next]] = [result[next], result[index]];
  }
  return result;
}

function question(prompt, correct, wrong) {
  const answers = shuffle([correct, ...wrong]);
  return { prompt, answers, correct: answers.indexOf(correct) };
}

function generate(film) {
  const year = Number(film.date.slice(0, 4));
  const questions = [
    question("Bu asar qaysi yilda chiqqan?", String(year), [year - 1, year - 2, year + 1].map(String)),
    question("Bu asar qaysi turga kiradi?", categories[film.type],
      [categories[film.type === "film" ? "animation" : "film"], "Serial", "Konsert"])
  ];
  const otherFilms = films.filter((item) => item.id !== film.id && item.title !== film.title);
  const wrongTitles = [...new Set(otherFilms.map((item) => item.title))];
  if (film.description && wrongTitles.length >= 3) {
    questions.push(question(`Ushbu ta’rif qaysi asarga mos? ${film.description}`, film.title, shuffle(wrongTitles).slice(0, 3)));
  }
  return questions;
}

function savedQuiz() {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey));
    const valid = value?.questions?.length > 0 && value.questions.length <= 8 &&
      value.questions.every((item) =>
        typeof item.prompt === "string" && item.answers.length === 4 &&
        item.answers.every((answer) => typeof answer === "string") &&
        Number.isInteger(item.correct) && item.correct >= 0 && item.correct < 4
      );
    return valid ? value : null;
  } catch {
    return null;
  }
}

function chooseFilm() {
  heading.textContent = "Film tanlang";
  const form = element("form", "", "game-form");
  const label = element("label", "Kino yoki multfilm");
  const select = element("select");
  select.required = true;
  for (const film of films) select.add(new Option(film.title, film.id));
  label.append(select);
  const start = element("button", "Savollar yaratish", "button");
  const actions = element("div", "", "game-actions");
  actions.append(start);
  const saved = savedQuiz();
  const savedFilm = saved && films.find((film) => film.id === saved.filmId);
  if (savedFilm) {
    actions.append(button("Saqlangan viktorinani ochish", () => {
      activeFilm = savedFilm;
      draft = saved.questions;
      renderEditor();
    }));
  }
  form.append(label, actions);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    begin(films.find((film) => film.id === Number(select.value)));
  });
  content.replaceChildren(form);
  select.focus();
}

function openStudio(film) {
  if (!dialog.open) dialog.showModal();
  if (film) begin(film);
  else chooseFilm();
}

function begin(film) {
  activeFilm = film;
  draft = generate(film);
  renderEditor();
}

function gameStatus() {
  const status = element("p", "", "quiz-feedback");
  status.setAttribute("role", "status");
  return status;
}

function editorField(labelText, value, onInput, maxLength) {
  const label = element("label", labelText);
  const input = element("input");
  input.required = true;
  input.pattern = ".*\\S.*";
  input.maxLength = maxLength;
  input.value = value;
  input.addEventListener("input", () => { onInput(input.value); });
  label.append(input);
  return label;
}

function renderEditor(focusIndex) {
  heading.textContent = "Viktorina yaratish";
  const form = element("form", "", "game-form");
  form.append(element("p", activeFilm.title, "muted"));
  const fields = [];
  draft.forEach((item, index) => {
    const box = element("fieldset", "", "editor-question");
    box.append(element("legend", `${index + 1}-savol`));
    box.append(editorField("Savol", item.prompt, (value) => { item.prompt = value; }, 3000));
    const answers = element("div", "", "answer-row");
    for (const [answerIndex, value] of item.answers.entries()) {
      answers.append(editorField(`${alphabet[answerIndex]} varianti`, value,
        (text) => { item.answers[answerIndex] = text; }, 200));
    }
    const label = element("label", "To‘g‘ri javob");
    const correct = element("select");
    alphabet.forEach((letter, i) => correct.add(new Option(letter, i)));
    correct.value = item.correct;
    correct.addEventListener("change", () => { item.correct = Number(correct.value); });
    label.append(correct);
    box.append(answers, label);
    if (draft.length > 1) {
      box.append(button("Savolni o‘chirish", () => {
        draft.splice(index, 1);
        renderEditor(Math.min(index, draft.length - 1));
      }));
    }
    fields.push(box);
    form.append(box);
  });
  const actions = element("div", "", "game-actions");
  const start = element("button", "O‘yinni boshlash", "button");
  const status = gameStatus();
  actions.append(start, button("Saqlash", () => {
    if (!form.reportValidity()) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ filmId: activeFilm.id, questions: draft }));
      status.textContent = "Viktorina shu brauzerda saqlandi.";
    } catch {
      status.textContent = "Brauzer viktorinani saqlashga ruxsat bermadi.";
    }
  }));
  if (draft.length < 8) {
    actions.append(button("Savol qo‘shish", () => {
      draft.push({ prompt: "", answers: ["", "", "", ""], correct: 0 });
      renderEditor(draft.length - 1);
    }));
  }
  const changeFilm = button("Filmni almashtirish", chooseFilm);
  actions.append(changeFilm);
  form.append(actions, status);
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    startQuiz();
  });
  content.replaceChildren(form);
  if (focusIndex !== undefined) fields[focusIndex].querySelector("input").focus();
  else focusHeading();
}

function focusHeading() {
  heading.tabIndex = -1;
  heading.focus({ preventScroll: true });
  dialog.scrollTop = 0;
}

function startQuiz() {
  questionIndex = 0;
  score = 0;
  play();
}

function play() {
  const current = draft[questionIndex];
  heading.textContent = `Savol ${questionIndex + 1} / ${draft.length}`;
  const options = element("div", "", "quiz-answers");
  const feedback = gameStatus();
  const advance = button(questionIndex + 1 === draft.length ? "Natijani ko‘rish" : "Keyingi savol", () => {
    questionIndex += 1;
    if (questionIndex === draft.length) showResult();
    else play();
  }, "primary");
  advance.hidden = true;
  const choices = current.answers.map((answer, index) => button(`${alphabet[index]}. ${answer}`, () => {
    const correct = index === current.correct;
    if (correct) score += 1;
    choices[index].dataset.state = correct ? "correct" : "wrong";
    choices[current.correct].dataset.state = "correct";
    for (const choice of choices) choice.disabled = true;
    feedback.textContent = correct ? "To‘g‘ri!" : `To‘g‘ri javob — ${current.answers[current.correct]}`;
    advance.hidden = false;
    advance.focus();
  }));
  options.append(...choices);
  content.replaceChildren(element("p", current.prompt, "quiz-prompt"), options, feedback, advance);
  focusHeading();
}

function showResult() {
  heading.textContent = "O‘yin yakunlandi";
  const summary = element("p", `${draft.length} ta savoldan ${score} tasi to‘g‘ri.`, "quiz-prompt");
  const actions = element("div", "", "game-actions");
  actions.append(button("Qayta o‘ynash", startQuiz, "primary"), button("Savollarni tahrirlash", () => renderEditor()));
  content.replaceChildren(summary, actions);
  focusHeading();
}

for (const trigger of document.querySelectorAll("[data-studio]")) {
  trigger.addEventListener("click", () => openStudio());
}
