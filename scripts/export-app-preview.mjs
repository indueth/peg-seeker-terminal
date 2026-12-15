import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const projectRoot = fileURLToPath(new URL('../', import.meta.url))
const outputDirectory = path.join(projectRoot, 'dist', 'app-preview')
const expoCli = path.join(projectRoot, 'node_modules', 'expo', 'bin', 'cli')

const exportResult = spawnSync(
  process.execPath,
  [expoCli, 'export', '--platform', 'web', '--output-dir', outputDirectory, '--max-workers', '4'],
  { cwd: projectRoot, stdio: 'inherit' },
)

if (exportResult.error) {
  throw exportResult.error
}
if (exportResult.status !== 0) {
  process.exit(exportResult.status ?? 1)
}

function findIoniconsFont(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      const nested = findIoniconsFont(entryPath)
      if (nested) {
        return nested
      }
    } else if (entry.name.startsWith('Ionicons') && entry.name.endsWith('.ttf')) {
      return entryPath
    }
  }
  return null
}

const fontPath = findIoniconsFont(path.join(outputDirectory, 'assets'))
if (!fontPath) {
  throw new Error('Expo export did not include the Ionicons font required by the app preview.')
}

const previewAssets = path.join(outputDirectory, 'assets')
mkdirSync(previewAssets, { recursive: true })
copyFileSync(fontPath, path.join(previewAssets, 'peg-ionicons.ttf'))

let rewrittenBundles = 0
const bundleDirectory = path.join(outputDirectory, '_expo', 'static', 'js')
function rewriteBundles(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const entryPath = path.join(directory, entry.name)
    if (entry.isDirectory()) {
      rewriteBundles(entryPath)
    } else if (entry.name.endsWith('.js')) {
      const bundle = readFileSync(entryPath, 'utf8')
      const rewritten = bundle.replace(
        /\/assets\/node_modules\/@expo\/vector-icons\/build\/vendor\/react-native-vector-icons\/Fonts\/Ionicons[^"'\s]*\.ttf/g,
        '/assets/peg-ionicons.ttf',
      )
      if (rewritten !== bundle) {
        writeFileSync(entryPath, rewritten)
        rewrittenBundles += 1
      }
    }
  }
}

rewriteBundles(bundleDirectory)
if (rewrittenBundles === 0) {
  throw new Error('Expo export did not include the expected Ionicons font reference.')
}

writeFileSync(
  path.join(outputDirectory, 'vercel.json'),
  `${JSON.stringify({ rewrites: [{ source: '/(.*)', destination: '/' }] }, null, 2)}\n`,
)

console.log(`Prepared app preview in ${path.relative(projectRoot, outputDirectory)}.`)
