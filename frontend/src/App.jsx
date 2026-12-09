import { useMemo, useState } from 'react';
import './styles.css';

const threads = [
  { id: 'landing', title: 'Landing page feedback', preview: 'The orange accent is working…', time: 'Now', group: 'Today', tone: 'orange' },
  { id: 'research', title: 'Research sprint notes', preview: 'Turn this into three clear…', time: '10:42', group: 'Today', tone: 'violet' },
  { id: 'launch', title: 'Launch announcement', preview: 'A sharper version could say…', time: 'Yesterday', group: 'Yesterday', tone: 'blue' },
  { id: 'reading', title: 'Reading list · Q4', preview: 'Save the useful references…', time: 'Mon', group: 'Yesterday', tone: 'green' },
  { id: 'focus', title: 'Focus mode ideas', preview: 'Less noise, more momentum.', time: 'Oct 14', group: 'Earlier', tone: 'yellow' },
];

const initialMessages = [
  { id: 1, role: 'assistant', time: '10:48 AM', content: 'Hey Tung, I pulled together a tighter direction for the landing page. The core idea is simple: make the first screen feel calm, focused, and unmistakably yours.' },
  { id: 2, role: 'user', time: '10:49 AM', content: 'Nice. Can you make it feel a little warmer without losing the minimal look?' },
  { id: 3, role: 'assistant', time: '10:49 AM', content: 'Absolutely. I would keep the canvas almost white, then use one vivid orange as the signal for action. Warmth comes from the copy, soft shadows, and a little more breathing room — not extra decoration.', card: { label: 'Direction note', title: 'Calm canvas, clear signal', body: 'Use contrast as the personality: an ink-black frame, a paper-white workspace, and orange only where the eye should land.' } },
];

const responses = [
  'That is a good direction. I would keep the next step small and make the orange action feel earned.',
  'I can shape that into a sharper first pass. The contrast will keep it minimal while the copy adds the warmth.',
  'Got it. I will hold onto the quiet structure and use a single bright signal for moments that matter.',
];

const promptSuggestions = ['Make it more concise', 'Give me three options', 'Turn this into a checklist'];

function Icon({ name, size = 18, stroke = 1.8 }) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>, search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    chat: <><path d="M20 11.3a7.7 7.7 0 0 1-8 7.7 8.7 8.7 0 0 1-3.4-.7L4 20l1.7-4.1A7.5 7.5 0 0 1 4 10.8 7.7 7.7 0 0 1 12 3a7.7 7.7 0 0 1 8 8.3Z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" strokeLinecap="round" /></>,
    grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>, bookmark: <path d="M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V21l-6-3.6L6 21V4.5Z" />,
    settings: <><circle cx="12" cy="12" r="3.2" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1-1.7 1.7-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6v.2h-2.4v-.2a1.7 1.7 0 0 0-1-1.6 1.7 1.7 0 0 0-1.9.3l-.1.1L8 17l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H6.6v-2.4h.2a1.7 1.7 0 0 0 1.6-1 1.7 1.7 0 0 0-.3-1.9L8 8.6l1.7-1.7.1.1a1.7 1.7 0 0 0 1.9.3 1.7 1.7 0 0 0 1-1.6v-.2h2.4v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1 1.7 1.7-.1.1a1.7 1.7 0 0 0-.3 1.9 1.7 1.7 0 0 0 1.6 1h.2V14h-.2a1.7 1.7 0 0 0-1.6 1Z" /></>,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.5 9.4a2.7 2.7 0 1 1 4.7 1.8c-.9.9-2.2 1.3-2.2 2.8" /><path d="M12 17h.01" strokeLinecap="round" /></>, more: <><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" /></>,
    chevron: <path d="m9 6 6 6-6 6" />, paperclip: <path d="m20.5 11.2-7.9 7.9a5 5 0 0 1-7.1-7.1l8.2-8.2a3.5 3.5 0 0 1 5 5l-8.3 8.3a2 2 0 1 1-2.8-2.8l7.4-7.4" />,
    send: <><path d="m21 3-7.2 18-3.4-7.4L3 10.2 21 3Z" /><path d="M10.4 13.6 21 3" /></>, mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>,
    copy: <><rect x="8" y="8" width="10" height="11" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" /></>, thumbs: <><path d="M7 10v10H4.5A1.5 1.5 0 0 1 3 18.5v-7A1.5 1.5 0 0 1 4.5 10H7ZM7 20h8.5a2 2 0 0 0 1.9-1.4l2.2-6.7A2 2 0 0 0 17.7 9H15l.5-3.3A2.3 2.3 0 0 0 13.2 3L7 10v10Z" /></>,
    refresh: <><path d="M20 11a8 8 0 0 0-14.8-4L3 10" /><path d="M3 5v5h5M4 13a8 8 0 0 0 14.8 4L21 14" /><path d="M21 19v-5h-5" /></>, spark: <><path d="m12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3ZM19 16l.6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6L19 16Z" /></>,
    command: <><path d="M18 9a3 3 0 1 0-3-3v12a3 3 0 1 0 3-3H6a3 3 0 1 0 3 3V6a3 3 0 1 0-3 3h12Z" /></>, menu: <><path d="M4 7h16M4 12h16M4 17h16" /></>, close: <><path d="m6 6 12 12M18 6 6 18" /></>, arrowUp: <><path d="M12 19V5M6 11l6-6 6 6" /></>, check: <path d="m5 12 4 4L19 6" />, lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>, share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}

function BrandMark() { return <div className="brand-mark" aria-hidden="true"><span /><span /><span /></div>; }
function Avatar({ role, small = false }) { return role === 'assistant' ? <div className={`avatar avatar-ai ${small ? 'avatar-small' : ''}`}><BrandMark /></div> : <div className={`avatar avatar-user ${small ? 'avatar-small' : ''}`}>TD</div>; }

function Sidebar({ activeId, onSelect, query, setQuery, onNewChat, isOpen, onClose }) {
  const grouped = useMemo(() => {
    const filtered = threads.filter((thread) => `${thread.title} ${thread.preview}`.toLowerCase().includes(query.toLowerCase()));
    return ['Today', 'Yesterday', 'Earlier'].map((group) => ({ group, items: filtered.filter((thread) => thread.group === group) })).filter(({ items }) => items.length);
  }, [query]);
  return <>
    {isOpen && <button className="mobile-scrim" onClick={onClose} aria-label="Close navigation" />}
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><div className="brand-lockup"><BrandMark /><span className="brand-word">arc<span>.</span></span></div><button className="icon-button mobile-close" onClick={onClose} aria-label="Close navigation"><Icon name="close" /></button></div>
      <button className="new-chat-button" onClick={onNewChat}><span className="new-chat-icon"><Icon name="plus" size={17} /></span><span>New conversation</span><kbd>⌘ K</kbd></button>
      <label className="search-box"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search chats" aria-label="Search chats" /><kbd>⌘ /</kbd></label>
      <nav className="primary-nav" aria-label="Main navigation"><button className="nav-item active"><Icon name="chat" /><span>Conversations</span><span className="nav-count">12</span></button><button className="nav-item"><Icon name="grid" /><span>Explore prompts</span></button><button className="nav-item"><Icon name="bookmark" /><span>Saved</span></button></nav>
      <div className="conversation-list"><div className="list-label"><span>Your chats</span><button className="quiet-button" aria-label="More chat options"><Icon name="more" size={17} /></button></div>{grouped.length ? grouped.map(({ group, items }) => <div className="thread-group" key={group}><div className="thread-date">{group}</div>{items.map((thread) => <button key={thread.id} className={`thread-item ${activeId === thread.id ? 'selected' : ''}`} onClick={() => { onSelect(thread.id); onClose(); }}><span className={`thread-dot ${thread.tone}`} /><span className="thread-copy"><strong>{thread.title}</strong><small>{thread.preview}</small></span><span className="thread-time">{thread.time}</span></button>)}</div>) : <div className="empty-search">No conversations found.</div>}</div>
      <div className="sidebar-bottom"><div className="workspace-card"><div className="workspace-icon"><Icon name="spark" size={15} /></div><div><strong>Personal workspace</strong><small>Free plan · 8.4k tokens left</small></div><Icon name="chevron" size={15} /></div><button className="profile-row"><div className="avatar avatar-user avatar-small">TD</div><div className="profile-copy"><strong>Tung Thanh</strong><small>View profile</small></div><Icon name="more" size={17} /></button></div>
    </aside>
  </>;
}

function MessageActions() { return <div className="message-actions"><button aria-label="Copy response"><Icon name="copy" size={15} /></button><button aria-label="Good response"><Icon name="thumbs" size={15} /></button><button aria-label="Retry response"><Icon name="refresh" size={15} /></button></div>; }
function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  return <article className={`message-row ${isUser ? 'message-user' : 'message-assistant'}`}><Avatar role={message.role} /><div className="message-content"><div className="message-meta"><strong>{isUser ? 'You' : 'arc'}</strong><span>{message.time}</span>{!isUser && <span className="verified"><Icon name="check" size={12} /> AI</span>}</div><div className="message-text">{message.content}</div>{message.card && <div className="insight-card"><div className="insight-card-top"><span><Icon name="spark" size={14} /> {message.card.label}</span><button aria-label="More card options"><Icon name="more" size={16} /></button></div><h3>{message.card.title}</h3><p>{message.card.body}</p><div className="insight-footer"><span>Suggested direction</span><button>Use this <Icon name="arrowUp" size={13} /></button></div></div>}{!isUser && <MessageActions />}</div></article>;
}
function TypingIndicator() { return <article className="message-row message-assistant typing-row"><Avatar role="assistant" /><div className="message-content"><div className="message-meta"><strong>arc</strong><span className="thinking-label"><span className="typing-dots"><i /><i /><i /></span> Thinking</span></div><div className="typing-line" /></div></article>; }
function EmptyState({ onSuggestion }) { return <div className="empty-state"><div className="empty-orb"><BrandMark /></div><p className="eyebrow">A fresh start</p><h1>What would you like<br /><em>to explore?</em></h1><p className="empty-description">Ask anything, shape an idea, or bring a half-finished thought. We can start from wherever you are.</p><div className="suggestion-grid">{promptSuggestions.map((suggestion) => <button key={suggestion} onClick={() => onSuggestion(suggestion)}><span>{suggestion}</span><Icon name="arrowUp" size={15} /></button>)}</div></div>; }

function App() {
  const [activeId, setActiveId] = useState('landing'); const [query, setQuery] = useState(''); const [draft, setDraft] = useState(''); const [mobileOpen, setMobileOpen] = useState(false); const [thinking, setThinking] = useState(false); const [messagesByThread, setMessagesByThread] = useState({ landing: initialMessages });
  const currentMessages = messagesByThread[activeId] || []; const activeThread = threads.find((thread) => thread.id === activeId);
  const submitMessage = (value = draft) => { const content = value.trim(); if (!content || thinking) return; const userMessage = { id: Date.now(), role: 'user', time: 'Just now', content }; setMessagesByThread((current) => ({ ...current, [activeId]: [...(current[activeId] || []), userMessage] })); setDraft(''); setThinking(true); window.setTimeout(() => { const response = { id: Date.now() + 1, role: 'assistant', time: 'Just now', content: responses[Math.floor(Math.random() * responses.length)] }; setMessagesByThread((current) => ({ ...current, [activeId]: [...(current[activeId] || []), response] })); setThinking(false); }, 1100); };
  const startNewChat = () => { const newId = `draft-${Date.now()}`; setMessagesByThread((current) => ({ ...current, [newId]: [] })); setActiveId(newId); setDraft(''); setMobileOpen(false); };
  const selectThread = (id) => { setActiveId(id); setDraft(''); setThinking(false); };
  const useSuggestion = (suggestion) => { setDraft(suggestion); window.setTimeout(() => document.querySelector('.composer-input')?.focus(), 0); };
  const title = activeThread?.title || 'New conversation';
  return <div className="app-shell"><Sidebar activeId={activeId} onSelect={selectThread} query={query} setQuery={setQuery} onNewChat={startNewChat} isOpen={mobileOpen} onClose={() => setMobileOpen(false)} /><main className="workspace"><header className="topbar"><button className="icon-button menu-trigger" onClick={() => setMobileOpen(true)} aria-label="Open navigation"><Icon name="menu" /></button><div className="topbar-context"><span className="context-kicker">Conversation</span><div className="context-title"><span className="status-pip" />{title}<Icon name="chevron" size={14} /></div></div><div className="topbar-actions"><button className="top-action desktop-only"><Icon name="lock" size={15} /> Private</button><button className="icon-button"><Icon name="share" /></button><button className="icon-button"><Icon name="more" /></button></div></header><div className="chat-viewport">{currentMessages.length === 0 ? <EmptyState onSuggestion={useSuggestion} /> : <div className="conversation-canvas"><div className="date-rule"><span>Today, October 18</span></div>{currentMessages.map((message) => <ChatMessage key={message.id} message={message} />)}{thinking && <TypingIndicator />}</div>}</div><footer className="composer-area"><div className="composer-wrap"><div className="composer-glow" /><div className="composer-box"><textarea className="composer-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submitMessage(); } }} placeholder="Ask arc anything..." rows="1" aria-label="Message arc" /><div className="composer-tools"><div className="composer-left"><button className="composer-tool" aria-label="Attach file"><Icon name="paperclip" size={18} /></button><button className="composer-tool" aria-label="Voice input"><Icon name="mic" size={18} /></button><span className="composer-hint">Shift + Enter for new line</span></div><button className={`send-button ${draft.trim() ? 'ready' : ''}`} onClick={() => submitMessage()} aria-label="Send message"><Icon name="arrowUp" size={17} /></button></div></div><div className="composer-footnote"><span><span className="orange-dot" /> Arc can make mistakes. Check important info.</span><span className="model-label"><span className="model-dot" /> arc-1 <Icon name="chevron" size={12} /></span></div></div></footer></main></div>;
}

export default App;
