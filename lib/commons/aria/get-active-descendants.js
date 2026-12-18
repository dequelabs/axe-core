import allowedAttr from './allowed-attr';
import getRole from './get-role';
import hasAriaValue from './has-aria-value';
import getResolvedRefs from '../dom/get-resolved-refs';
import queryDom from '../dom/query-dom';
import cache from '../../core/base/cache';

/**
 * Find every active descendant in the document, paired with the element that
 * references it through `aria-activedescendant`. Only owners that are focusable
 * and have a role that allows `aria-activedescendant` are included, so roles
 * that don't support the attribute are ignored. The owner itself can be the
 * active descendant's container. The result is cached for the current run.
 * @method getActiveDescendants
 * @memberof axe.commons.aria
 * @instance
 * @return {Array<{ owner: VirtualNode, activeDescendant: VirtualNode }>}
 */
export default function getActiveDescendants() {
  return cache.get('activeDescendants', () => {
    const vRoot = axe._tree?.[0];
    if (!vRoot) {
      return [];
    }

    const activeDescendants = [];
    // the reference can be set through the attribute, the reflected property,
    // or ElementInternals, none of which a `[aria-activedescendant]` selector
    // reliably matches, so test each element with hasAriaValue instead
    const vOwners = queryDom(vRoot, '*', vNode =>
      hasAriaValue(vNode, 'aria-activedescendant')
    );
    for (const vOwner of vOwners) {
      if (
        !vOwner.isFocusable ||
        !allowedAttr(getRole(vOwner)).includes('aria-activedescendant')
      ) {
        continue;
      }

      const [vActiveDescendant] = getResolvedRefs(
        vOwner,
        'aria-activedescendant'
      );
      if (!vActiveDescendant || vActiveDescendant === vOwner) {
        continue;
      }

      activeDescendants.push({
        owner: vOwner,
        activeDescendant: vActiveDescendant
      });
    }

    return activeDescendants;
  });
}
