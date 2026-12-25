/** Writes a space file with one line for each room, wall and fixture, so that it is easy to read and edit. */
export function formatSpace(space: Record<string, unknown>): string {
  const line = (v: unknown) => JSON.stringify(v).replace(/,"/g, ', "').replace(/":/g, '": ').replace(/,(?=[-\d[{])/g, ', ');
  return '{\n' + Object.entries(space).map(([key, v]) =>
    `  ${JSON.stringify(key)}: ` + (Array.isArray(v) && v.some((x) => typeof x === 'object') ? `[\n${v.map((x) => '    ' + line(x)).join(',\n')}\n  ]` : line(v))).join(',\n') + '\n}\n';
}
