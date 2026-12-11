import { useEffect } from 'react'

const SITE = 'АвтоДеталь'

// Заголовок вкладки браузера: «Корзина — АвтоДеталь»
export function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} — ${SITE}` : SITE
  }, [title])
}
