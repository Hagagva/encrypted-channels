import { useEffect, useMemo, useRef, useState } from 'react'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import {
  AlertCircle, Check, ChevronDown, Film, ListVideo, LoaderCircle,
  MonitorPlay, Plus, Radio, Search, ShieldCheck, Trash2, Tv, Upload, X
} from 'lucide-react'
import { parseM3U } from './m3u.js'
import './App.css'

const STORAGE_KEY = 'qannati.playlists.v1'

function readSavedSources() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]')
    return Array.isArray(saved)
      ? saved.filter((source) => source && typeof source.id === 'string' && typeof source.url === 'string')
      : []
  } catch {
    return []
  }
}

function validateUrl(value) {
  let url
  try {
    url = new URL(value.trim())
  } catch {
    throw new Error('أدخل رابطًا صحيحًا يبدأ بـ https://.')
  }
  if (url.protocol !== 'https:') {
    throw new Error('لأمان الاتصال، يقبل التطبيق روابط HTTPS فقط.')
  }
  return url.href
}

function sourceTitle(url) {
  try {
    const parsed = new URL(url)
    const lastSegment = decodeURIComponent(parsed.pathname.split('/').filter(Boolean).at(-1) || '')
    return lastSegment.replace(/\.(m3u8?|txt)$/i, '') || parsed.hostname
  } catch {
    return 'قائمة قنوات'
  }
}

async function fetchPlaylistText(url) {
  if (Capacitor.isNativePlatform()) {
    const response = await CapacitorHttp.get({
      url,
      responseType: 'text',
      headers: { Accept: 'application/x-mpegURL, audio/x-mpegurl, text/plain, */*' },
    })
    if (response.status < 200 || response.status >= 300) {
      throw new Error(`تعذر تحميل القائمة (HTTP ${response.status}).`)
    }
    if (typeof response.data !== 'string') {
      throw new Error('استجابة القائمة ليست نص M3U صالحًا.')
    }
    return response.data
  }

  let response
  try {
    response = await fetch(url)
  } catch {
    throw new Error('تعذر جلب القائمة. قد يمنع الخادم الطلبات من المتصفح (CORS). جرّب التطبيق على Android أو استورد ملف M3U.')
  }
  if (!response.ok) throw new Error(`تعذر تحميل القائمة (HTTP ${response.status}).`)
  return response.text()
}

function App() {
  const [sources, setSources] = useState(readSavedSources)
  const [channels, setChannels] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [activeSourceId, setActiveSourceId] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [sourceType, setSourceType] = useState('playlist')
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('الكل')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [playerError, setPlayerError] = useState('')
  const [notice, setNotice] = useState('')
  const [showSources, setShowSources] = useState(false)
  const videoRef = useRef(null)
  const fileInputRef = useRef(null)

  const selectedChannel = channels.find((channel) => channel.id === selectedId) || null
  const categories = useMemo(
    () => ['الكل', ...new Set(channels.map((channel) => channel.category).filter(Boolean))],
    [channels]
  )
  const filteredChannels = useMemo(() => {
    const term = search.trim().toLocaleLowerCase()
    return channels.filter((channel) => {
      const matchesCategory = category === 'الكل' || channel.category === category
      const matchesSearch = !term || `${channel.name} ${channel.category}`.toLocaleLowerCase().includes(term)
      return matchesCategory && matchesSearch
    })
  }, [channels, category, search])

  function updateSources(nextSources) {
    setSources(nextSources)
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSources))
    } catch {
      setNotice('تعذر حفظ القوائم على هذا الجهاز. يمكنك استيرادها مجددًا عند فتح التطبيق.')
    }
  }

  useEffect(() => {
    const video = videoRef.current
    if (!video) return undefined

    if (!selectedChannel) {
      video.pause()
      video.removeAttribute('src')
      video.load()
      return undefined
    }

    const streamUrl = selectedChannel.url
    if (/\.m3u8?(?:$|[?#])/i.test(streamUrl)) {
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = streamUrl
        return () => {
          video.pause()
          video.removeAttribute('src')
          video.load()
        }
      }

      let hls
      let cancelled = false
      import('hls.js').then(({ default: HlsPlayer }) => {
        if (cancelled) return
        if (!HlsPlayer.isSupported()) {
          setPlayerError('هذا الجهاز لا يدعم صيغة البث المطلوبة.')
          return
        }
        hls = new HlsPlayer({ enableWorker: true })
        hls.loadSource(streamUrl)
        hls.attachMedia(video)
        hls.on(HlsPlayer.Events.ERROR, (_event, data) => {
          if (data.fatal) {
            setPlayerError('تعذر تشغيل البث. تحقق من الرابط والصلاحية، أو من دعم الخادم للبث عبر المتصفح.')
          }
        })
      }).catch(() => {
        if (!cancelled) setPlayerError('تعذر تحميل مشغّل HLS على هذا الجهاز.')
      })
      return () => {
        cancelled = true
        hls?.destroy()
        video.pause()
        video.removeAttribute('src')
        video.load()
      }
    }

    video.src = streamUrl
    return () => {
      video.pause()
      video.removeAttribute('src')
      video.load()
    }
  }, [selectedChannel])

  async function activateSource(source) {
    setLoading(true)
    setError('')
    setNotice('')
    setPlayerError('')
    try {
      if (source.type === 'direct') {
        const channel = {
          id: `${source.id}-channel`,
          name: source.name,
          category: 'بث مباشر',
          url: source.url,
          logo: '',
        }
        setChannels([channel])
        setSelectedId(channel.id)
      } else {
        const text = await fetchPlaylistText(source.url)
        const loadedChannels = parseM3U(text, source.url)
        if (!loadedChannels.length) throw new Error('لم أجد قنوات في القائمة. تأكد أن الرابط يشير إلى قائمة M3U صالحة.')
        setChannels(loadedChannels)
        setSelectedId(loadedChannels[0].id)
      }
      setActiveSourceId(source.id)
      setCategory('الكل')
      setSearch('')
      setShowSources(false)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'تعذر تحميل القائمة.')
    } finally {
      setLoading(false)
    }
  }

  async function addSource(event) {
    event.preventDefault()
    setLoading(true)
    setError('')
    setNotice('')
    setPlayerError('')
    try {
      const url = validateUrl(sourceUrl)
      const name = sourceTitle(url)
      const source = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name,
        url,
        type: sourceType,
      }

      if (source.type === 'direct') {
        const channel = { id: `${source.id}-channel`, name, category: 'بث مباشر', url, logo: '' }
        setChannels([channel])
        setSelectedId(channel.id)
      } else {
        const text = await fetchPlaylistText(url)
        const loadedChannels = parseM3U(text, url)
        if (!loadedChannels.length) throw new Error('لم أجد قنوات في القائمة. تأكد أن الرابط يشير إلى قائمة M3U صالحة.')
        setChannels(loadedChannels)
        setSelectedId(loadedChannels[0].id)
      }

      updateSources([source, ...sources.filter((item) => item.url !== url)])
      setActiveSourceId(source.id)
      setSourceUrl('')
      setCategory('الكل')
      setSearch('')
      setShowSources(false)
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'تعذرت إضافة الرابط.')
    } finally {
      setLoading(false)
    }
  }

  async function importFile(event) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return

    setLoading(true)
    setError('')
    setNotice('')
    setPlayerError('')
    try {
      const text = await file.text()
      const loadedChannels = parseM3U(text)
      if (!loadedChannels.length) throw new Error('الملف لا يحتوي على قنوات M3U صالحة.')
      setChannels(loadedChannels)
      setSelectedId(loadedChannels[0].id)
      setActiveSourceId('')
      setCategory('الكل')
      setSearch('')
      setShowSources(false)
      setNotice(`تم استيراد ${loadedChannels.length} قناة من ${file.name}.`)
    } catch (importError) {
      setError(importError instanceof Error ? importError.message : 'تعذر استيراد الملف.')
    } finally {
      setLoading(false)
    }
  }

  function removeSource(sourceId) {
    updateSources(sources.filter((source) => source.id !== sourceId))
    if (activeSourceId === sourceId) {
      setActiveSourceId('')
      setChannels([])
      setSelectedId('')
      setPlayerError('')
    }
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark"><Tv size={21} /></div>
          <div>
            <strong>قنواتي</strong>
            <span>مشغّل القنوات</span>
          </div>
        </div>
        <button className="saved-toggle" onClick={() => setShowSources((value) => !value)}>
          <ListVideo size={18} />
          <span>قوائمي</span>
          <b>{sources.length}</b>
          {showSources ? <X size={16} /> : <ChevronDown size={16} />}
        </button>
      </header>

      {showSources && (
        <section className="saved-panel" aria-label="القوائم المحفوظة">
          <div className="saved-panel-heading">
            <div>
              <strong>قوائمك المحفوظة</strong>
              <span>تُحفظ على هذا الجهاز فقط</span>
            </div>
            <button className="icon-button" onClick={() => setShowSources(false)} aria-label="إغلاق القوائم"><X size={18} /></button>
          </div>
          {sources.length === 0 ? (
            <p className="empty-sources">لم تضف أي قائمة بعد.</p>
          ) : (
            <div className="saved-list">
              {sources.map((source) => (
                <div className={`saved-row ${activeSourceId === source.id ? 'selected' : ''}`} key={source.id}>
                  <button className="saved-main" onClick={() => activateSource(source)}>
                    <span className="saved-icon">{source.type === 'direct' ? <Radio size={18} /> : <ListVideo size={18} />}</span>
                    <span className="saved-info">
                      <strong>{source.name}</strong>
                      <small>{source.type === 'direct' ? 'رابط بث مباشر' : 'قائمة M3U'}</small>
                    </span>
                  </button>
                  <button className="remove-button" onClick={() => removeSource(source.id)} aria-label={`حذف ${source.name}`}><Trash2 size={16} /></button>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="content">
        <div className="welcome">
          <span className="eyebrow"><ShieldCheck size={15} /> تشغيل آمن على جهازك</span>
          <h1>شاهد قنواتك المفضلة</h1>
          <p>أضف رابط قائمة M3U أو رابط بث مباشر تملك صلاحية مشاهدته.</p>
        </div>

        <form className="add-form" onSubmit={addSource}>
          <label className="source-type">
            <span>نوع الرابط</span>
            <select value={sourceType} onChange={(event) => setSourceType(event.target.value)}>
              <option value="playlist">قائمة قنوات M3U</option>
              <option value="direct">بث مباشر M3U8 أو MP4</option>
            </select>
          </label>
          <label className="url-field">
            <span>رابط القائمة أو البث</span>
            <input
              type="url"
              dir="ltr"
              value={sourceUrl}
              onChange={(event) => setSourceUrl(event.target.value)}
              placeholder="https://example.com/playlist.m3u"
              required
            />
          </label>
          <button className="add-button" type="submit" disabled={loading}>
            {loading ? <LoaderCircle className="spin" size={19} /> : <Plus size={19} />}
            <span>{loading ? 'جارٍ التحميل' : 'إضافة'}</span>
          </button>
          <button className="import-button" type="button" onClick={() => fileInputRef.current?.click()} disabled={loading}>
            <Upload size={18} />
            <span>استيراد ملف</span>
          </button>
          <input
            ref={fileInputRef}
            className="visually-hidden"
            type="file"
            accept=".m3u,.m3u8,.txt,audio/x-mpegurl,application/vnd.apple.mpegurl"
            onChange={importFile}
          />
        </form>

        <div className="legal-note">
          <ShieldCheck size={17} />
          <span>استخدم قوائم وروابط مرخّصة لك فقط. لا يفك التطبيق تشفير DRM أو يتجاوز حماية الاشتراكات.</span>
        </div>

        {(error || notice) && (
          <div className={`feedback ${error ? 'feedback-error' : 'feedback-notice'}`} role={error ? 'alert' : 'status'}>
            {error ? <AlertCircle size={18} /> : <Check size={18} />}
            <span>{error || notice}</span>
            {error && <button className="icon-button" onClick={() => setError('')} aria-label="إغلاق التنبيه"><X size={17} /></button>}
          </div>
        )}

        <section className="watch-layout">
          <div className="watch-main">
            <div className="player-card">
              <div className="player-screen">
                {selectedChannel ? (
                  <>
                    <video ref={videoRef} controls playsInline preload="none" aria-label={`مشغل ${selectedChannel.name}`} />
                    {playerError && <div className="player-message"><AlertCircle size={20} />{playerError}</div>}
                    {!playerError && (
                      <div className="playing-label">
                        <span className="live-dot" /> بث مباشر
                      </div>
                    )}
                  </>
                ) : (
                  <div className="player-empty">
                    <div className="empty-icon"><MonitorPlay size={34} /></div>
                    <strong>اختر قناة لبدء المشاهدة</strong>
                    <span>أضف قائمة M3U أو استورد ملفًا للبدء</span>
                  </div>
                )}
              </div>
              <div className="now-playing">
                <div className="channel-logo">
                  {selectedChannel?.logo
                    ? <img src={selectedChannel.logo} alt="" onError={(event) => { event.currentTarget.style.display = 'none' }} />
                    : <Film size={21} />}
                </div>
                <div className="now-playing-copy">
                  <strong>{selectedChannel?.name || 'لا توجد قناة محددة'}</strong>
                  <span>{selectedChannel?.category || 'ستظهر القناة هنا عند اختيارها'}</span>
                </div>
                {selectedChannel && <span className="watching"><Radio size={15} /> مباشر</span>}
              </div>
            </div>
          </div>

          <aside className="channel-panel">
            <div className="panel-title">
              <div>
                <h2>القنوات</h2>
                <span>{channels.length ? `${channels.length} قناة` : 'قائمة المشاهدة'}</span>
              </div>
              <button className="icon-button" onClick={() => fileInputRef.current?.click()} aria-label="استيراد قائمة"><Upload size={18} /></button>
            </div>
            {channels.length > 0 ? (
              <>
                <div className="channel-search">
                  <Search size={16} />
                  <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="ابحث عن قناة" aria-label="ابحث عن قناة" />
                </div>
                {categories.length > 2 && (
                  <div className="categories">
                    {categories.map((item) => (
                      <button key={item} className={category === item ? 'category active' : 'category'} onClick={() => setCategory(item)}>{item}</button>
                    ))}
                  </div>
                )}
                <div className="channel-items">
                  {filteredChannels.map((channel, index) => (
                    <button
                      key={channel.id}
                      className={`channel-item ${channel.id === selectedId ? 'active' : ''}`}
                      onClick={() => {
                        setSelectedId(channel.id)
                        setPlayerError('')
                      }}
                    >
                      <span className="channel-number">{String(index + 1).padStart(2, '0')}</span>
                      <span className="channel-item-logo">{channel.logo ? <img src={channel.logo} alt="" /> : <Tv size={18} />}</span>
                      <span className="channel-item-copy">
                        <strong>{channel.name}</strong>
                        <small>{channel.category || 'قناة'}</small>
                      </span>
                      <span className="play-indicator"><Radio size={16} /></span>
                    </button>
                  ))}
                  {filteredChannels.length === 0 && <p className="empty-sources">لا توجد قنوات تطابق البحث.</p>}
                </div>
              </>
            ) : (
              <div className="channel-empty">
                <ListVideo size={26} />
                <strong>قائمتك فارغة</strong>
                <span>أدخل رابط M3U أو اختر ملفًا من جهازك.</span>
              </div>
            )}
          </aside>
        </section>

        <footer className="privacy-footer">
          <ShieldCheck size={15} />
          <span>روابط القوائم المحفوظة تبقى محليًا على جهازك ولا تُرسل إلى خادم التطبيق.</span>
        </footer>
      </section>
    </main>
  )
}

export default App
