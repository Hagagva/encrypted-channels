function parseAttributes(line) {
  const attributes = {}
  const expression = /([\w-]+)="([^"]*)"/g
  let match
  while ((match = expression.exec(line)) !== null) {
    attributes[match[1].toLowerCase()] = match[2]
  }
  return attributes
}

function safeStreamUrl(value, baseUrl) {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = baseUrl ? new URL(value, baseUrl) : new URL(value)
    return url.protocol === 'https:' ? url.href : null
  } catch {
    return null
  }
}

export function parseM3U(text, baseUrl = '') {
  if (typeof text !== 'string' || !text.trim().replace(/^\uFEFF/, '').startsWith('#EXTM3U')) {
    throw new Error('الملف لا يبدأ بترويسة M3U صحيحة.')
  }

  const channels = []
  let pending = null

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim()
    if (!line) continue

    if (line.startsWith('#EXTINF:')) {
      const comma = line.indexOf(',')
      const details = comma === -1 ? line : line.slice(0, comma)
      const attributes = parseAttributes(details)
      const title = comma === -1 ? '' : line.slice(comma + 1).trim()
      pending = {
        name: title || attributes['tvg-name'] || `قناة ${channels.length + 1}`,
        category: attributes['group-title'] || 'عام',
        logo: safeStreamUrl(attributes['tvg-logo'], baseUrl) || '',
      }
      continue
    }

    if (line.startsWith('#')) continue
    if (!pending) continue

    const url = safeStreamUrl(line, baseUrl)
    if (url) {
      channels.push({
        id: `${channels.length}-${url}`,
        ...pending,
        url,
      })
    }
    pending = null
  }

  return channels
}
