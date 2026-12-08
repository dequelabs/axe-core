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
const embeddedElements = getElementsByContentType('embedded');

export default function appendText(text, textToAppend, vNode) {
  const nodeName = vNode.props.nodeName;

  if (
    ['br', 'hr'].includes(nodeName) ||
    (textToAppend &&
      (isBlockLike(vNode) ||
        (!phrasingElements.includes(nodeName) && !isInline(vNode))))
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

function isInline(vNode) {
  if (
    !vNode.actualNode ||
    vNode.props.nodeType !== 1 ||
    embeddedElements.includes(vNode.props.nodeName)
  ) {
    return false;
  }

  return vNode.getComputedStylePropertyValue('display') === 'inline';
}
