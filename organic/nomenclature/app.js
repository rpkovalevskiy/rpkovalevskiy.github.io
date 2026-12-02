import {hydrocarbonEditor} from '../structures/app.js?v=20261202-editor';
import {TOPICS, TASKS, reference, checkName, checkStructure} from './chemistry.js?v=20261202-editor';
import {draw} from './diagram.js?v=20261202-editor';

const $ = id => document.getElementById(id);
const topics = $('topic');
const solutionButtons = document.querySelectorAll('[data-show-solution]');
for (const [id, label] of Object.entries(TOPICS)) topics.add(new Option(label, id));

let mode = 'build';
let deck = TASKS;

function attempt(index) {
  return {index, answer: '', feedback: null, solution: false};
}

const attempts = {build: attempt(0), name: attempt(1)};
const current = () => attempts[mode];
const task = () => deck[current().index];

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
  const visible = current().solution;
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
  const building = mode === 'build';
  $('build-prompt').hidden = !building;
  $('builder').hidden = !building;
  $('build-controls').hidden = !building;
  $('naming').hidden = building;
  if (building) {
    $('prompt').textContent = task().name;
    hydrocarbonEditor.refreshView();
  } else {
    $('entered-name').value = current().answer;
    draw($('name-svg'), reference(task()).state);
    $('name-svg').parentElement.scrollLeft = 0;
  }
  renderFeedback();
  renderSolution();
}

$('canvas').addEventListener('organic-editor-change', () => {
  attempts.build.feedback = null;
  if (mode === 'build') renderFeedback();
});
$('check-structure').addEventListener('click', () => {
  current().feedback = checkStructure(hydrocarbonEditor.getState(), task());
  renderFeedback();
});
$('name-form').addEventListener('submit', event => {
  event.preventDefault();
  current().feedback = checkName($('entered-name').value, task());
  renderFeedback();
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
for (const button of document.querySelectorAll('[data-exercise-next]')) {
  button.addEventListener('click', () => {
    attempts[mode] = attempt((current().index + 1) % deck.length);
    if (mode === 'build') hydrocarbonEditor.reset();
    show();
  });
}
topics.addEventListener('change', () => {
  deck = topics.value === 'all' ? TASKS : TASKS.filter(item => item.topic === topics.value);
  attempts.build = attempt(0);
  attempts.name = attempt(1 % deck.length);
  hydrocarbonEditor.reset();
  show();
});
for (const radio of document.querySelectorAll('[name="mode"]')) {
  radio.addEventListener('change', () => {
    mode = radio.value;
    show();
  });
}
window.addEventListener('resize', () => {
  if (mode === 'name') draw($('name-svg'), reference(task()).state);
  renderSolution();
});
show();
