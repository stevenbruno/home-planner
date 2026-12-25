import { CATALOG, isToxic, newItem, OFFERED } from '../src/furniture/catalog';
import { categoryOf, CATEGORIES } from '../src/furniture/objects';

/** The built-in objects as a page that an agent can read. */
export function catalogText(): string {
  const rows = Object.keys(CATEGORIES).map((category) => {
    const types = OFFERED.filter((t) => categoryOf(t) === category && !isToxic(newItem(t, 0, 0)));
    return `## ${category}\n\n| Type | Name | Width × depth × height | Color | |\n|---|---|---|---|---|\n${types.map((t) => {
      const { name, w, d, h, color, role, z } = CATALOG[t];
      const notes = [role && `role ${role}`, z !== undefined && `hangs at ${z}`].filter(Boolean).join(', ');
      return `| \`${t}\` | ${name} | ${w} × ${d} × ${h} | \`${color}\` | ${notes} |`;
    }).join('\n')}\n`;
  });
  return `# Built-in objects\n\nWritten by \`npm run catalog\`. Sizes are in inches and can be changed for each piece in a layout, as can the color.\n\n${rows.join('\n')}`;
}
