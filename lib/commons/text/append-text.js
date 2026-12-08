import getElementsByContentType from '../standards/get-elements-by-content-type';

const blockLike = [
  'block',
  'list-item',
  'table',
  'flex',
  'grid',
  'inline-block'
];

const phrasingElements = getElementsByContentType('phrasing').concat(['#text']);

export default function appendText(text, textToAppend, vNode) {
  const nodeName = vNode.props.nodeName;

  if (
    ['br', 'hr'].includes(nodeName) ||
    (textToAppend &&
      (!phrasingElements.includes(nodeName) || isBlockLike(vNode)))
  ) {
    if (textToAppend[0] !== ' ') {
      textToAppend += ' ';
    }
    if (text && text[text.length - 1] !== ' ') {
      textToAppend = ' ' + textToAppend;
    }
  }

  return text + textToAppend;
}

function isBlockLike(vNode) {
  if (!vNode.actualNode || vNode.props.nodeType !== 1) {
    return false;
  }

  const display = vNode.getComputedStylePropertyValue('display');
  return blockLike.includes(display) || display.substr(0, 6) === 'table-';
}
