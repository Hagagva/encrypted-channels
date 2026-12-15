import { useMemo, useState } from 'react'
import {
  Check, CheckCheck, Menu,
  Mic, MoreVertical, Phone, Plus, Search, Send, Settings, Smile,
  Video
} from 'lucide-react'
import './App.css'

const channels = [
  { id: 1, name: 'بوابة التقنية', handle: '@tech_gate', initials: 'بت', color: '#6b7cff', unread: 3, time: '09:42', online: true, description: 'أحدث أخبار التقنية والذكاء الاصطناعي' },
  { id: 2, name: 'سفراء المعرفة', handle: '@knowledge', initials: 'مع', color: '#c59657', unread: 0, time: '09:18', online: false, description: 'نقاشات معرفية ومختارات يومية' },
  { id: 3, name: 'رواد الأعمال', handle: '@founders', initials: 'رو', color: '#dc8a67', unread: 8, time: 'أمس', online: true, description: 'مجتمع رواد الأعمال والمشاريع' },
  { id: 4, name: 'تصميم رقمي', handle: '@digital_design', initials: 'تص', color: '#8f72b3', unread: 0, time: 'أمس', online: false, description: 'ملهمات وموارد التصميم' },
  { id: 5, name: 'تطوير الويب', handle: '@webdev', initials: 'و', color: '#4e9d93', unread: 0, time: 'الأحد', online: false, description: 'تطوير واجهات وتجارب الويب' },
]

const initialMessages = [
  { id: 1, type: 'incoming', text: 'مرحبًا بكم في بوابة التقنية! 🚀', time: '09:31', reactions: '٢' },
  { id: 2, type: 'incoming', text: 'اليوم نتحدث عن مستقبل الذكاء الاصطناعي وكيف ستتغير طريقة عملنا في السنوات القادمة.', time: '09:32' },
  { id: 3, type: 'incoming', text: 'إليك ملخص لأهم التطورات:\n• نماذج تعمل على أجهزتك\n• أدوات برمجة أكثر ذكاءً\n• خصوصية محسّنة للمستخدم', time: '09:33', reactions: '١٢' },
  { id: 4, type: 'outgoing', text: 'محتوى ممتاز، هل ستنشرون تحليلًا تفصيليًا؟', time: '09:40', read: true },
  { id: 5, type: 'incoming', text: 'نعم، سننشر التحليل التفصيلي غدًا بإذن الله.', time: '09:42' },
]

function Avatar({ channel, size = 'md' }) {
  return (
    <div className={`avatar avatar-${size}`} style={{ '--avatar': channel.color }}>
      {channel.initials}
      {channel.online && <span className="online-dot" />}
    </div>
  )
}

function App() {
  const [selectedId, setSelectedId] = useState(1)
  const [messages, setMessages] = useState(initialMessages)
  const [draft, setDraft] = useState('')
  const [query, setQuery] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const selected = channels.find((channel) => channel.id === selectedId)
  const filteredChannels = useMemo(
    () => channels.filter((channel) =>
      `${channel.name} ${channel.handle}`.toLowerCase().includes(query.toLowerCase())
    ),
    [query]
  )

  const sendMessage = () => {
    const text = draft.trim()
    if (!text) return
    setMessages((current) => [
      ...current,
      { id: Date.now(), type: 'outgoing', text, time: 'الآن', read: false },
    ])
    setDraft('')
  }

  return (
    <main className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <header className="sidebar-header">
          <button className="icon-button" onClick={() => setSidebarOpen(false)} aria-label="إغلاق القائمة">
            <Menu size={22} />
          </button>
          <h1>قنواتي</h1>
          <button className="icon-button" aria-label="الإعدادات">
            <Settings size={21} />
          </button>
        </header>

        <div className="search-box">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="بحث في القنوات"
            aria-label="بحث في القنوات"
          />
        </div>

        <div className="channel-list">
          {filteredChannels.map((channel) => (
            <button
              key={channel.id}
              className={`channel-row ${selectedId === channel.id ? 'active' : ''}`}
              onClick={() => {
                setSelectedId(channel.id)
                setSidebarOpen(false)
              }}
            >
              <Avatar channel={channel} />
              <div className="channel-copy">
                <div className="channel-title">
                  <strong>{channel.name}</strong>
                  <span>{channel.time}</span>
                </div>
                <div className="channel-preview">
                  <span>{channel.description}</span>
                  {channel.unread > 0 && <b>{channel.unread}</b>}
                </div>
              </div>
            </button>
          ))}
        </div>

        <button className="new-channel">
          <Plus size={20} />
          <span>إنشاء قناة جديدة</span>
        </button>
      </aside>

      {sidebarOpen && <button className="backdrop" onClick={() => setSidebarOpen(false)} aria-label="إغلاق" />}

      <section className="conversation">
        <header className="conversation-header">
          <button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="فتح القنوات">
            <Menu size={22} />
          </button>
          <Avatar channel={selected} size="sm" />
          <div className="conversation-title">
            <strong>{selected.name}</strong>
            <span>{selected.handle} · نشط الآن</span>
          </div>
          <div className="header-actions">
            <button className="icon-button" aria-label="مكالمات"><Phone size={20} /></button>
            <button className="icon-button desktop-action" aria-label="مكالمات فيديو"><Video size={20} /></button>
            <button className="icon-button" aria-label="المزيد"><MoreVertical size={20} /></button>
          </div>
        </header>

        <div className="messages">
          <div className="date-divider"><span>اليوم</span></div>
          {messages.map((message) => (
            <div key={message.id} className={`message-wrap ${message.type}`}>
              {message.type === 'incoming' && <Avatar channel={selected} size="xs" />}
              <div className="bubble">
                {message.text.split('\n').map((line, index) => (
                  <span key={index}>{line}{index < message.text.split('\n').length - 1 && <br />}</span>
                ))}
                {message.reactions && (
                  <button className="reaction" aria-label="تفاعلات الرسالة">
                    <span>👏</span> {message.reactions}
                  </button>
                )}
                <div className="meta">
                  <span>{message.time}</span>
                  {message.type === 'outgoing' && (
                    message.read ? <CheckCheck size={15} /> : <Check size={15} />
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="composer">
          <button className="icon-button" aria-label="المرفقات"><Plus size={22} /></button>
          <div className="input-wrap">
            <input
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') sendMessage()
              }}
              placeholder="اكتب رسالة..."
              aria-label="اكتب رسالة"
            />
            <button className="emoji-button" aria-label="الرموز التعبيرية"><Smile size={21} /></button>
          </div>
          {draft.trim() ? (
            <button className="send-button" onClick={sendMessage} aria-label="إرسال"><Send size={20} /></button>
          ) : (
            <button className="icon-button" aria-label="تسجيل صوتي"><Mic size={21} /></button>
          )}
        </div>
      </section>
    </main>
  )
}

export default App
