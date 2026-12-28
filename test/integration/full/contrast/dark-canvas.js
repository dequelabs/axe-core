describe('color-contrast dark canvas test', () => {
  let results;

  before(async () => {
    results = await axe.run('#fixture', {
      runOnly: { type: 'rule', values: ['color-contrast'] }
    });
  });

  it('should pass text with the default colors', () => {
    const targets = results.passes.flatMap(({ nodes }) =>
      nodes.map(({ target }) => target[0])
    );
    assert.sameMembers(targets, ['#text', '#link', '#transparent']);
  });

  it('should find text that is too dark', () => {
    assert.lengthOf(results.violations, 1);
    assert.lengthOf(results.violations[0].nodes, 1);
    assert.deepEqual(results.violations[0].nodes[0].target, ['#dark']);
  });
});
