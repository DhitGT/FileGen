export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/workspace.css'],
  colorMode: { preference: 'dark', fallback: 'dark', storageKey: 'filegen-color-mode' },
  icon: {
    clientBundle: {
      scan: true,
      icons: ['lucide:binary', 'lucide:audio-lines', 'lucide:video', 'lucide:image', 'lucide:file-text', 'lucide:table-2'],
    },
    fallbackToApi: false,
  },
  fonts: { providers: { google: false, googleicons: false, bunny: false, fontshare: false } },
  vite: {
    optimizeDeps: {
      // Lazy imports inside workers are discovered too late to avoid a dev-server reload.
      include: [
        '@mediabunny/aac-encoder',
        '@mediabunny/mp3-encoder',
        '@noble/hashes/sha2.js',
        '@pbk20191/icodec',
        'benz-amr-recorder/src/amrnb.js',
        'docx',
        'fflate',
        'gifenc',
        'mediabunny',
        'pdf-lib',
        'utif',
      ],
    },
  },
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'FileGen — Generator File Dummy',
      meta: [{ name: 'description', content: 'Buat file dummy langsung di browser dengan ukuran, format, dan konten yang bisa diatur.' }],
    },
  },
})
