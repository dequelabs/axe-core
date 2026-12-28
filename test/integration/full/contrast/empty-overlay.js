describe('color-contrast empty overlay test', () => {
  let results;

  before(async () => {
    results = await axe.run('#fixture', {
      runOnly: { type: 'rule', values: ['color-contrast'] }
    });
  });

  function getTargets(type) {
    return results[type].flatMap(({ nodes }) =>
      nodes.map(({ target }) => target[0])
    );
  }

  it('should find violations below empty elements', () => {
    assert.sameMembers(getTargets('violations'), [
      '#touch-target-bad',
      '#ripple-bad'
    ]);
  });

  it('should find passes below empty elements', () => {
    assert.sameMembers(getTargets('passes'), [
      '#touch-target-good',
      '#ripple-good',
      '#card-text'
    ]);
  });

  it('should be incomplete below elements that are visible', () => {
    assert.sameMembers(getTargets('incomplete'), ['#ripple-visible']);
  });
});
