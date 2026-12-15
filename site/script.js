const installActions = document.querySelectorAll('[data-install-action]')
const installNotes = document.querySelectorAll('.install-note')
const configuredUrl = typeof window.PEG_CONFIG?.apkUrl === 'string' ? window.PEG_CONFIG.apkUrl.trim() : ''

const setInstallNote = (message) => {
  installNotes.forEach((note) => {
    note.textContent = message
  })
}

if (configuredUrl) {
  try {
    const url = new URL(configuredUrl, window.location.href)
    if (url.protocol === 'https:' || url.origin === window.location.origin) {
      installActions.forEach((action) => {
        if (action instanceof HTMLButtonElement) {
          action.disabled = false
          action.addEventListener('click', () => {
            const download = document.createElement('a')
            download.href = url.href
            download.download = ''
            download.hidden = true
            document.body.append(download)
            download.click()
            download.remove()
          })
        }
      })
      setInstallNote('Install directly on Seeker. This debug-signed test APK is not for store submission.')
    } else {
      setInstallNote('Add a secure HTTPS APK link in site/config.js.')
    }
  } catch {
    setInstallNote('Add a valid APK link in site/config.js.')
  }
}

const menuDialog = document.querySelector('[data-menu-dialog]')
const menuOpenButton = document.querySelector('[data-menu-open]')
const menuCloseButton = document.querySelector('[data-menu-close]')

if (
  menuDialog instanceof HTMLDialogElement &&
  menuOpenButton instanceof HTMLButtonElement &&
  menuCloseButton instanceof HTMLButtonElement
) {
  const closeMenu = () => {
    if (menuDialog.open) {
      menuDialog.close()
    }
  }

  menuOpenButton.addEventListener('click', () => {
    menuDialog.showModal()
    menuOpenButton.setAttribute('aria-expanded', 'true')
  })

  menuCloseButton.addEventListener('click', closeMenu)

  menuDialog.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', closeMenu)
  })

  menuDialog.addEventListener('click', (event) => {
    if (event.target === menuDialog) {
      closeMenu()
    }
  })

  menuDialog.addEventListener('close', () => {
    menuOpenButton.setAttribute('aria-expanded', 'false')
    menuOpenButton.focus()
  })
}

const revealElements = document.querySelectorAll('[data-reveal]')
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches

if (reduceMotion || !('IntersectionObserver' in window)) {
  revealElements.forEach((element) => element.classList.add('is-visible'))
} else {
  const revealObserver = new IntersectionObserver(
    (entries, observer) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible')
          observer.unobserve(entry.target)
        }
      })
    },
    { rootMargin: '0px 0px -32px 0px', threshold: 0.12 },
  )

  revealElements.forEach((element) => revealObserver.observe(element))
}
