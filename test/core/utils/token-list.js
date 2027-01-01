describe('axe.utils.tokenList', () => {
  it('should split by space', () => {
    assert.deepEqual(axe.utils.tokenList('bananas monkeys 42'), [
      'bananas',
      'monkeys',
      '42'
    ]);
  });

  it('should trim first', () => {
    assert.deepEqual(axe.utils.tokenList(' \r   bananas monkeys 42	\n  '), [
      'bananas',
      'monkeys',
      '42'
    ]);
  });

  it('should collapse whitespace', () => {
    assert.deepEqual(axe.utils.tokenList(' \r   bananas \r \n	monkeys		42	\n  '), [
      'bananas',
      'monkeys',
      '42'
    ]);
  });

  it('should split on each ASCII whitespace character', () => {
    assert.deepEqual(axe.utils.tokenList('a\tb\nc\fd\re f'), [
      'a',
      'b',
      'c',
      'd',
      'e',
      'f'
    ]);
  });

  it('should preserve non-ASCII whitespace inside and at the ends of tokens', () => {
    assert.deepEqual(
      axe.utils.tokenList(' \u00a0a\u00a0b\u00a0\tc\u00a0\u00a0d '),
      ['\u00a0a\u00a0b\u00a0', 'c\u00a0\u00a0d']
    );
  });

  it('should return an empty token for whitespace-only input', () => {
    assert.deepEqual(axe.utils.tokenList(' \t\n\r\f '), ['']);
  });

  it('should return empty string array for null value', () => {
    assert.deepEqual(axe.utils.tokenList(null), ['']);
  });
});
