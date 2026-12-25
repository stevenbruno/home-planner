import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import path from 'node:path';

// Remembered outside the plugin, whose own folder is replaced by every update.
export const settingsDirectory = process.env.HOME_PLANNER_SETTINGS ?? path.join(homedir(), '.home-planner');
const file = path.join(settingsDirectory, 'settings.json');

/** The folder that holds the person's homes, if they have chosen one. */
export async function chosenFolder(): Promise<string | null> {
  if (process.env.HOME_PLANNER_FOLDER) return path.resolve(process.env.HOME_PLANNER_FOLDER);
  try {
    const { folder } = JSON.parse(await readFile(file, 'utf8')) as { folder?: unknown };
    return typeof folder === 'string' ? folder : null;
  } catch {
    return null;
  }
}

export async function chooseFolder(folder: string) {
  await mkdir(settingsDirectory, { recursive: true });
  await writeFile(file, JSON.stringify({ folder }, null, 2) + '\n');
}
