export const splitName = (full: string): [string, string] => {
  const i = full.indexOf(' ')
  return i === -1 ? ['', full] : [full.slice(0, i), full.slice(i + 1)]
}

export const initialsOf = (full: string) => {
  const [a, b] = splitName(full)
  return ((a[0] ?? '') + (b[0] ?? '')).toUpperCase()
}
