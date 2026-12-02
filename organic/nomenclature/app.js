import {hydrocarbonEditor} from '../structures/app.js?v=20261202-editor';
import {TOPICS, TASKS, reference, checkName, checkStructure} from './chemistry.js?v=20261202-progress';
import {draw} from './diagram.js?v=20261202-editor';
import {chooseUnsolved, createPracticeSession} from './session.js?v=20261202-progress';

const $ = id => document.getElementById(id);
const topics = $('topic');
const solutionButtons = document.querySelectorAll('[data-show-solution]');
const nextButtons = document.querySelectorAll('[data-exercise-next]');
const modeButtons = document.querySelectorAll('[name="mode"]');
for (const [id, label] of Object.entries(TOPICS)) topics.add(new Option(label, id));

const session = createPracticeSession();
const selection = session.selection();
let mode = selection.mode === 'name' ? 'name' : 'build';
topics.value = Object.hasOwn(TOPICS, selection.topic) ? selection.topic : 'all';
for (const radio of modeButtons) radio.checked = radio.value === mode;

const forTopic = topic => topic === 'all' ? TASKS : TASKS.filter(task => task.topic === topic);
let deck = forTopic(topics.value);

function attempt(exerciseMode, currentId) {
  const task = chooseUnsolved(deck, session.solved(exerciseMode, deck), currentId);
  return {task, answer: '', feedback: null, solution: false};
}

const attempts = {build: attempt('build'), name: attempt('name')};
const current = () => attempts[mode];
const task = () => current().task;

function renderProgress() {
  const solved = session.solved(mode, deck);
  $('exercise-progress').textContent = `Решено ${solved.size} из ${deck.length}`;
  const lastUnsolved = task() && !solved.has(task().id) && solved.size === deck.length - 1;
  for (const button of nextButtons) button.disabled = Boolean(lastUnsolved);
}

function renderFeedback() {
  const box = $(`${mode}-feedback`);
  const result = current().feedback;
  box.replaceChildren();
  box.hidden = !result;
  if (!result) return;
  box.dataset.result = result.ok ? 'correct' : 'retry';
  const heading = document.createElement('h2');
  heading.textContent = result.ok ? 'Верно! Ответ засчитан.' : 'Проверь свой ответ';
  box.append(heading);
  if (result.ok && mode === 'name') {
    const example = document.createElement('p');
    example.textContent = 'Образец записи — ' + task().name + '.';
    box.append(example);
  }
  if (result.rows && !result.ok) {
    const list = document.createElement('dl');
    for (const [label, matches, message] of result.rows) {
      const row = document.createElement('div');
      row.dataset.matches = matches;
      const title = document.createElement('dt');
      const text = document.createElement('dd');
      title.textContent = label;
      text.textContent = message;
      row.append(title, text);
      list.append(row);
    }
    box.append(list);
  }
  const messages = result.ok ? result.notes : result.hints;
  if (messages?.length) {
    const list = document.createElement('ul');
    for (const message of messages) {
      const item = document.createElement('li');
      item.textContent = message;
      list.append(item);
    }
    box.append(list);
  }
}

function renderSolution() {
  const visible = Boolean(task() && current().solution);
  $('solution').hidden = !visible;
  for (const button of solutionButtons) {
    button.textContent = visible ? 'Скрыть разбор' : 'Показать разбор';
    button.setAttribute('aria-expanded', visible);
  }
  if (!visible) return;
  const target = task();
  const {state, ids} = reference(target);
  $('solution-name').textContent = target.name;
  $('solution-note').textContent = target.ring ? 'Номера вершин бензольного кольца' : 'Номера атомов главной цепи';
  draw($('solution-svg'), state, {ids});
}

function show() {
  const target = task();
  const building = mode === 'build';
  $('exercise').hidden = !target;
  $('topic-complete').hidden = Boolean(target);
  $('builder').hidden = !target || !building;
  renderProgress();
  if (!target) {
    renderSolution();
    return;
  }
  $('build-prompt').hidden = !building;
  $('build-controls').hidden = !building;
  $('naming').hidden = building;
  if (building) {
    $('prompt').textContent = target.name;
    hydrocarbonEditor.refreshView();
  } else {
    $('entered-name').value = current().answer;
    draw($('name-svg'), reference(target).state);
    $('name-svg').parentElement.scrollLeft = 0;
  }
  renderFeedback();
  renderSolution();
}

function showResult(result) {
  current().feedback = result;
  if (result.ok) session.markSolved(mode, task());
  renderFeedback();
  renderProgress();
}

function changeAttempt(next) {
  attempts[mode] = next;
  if (mode === 'build') hydrocarbonEditor.reset();
  show();
}

$('canvas').addEventListener('organic-editor-change', () => {
  attempts.build.feedback = null;
  if (mode === 'build') renderFeedback();
});
$('check-structure').addEventListener('click', () => {
  showResult(checkStructure(hydrocarbonEditor.getState(), task()));
});
$('name-form').addEventListener('submit', event => {
  event.preventDefault();
  showResult(checkName($('entered-name').value, task()));
});
$('entered-name').addEventListener('input', event => {
  current().answer = event.target.value;
  current().feedback = null;
  renderFeedback();
});
for (const button of solutionButtons) {
  button.addEventListener('click', () => {
    current().solution = !current().solution;
    renderSolution();
    if (current().solution) $('solution').scrollIntoView({block: 'nearest'});
  });
}
for (const button of nextButtons) {
  button.addEventListener('click', () => {
    const next = attempt(mode, task()?.id);
    if (next.task?.id !== task()?.id) changeAttempt(next);
  });
}
topics.addEventListener('change', () => {
  deck = forTopic(topics.value);
  session.saveSelection(mode, topics.value);
  attempts.build = attempt('build');
  attempts.name = attempt('name');
  hydrocarbonEditor.reset();
  show();
});
for (const radio of modeButtons) {
  radio.addEventListener('change', () => {
    mode = radio.value;
    session.saveSelection(mode, topics.value);
    if (!task()) attempts[mode] = attempt(mode);
    show();
  });
}
$('reset-topic').addEventListener('click', () => {
  session.resetTopic(mode, deck);
  changeAttempt(attempt(mode));
});

function refreshProgress() {
  if (!task()) {
    const next = attempt(mode);
    if (next.task) {
      changeAttempt(next);
      return;
    }
  }
  renderProgress();
}

window.addEventListener('storage', refreshProgress);
window.addEventListener('pageshow', event => { if (event.persisted) refreshProgress(); });
window.addEventListener('resize', () => {
  if (mode === 'name' && task()) draw($('name-svg'), reference(task()).state);
  renderSolution();
});
show();
