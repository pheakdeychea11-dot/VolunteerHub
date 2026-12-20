import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext.jsx'
import { useLang } from '../../i18n/index.jsx'
import { toast } from '../../services/api.js'
import { deletePost, updatePost } from '../../services/postService.js'
import { shortDate } from '../../utils/format.js'
import JoinButton from '../event/JoinButton.jsx'
import Icon from '../ui/Icon.jsx'
import { openLightbox } from '../ui/PhotoLightbox.jsx'
import RichText from '../ui/RichText.jsx'
import Avatar from '../user/Avatar.jsx'
import UserName from '../user/UserName.jsx'
import CommentList from './CommentList.jsx'
import ImageUpload from './ImageUpload.jsx'
import LikeButton from './LikeButton.jsx'

export default function PostCard({ post: initialPost, onShare, onDeleted, onUpdated, openComments = false }) {
  const { t } = useLang()
  const { user } = useAuth()
  const [post, setPost] = useState(initialPost)
  const [showComments, setShowComments] = useState(openComments)
  const [commentCount, setCommentCount] = useState(initialPost.commentCount)
  const [event, setEvent] = useState(initialPost.event)
  const [menuOpen, setMenuOpen] = useState(false)
  const [editing, setEditing] = useState(false)
  const [editText, setEditText] = useState(initialPost.text)
  const [editImage, setEditImage] = useState(null)
  const [removeImg, setRemoveImg] = useState(false)
  const [saving, setSaving] = useState(false)
  const menuRef = useRef(null)
  const isMine = user?.id === post.author.id

  useEffect(() => {
    if (!menuOpen) return
    const close = (e) => !menuRef.current?.contains(e.target) && setMenuOpen(false)
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [menuOpen])

  function share() {
    if (onShare) return onShare(post)
    navigator.clipboard?.writeText(`${window.location.origin}/posts/${post.id}`).catch(() => {})
    toast(t('post.copied'))
  }

  function startEdit() {
    setMenuOpen(false)
    setEditText(post.text)
    setEditImage(null)
    setRemoveImg(false)
    setEditing(true)
  }

  async function saveEdit(e) {
    e.preventDefault()
    if (!editText.trim()) return
    setSaving(true)
    try {
      const updated = await updatePost(post.id, {
        text: editText.trim(),
        image: editImage,
        removeImage: removeImg && !editImage,
      })
      setPost(updated)
      onUpdated?.(updated)
      setEditing(false)
      toast('Post updated')
    } catch (err) {
      toast(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function remove() {
    setMenuOpen(false)
    if (!window.confirm(t('post.confirmDelete'))) return
    try {
      await deletePost(post.id)
      onDeleted?.(post.id)
    } catch (err) {
      toast(err.message)
    }
  }

  return (
    <article className="card post">
      <header className="post-head">
        <Link to={`/u/${post.author.username}`}>
          <Avatar user={post.author} size={40} />
        </Link>
        <div style={{ flex: 1, minWidth: 0 }}>
          <UserName user={post.author} />
          <p className="muted xs">
            <Link to={`/posts/${post.id}`}>{post.ago}</Link>
          </p>
        </div>
        {isMine && (
          <div ref={menuRef} style={{ position: 'relative' }}>
            <button
              type="button"
              className="icon-btn"
              aria-label="More options"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((o) => !o)}
            >
              <Icon name="more" size={20} />
            </button>
            {menuOpen && (
              <div className="card user-menu" role="menu">
                <button type="button" onClick={startEdit}>
                  <Icon name="edit" size={16} /> Edit post
                </button>
                <button type="button" onClick={remove}>
                  <Icon name="trash" size={16} /> {t('post.delete')}
                </button>
              </div>
            )}
          </div>
        )}
      </header>

      {editing ? (
        <form onSubmit={saveEdit} style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <textarea
            className="textarea"
            value={editText}
            onChange={(e) => setEditText(e.target.value)}
            maxLength={2000}
            autoFocus
          />
          <ImageUpload
            value={editImage}
            onChange={(f) => {
              setEditImage(f)
              if (f) setRemoveImg(false)
            }}
            existingUrl={!removeImg ? post.image : null}
            onRemoveExisting={() => setRemoveImg(true)}
            compact
          />
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => setEditing(false)}>
              {t('create.cancel')}
            </button>
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving || !editText.trim()}>
              {saving ? t('common.loading') : t('profile.save')}
            </button>
          </div>
        </form>
      ) : (
        <>
          <p className="post-body">
            <RichText text={post.text} />
          </p>

          {post.image && (
            <button
              type="button"
              className="img-placeholder post-media post-media-btn"
              onClick={() => openLightbox(post.image, `${post.author.name} · ${post.text.slice(0, 80)}`)}
              aria-label="View full photo"
            >
              <img src={post.image} alt="" loading="lazy" />
            </button>
          )}
        </>
      )}

      {event && (
        <div className="event-strip">
          <Icon name="calendar" size={18} className="verified" />
          <Link to={`/events/${event.id}`} className="event-strip-text">
            <strong>{event.title}</strong>
            <span className="muted xs">
              {shortDate(event.date)} · {event.place} ·{' '}
              {event.spotsLeft > 0 ? t('event.spotsLeft', { n: event.spotsLeft }) : t('event.full')}
            </span>
          </Link>
          <JoinButton event={event} onChange={setEvent} />
        </div>
      )}

      <footer className="post-actions">
        <LikeButton postId={post.id} liked={post.likedByMe} likes={post.likes} />
        <button type="button" className="post-action" onClick={() => setShowComments((s) => !s)}>
          <Icon name="message" size={18} />
          {t(commentCount === 1 ? 'post.comment1' : 'post.comments', { n: commentCount })}
        </button>
        <button type="button" className="post-action" onClick={share}>
          <Icon name="share" size={18} />
          {t('post.share')}
        </button>
      </footer>

      {showComments && (
        <CommentList
          postId={post.id}
          onAdded={() => setCommentCount((n) => n + 1)}
          onDeleted={() => setCommentCount((n) => Math.max(0, n - 1))}
        />
      )}
    </article>
  )
}
