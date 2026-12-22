import { defineConfig } from 'wxt'
import Components from 'unplugin-vue-components/vite'
import pdfjsAssets from './scripts/vite-plugin-pdfjs'

export default defineConfig({
  srcDir: 'src',
  entrypointsDir: 'entrypoints',
  publicDir: 'src/public',
  modules: ['@wxt-dev/module-vue'],
  manifest: {
    name: '__MSG_extName__',
    description: '__MSG_extDesc__',
    default_locale: 'en',
    icons: {
      16: 'assets/images/logo.png',
      48: 'assets/images/logo.png',
      128: 'assets/images/logo.png',
    },
    action: {
      default_icon: 'assets/images/logo.png',
    },
    permissions: ['storage', 'contextMenus', 'tabs', 'clipboardRead'],
    host_permissions: ['http://*/*', 'https://*/*'],
    commands: {
      _execute_action: {
        suggested_key: {
          windows: 'Alt+K',
          mac: 'Command+K',
          chromeos: 'Alt+K',
          linux: 'Alt+K',
        },
      },
      toggleTranslatePage: {
        description: '__MSG_toggleTranslatePage__',
        suggested_key: {
          default: 'Alt+A',
        },
      },
    },
    web_accessible_resources: [
      {
        resources: [
          'iframe.html',
          'assets/images/logo.png',
          'assets/images/finish.svg',
        ],
        matches: ['<all_urls>'],
      },
    ],
    content_security_policy: {
      extension_pages:
        "script-src 'self'; object-src 'self'; media-src * data: blob: filesystem:; connect-src *;",
    },
  },
  vite: () => ({
    plugins: [
      Components({
        dirs: ['src/components'],
        dts: 'components.d.ts',
      }),
      pdfjsAssets(),
    ],
    // Keep the compile-time store channel injection used by src/config.ts
    define: {
      'process.env.VUE_APP_STORE': JSON.stringify(process.env.VUE_APP_STORE || ''),
    },
    css: {
      preprocessorOptions: {
        scss: {
          additionalData: `@use "@/styles/vars.scss" as *;`,
        },
      },
    },
  }),
})