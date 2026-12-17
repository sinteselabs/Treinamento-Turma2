import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'mesa10-tema'
const LEGACY_STORAGE_KEY = 'sintese-tema'
const THEME_EVENT = 'mesa10-theme-change'

function readCurrentTheme(): Theme {
  if (typeof document === 'undefined') return 'dark'
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function applyTheme(theme: Theme) {
  if (typeof document === 'undefined') return
  if (theme === 'light') {
    document.documentElement.dataset.theme = 'light'
  } else {
    delete document.documentElement.dataset.theme
  }
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', theme === 'light' ? '#f6f4ef' : '#11100f')
  try {
    localStorage.setItem(STORAGE_KEY, theme)
    localStorage.setItem(LEGACY_STORAGE_KEY, theme)
  } catch {
    // Ignore storage errors in restricted browsing modes.
  }
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: theme }))
}

export function BrandLogo() {
  return (
    <>
      <img src="/brand/mesa10-logo-dark.svg" alt="Mesa10" className="logo-dark" width={960} height={224} />
      <img src="/brand/mesa10-logo-light.svg" alt="Mesa10" className="logo-light" width={960} height={224} />
    </>
  )
}

export function useTheme(): Theme {
  const [theme, setTheme] = useState<Theme>(readCurrentTheme)

  useEffect(() => {
    const sync = () => setTheme(readCurrentTheme())
    window.addEventListener(THEME_EVENT, sync)
    return () => window.removeEventListener(THEME_EVENT, sync)
  }, [])

  return theme
}

export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const theme = useTheme()

  const isLight = theme === 'light'
  const label = isLight ? 'Ativar tema escuro' : 'Ativar tema claro'

  return (
    <button
      type="button"
      className={compact ? 'theme-toggle theme-toggle-compact' : 'theme-toggle'}
      aria-label={label}
      aria-pressed={isLight}
      title={label}
      onClick={() => applyTheme(isLight ? 'dark' : 'light')}
    >
      {isLight ? (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
        </svg>
      ) : (
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41" />
        </svg>
      )}
      {!compact && <span>{isLight ? 'Escuro' : 'Claro'}</span>}
    </button>
  )
}
