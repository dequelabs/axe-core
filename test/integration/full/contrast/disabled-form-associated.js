describe('color-contrast disabled form-associated custom element test', () => {
  function getColorContrastTargets(results) {
    const colorContrast = results.violations.find(
      ({ id }) => id === 'color-contrast'
    );
    if (!colorContrast) {
      return [];
    }
    return colorContrast.nodes.map(({ target }) => target);
  }

  it('skips disabled hosts and shadow content but still checks enabled and non-form-associated controls', done => {
    axe.run(
      '#fixture',
      { runOnly: { type: 'rule', values: ['color-contrast'] } },
      (err, results) => {
        assert.isNull(err);
        assert.deepEqual(getColorContrastTargets(results), [
          ['#enabled-host'],
          [['#enabled-host', '#shadow-text']],
          [['#enabled-shadow-host', '#shadow-text']],
          ['#non-form-associated-disabled']
        ]);

        done();
      }
    );
  });

  it('skips a label for a disabled form-associated custom element', done => {
    axe.run(
      '#label-fixture',
      { runOnly: { type: 'rule', values: ['color-contrast'] } },
      (err, results) => {
        assert.isNull(err);
        assert.deepEqual(getColorContrastTargets(results), [
          ['#enabled-implicit-label']
        ]);

        done();
      }
    );
  });
});
