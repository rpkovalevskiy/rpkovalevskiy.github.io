import * as Chem from '../structures/chemistry.js?v=20261202-editor';

function svgElement(name, attributes = {}) {
  const element = document.createElementNS('http://www.w3.org/2000/svg', name);
  for (const [attribute, value] of Object.entries(attributes)) element.setAttribute(attribute, value);
  return element;
}

function viewBox(svg, nodes) {
  const width = Math.max(300, svg.clientWidth || 600);
  const height = svg.clientHeight || 300;
  const left = nodes.length ? Math.min(...nodes.map(node => node.x)) - 55 : 0;
  const right = nodes.length ? Math.max(...nodes.map(node => node.x)) + 55 : width;
  const top = nodes.length ? Math.min(...nodes.map(node => node.y)) - 48 : 0;
  const bottom = nodes.length ? Math.max(...nodes.map(node => node.y)) + 48 : height;
  const fittedWidth = Math.max(right - left, width * 0.75, Math.min(460, width));
  const fittedHeight = Math.max(bottom - top, height * 0.74, Math.min(190, height));
  svg.style.minWidth = `${Math.ceil(fittedWidth * 0.63)}px`;
  return [(left + right - fittedWidth) / 2, (top + bottom - fittedHeight) / 2, fittedWidth, fittedHeight];
}

export function draw(svg, state, {ids = []} = {}) {
  svg.setAttribute('viewBox', viewBox(svg, state.nodes).join(' '));
  const fragment = document.createDocumentFragment();
  for (const bond of state.bonds) {
    const a = Chem.atom(state, bond.a);
    const b = Chem.atom(state, bond.b);
    const length = Math.hypot(b.x - a.x, b.y - a.y);
    if (length < 1) continue;
    const dx = (b.x - a.x) / length;
    const dy = (b.y - a.y) / length;
    const gap = node => node.aromatic ? 1 : 12 + (node.h > 0 ? 10 : 0) * Math.abs(dx);
    const x1 = a.x + dx * gap(a), y1 = a.y + dy * gap(a);
    const x2 = b.x - dx * gap(b), y2 = b.y - dy * gap(b);
    for (const offset of bond.order === 3 ? [-6, 0, 6] : bond.order === 2 ? [-3.5, 3.5] : [0]) {
      fragment.append(svgElement('line', {class: 'bond-line', x1: x1 - dy * offset, y1: y1 + dx * offset, x2: x2 - dy * offset, y2: y2 + dx * offset}));
    }
  }

  for (const ring of Chem.cycles(state)) {
    const atoms = ring.map(id => Chem.atom(state, id));
    if (!atoms.every(atom => atom.aromatic)) continue;
    const cx = atoms.reduce((sum, atom) => sum + atom.x, 0) / atoms.length;
    const cy = atoms.reduce((sum, atom) => sum + atom.y, 0) / atoms.length;
    const r = Math.min(...atoms.map(atom => Math.hypot(atom.x - cx, atom.y - cy))) * 0.63;
    fragment.append(svgElement('circle', {class: 'aromatic-circle', cx, cy, r}));
  }

  for (const node of state.nodes) {
    const position = ids.indexOf(node.id) + 1;
    const group = svgElement('g', {transform: `translate(${node.x} ${node.y})`});
    if (!node.aromatic) {
      const text = svgElement('text', {class: 'atom-label', 'text-anchor': 'middle', y: 8});
      text.textContent = node.h ? 'CH' : 'C';
      if (node.h > 1) {
        const index = svgElement('tspan', {'font-size': 14, 'baseline-shift': 'sub'});
        index.textContent = node.h;
        text.append(index);
      }
      group.append(text);
    }
    if (position) {
      const number = svgElement('text', {class: 'atom-number', 'text-anchor': 'middle', x: node.aromatic ? 19 : -20, y: -19});
      number.textContent = position;
      group.append(number);
    }
    fragment.append(group);
  }
  svg.replaceChildren(fragment);
}
