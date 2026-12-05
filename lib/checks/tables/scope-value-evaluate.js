function scopeValueEvaluate(node, options, virtualNode) {
  const value = virtualNode.attr('scope');

  if (options.values.includes(value)) {
    return true;
  }

  // HTML treats scope keywords as case-insensitive, but Firefox and Safari
  // ignore a scope that is not lowercase
  if (options.values.includes(value.toLowerCase())) {
    this.data({ messageKey: 'notLowercase' });
  }

  return false;
}

export default scopeValueEvaluate;
