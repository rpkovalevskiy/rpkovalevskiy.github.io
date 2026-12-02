import * as Chem from '../structures/chemistry.js?v=20261202-editor';

export const TOPICS = {
  alkane: 'Алканы', alkene: 'Алкены', diene: 'Алкадиены', alkyne: 'Алкины', arene: 'Арены',
};

const stems = ['', 'мет', 'эт', 'проп', 'бут', 'пент', 'гекс', 'гепт', 'окт'];
const endings = {alkane: 'ан', alkene: 'ен', diene: 'адиен', alkyne: 'ин'};
const orders = {alkane: 1, alkene: 2, diene: 2, alkyne: 3};
const substituents = {methyl: {name: 'метил', size: 1}, propyl: {name: 'пропил', size: 3}, ethyl: {name: 'этил', size: 2}};
const types = Object.keys(substituents);
const multipliers = ['', '', 'ди', 'три', 'тетра'];

// Positions are written in the numbering shown in the answer, starting at 1.
const examples = {
  alkane: [
    [5], [4, [], {methyl: [2]}], [6, [], {methyl: [3], ethyl: [3]}],
    [1], [2], [3], [4], [6], [7], [8], [3, [], {methyl: [2]}],
    [4, [], {methyl: [2, 2]}], [5, [], {methyl: [2, 3]}], [6, [], {ethyl: [3]}],
    [7, [], {propyl: [4]}], [6, [], {methyl: [2, 3, 4]}], [8, [], {methyl: [2], ethyl: [4]}],
    [5, [], {methyl: [3]}], [6, [], {methyl: [2, 4]}], [7, [], {methyl: [4], ethyl: [3]}],
  ],
  alkene: [
    [4, [2]], [4, [1], {methyl: [3]}], [2, [1]], [3, [1]], [4, [1]],
    [5, [2]], [8, [3]], [4, [2], {methyl: [2]}], [6, [2], {methyl: [4]}],
    [6, [2], {ethyl: [3]}], [8, [1], {propyl: [4]}],
    [5, [1]], [6, [1]], [6, [3]], [7, [2]], [7, [3]], [5, [1], {methyl: [2]}],
    [5, [2], {methyl: [4]}], [6, [2], {methyl: [3, 4]}], [7, [1], {ethyl: [3]}],
  ],
  diene: [
    [4, [1, 3]], [5, [1, 4]], [5, [1, 3]], [5, [2, 3]], [6, [2, 4]],
    [4, [1, 3], {methyl: [2]}], [5, [1, 4], {methyl: [3]}],
    [7, [1, 5], {methyl: [4]}], [7, [1, 5], {methyl: [4, 4]}],
    [6, [1, 4], {methyl: [3]}],
  ],
  alkyne: [
    [4, [2]], [4, [1]], [2, [1]], [3, [1]], [6, [2]], [8, [4]],
    [4, [1], {methyl: [3]}], [6, [2], {methyl: [4]}],
    [7, [2], {ethyl: [4]}], [8, [2], {propyl: [4]}],
    [5, [1]], [5, [2]], [6, [1]], [6, [3]], [7, [1]], [7, [3]],
    [5, [1], {methyl: [4]}], [6, [2], {methyl: [5]}], [6, [1], {methyl: [3, 4]}], [7, [1], {ethyl: [3]}],
  ],
  arene: [
    [6, [], {methyl: [1, 3]}], [6, [], {ethyl: [1]}], [6], [6, [], {methyl: [1]}],
    [6, [], {propyl: [1]}], [6, [], {methyl: [1, 2]}], [6, [], {methyl: [1, 4]}],
    [6, [], {methyl: [1, 3, 5]}], [6, [], {methyl: [1, 2, 4]}],
    [6, [], {methyl: [1], ethyl: [2]}], [6, [], {methyl: [1], propyl: [4]}],
    [6, [], {ethyl: [1, 3]}],
  ],
};

function renderName(task) {
  const omitBranchPosition = task.ring && task.branches.length === 1;
  const prefix = types.map(type => {
    const positions = task.branches.filter(branch => branch.type === type).map(branch => branch.position);
    if (!positions.length) return '';
    const locants = omitBranchPosition ? '' : `${positions.join(',')}-`;
    return `${locants}${multipliers[positions.length]}${substituents[type].name}`;
  }).filter(Boolean).join('-');
  return `${prefix}${task.parent}${task.printMultiplePositions ? `-${task.positions.join(',')}` : ''}`;
}

function makeTask(topic, [size, positions = [], groups = {}]) {
  const ring = topic === 'arene';
  const task = {
    topic, size, ring, positions, order: orders[topic],
    parent: ring ? 'бензол' : `${stems[size]}${endings[topic]}`,
    printMultiplePositions: positions.length > 0 && size > 3,
    branches: types.flatMap(type => (groups[type] ?? []).map(position => ({type, position}))),
  };
  task.id = [topic, size, positions.join(','), ...task.branches.map(({type, position}) => `${position}-${type}`)].join(':');
  task.name = renderName(task);
  return task;
}

export const TASKS = Object.entries(examples).flatMap(([topic, list]) => list.map(example => makeTask(topic, example)));

export function reference(task) {
  const state = Chem.blank(null);
  let ids;
  if (task.ring) {
    Chem.addGroup(state, 'benzene', 0, 0);
    ids = state.nodes.map((atom, index) => {
      const angle = -Math.PI * 2 / 3 + index * Math.PI / 3;
      atom.x = 72 * Math.cos(angle);
      atom.y = 72 * Math.sin(angle);
      return atom.id;
    });
  } else {
    ids = Array.from({length: task.size}, (_, index) => Chem.addAtom(state, 'C', index * 100, 0));
    for (let i = 1; i < ids.length; i++) {
      state.bonds.push({a: ids[i - 1], b: ids[i], order: task.positions.includes(i) ? task.order : 1});
    }
  }
  const atPosition = new Map();
  for (const branch of task.branches) {
    const root = Chem.atom(state, ids[branch.position - 1]);
    const placed = atPosition.get(root.id) ?? 0;
    atPosition.set(root.id, placed + 1);
    const angle = task.ring ? Math.atan2(root.y, root.x) :
      (branch.position + placed) % 2 ? Math.PI / 2 : -Math.PI / 2;
    let tail = root.id;
    for (let i = 1; i <= substituents[branch.type].size; i++) {
      const length = i * 86;
      const next = Chem.addAtom(state, 'C', root.x + length * Math.cos(angle), root.y + length * Math.sin(angle));
      state.bonds.push({a: tail, b: next, order: 1});
      tail = next;
    }
  }
  Chem.fillHydrogens(state);
  return {state, ids};
}

const asNumbers = list => list ? list.split(',').map(Number) : [];
const sorted = list => [...list].sort((a, b) => a - b);
const same = (left, right) => left.length === right.length && left.every((value, i) => value === right[i]);
const positionsOf = (branches, type) => sorted(branches.filter(branch => branch.type === type).map(branch => branch.position));
const allPositions = branches => sorted(branches.map(branch => branch.position));

function readName(input) {
  const text = input.normalize('NFKC').toLowerCase().replace(/[‐‑‒–—−]/g, '-').trim();
  if (/[^а-яё0-9\s,-]/.test(text)) return null;
  // Keep the boundary between two numbers even if the comma was typed as a space or dash.
  const compact = text.replace(/[\s,-]+/g, (separator, at) =>
    /\d/.test(text[at - 1] ?? '') && /\d/.test(text[at + separator.length] ?? '') ? ',' : '',
  );
  const parent = /(бензол|(?:мет|эт|проп|бут|пент|гекс|гепт|окт)(?:адиен|ан|ен|ин))(\d+(?:,\d+)*)?$/.exec(compact);
  if (!parent) return null;
  const prefix = compact.slice(0, parent.index);
  const pattern = /(\d+(?:,\d+)*)?(ди|три|тетра)?(метил|пропил|этил)/y;
  const groups = [];
  while (pattern.lastIndex < prefix.length) {
    const match = pattern.exec(prefix);
    if (!match) return null;
    groups.push({
      type: types.find(type => substituents[type].name === match[3]),
      positions: asNumbers(match[1]),
      count: match[2] ? multipliers.indexOf(match[2]) : 1,
    });
  }
  return {parent: parent[1], positions: asNumbers(parent[2]), groups};
}

export function checkName(input, task) {
  if (!input.trim()) return {ok: false, hints: ['Введи название вещества.']};
  const parsed = readName(input);
  if (!parsed) return {ok: false, hints: ['Проверь, как записаны название главной цепи или кольца и названия заместителей.']};
  const hints = [];
  if (parsed.parent !== task.parent) hints.push(task.ring ? 'Проверь название основы с бензольным кольцом.' :
    'Проверь длину главной цепи и суффикс, обозначающий кратные связи.');
  if (!same(sorted(parsed.positions), task.positions) && (task.printMultiplePositions || parsed.positions.length)) {
    hints.push('Проверь номера кратных связей в конце названия.');
  }
  for (const type of types) {
    const groups = parsed.groups.filter(group => group.type === type);
    const expected = positionsOf(task.branches, type);
    const count = groups.reduce((sum, group) => sum + group.count, 0);
    if (count !== expected.length) {
      hints.push('Проверь вид и число заместителей.');
      continue;
    }
    if (groups.length > 1) {
      hints.push('Одинаковые заместители запиши одной группой с приставкой ди-, три- или тетра-.');
      continue;
    }
    if (count) {
      const entered = groups[0].positions;
      const singleArene = task.ring && task.branches.length === 1 && !entered.length;
      if (!singleArene && !same(sorted(entered), expected)) hints.push(`Проверь положение заместителей «${substituents[type].name}».`);
    }
  }
  if (hints.length) return {ok: false, hints: [...new Set(hints)]};

  const notes = [];
  const typedOrder = parsed.groups.map(group => types.indexOf(group.type));
  if (!same(typedOrder, sorted(typedOrder))) notes.push('В принятой записи заместители перечисляют по русскому алфавиту: метил, пропил, этил.');
  const withoutSeparators = text => text.replace(/[\s,-]+/g, '');
  const orderedTyped = [...parsed.groups].sort((a, b) => types.indexOf(a.type) - types.indexOf(b.type));
  const enteredName = orderedTyped.map(group => `${group.positions.join(',')}${multipliers[group.count]}${substituents[group.type].name}`).join('') +
    parsed.parent + parsed.positions.join(',');
  const groupOrder = parsed.groups.map(group => `${group.positions.length ? `${group.positions.join(',')}-` : ''}${multipliers[group.count]}${substituents[group.type].name}`);
  const formatted = `${groupOrder.join('-')}${parsed.parent}${parsed.positions.length ? `-${parsed.positions.join(',')}` : ''}`;
  if (input.toLowerCase() !== formatted) notes.push('Название пишут слитно. Между соседними номерами ставят запятые, между цифрами и буквенной частью — дефисы.');
  if (withoutSeparators(enteredName) !== withoutSeparators(task.name)) {
    notes.push('Сверь порядок номеров и форму записи с образцом.');
  }
  return {ok: true, notes};
}

const compareLists = (a, b) => {
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) return a[i] - b[i];
  return a.length - b.length;
};

function describe(state) {
  if (!state.nodes.length || Chem.connectedIds(state, state.nodes[0].id).size !== state.nodes.length) return null;
  const rings = Chem.cycles(state);
  const ring = rings.length === 1 && state.bonds.length === state.nodes.length &&
    rings[0].every(id => Chem.atom(state, id).aromatic) ? rings[0] : null;
  if (!ring && state.bonds.length !== state.nodes.length - 1) return null;
  function branchType(bond, id, parent) {
    let current = Chem.neighbor(bond, id);
    let previous = id;
    for (let size = 1; size <= 3; size++) {
      if (bond.order !== 1 || parent.has(current)) break;
      const next = Chem.edges(state, current).filter(edge => Chem.neighbor(edge, current) !== previous);
      if (!next.length) return types.find(type => substituents[type].size === size);
      if (next.length !== 1) break;
      bond = next[0];
      previous = current;
      current = Chem.neighbor(bond, current);
    }
    return 'unknown';
  }

  function summarize(ids) {
    const parent = new Set(ids);
    const multiples = [];
    for (let index = 0; index < ids.length - 1; index++) {
      const bond = Chem.edges(state, ids[index]).find(edge => Chem.neighbor(edge, ids[index]) === ids[index + 1]);
      if (bond.order === 2 || bond.order === 3) multiples.push({order: bond.order, position: index + 1});
    }
    const branches = ids.flatMap((id, index) => Chem.edges(state, id)
      .filter(bond => !parent.has(Chem.neighbor(bond, id)))
      .map(bond => ({type: branchType(bond, id, parent), position: index + 1})));
    return {size: ids.length, multiples, branches};
  }

  let best;
  function consider(ids) {
    const candidate = summarize(ids);
    if (!best) { best = candidate; return; }
    const priority = best.multiples.length - candidate.multiples.length || best.size - candidate.size ||
      best.branches.length - candidate.branches.length ||
      compareLists(candidate.multiples.map(bond => bond.position), best.multiples.map(bond => bond.position)) ||
      compareLists(allPositions(candidate.branches), allPositions(best.branches));
    const alphabetical = types.map(type => compareLists(positionsOf(candidate.branches, type), positionsOf(best.branches, type)))
      .find(value => value !== 0) ?? 0;
    if ((priority || alphabetical) < 0) best = candidate;
  }

  if (ring) {
    for (const direction of [ring, [...ring].reverse()]) {
      for (let i = 0; i < direction.length; i++) consider([...direction.slice(i), ...direction.slice(0, i)]);
    }
  } else {
    function walk(path, previous) {
      const current = path.at(-1);
      const next = Chem.edges(state, current).map(bond => Chem.neighbor(bond, current)).filter(id => id !== previous);
      if (!next.length) consider(path);
      for (const id of next) walk([...path, id], current);
    }
    for (const atom of state.nodes.filter(atom => Chem.edges(state, atom.id).length <= 1)) walk([atom.id]);
  }
  return {...best, ring: Boolean(ring)};
}

export function checkStructure(state, task) {
  const expected = reference(task).state;
  const current = Chem.composition(state);
  const target = Chem.composition(expected);
  const ok = Chem.isomorphic(state, expected);
  const rows = ['C', 'H'].map(element => {
    const count = current[element] ?? 0;
    const matches = count === target[element];
    return [element === 'C' ? 'Число атомов углерода' : 'Число атомов водорода', matches,
      matches ? 'Верно.' : `Неверно. В твоей формуле ${element}: ${count}.`];
  });
  if (ok) return {ok, rows};

  if (state.nodes.some(atom => atom.e === 'C' && Chem.freeValence(state, atom.id) > 0)) {
    rows.push(['Валентность углерода', false, 'У некоторых атомов остались свободные валентности. Проверь связи и добавь водороды.']);
  }
  const carbonSkeleton = {...state, nodes: state.nodes.filter(atom => atom.e === 'C')};
  const structure = describe(carbonSkeleton);
  const actualOrders = sorted(state.bonds.filter(bond => bond.order === 2 || bond.order === 3).map(bond => bond.order));
  const expectedOrders = task.positions.map(() => task.order);
  if (task.ring) {
    const hasBenzene = Chem.cycles(state).some(ring => ring.every(id => Chem.atom(state, id).aromatic));
    rows.push(['Бензольное кольцо', hasBenzene, hasBenzene ? 'Есть.' : 'Добавь бензольное кольцо.']);
  }
  if (expectedOrders.length || actualOrders.length) {
    const correctType = same(actualOrders, expectedOrders);
    const correctPositions = structure && !structure.ring && same(structure.multiples.map(bond => bond.position), task.positions);
    const message = !correctType ? 'Проверь число и кратность связей.' : !correctPositions ?
      'Проверь положение кратных связей в главной цепи.' : 'Число, кратность и положение верны.';
    rows.push(['Кратные связи', Boolean(correctType && correctPositions), message]);
  }

  if (!structure || structure.ring !== task.ring) {
    const message = carbonSkeleton.nodes.length && Chem.connectedIds(carbonSkeleton, carbonSkeleton.nodes[0].id).size === carbonSkeleton.nodes.length ?
      'Проверь основную цепь или кольцо. Затем можно будет проверить заместители.' :
      'Собери одну связанную структуру, чтобы проверить заместители.';
    rows.push(['Заместители', false, message]);
    return {ok, rows};
  }
  const {branches} = structure;
  if (structure.size !== task.size) rows.push(['Главная цепь', false, 'Проверь число атомов в главной цепи.']);
  const correctCount = branches.length === task.branches.length;
  rows.push(['Число заместителей', correctCount, correctCount ? 'Верно.' : `Неверно. По твоему рисунку: ${branches.length}.`]);
  if (branches.length || task.branches.length) {
    const correctTypes = correctCount && types.every(type =>
      positionsOf(branches, type).length === positionsOf(task.branches, type).length,
    );
    const correctPositions = same(allPositions(branches), allPositions(task.branches));
    const arrangement = types.every(type => same(positionsOf(branches, type), positionsOf(task.branches, type)));
    rows.push(['Виды заместителей', correctTypes, correctTypes ? 'Верно.' : 'Проверь строение боковых цепей.']);
    rows.push(['Положение заместителей', correctPositions && (!correctTypes || arrangement),
      correctPositions && (!correctTypes || arrangement) ? 'Верно.' : 'Проверь, к каким атомам присоединены заместители.']);
  }
  return {ok, rows};
}
