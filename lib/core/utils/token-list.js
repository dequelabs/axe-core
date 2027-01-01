/**
 * Converts an ASCII whitespace-delimited token list to an Array
 * @method tokenList
 * @memberof axe.utils
 * @param  {String} str
 * @return {Array}
 */
function tokenList(str) {
  return (str || '').match(/[^ \t\n\f\r]+/g) || [''];
}

export default tokenList;
