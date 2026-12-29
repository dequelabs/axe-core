describe('document with a form named host', () => {
  it('returns results when the form is outside the main landmark', async () => {
    const results = await axe.run();

    assert.lengthOf(results.violations, 0);
    assert.lengthOf(results.incomplete, 0);
    const landmark = results.passes.find(
      rule => rule.id === 'landmark-main-is-top-level'
    );
    assert.exists(landmark);
    assert.lengthOf(landmark.nodes, 1);
  });

  it('returns contrast and landmark results across shadow roots', async () => {
    const main = document.querySelector('main');
    main.appendChild(document.querySelector('form'));
    main.insertAdjacentHTML(
      'beforeend',
      '<p id="light" style="color:#aaa;background:#fff">Low contrast</p><my-element id="host-element"></my-element>'
    );
    if (axe.testUtils.shadowSupport.v1) {
      const shadow = document
        .getElementById('host-element')
        .attachShadow({ mode: 'open' });
      shadow.innerHTML =
        '<p id="shadow" style="color:#aaa;background:#fff">Shadow text</p>';
    }

    const results = await axe.run();

    assert.lengthOf(results.violations, 1);
    assert.equal(results.violations[0].id, 'color-contrast');
    const targets = results.violations[0].nodes.map(node => node.target);
    const expected = [['#light']];
    if (axe.testUtils.shadowSupport.v1) {
      expected.push([['#host-element', '#shadow']]);
    }
    assert.sameDeepMembers(targets, expected);
    assert.lengthOf(results.incomplete, 0);
    const landmark = results.passes.find(
      rule => rule.id === 'landmark-main-is-top-level'
    );
    assert.exists(landmark);
    assert.lengthOf(landmark.nodes, 1);
  });
});
