// Always start with the published snapshot, including for offline and no-script visitors.
const minStars = 100
const maxAge = 30 * 60 * 1000
const validCount = n => Number.isSafeInteger(n) && n >= 0

async function update(link) {
  const repo = link.pathname.split('/').slice(1, 3).join('/')
  const key = 'ken:stars:' + repo
  function show(count) {
    link.hidden = count < minStars
    const value = link.hidden ? '' : count.toLocaleString('en-US')
    link.querySelector('span').textContent = value
    if (link.hidden) link.removeAttribute('aria-label')
    else link.setAttribute('aria-label', value + ' GitHub stars')
  }
  try {
    const cached = JSON.parse(localStorage.getItem(key))
    if (validCount(cached?.count) && Number.isFinite(cached.time)) {
      show(cached.count)
      if (Date.now() - cached.time < maxAge) return
    }
  } catch { /* Storage can be disabled. */ }

  try {
    const res = await fetch('https://api.github.com/repos/' + repo, {credentials:'omit'})
    if (!res.ok) return
    const {stargazers_count: count} = await res.json()
    if (!validCount(count)) return
    show(count)
    localStorage.setItem(key, JSON.stringify({count, time: Date.now()}))
  } catch { /* Keep the last known count when GitHub or storage is unavailable. */ }
}

export function trackStars(section) {
  const refresh = () => section.querySelectorAll('.stars').forEach(update)
  if (!window.IntersectionObserver) return refresh()
  let timer
  const observer = new IntersectionObserver(([entry]) => {
    clearInterval(timer)
    if (entry.isIntersecting) {
      refresh()
      timer = setInterval(() => { if (!document.hidden) refresh() }, maxAge)
    }
  }, {rootMargin: '300px'})
  observer.observe(section)
}
