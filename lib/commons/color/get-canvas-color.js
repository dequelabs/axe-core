import cache from '../../core/base/cache';
import Color from './color';

/**
 * Returns the color the browser paints behind the page, which shows if neither the html
 * nor the body element has an opaque background. It's white by default, but with a dark
 * `color-scheme` each browser has its own dark color.
 *
 * @method getCanvasColor
 * @memberof axe.commons.color
 * @return {Color}
 */
export default function getCanvasColor() {
  return new Color(cache.get('canvasColor', readCanvasColor));
}

/**
 * The canvas color is the system color `Canvas`, resolved with the color scheme of the html
 * element. An animation that is never painted allows us to resolve it without changing the DOM,
 * so it doesn't trigger mutation observers and isn't blocked by a content security policy.
 * @private
 * @return {Color}
 */
function readCanvasColor() {
  const html = document.documentElement;
  let animation;

  try {
    // this property is not inherited, so the styles of the rest of the page aren't recalculated.
    // it's also unlikely to be set with !important, which would take precedence over the animation
    animation = html.animate(
      { floodColor: ['Canvas', 'Canvas'] },
      { duration: 1, fill: 'both' }
    );
    animation.pause();

    const canvasColor = window
      .getComputedStyle(html)
      .getPropertyValue('flood-color');
    if (canvasColor) {
      return new Color().parseString(canvasColor);
    }
  } catch {
    // animations are not supported, such as in jsdom
  } finally {
    animation?.cancel();
  }

  return new Color(255, 255, 255, 1);
}
