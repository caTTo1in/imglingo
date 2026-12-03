import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'ImgLingo — In-Place Image & SVG Translator',
    description:
      'Open-source in-place translator for web images, diagrams, infographics, and SVGs with layout-preserving rendering.',
    permissions: ['storage', 'contextMenus', 'activeTab', 'offscreen'],
    host_permissions: ['<all_urls>'],
    content_security_policy: {
      extension_pages: "script-src 'self' 'wasm-unsafe-eval'; object-src 'self';",
    },
  },
});
