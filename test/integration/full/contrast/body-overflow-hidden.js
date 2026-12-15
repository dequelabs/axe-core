describe('color-contrast body overflow: hidden test', () => {
  describe('violations', () => {
    it('should find violations outside body bounding box when body has overflow: hidden', () => {
      return axe
        .run({ runOnly: { type: 'rule', values: ['color-contrast'] } })
        .then(results => {
          assert.lengthOf(results.violations, 1);
          assert.deepEqual(
            results.violations[0].nodes.map(node => node.target[0]),
            ['#fail1', '#fail2']
          );
        });
    });
  });
});
