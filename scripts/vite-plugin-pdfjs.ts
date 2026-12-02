import { cp, mkdir, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import type { Plugin } from 'vite'

const require = createRequire(import.meta.url)
const ASSET_DIRS = ['cmaps', 'standard_fonts', 'wasm', 'iccs']
let globalCopied = false

/**
 * Copies pdfjs-dist runtime assets (cmaps, standard fonts, wasm decoders,
 * ICC profiles) into the extension build output instead of committing them.
 */
export default function pdfjsAssets(): Plugin {
  let outDir: string | null = null
  return {
    name: 'copy-pdfjs-assets',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir
    },
    async closeBundle() {
      if (globalCopied || !outDir) return
      globalCopied = true
      const pkgDir = dirname(require.resolve('pdfjs-dist/package.json'))
      const target = join(outDir as string, 'pdfjs')
      await rm(target, { recursive: true, force: true })
      await mkdir(target, { recursive: true })
      for (const dir of ASSET_DIRS) {
        await cp(join(pkgDir, dir), join(target, dir), { recursive: true })
      }
    },
  }
}
