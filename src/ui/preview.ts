import { CATALOG, newItem } from '../furniture/catalog';
import { thumbnail } from '../scene/thumbnail';

const SIDES: Record<string, [number, number, number]> = {
  Front: [440, 400, 800], Left: [-800, 200, 300], Back: [300, 300, -800], Top: [1, 1200, 300],
};

/** Shows one object from four sides instead of a home, to check a new one: /?object=<type>. */
export function showObject(type: string, problems: string[]) {
  const sheet = document.createElement('div');
  sheet.id = 'object-preview';
  if (!Object.hasOwn(CATALOG, type)) {
    sheet.textContent = problems.join(' ') || `There is no object "${type}".`;
  } else {
    const item = newItem(type, 0, 0);
    document.title = item.name;
    sheet.append(...Object.entries(SIDES).map(([side, from]) => {
      const figure = document.createElement('figure');
      const image = Object.assign(new Image(), { src: thumbnail(item, from, 900), alt: `${item.name}, ${side}` });
      const caption = document.createElement('figcaption');
      caption.textContent = side;
      figure.append(image, caption);
      return figure;
    }));
  }
  document.body.replaceChildren(sheet);
}
