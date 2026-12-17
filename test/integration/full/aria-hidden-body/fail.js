describe(`aria-hidden on body test ${window.location.pathname}`, () => {
  let results;
  before(done => {
    axe.testUtils.awaitNestedLoad(() => {
      axe.run(
        {
          runOnly: [
            'aria-hidden-body',
            'aria-hidden-focus',
            'landmark-one-main',
            'page-has-heading-one',
            'link-name'
          ]
        },
        (err, r) => {
          assert.isNull(err);
          results = r;
          done();
        }
      );
    });
  });

  describe('violations', () => {
    it('should find some', () => {
      const violations = results.violations.map(rule => [
        rule.id,
        rule.nodes.map(node => node.target)
      ]);
      assert.deepEqual(violations, [
        ['aria-hidden-body', [['body']]],
        ['aria-hidden-focus', [['#hidden-group']]]
      ]);
    });
  });

  it('still audits the main landmark, heading and visible link', () => {
    assert.sameMembers(
      results.passes.map(rule => rule.id),
      ['landmark-one-main', 'link-name', 'page-has-heading-one']
    );
  });
});
