/// <reference types="vite/client" />
import type { LucidApi } from '@shared/api'

declare global {
  interface Window {
    lucid: LucidApi
  }
}

export {}
