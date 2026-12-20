import { useEffect, useMemo, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import './styles.css';
import { supabase } from './lib/supabase';

const API_URL = (import.meta.env.VITE_API_URL || import.meta.env.VITE_API_BASE_URL || 'http://localhost:10000').replace(/\/+$/, '').replace(/\/api$/, '');
const threads = [
  { id: 'landing', title: 'Ý tưởng xây dựng lớp học', preview: 'Cùng biến ý tưởng thành hành động…', time: 'Mới', group: 'Hôm nay', tone: 'orange' },
  { id: 'research', title: 'Chinh phục kiến thức mới', preview: 'Học sâu hơn, hiểu chắc hơn…', time: '10:42', group: 'Hôm nay', tone: 'violet' },
  { id: 'launch', title: 'Mục tiêu và quyết tâm', preview: 'Kiên trì hôm nay, bứt phá ngày mai…', time: 'Hôm qua', group: 'Hôm qua', tone: 'blue' },
  { id: 'reading', title: 'Tài liệu học tập', preview: 'Tích lũy từng ngày, tiến bộ từng bước…', time: 'Thứ 2', group: 'Hôm qua', tone: 'green' },
  { id: 'focus', title: 'Tập trung bứt phá', preview: 'Không ngại thử thách, không ngừng vươn lên.', time: '14/10', group: 'Trước đó', tone: 'yellow' },
];
const promptSuggestions = ['Giải thích kiến thức thật dễ hiểu', 'Lập kế hoạch ôn tập hiệu quả', 'Cùng chinh phục một bài toán khó'];
const chatModels = [
  { value: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash Lite (Nhanh)' },
  { value: 'gemini-3.6-flash', label: 'Gemini 3.6 Flash' },
  { value: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash' },
];
const USERNAME_PATTERN = /^[a-z0-9_.]{3,20}$/;
const PROFILE_COLUMNS = 'id,email,full_name,avatar_url,username,role,updated_at';
const DEFAULT_SITE_SETTINGS = { background_url: '', title_color: '#f9f8f5', body_color: '#f5e9dc', accent_color: '#ff6a2c' };

function userMetadata(user) {
  const metadata = user?.user_metadata || {};
  return {
    email: user?.email || metadata.email || '',
    full_name: metadata.full_name || metadata.name || '',
    avatar_url: metadata.avatar_url || metadata.picture || '',
  };
}

function Icon({ name, size = 18, stroke = 1.8 }) {
  const paths = {
    plus: <><path d="M12 5v14M5 12h14" /></>, search: <><circle cx="10.8" cy="10.8" r="6.8" /><path d="m16 16 4.5 4.5" /></>,
    chat: <><path d="M20 11.3a7.7 7.7 0 0 1-8 7.7 8.7 8.7 0 0 1-3.4-.7L4 20l1.7-4.1A7.5 7.5 0 0 1 4 10.8 7.7 7.7 0 0 1 12 3a7.7 7.7 0 0 1 8 8.3Z" /><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" strokeLinecap="round" /></>, grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>, bookmark: <path d="M6 4.5A2.5 2.5 0 0 1 8.5 2h7A2.5 2.5 0 0 1 18 4.5V21l-6-3.6L6 21V4.5Z" />,
    home: <><path d="M3.5 10.5 12 3l8.5 7.5" /><path d="M5.5 9.5V20h13V9.5M9.5 20v-6h5v6" /></>, more: <><circle cx="5" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="12" cy="12" r="1" fill="currentColor" stroke="none" /><circle cx="19" cy="12" r="1" fill="currentColor" stroke="none" /></>, chevron: <path d="m9 6 6 6-6 6" />, paperclip: <path d="m20.5 11.2-7.9 7.9a5 5 0 0 1-7.1-7.1l8.2-8.2a3.5 3.5 0 0 1 5 5l-8.3 8.3a2 2 0 1 1-2.8-2.8l7.4-7.4" />,
    mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21M8.5 21h7" /></>, copy: <><rect x="8" y="8" width="10" height="11" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h2" /></>, thumbs: <path d="M7 10v10H4.5A1.5 1.5 0 0 1 3 18.5v-7A1.5 1.5 0 0 1 4.5 10H7ZM7 20h8.5a2 2 0 0 0 1.9-1.4l2.2-6.7A2 2 0 0 0 17.7 9H15l.5-3.3A2.3 2.3 0 0 0 13.2 3L7 10v10Z" />,
    refresh: <><path d="M20 11a8 8 0 0 0-14.8-4L3 10" /><path d="M3 5v5h5M4 13a8 8 0 0 0 14.8 4L21 14" /><path d="M21 19v-5h-5" /></>, spark: <path d="m12 3 1.4 5.6L19 10l-5.6 1.4L12 17l-1.4-5.6L5 10l5.6-1.4L12 3ZM19 16l.6 2.4L22 19l-2.4.6L19 22l-.6-2.4L16 19l2.4-.6L19 16Z" />,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />, close: <path d="m6 6 12 12M18 6 6 18" />, arrowUp: <><path d="M12 19V5M6 11l6-6 6 6" /></>, check: <path d="m5 12 4 4L19 6" />, lock: <><rect x="5" y="10" width="14" height="11" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></>, share: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.5M8.2 13.2l7.6 4.5" /></>,
  };
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function BrandMark() { return <img className="brand-mark" src="/10a4-logo.webp" alt="Logo 10A4" />; }
function Avatar({ role, small = false }) { return role === 'assistant' ? <div className={`avatar avatar-ai ${small ? 'avatar-small' : ''}`}><BrandMark /></div> : <div className={`avatar avatar-user ${small ? 'avatar-small' : ''}`}>YO</div>; }

function Sidebar({ activeId, onSelect, query, setQuery, onNewChat, isOpen, onClose, activeView, onViewChange }) {
  const grouped = useMemo(() => {
    const filtered = threads.filter((thread) => `${thread.title} ${thread.preview}`.toLowerCase().includes(query.toLowerCase()));
    return ['Today', 'Yesterday', 'Earlier'].map((group) => ({ group, items: filtered.filter((thread) => thread.group === group) })).filter(({ items }) => items.length);
  }, [query]);
  return <>
    {isOpen && <button className="mobile-scrim" onClick={onClose} aria-label="Đóng thanh điều hướng" />}
    <aside className={`sidebar ${isOpen ? 'sidebar-open' : ''}`}>
      <div className="sidebar-top"><div className="brand-lockup"><BrandMark /><span className="brand-word">10A4</span></div><button className="icon-button mobile-close" onClick={onClose} aria-label="Đóng thanh điều hướng"><Icon name="close" /></button></div>
      <button className="new-chat-button" onClick={onNewChat}><span className="new-chat-icon"><Icon name="plus" size={17} /></span><span>Cuộc trò chuyện mới</span><kbd>⌘ K</kbd></button>
      <label className="search-box"><Icon name="search" size={17} /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm cuộc trò chuyện" aria-label="Tìm cuộc trò chuyện" /><kbd>⌘ /</kbd></label>
      <nav className="primary-nav" aria-label="Điều hướng chính"><button className={`nav-item ${activeView === 'home' ? 'active' : ''}`} onClick={() => { onViewChange('home'); onClose(); }}><Icon name="home" /><span>Trang chủ</span></button><button className={`nav-item ${activeView === 'ai' ? 'active' : ''}`} onClick={() => { onViewChange('ai'); onClose(); }}><Icon name="spark" /><span>Trợ lý AI</span></button></nav>
      <div className="conversation-list"><div className="list-label"><span>Cuộc trò chuyện</span><button className="quiet-button" aria-label="Tùy chọn cuộc trò chuyện"><Icon name="more" size={17} /></button></div>{grouped.length ? grouped.map(({ group, items }) => <div className="thread-group" key={group}><div className="thread-date">{group}</div>{items.map((thread) => <button key={thread.id} className={`thread-item ${activeId === thread.id ? 'selected' : ''}`} onClick={() => { onSelect(thread.id); onClose(); }}><span className={`thread-dot ${thread.tone}`} /><span className="thread-copy"><strong>{thread.title}</strong><small>{thread.preview}</small></span><span className="thread-time">{thread.time}</span></button>)}</div>) : <div className="empty-search">Chưa tìm thấy cuộc trò chuyện nào.</div>}</div>
      <div className="sidebar-bottom"><div className="workspace-card"><div className="workspace-icon"><Icon name="spark" size={15} /></div><div><strong>Không gian 10A4</strong><small>Cùng nhau học tập và tiến bộ</small></div><Icon name="chevron" size={15} /></div><button className="profile-row"><div className="avatar avatar-user avatar-small">10</div><div className="profile-copy"><strong>Tài khoản của bạn</strong><small>Thành viên 10A4</small></div><Icon name="more" size={17} /></button></div>
    </aside>
  </>;
}

function MessageActions() { return <div className="message-actions"><button aria-label="Sao chép câu trả lời"><Icon name="copy" size={15} /></button><button aria-label="Câu trả lời hữu ích"><Icon name="thumbs" size={15} /></button><button aria-label="Thử lại câu trả lời"><Icon name="refresh" size={15} /></button></div>; }
function MarkdownMessage({ content }) { return <div className="message-markdown"><ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown></div>; }
function ChatMessage({ message }) {
  const isUser = message.role === 'user';
  return <article className={`message-row ${isUser ? 'message-user' : 'message-assistant'} ${message.error ? 'message-error' : ''}`}><Avatar role={message.role} /><div className="message-content"><div className="message-meta"><strong>{isUser ? 'Bạn' : 'Trợ lý 10A4'}</strong><span>{message.time}</span>{!isUser && <span className="verified"><Icon name="check" size={12} /> AI</span>}</div><div className="message-text">{isUser ? message.content : <MarkdownMessage content={message.content} />}</div>{!isUser && !message.error && <MessageActions />}</div></article>;
}
function TypingIndicator() { return <article className="message-row message-assistant typing-row"><Avatar role="assistant" /><div className="message-content"><div className="message-meta"><strong>Trợ lý 10A4</strong><span className="thinking-label"><span className="typing-dots"><i /><i /><i /></span > Đang suy nghĩ</span></div><div className="typing-line" /></div></article>; }
function EmptyState({ onSuggestion }) { return <div className="empty-state"><div className="empty-orb"><BrandMark /></div><p className="eyebrow">Không gian học tập cùng AI</p><h1>HỌC HẾT SỨC<br /><em>CHƠI HẾT MÌNH!</em></h1><p className="empty-description">Mỗi câu hỏi là một cơ hội tiến bộ. Cứ mạnh dạn khám phá, kiên trì suy luận và biến thử thách thành thành tích!</p><div className="suggestion-grid">{promptSuggestions.map((suggestion) => <button key={suggestion} onClick={() => onSuggestion(suggestion)}><span>{suggestion}</span><Icon name="arrowUp" size={15} /></button>)}</div></div>; }

function TopNav({ activeView, onViewChange, isOpen, onToggle, user, onSignIn, onSignOut, onOpenAdmin }) {
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const links = [
    { id: 'home', label: 'Trang chủ' },
    { id: 'ai', label: 'Trợ lý AI' },
    { id: 'chats', label: 'Lịch sử' },
    { id: 'about', label: 'Giới thiệu' },
  ];
  useEffect(() => {
    if (!user) setAccountMenuOpen(false);
  }, [user]);
  return <>
    <header className="site-nav">
      <button className="site-brand" onClick={() => onViewChange('home')} aria-label="Về trang chủ"><BrandMark /><span>10A4</span></button>
      <nav className={`site-links ${isOpen ? 'site-links-open' : ''}`} aria-label="Điều hướng chính">
        {links.map((link) => <button key={link.id} className={activeView === link.id ? 'site-link active' : 'site-link'} onClick={() => { onViewChange(link.id); onToggle(false); }}>{link.label}</button>)}
      </nav>
      {user ? <div className="account-menu-wrap"><button className="account-button" onClick={() => setAccountMenuOpen((open) => !open)} aria-expanded={accountMenuOpen} aria-haspopup="menu"><span className="account-avatar">{user.avatar_url ? <img src={user.avatar_url} alt="" /> : <span>{(user.username || 'yo').slice(0, 2).toUpperCase()}</span>}</span><span className="account-username">@{user.username}</span><Icon name="chevron" size={14} /></button>{accountMenuOpen && <div className="account-menu" role="menu">{user.role === 'admin' && <button role="menuitem" className="account-admin-item" onClick={() => { setAccountMenuOpen(false); onOpenAdmin(); }}>Quản lí</button>}<button role="menuitem" onClick={() => { setAccountMenuOpen(false); onSignOut(); }}>Đăng xuất</button></div>}</div> : <button className="sign-in-button" onClick={onSignIn} >Đăng nhập</button>}
      <button className="nav-menu-button" onClick={() => onToggle(!isOpen)} aria-label={isOpen ? 'Close navigation' : 'Open navigation'}><Icon name={isOpen ? 'close' : 'menu'} /></button>
    </header>
    {isOpen && <button className="nav-scrim" onClick={() => onToggle(false)} aria-label="Đóng thanh điều hướng" />}
  </>;
}

function HomeView({ onOpenAI, settings }) {
  const themeStyle = { '--admin-title-color': settings.title_color, '--admin-body-color': settings.body_color, '--admin-accent-color': settings.accent_color, '--admin-background-image': settings.background_url ? `url(${settings.background_url})` : 'none' };
  return <section className={`landing-view admin-themed ${settings.background_url ? 'has-custom-background' : ''}`} style={themeStyle} aria-labelledby="landing-title">
    <div className="landing-art" aria-hidden="true"><svg viewBox="0 0 900 760" preserveAspectRatio="xMidYMid slice"><defs><linearGradient id="mountainGlow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffb52e" /><stop offset=".46" stopColor="#dd5f77" /><stop offset="1" stopColor="#5730b3" /></linearGradient><linearGradient id="mountainBack" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffcc63" /><stop offset=".45" stopColor="#b04bc0" /><stop offset="1" stopColor="#3b2085" /></linearGradient><linearGradient id="lake" x1="0" y1="0" x2="0" y2="1"><stop stopColor="#f5a36b" /><stop offset="1" stopColor="#3e207e" /></linearGradient><filter id="soft"><feGaussianBlur stdDeviation="24" /></filter></defs><circle cx="690" cy="120" r="145" fill="#ffb02b" opacity=".72" filter="url(#soft)" /><path d="M0 360 180 210 310 360 470 120 635 350 790 205 900 330V760H0Z" fill="url(#mountainBack)" opacity=".9" /><path d="m290 410 145-210 65 110 86-145 180 245 134-105v455H190Z" fill="url(#mountainGlow)" opacity=".94" /><path d="M0 520c125-104 230-120 350-44 115 73 193 45 282-20 88-64 174-63 268 11v293H0Z" fill="#29206f" opacity=".9" /><path d="M0 615c160-30 275 4 400 62 136 64 285 42 500-70v153H0Z" fill="url(#lake)" opacity=".88" /><path d="M535 514c75-53 130-42 172 1-55-12-107-3-172 35Z" fill="#ffcf55" opacity=".55" /><g fill="#fff4df" opacity=".85"><path d="m530 230 22-8 22 8-22 4Z" /><path d="m610 275 31-10 31 10-31 5Z" /><path d="m720 240 26-8 26 8-26 5Z" /></g><g stroke="#ffcf65" strokeWidth="5" strokeLinecap="round" opacity=".58"><path d="M620 660v90M650 638v112M680 672v78M710 645v105M740 660v90M770 630v120" /></g></svg></div>
    <div className="landing-shade" />
    <div className="landing-content"><p className="landing-eyebrow"><Icon name="spark" size={15} /> TẬP THỂ 10A4 · ĐOÀN KẾT VÀ BỨT PHÁ</p><h1 id="landing-title">10A4</h1><p className="landing-description">Nơi mỗi thành viên cùng học hỏi,<br className="desktop-break" /> cùng sẻ chia tri thức và vượt qua<br className="desktop-break" /> mọi thử thách bằng tinh thần 10A4.</p><button className="landing-cta" onClick={onOpenAI}>Open Không gian học tập cùng AI <span>▸</span></button></div>
  </section>;
}

function ChatsView({ threads: items, onSelect }) {
  return <section className="secondary-view chats-view"><div className="secondary-heading"><p className="landing-eyebrow">Hành trình học tập</p><h1>Mỗi cuộc trò chuyện<br /><em>là một bước tiến mới.</em></h1><p>Tiếp tục khám phá những điều bạn còn đang ấp ủ.</p></div><div className="chat-list">{items.map((thread, index) => <button key={thread.id} className="chat-list-item" onClick={() => onSelect(thread.id)}><span className={`chat-list-dot ${thread.tone}`} /><span className="chat-list-index">0{index + 1}</span><span className="chat-list-copy"><strong>{thread.title}</strong><small>{thread.preview}</small></span><span className="chat-list-time">{thread.time} <Icon name="arrowUp" size={14} /></span></button>)}</div></section>;
}

function AboutView() {
  return <section className="secondary-view about-view"><p className="landing-eyebrow">Về 10A4</p><h1>ĐOÀN KẾT VỮNG MẠNH<br /><em>Tri thức vươn xa.</em></h1><div className="about-grid"><p>10A4 là không gian chung để các thành viên kết nối, chia sẻ thông tin và cùng nhau phát triển. Mỗi ý tưởng đều đáng được lắng nghe, mỗi nỗ lực đều góp phần làm nên tập thể vững mạnh.</p><p>Hãy sử dụng trợ lý AI để hỗ trợ học tập, tra cứu và sáng tạo. Đăng nhập bằng Google để sử dụng các tính năng dành cho thành viên 10A4.</p></div><div className="about-signature">CÙNG NHAU NỖ LỰC <span>—</span> 2026</div></section>;
}

function SignInModal({ required, onClose, onGoogleSignIn, onSaveUsername, onSignOut, username, onUsernameChange, loading, saving, error }) {
  return <div className="signin-backdrop" role="dialog" aria-modal="true" aria-labelledby="signin-title" onMouseDown={(event) => { if (!required && event.target === event.currentTarget) onClose(); }}><div className="signin-modal">{!required && <button className="signin-close" onClick={onClose} aria-label="Đóng cửa sổ đăng nhập"><Icon name="close" size={18} /></button>}<div className="signin-mark"><BrandMark /></div>{required ? <><p className="landing-eyebrow">CHỈ CÒN MỘT BƯỚC NỮA</p><h2 id="signin-title">Chọn tên hiển thị của bạn.</h2><p>Hãy chọn một tên tài khoản riêng cho 10A4. Sử dụng 3–20 ký tự gồm chữ thường, chữ số, dấu gạch dưới hoặc dấu chấm.</p><form onSubmit={onSaveUsername}><label className="username-field"><span>@</span><input value={username} onChange={(event) => onUsernameChange(event.target.value)} placeholder="ten.cua.ban" maxLength={20} autoComplete="username" autoFocus aria-label="Tên tài khoản" /></label>{error && <p className="signin-error" role="alert">{error}</p>}<button className="signin-submit" type="submit" disabled={saving}>{saving ? 'Đang lưu…' : 'Lưu tên tài khoản'}</button></form><button className="signin-signout" type="button" onClick={onSignOut}>Đăng xuất</button></> : <><p className="landing-eyebrow">Không gian học tập 10A4</p><h2 id="signin-title">Đăng nhập vào 10A4.</h2><p>Sử dụng tài khoản Google để đăng nhập và đồng hành cùng các hoạt động của lớp.</p>{error && <p className="signin-error" role="alert">{error}</p>}<button className="google-button" type="button" onClick={onGoogleSignIn} disabled={loading}><span className="google-g">G</span>{loading ? 'Đang kết nối…' : 'Tiếp tục với Google'}</button></>}</div></div>;
}

function AdminSettingsModal({ onClose, initialSettings, onSaved }) {
  const [settings, setSettings] = useState({ ...DEFAULT_SITE_SETTINGS, ...(initialSettings || {}) });
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileRef = useRef(null);
  const presets = ['#ff6a2c', '#ffb52e', '#dd5f77', '#a889fd', '#75a8ff', '#73c78c', '#f9f8f5', '#242124'];

  const upload = async (event) => {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/') || file.size > 8 * 1024 * 1024) { setError('Chọn ảnh JPG, PNG hoặc WEBP, tối đa 8MB.'); return; }
    setBusy(true); setError('');
    const extension = file.name.split('.').pop()?.toLowerCase() || 'jpg';
    const path = `home-background-${crypto.randomUUID()}.${extension}`;
    const { error: uploadError } = await supabase.storage.from('site-assets').upload(path, file, { upsert: false, contentType: file.type });
    if (uploadError) { setError('Không thể tải ảnh lên. Hãy thử lại.'); setBusy(false); return; }
    const { data } = supabase.storage.from('site-assets').getPublicUrl(path);
    setSettings((current) => ({ ...current, background_url: data.publicUrl })); setMessage('Ảnh đã tải lên, hãy bấm Lưu thay đổi.'); setBusy(false);
  };

  const save = async (event) => {
    event.preventDefault(); setBusy(true); setError('');
    const { data, error: saveError } = await supabase.from('site_settings').upsert({ id: true, ...settings }, { onConflict: 'id' }).select('*').single();
    if (saveError) setError('Không thể lưu cấu hình. Hãy thử lại.'); else { onSaved(data); setMessage('Đã lưu giao diện trang chủ.'); }
    setBusy(false);
  };

  return <div className="signin-backdrop admin-backdrop" role="dialog" aria-modal="true" aria-labelledby="admin-title" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}><form className="admin-modal" onSubmit={save}><button className="signin-close" type="button" onClick={onClose} aria-label="Đóng quản lí"><Icon name="close" size={18} /></button><p className="landing-eyebrow">Khu vực quản trị</p><h2 id="admin-title">Quản lí trang chủ</h2><p className="admin-subtitle">Thay đổi ảnh nền và màu sắc hiển thị cho mọi người.</p><label className="admin-label">Ảnh nền trang chủ</label><div className={`admin-preview ${settings.background_url ? 'has-image' : ''}`} style={{ backgroundImage: settings.background_url ? `url(${settings.background_url})` : undefined }}><span>{settings.background_url ? 'Ảnh hiện tại' : 'Chưa có ảnh nền'}</span></div><div className="admin-row"><button className="signin-submit admin-upload" type="button" onClick={() => fileRef.current?.click()} disabled={busy}>{busy ? 'Đang xử lý…' : 'Tải ảnh từ máy'}</button>{settings.background_url && <button className="admin-remove" type="button" onClick={() => { setSettings((current) => ({ ...current, background_url: '' })); setMessage('Đã gỡ ảnh. Bấm Lưu thay đổi để dùng nền mặc định.'); setError(''); }}>Gỡ ảnh</button>}<input ref={fileRef} hidden type="file" accept="image/png,image/jpeg,image/webp" onChange={upload} /></div><label className="admin-label">Màu sắc trang chủ</label><div className="admin-color-grid">{[['title_color', 'Tiêu đề'], ['body_color', 'Nội dung'], ['accent_color', 'Điểm nhấn']].map(([key, label]) => <label key={key} className="admin-color-field"><span>{label}</span><span><input type="color" value={settings[key]} onChange={(event) => setSettings((current) => ({ ...current, [key]: event.target.value }))} /><code>{settings[key].toUpperCase()}</code></span></label>)}</div><div className="admin-presets">{presets.map((color) => <button key={color} type="button" className="admin-swatch" style={{ background: color }} aria-label={`Chọn màu ${color}`} onClick={() => setSettings((current) => ({ ...current, accent_color: color }))} />)}</div>{(error || message) && <p className={error ? 'signin-error' : 'admin-success'} role="status">{error || message}</p>}<button className="signin-submit" type="submit" disabled={busy}>{busy ? 'Đang lưu…' : 'Lưu thay đổi'}</button></form></div>;
}

function downsampleToPcm16Base64(float32, inputRate) {
  const ratio = inputRate / 16000;
  const outputLength = Math.floor(float32.length / ratio);
  const buffer = new ArrayBuffer(outputLength * 2);
  const view = new DataView(buffer);
  for (let i = 0; i < outputLength; i += 1) {
    const start = Math.floor(i * ratio);
    const end = Math.min(Math.floor((i + 1) * ratio), float32.length);
    let sum = 0;
    for (let j = start; j < end; j += 1) sum += float32[j];
    const sample = Math.max(-1, Math.min(1, sum / Math.max(1, end - start)));
    view.setInt16(i * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
  }
  let binary = '';
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) binary += String.fromCharCode(bytes[i]);
  return btoa(binary);
}

function pcm16Base64ToFloat32(base64) {
  const binary = atob(base64);
  const samples = new Float32Array(Math.floor(binary.length / 2));
  for (let i = 0; i < samples.length; i += 1) {
    let value = binary.charCodeAt(i * 2) | (binary.charCodeAt(i * 2 + 1) << 8);
    if (value >= 0x8000) value -= 0x10000;
    samples[i] = value / (value < 0 ? 0x8000 : 0x7fff);
  }
  return samples;
}

function App() {
  const [activeView, setActiveView] = useState('home'); const [signInOpen, setSignInOpen] = useState(false); const [session, setSession] = useState(null); const [profile, setProfile] = useState(null); const [profileLoading, setProfileLoading] = useState(true); const [profileError, setProfileError] = useState(''); const [usernameDraft, setUsernameDraft] = useState(''); const [usernameError, setUsernameError] = useState(''); const [usernameSaving, setUsernameSaving] = useState(false); const [googleLoading, setGoogleLoading] = useState(false); const [activeId, setActiveId] = useState(null); const [query, setQuery] = useState(''); const [draft, setDraft] = useState(''); const [thinking, setThinking] = useState(false); const [messagesByThread, setMessagesByThread] = useState({});
  const [mobileOpen, setMobileOpen] = useState(false); const [adminOpen, setAdminOpen] = useState(false); const [siteSettings, setSiteSettings] = useState(DEFAULT_SITE_SETTINGS);
  const [selectedModel, setSelectedModel] = useState(() => window.localStorage.getItem('class-web-model') || chatModels[0].value);
  const [voiceOpen, setVoiceOpen] = useState(false); const [voiceStatus, setVoiceStatus] = useState('idle'); const [voiceLevel, setVoiceLevel] = useState(0); const [voiceTranscript, setVoiceTranscript] = useState(''); const [voiceError, setVoiceError] = useState(''); const [voiceMuted, setVoiceMuted] = useState(false);
  const voiceSocketRef = useRef(null); const voiceStreamRef = useRef(null); const voiceContextRef = useRef(null); const voiceProcessorRef = useRef(null); const voiceSourceRef = useRef(null); const voiceAnalyserRef = useRef(null); const voiceFrameRef = useRef(null); const voiceReadyRef = useRef(false); const voiceStoppingRef = useRef(false); const voicePlaybackRef = useRef(new Set()); const voiceNextPlayRef = useRef(0);
  const endRef = useRef(null); const currentMessages = activeId ? (messagesByThread[activeId] || []) : []; const activeThread = threads.find((thread) => thread.id === activeId);
  useEffect(() => {
    let mounted = true;
    const loadProfile = async (nextSession) => {
      const currentUser = nextSession?.user;
      if (!currentUser) {
        if (!mounted) return;
        setProfile(null); setUsernameDraft(''); setProfileLoading(false); setProfileError(''); setUsernameError(''); setSignInOpen(false);
        return;
      }
      setProfileLoading(true); setProfileError('');
      const { data, error } = await supabase.from('profiles').select(PROFILE_COLUMNS).eq('id', currentUser.id).maybeSingle();
      if (!mounted) return;
      if (error) {
        setProfile(null); setUsernameDraft(''); setProfileError('Không thể tải hồ sơ. Hãy thử lưu username lại.');
      } else {
        const metadata = userMetadata(currentUser);
        const nextProfile = data ? { ...metadata, ...data, email: data.email || metadata.email, full_name: data.full_name || metadata.full_name, avatar_url: data.avatar_url || metadata.avatar_url } : null;
        setProfile(nextProfile); setUsernameDraft(data?.username?.trim() || ''); setUsernameError('');
      }
      setProfileLoading(false);
      setSignInOpen(Boolean(error || !data?.username?.trim()));
    };

    supabase.auth.getSession().then(({ data, error }) => {
      if (!mounted) return;
      setSession(data?.session || null);
      if (error) { setProfileError('Không thể khôi phục phiên đăng nhập. Hãy thử đăng nhập lại.'); setProfileLoading(false); return; }
      void loadProfile(data?.session);
    }).catch(() => {
      if (mounted) { setSession(null); setProfileLoading(false); setProfileError('Không thể khôi phục phiên đăng nhập. Hãy thử đăng nhập lại.'); }
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      window.setTimeout(() => { if (mounted) void loadProfile(nextSession); }, 0);
    });
    return () => { mounted = false; authListener.subscription.unsubscribe(); };
  }, []);

  useEffect(() => {
    let mounted = true;
    supabase.from('site_settings').select('background_url,title_color,body_color,accent_color').eq('id', true).maybeSingle().then(({ data }) => { if (mounted && data) setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...data }); });
    return () => { mounted = false; };
  }, []);

  const handleGoogleSignIn = async () => {
    setGoogleLoading(true); setProfileError('');
    const { error } = await supabase.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: window.location.origin } });
    if (error) { setProfileError('Đăng nhập Google thất bại. Vui lòng thử lại.'); setGoogleLoading(false); }
  };

  const handleSaveUsername = async (event) => {
    event.preventDefault();
    const normalizedUsername = usernameDraft.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(normalizedUsername)) {
      setUsernameError('Username phải có 3–20 ký tự, chỉ gồm chữ thường không dấu, số, dấu gạch dưới (_) hoặc dấu chấm (.).');
      return;
    }
    if (!session?.user) return;
    setUsernameSaving(true); setUsernameError(''); setProfileError('');
    const metadata = userMetadata(session.user);
    const { data, error } = await supabase.from('profiles').upsert({ id: session.user.id, email: metadata.email || null, full_name: metadata.full_name || null, avatar_url: metadata.avatar_url || null, username: normalizedUsername, updated_at: new Date().toISOString() }, { onConflict: 'id' }).select(PROFILE_COLUMNS).single();
    if (error) {
      if (error.code === '23505') setUsernameError('Username này đã được sử dụng. Vui lòng chọn tên khác.');
      else setUsernameError('Không thể lưu username lúc này. Vui lòng thử lại.');
    } else {
      setProfile({ ...metadata, ...data, email: data.email || metadata.email, full_name: data.full_name || metadata.full_name, avatar_url: data.avatar_url || metadata.avatar_url });
      setUsernameDraft(normalizedUsername); setUsernameError(''); setSignInOpen(false);
    }
    setUsernameSaving(false);
  };

  const handleSignOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) setProfileError('Đăng xuất thất bại. Vui lòng thử lại.');
  };

  const usernameRequired = Boolean(session?.user && !profileLoading && (!profile?.username || !profile.username.trim()));
  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' }); }, [currentMessages.length, thinking]);
  const submitMessage = async (value = draft) => {
    const content = value.trim(); if (!content || thinking) return;
    const conversationId = activeId || `conversation-${Date.now()}`;
    const previousMessages = messagesByThread[conversationId] || [];
    const userMessage = { id: Date.now(), role: 'user', time: 'Just now', content };
    const visibleMessages = [...previousMessages, userMessage];
    const outgoingMessages = visibleMessages.filter((message) => !message.error);
    const assistantId = Date.now() + 1;
    setActiveId(conversationId); setMessagesByThread((current) => ({ ...current, [conversationId]: visibleMessages })); setDraft(''); setThinking(true);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 30_000);
    try {
      const response = await fetch(`${API_URL}/api/chat`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'text/event-stream, application/json' },
        body: JSON.stringify({ model: selectedModel, stream: true, messages: outgoingMessages.map(({ role, content: text }) => ({ role, content: text })) }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload.error || 'The AI service is unavailable right now.');
      }

      const isStream = response.headers.get('content-type')?.includes('text/event-stream');
      if (!isStream) {
        const payload = await response.json();
        if (typeof payload.reply !== 'string' || !payload.reply.trim()) throw new Error('The AI returned an empty response.');
        setMessagesByThread((current) => ({ ...current, [conversationId]: [...(current[conversationId] || visibleMessages), { id: assistantId, role: 'assistant', time: 'Just now', content: payload.reply }] }));
      } else {
        const reader = response.body?.getReader();
        if (!reader) throw new Error('The AI stream could not be read.');
        const decoder = new TextDecoder();
        let buffer = '';
        let streamedText = '';
        const consumeEvent = (line) => {
          if (!line.startsWith('data:')) return;
          const value = line.slice(5).trim();
          if (!value) return;
          const event = JSON.parse(value);
          if (event.error) throw new Error(event.error);
          if (typeof event.text === 'string') {
            streamedText += event.text;
            const assistantMessage = { id: assistantId, role: 'assistant', time: 'Just now', content: streamedText };
            setMessagesByThread((current) => ({ ...current, [conversationId]: [...(current[conversationId] || visibleMessages).filter((message) => message.id !== assistantId), assistantMessage] }));
          }
        };
        while (true) {
          const { value, done } = await reader.read();
          buffer += decoder.decode(value || new Uint8Array(), { stream: !done });
          const lines = buffer.split(/\r?\n/);
          buffer = lines.pop() || '';
          lines.forEach(consumeEvent);
          if (done) break;
        }
        if (buffer) consumeEvent(buffer);
        if (!streamedText.trim()) throw new Error('The AI returned an empty response.');
      }
    } catch (error) {
      const message = error.name === 'AbortError' ? 'The AI response took too long. Please try again.' : (error.message || 'The AI service is unavailable right now.');
      const assistantMessage = { id: assistantId, role: 'assistant', time: 'Just now', error: true, content: message };
      setMessagesByThread((current) => ({ ...current, [conversationId]: [...(current[conversationId] || visibleMessages).filter((item) => item.id !== assistantId), assistantMessage] }));
    } finally { window.clearTimeout(timeout); setThinking(false); }
  };

  const cleanupVoiceResources = () => {
    voiceReadyRef.current = false;
    if (voiceFrameRef.current) cancelAnimationFrame(voiceFrameRef.current);
    voiceFrameRef.current = null;
    if (voiceProcessorRef.current) { voiceProcessorRef.current.onaudioprocess = null; voiceProcessorRef.current.disconnect(); }
    if (voiceSourceRef.current) voiceSourceRef.current.disconnect();
    if (voiceStreamRef.current) voiceStreamRef.current.getTracks().forEach((track) => track.stop());
    voicePlaybackRef.current.forEach((node) => { try { node.stop(); } catch {} });
    voicePlaybackRef.current.clear();
    const context = voiceContextRef.current;
    voiceContextRef.current = null;
    if (context && context.state !== 'closed') context.close().catch(() => {});
    voiceProcessorRef.current = null; voiceSourceRef.current = null; voiceAnalyserRef.current = null; voiceStreamRef.current = null;
    voiceNextPlayRef.current = 0;
    setVoiceLevel(0);
  };

  const stopVoiceSession = () => {
    voiceStoppingRef.current = true;
    const socket = voiceSocketRef.current;
    voiceSocketRef.current = null;
    if (socket && socket.readyState === WebSocket.OPEN) {
      try { socket.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } })); } catch {}
      socket.close(1000, 'User ended voice session');
    } else if (socket && socket.readyState === WebSocket.CONNECTING) socket.close();
    cleanupVoiceResources();
    setVoiceStatus('idle');
    setVoiceOpen(false);
    setVoiceMuted(false);
  };

  const startVoiceSession = async () => {
    if (voiceStatus === 'connecting' || voiceStatus === 'listening' || voiceStatus === 'speaking') return;
    voiceStoppingRef.current = false;
    setVoiceOpen(true); setVoiceStatus('connecting'); setVoiceError(''); setVoiceTranscript(''); setVoiceMuted(false);

    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error('Microphone access requires HTTPS and a supported browser.');
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) throw new Error('This browser does not support live audio.');
      const audioContext = new AudioContextClass();
      voiceContextRef.current = audioContext;
      await audioContext.resume();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      voiceStreamRef.current = stream;

      const tokenResponse = await fetch(`${API_URL}/api/live-token`, { method: 'POST' });
      const tokenPayload = await tokenResponse.json().catch(() => ({}));
      if (!tokenResponse.ok || !tokenPayload.token) throw new Error(tokenPayload.error || 'Could not authorize voice mode.');

      const socketUrl = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(tokenPayload.token)}`;
      const socket = new WebSocket(socketUrl);
      voiceSocketRef.current = socket;

      socket.onopen = () => {
        // The constrained token already contains the complete setup created by the backend.
        socket.send(JSON.stringify({ setup: {} }));
      };

      socket.onmessage = async (event) => {
        try {
          const raw = event.data instanceof Blob ? await event.data.text() : event.data;
          const message = JSON.parse(raw);
          if (message.setupComplete) {
            const currentContext = voiceContextRef.current;
            if (!currentContext || voiceStoppingRef.current) return;
            const source = currentContext.createMediaStreamSource(voiceStreamRef.current);
            const processor = currentContext.createScriptProcessor(4096, 1, 1);
            const analyser = currentContext.createAnalyser();
            analyser.fftSize = 256;
            const silentGain = currentContext.createGain();
            silentGain.gain.value = 0;
            source.connect(analyser);
            source.connect(processor);
            processor.connect(silentGain);
            silentGain.connect(currentContext.destination);
            voiceSourceRef.current = source; voiceProcessorRef.current = processor; voiceAnalyserRef.current = analyser;
            processor.onaudioprocess = (audioEvent) => {
              if (!voiceReadyRef.current || voiceStreamRef.current?.getAudioTracks().some((track) => !track.enabled) || socket.readyState !== WebSocket.OPEN) return;
              const data = downsampleToPcm16Base64(audioEvent.inputBuffer.getChannelData(0), currentContext.sampleRate);
              socket.send(JSON.stringify({ realtimeInput: { audio: { mimeType: 'audio/pcm;rate=16000', data } } }));
            };
            voiceReadyRef.current = true;
            setVoiceStatus('listening');
            const samples = new Uint8Array(analyser.fftSize);
            const animate = () => {
              if (!voiceAnalyserRef.current) return;
              analyser.getByteTimeDomainData(samples);
              let sum = 0;
              for (let i = 0; i < samples.length; i += 1) { const value = (samples[i] - 128) / 128; sum += value * value; }
              setVoiceLevel(Math.min(1, Math.sqrt(sum / samples.length) * 4));
              voiceFrameRef.current = requestAnimationFrame(animate);
            };
            animate();
            return;
          }

          const content = message.serverContent;
          if (content?.interrupted) {
            voicePlaybackRef.current.forEach((node) => { try { node.stop(); } catch {} });
            voicePlaybackRef.current.clear();
            voiceNextPlayRef.current = voiceContextRef.current?.currentTime || 0;
          }
          if (content?.inputTranscription?.text) setVoiceTranscript(`You: ${content.inputTranscription.text}`);
          if (content?.outputTranscription?.text) {
            setVoiceTranscript((previous) => {
              const prefix = previous.split('\n').filter(Boolean).some((line) => line.startsWith('10A4:')) ? '' : `${previous ? '\n' : ''}10A4: `;
              return `${previous}${prefix}${content.outputTranscription.text}`;
            });
          }
          if (content?.modelTurn?.parts) {
            for (const part of content.modelTurn.parts) {
              if (part.inlineData?.data && part.inlineData.mimeType?.startsWith('audio/pcm')) {
                const context = voiceContextRef.current;
                if (!context) continue;
                const samples = pcm16Base64ToFloat32(part.inlineData.data);
                const buffer = context.createBuffer(1, samples.length, 24000);
                buffer.copyToChannel(samples, 0);
                const player = context.createBufferSource();
                player.buffer = buffer; player.connect(context.destination);
                const startAt = Math.max(context.currentTime + 0.03, voiceNextPlayRef.current);
                player.start(startAt);
                voiceNextPlayRef.current = startAt + buffer.duration;
                voicePlaybackRef.current.add(player);
                player.onended = () => { voicePlaybackRef.current.delete(player); if (voicePlaybackRef.current.size === 0) setVoiceStatus('listening'); };
                setVoiceStatus('speaking');
              }
            }
          }
          if (content?.turnComplete && voiceReadyRef.current && voicePlaybackRef.current.size === 0) setVoiceStatus('listening');
        } catch (error) {
          console.error('voice_message_parse_failed', error);
        }
      };

      socket.onerror = () => {
        if (!voiceStoppingRef.current) { setVoiceError('Không thể kết nối Gemini Live. Hãy thử lại.'); setVoiceStatus('error'); }
      };
      socket.onclose = (event) => {
        if (voiceSocketRef.current === socket) voiceSocketRef.current = null;
        cleanupVoiceResources();
        if (!voiceStoppingRef.current) {
          setVoiceError(event.reason || `Kết nối giọng nói đã đóng (mã ${event.code}).`);
          setVoiceStatus('error');
        }
      };
    } catch (error) {
      cleanupVoiceResources();
      if (!voiceStoppingRef.current) {
        const permissionDenied = ['NotAllowedError', 'PermissionDeniedError'].includes(error?.name);
        const noMicrophone = ['NotFoundError', 'DevicesNotFoundError'].includes(error?.name);
        const microphoneBusy = ['NotReadableError', 'TrackStartError'].includes(error?.name);
        const message = permissionDenied
          ? 'Trình duyệt chưa cho phép trang web sử dụng micro. Hãy kiểm tra quyền micro của trang web.'
          : noMicrophone
            ? 'Không tìm thấy micro khả dụng trên thiết bị.'
            : microphoneBusy
              ? 'Micro đang được ứng dụng khác sử dụng hoặc không thể khởi động.'
              : error.message || 'Không thể khởi động Voice Mode.';
        setVoiceError(message);
        setVoiceStatus('error');
      }
    }
  };

  const toggleVoiceMute = () => {
    setVoiceMuted((muted) => {
      const nextMuted = !muted;
      voiceStreamRef.current?.getAudioTracks().forEach((track) => { track.enabled = !nextMuted; });
      return nextMuted;
    });
  };

    const startNewChat = () => { setActiveId(null); setDraft(''); setThinking(false); setMobileOpen(false); setActiveView('ai'); }; const selectThread = (id) => { setActiveId(id); setDraft(''); setThinking(false); setActiveView('ai'); }; const useSuggestion = (suggestion) => { setDraft(suggestion); window.setTimeout(() => document.querySelector('.composer-input')?.focus(), 0); }; const title = activeThread?.title || 'Cuộc trò chuyện mới'; const navUser = profile?.username?.trim() ? profile : null;
  return <div className={`app-shell ${activeView}-active`}><TopNav activeView={activeView} onViewChange={setActiveView} isOpen={mobileOpen} onToggle={setMobileOpen} user={navUser} onSignIn={() => { setProfileError(''); setSignInOpen(true); }} onSignOut={handleSignOut} onOpenAdmin={() => setAdminOpen(true)} /><main className="workspace"><header className="topbar"><button className="icon-button menu-trigger" onClick={() => setMobileOpen(true)} aria-label="Mở thanh điều hướng"><Icon name="menu" /></button><div className="topbar-context"><span className="context-kicker">{activeView === 'home' ? 'Tổng quan' : 'Trò chuyện'}</span><div className="context-title"><span className="status-pip" />{activeView === 'home' ? 'Trang chủ' : title}<Icon name="chevron" size={14} /></div></div><div className="topbar-actions"><button className="top-action desktop-only"><Icon name="lock" size={15} /> Riêng tư</button><button className="icon-button"><Icon name="share" /></button><button className="icon-button"><Icon name="more" /></button></div></header><div className="view-viewport">{activeView === 'home' ? <HomeView onOpenAI={() => setActiveView('ai')} settings={siteSettings} /> : activeView === 'chats' ? <ChatsView threads={threads} onSelect={selectThread} /> : activeView === 'about' ? <AboutView /> : <div className="chat-viewport">{currentMessages.length === 0 ? <EmptyState onSuggestion={useSuggestion} /> : <div className="conversation-canvas"><div className="date-rule"><span>Cuộc trò chuyện mới</span></div>{currentMessages.map((message) => <ChatMessage key={message.id} message={message} />)}{thinking && <TypingIndicator />}<div ref={endRef} /></div>}</div>}</div><footer className={`composer-area ${activeView === 'home' ? 'composer-hidden' : ''}`}><div className="composer-wrap"><div className="composer-glow" /><div className="composer-box"><textarea className="composer-input" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); submitMessage(); } }} placeholder="Nhập câu hỏi hoặc nội dung bạn muốn tìm hiểu..." rows="1" aria-label="Gửi tin nhắn cho trợ lý 10A4" disabled={thinking} /><div className="composer-tools"><div className="composer-left"><button className="composer-tool" aria-label="Đính kèm tệp" type="button"><Icon name="paperclip" size={18} /></button><button className="composer-tool" aria-label="Bắt đầu trò chuyện bằng giọng nói" type="button" onClick={startVoiceSession}><Icon name="mic" size={18} /></button><span className="composer-hint">Shift + Enter để xuống dòng</span></div><button className={`send-button ${draft.trim() && !thinking ? 'ready' : ''}`} onClick={() => submitMessage()} aria-label="Gửi tin nhắn" disabled={!draft.trim() || thinking}><Icon name="arrowUp" size={17} /></button></div></div><div className="composer-footnote"><span><span className="orange-dot" /> Trợ lý AI có thể mắc sai sót. Hãy kiểm chứng thông tin quan trọng.</span><label className="model-label" htmlFor="model-select"><span className="model-dot" /><select id="model-select" value={selectedModel} onChange={(event) => { setSelectedModel(event.target.value); window.localStorage.setItem('class-web-model', event.target.value); }} aria-label="Chọn mô hình Gemini">{chatModels.map((model) => <option key={model.value} value={model.value}>{model.label}</option>)}</select></label></div></div></footer></main>
      {(signInOpen || usernameRequired) && <SignInModal required={usernameRequired} onClose={() => setSignInOpen(false)} onGoogleSignIn={handleGoogleSignIn} onSaveUsername={handleSaveUsername} onSignOut={handleSignOut} username={usernameDraft} onUsernameChange={(value) => setUsernameDraft(value.trim().toLowerCase())} loading={googleLoading} saving={usernameSaving} error={usernameError || profileError} />}
      {adminOpen && profile?.role === 'admin' && <AdminSettingsModal initialSettings={siteSettings} onClose={() => setAdminOpen(false)} onSaved={(next) => { setSiteSettings({ ...DEFAULT_SITE_SETTINGS, ...next }); }} />}
      {voiceOpen && <div className="voice-overlay" role="dialog" aria-modal="true" aria-label="Trò chuyện giọng nói với trợ lý 10A4">
        <button className="voice-close" onClick={stopVoiceSession} aria-label="Đóng chế độ trò chuyện giọng nói"><Icon name="close" size={21} /></button>
        <div className="voice-topline"><span className="voice-status-dot" /> TRÒ CHUYỆN TRỰC TIẾP</div>
        <div className={`voice-center voice-${voiceStatus}`}>
          <div className="voice-orb" style={{ '--voice-level': voiceLevel }}>
            <span className="voice-orb-ring ring-one" /><span className="voice-orb-ring ring-two" /><span className="voice-orb-core"><BrandMark /></span>
          </div>
          <h2>{voiceStatus === 'connecting' ? 'Đang kết nối với trợ lý 10A4…' : voiceStatus === 'speaking' ? 'Trợ lý 10A4 đang trả lời' : voiceStatus === 'error' ? 'Kết nối bị gián đoạn' : 'I’m listening'}</h2>
          <p>{voiceStatus === 'connecting' ? 'Đang chuẩn bị phiên trò chuyện' : voiceStatus === 'speaking' ? 'Bạn có thể ngắt lời bất cứ lúc nào' : voiceStatus === 'error' ? voiceError : 'Hãy nói tự nhiên, trợ lý 10A4 sẽ phản hồi bằng giọng nói.'}</p>
        </div>
        <div className="voice-transcript" aria-live="polite">{voiceTranscript || (voiceStatus === 'error' ? voiceError : 'Nội dung trò chuyện sẽ hiển thị tại đây.')}</div>
        <div className="voice-controls">
          <button className={`voice-control ${voiceMuted ? 'is-muted' : ''}`} onClick={toggleVoiceMute} disabled={voiceStatus === 'connecting' || voiceStatus === 'error'} aria-label={voiceMuted ? 'Unmute microphone' : 'Mute microphone'}><Icon name={voiceMuted ? 'close' : 'mic'} size={20} /></button>
          <button className="voice-end" onClick={stopVoiceSession}>{voiceStatus === 'error' ? 'Close' : 'Kết thúc trò chuyện'}</button>
        </div>
        <div className="voice-disclaimer">Âm thanh từ micro được gửi đến Gemini để tạo phản hồi trực tiếp.</div>
      </div>}
    </div>;
}
export default App;
