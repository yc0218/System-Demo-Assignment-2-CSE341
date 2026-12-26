/** Turns { './assets/apple.svg': url } into a lookup by name that fails loudly on a typo. */
export function pictureLookup(files: Record<string, string>): (name: string) => string {
  const byName = new Map(Object.entries(files).map(([path, url]) => [path.split('/').pop()!.replace(/\.\w+$/, ''), url]));
  return (name) => {
    const url = byName.get(name);
    if (!url) throw new Error(`There is no picture called "${name}"`);
    return url;
  };
}
