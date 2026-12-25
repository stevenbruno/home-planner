// Lists the built-in objects for the skills. Run it after adding one: npm run catalog
import { writeFile } from 'node:fs/promises';
import { catalogText } from './catalog-text';

await writeFile(new URL('../skills/create-home/catalog.md', import.meta.url), catalogText());
