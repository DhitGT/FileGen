export default defineNuxtConfig({
  modules: ['@nuxt/ui'],
  css: ['~/assets/css/main.css'],
  colorMode: { preference: 'light', fallback: 'light' },
  icon: {
    clientBundle: {
      scan: true,
      icons: ['lucide:binary', 'lucide:audio-lines', 'lucide:video', 'lucide:image', 'lucide:file-text', 'lucide:table-2'],
    },
    fallbackToApi: false,
  },
  fonts: { providers: { google: false, googleicons: false, bunny: false, fontshare: false } },
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'id' },
      title: 'FileGen Office — Generator File Dummy',
      meta: [{ name: 'description', content: 'Buat file dummy langsung di browser dengan ukuran, format, dan konten yang bisa diatur.' }],
    },
  },
})
