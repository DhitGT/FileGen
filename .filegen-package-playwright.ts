import { defineConfig } from '@playwright/test'
import base from './playwright.config'

export default defineConfig({
  ...base,
  webServer: undefined,
  use: { ...base.use, baseURL: 'http://localhost:3033' },
})
