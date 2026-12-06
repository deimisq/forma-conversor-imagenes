import path from 'node:path'

export const maxLaunchPaths = 200

// Paths handed to Forma by "Open with" / the command line: absolute, existing, no flags.
// `args` must already exclude the executable (and the app path in dev).
export function launchPaths(args: readonly string[], exists: (file: string) => boolean): string[] {
  const found: string[] = []
  for (const arg of args) {
    if (found.length >= maxLaunchPaths) break
    if (typeof arg === 'string' && !arg.startsWith('-') && path.isAbsolute(arg) && exists(arg) && !found.includes(arg)) found.push(arg)
  }
  return found
}
