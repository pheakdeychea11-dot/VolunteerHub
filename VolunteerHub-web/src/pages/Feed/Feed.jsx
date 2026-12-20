import { useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { EventRow } from '../../components/event/EventCard.jsx'
import ImageUpload from '../../components/post/ImageUpload.jsx'
import PostCard from '../../components/post/PostCard.jsx'
import BugReportModal from '../../components/ui/BugReportModal.jsx'
import Elephant from '../../components/ui/Elephant.jsx'
import Icon from '../../components/ui/Icon.jsx'
import Avatar from '../../components/user/Avatar.jsx'
import FollowButton from '../../components/user/FollowButton.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { useLang } from '../../i18n/index.jsx'
import { toast } from '../../services/api.js'
import { getUpcoming, searchEvents } from '../../services/eventService.js'
import { createPost, getFeed, getTrending } from '../../services/postService.js'
import { getSuggestions } from '../../services/userService.js'
import { compact, nextBadge, volunteerRank } from '../../utils/format.js'

const TABS = [
  ['forYou', 'feed.forYou'],
  ['following', 'feed.following'],
  ['events', 'feed.events'],
]

function MiniProfile({ user }) {
  const { t, lang } = useLang()
  const isOrganizer = user.role === 'organizer'
  const hours = user.hours ?? 0
  const goal = nextBadge(hours)
  const rank = volunteerRank(hours)

  return (
    <div className="card card-pad mini-profile">
      <Link to={`/u/${user.username}`} className="row">
        <Avatar user={user} size={46} />
        <div style={{ minWidth: 0 }}>
          <strong className="small" style={{ display: 'block' }}>
            {user.name}
          </strong>
          <span className="muted xs">
            @{user.username} · {isOrganizer ? t('user.organizer') : t('user.volunteer')}
          </span>
        </div>
      </Link>

      {isOrganizer ? (
        <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
          <span className="rank-pill" style={{ '--rank-color': '#14967f' }}>
            🏛️ {user.organization?.name || t('user.organizer')}
          </span>
          <Link to="/organizer/events/new" className="btn btn-primary btn-sm btn-block">
            <Icon name="plus" size={15} /> {t('org.create')}
          </Link>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', margin: '12px 0 8px' }}>
            <span className="rank-pill" style={{ '--rank-color': rank.color }}>
              {rank.emoji} {lang === 'km' ? rank.km : rank.en}
            </span>
            <strong className="small">{hours} h</strong>
          </div>
          <div className="progress orange">
            <span style={{ width: `${Math.min(100, (hours / goal) * 100)}%` }} />
          </div>
          <p className="muted xs" style={{ marginTop: 8 }}>
            {t('feed.toBadge', { n: Math.max(0, goal - hours), goal })}
          </p>
        </>
      )}
    </div>
  )
}

function SideNav() {
  const { t } = useLang()
  const { user } = useAuth()
  const items = [
    ['/', 'home', 'nav.home'],
    ['/discover', 'compass', 'nav.discover'],
    user.role === 'organizer' ? ['/organizer', 'calendar', 'org.title'] : ['/my-events', 'calendar', 'nav.myEvents'],
    user.role === 'organizer' ? null : ['/my-hours', 'clock', 'nav.myHours'],
    ['/saved', 'bookmark', 'nav.saved'],
    ['/settings', 'sliders', 'nav.settings'],
  ].filter(Boolean)
  return (
    <nav className="card side-nav">
      {items.map(([to, icon, key]) => (
        <NavLink key={to} to={to} end={to === '/'}>
          <Icon name={icon} size={18} />
          {t(key)}
        </NavLink>
      ))}
    </nav>
  )
}

function QuickComposer({ user, onCreated }) {
  const { t } = useLang()
  const [expanded, setExpanded] = useState(false)
  const [text, setText] = useState('')
  const [image, setImage] = useState(null)
  const [eventId, setEventId] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const events = useAsync(() => (expanded ? searchEvents({ perPage: 30 }) : Promise.resolve(null)), [expanded])
  const firstName = user.name.split(' ')[0]

  async function submit(e) {
    e.preventDefault()
    if (!text.trim()) return
    setBusy(true)
    setError('')
    try {
      const created = await createPost({ text: text.trim(), image, eventId })
      onCreated(created)
      setText('')
      setImage(null)
      setEventId('')
      setExpanded(false)
      toast('Moment shared!')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!expanded) {
    return (
      <div className="card composer">
        <Avatar user={user} size={38} />
        <button type="button" className="composer-input" onClick={() => setExpanded(true)}>
          {t('feed.share', { name: firstName })}
        </button>
        <button type="button" className="ghost-action composer-photo-btn" onClick={() => setExpanded(true)}>
          <Icon name="camera" size={18} />
          {t('feed.photo')}
        </button>
      </div>
    )
  }

  return (
    <form className="card card-pad quick-composer" onSubmit={submit}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar user={user} size={36} />
          <strong className="small">{user.name}</strong>
        </div>
        <button type="button" className="icon-btn" onClick={() => setExpanded(false)} aria-label="Close composer">
          <Icon name="x" size={18} />
        </button>
      </div>

      <textarea
        className="textarea"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t('create.placeholder')}
        maxLength={2000}
        autoFocus
      />

      <ImageUpload value={image} onChange={setImage} compact />

      <div className="quick-composer-foot">
        <select
          className="select"
          value={eventId}
          onChange={(e) => setEventId(e.target.value)}
          aria-label={t('create.linkEvent')}
          style={{ maxWidth: 260 }}
        >
          <option value="">{t('create.linkEvent')}</option>
          {events.data?.map((ev) => (
            <option key={ev.id} value={ev.id}>
              {ev.title}
            </option>
          ))}
        </select>

        <div style={{ display: 'flex', gap: 8 }}>
          <button type="button" className="btn btn-outline btn-sm" onClick={() => setExpanded(false)}>
            {t('create.cancel')}
          </button>
          <button type="submit" className="btn btn-primary btn-sm" disabled={busy || !text.trim()}>
            {busy ? t('common.loading') : t('create.post')}
          </button>
        </div>
      </div>

      {error && <p className="error-text">{error}</p>}
    </form>
  )
}

function RightColumn({ onOpenBug }) {
  const { t } = useLang()
  const upcoming = useAsync(() => getUpcoming(3), [])
  const suggestions = useAsync(getSuggestions, [])
  const trending = useAsync(getTrending, [])

  return (
    <aside className="sticky-col feed-right">
      <section className="card widget">
        <div className="widget-head">
          <h3>{t('feed.upcoming')}</h3>
          <Link to="/discover" className="link xs">
            {t('feed.seeAll')}
          </Link>
        </div>
        {upcoming.data?.map((e) => (
          <EventRow key={e.id} event={e} />
        ))}
      </section>

      <section className="card widget">
        <div className="widget-head">
          <h3>{t('feed.whoToFollow')}</h3>
        </div>
        {suggestions.data?.map((u) => (
          <div className="follow-item" key={u.id}>
            <Link to={`/u/${u.username}`}>
              <Avatar user={u} size={36} />
            </Link>
            <div className="who">
              <Link to={`/u/${u.username}`}>
                <strong>{u.name}</strong>
              </Link>
              <div className="muted xs">
                {u.role === 'organizer'
                  ? `${t('user.organizer')} · ${compact(u.followers)} ${t('user.followers')}`
                  : `${t('user.volunteer')} · ${u.hours} ${t('user.hours')}`}
              </div>
            </div>
            <FollowButton userId={u.id} initial={u.isFollowing} />
          </div>
        ))}
      </section>

      <section className="card widget">
        <div className="widget-head">
          <h3>{t('feed.trending')}</h3>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {trending.data?.map((tag) => (
            <Link key={tag} to={`/search?q=${encodeURIComponent(tag)}`} className="chip chip-tag">
              {tag}
            </Link>
          ))}
        </div>
      </section>

      <div className="help-card">
        <Elephant size={48} />
        <p>
          {t('feed.helpPre')}{' '}
          <button
            type="button"
            className="link"
            style={{ background: 'none', border: 0, padding: 0, textDecoration: 'underline' }}
            onClick={onOpenBug}
          >
            {t('feed.helpLink')}
          </button>{' '}
          {t('feed.helpPost')}
        </p>
      </div>
    </aside>
  )
}

export default function Feed() {
  const { t } = useLang()
  const { user } = useAuth()
  const [tab, setTab] = useState('forYou')
  const [bugOpen, setBugOpen] = useState(false)
  const feed = useAsync(() => getFeed(tab), [tab])

  const removePost = (id) => feed.setData((list) => list.filter((p) => p.id !== id))
  const prependPost = (post) => feed.setData((list) => [post, ...(list || [])])

  return (
    <div className="page">
      <div className="feed-grid">
        <aside className="sticky-col feed-left">
          <MiniProfile user={user} />
          <SideNav />
        </aside>

        <section style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <QuickComposer user={user} onCreated={prependPost} />

          <div className="tabs" role="tablist">
            {TABS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={tab === key}
                className={`tab-pill ${tab === key ? 'active' : ''}`}
                onClick={() => setTab(key)}
              >
                {t(label)}
              </button>
            ))}
          </div>

          {feed.loading && !feed.data && <p className="empty">{t('common.loading')}</p>}
          {feed.error && <p className="card empty">{feed.error.message}</p>}
          {feed.data?.length === 0 && <p className="card empty">{t('feed.empty')}</p>}
          {feed.data?.map((p) => (
            <PostCard key={p.id} post={p} onDeleted={removePost} />
          ))}
        </section>

        <RightColumn onOpenBug={() => setBugOpen(true)} />
      </div>

      <BugReportModal open={bugOpen} onClose={() => setBugOpen(false)} />
    </div>
  )
}
