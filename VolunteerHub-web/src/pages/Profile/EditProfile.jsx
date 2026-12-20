import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Icon from '../../components/ui/Icon.jsx'
import Avatar from '../../components/user/Avatar.jsx'
import { useAuth } from '../../context/AuthContext.jsx'
import { useLang } from '../../i18n/index.jsx'
import { toast } from '../../services/api.js'
import { updateProfile } from '../../services/userService.js'
import { getFilterCss, PHOTO_FILTERS, shrinkImage } from '../../utils/image.js'

export default function EditProfile() {
  const { t } = useLang()
  const { user, updateUser } = useAuth()
  const navigate = useNavigate()
  const fileRef = useRef(null)
  const rawFileRef = useRef(null)
  const [name, setName] = useState(user.name)
  const [bio, setBio] = useState(user.bio ?? '')
  const [avatar, setAvatar] = useState(null)
  const [removeAvatar, setRemoveAvatar] = useState(false)
  const [filterId, setFilterId] = useState('original')
  const [dragging, setDragging] = useState(false)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const preview = useMemo(() => (avatar ? URL.createObjectURL(avatar) : null), [avatar])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  async function processFile(file, nextFilter = 'original') {
    if (!file) return
    setError('')
    try {
      rawFileRef.current = file
      setFilterId(nextFilter)
      setRemoveAvatar(false)
      setAvatar(await shrinkImage(file, 640, 0.88, nextFilter))
    } catch (err) {
      setError(err.message)
    }
  }

  async function applyFilter(nextFilter) {
    setFilterId(nextFilter)
    if (!rawFileRef.current) return
    try {
      setAvatar(await shrinkImage(rawFileRef.current, 640, 0.88, nextFilter))
    } catch (err) {
      setError(err.message)
    }
  }

  function clearPhoto() {
    rawFileRef.current = null
    setAvatar(null)
    setFilterId('original')
    setRemoveAvatar(true)
  }

  async function submit(e) {
    e.preventDefault()
    if (!name.trim()) return setError(t('auth.errName'))
    setBusy(true)
    setError('')
    try {
      const updated = await updateProfile({
        name: name.trim(),
        bio: bio.trim(),
        avatar,
        removeAvatar: removeAvatar && !avatar,
      })
      updateUser(updated)
      toast(t('profile.saved'))
      navigate(`/u/${updated.username}`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const currentAvatarUrl = removeAvatar ? null : preview || user.avatarUrl
  const shownUser = { ...user, name: name || user.name, avatarUrl: currentAvatarUrl }

  return (
    <div className="page" style={{ maxWidth: 580 }}>
      <form className="card card-pad" onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <h1 style={{ fontSize: 22 }}>{t('profile.editTitle')}</h1>

        <div className="field">
          <span style={{ fontSize: 14, fontWeight: 500 }}>{t('profile.photo')}</span>
          <div
            className={`avatar-dropzone ${dragging ? 'dragging' : ''}`}
            onDragOver={(e) => {
              e.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragging(false)
              const f = e.dataTransfer?.files?.[0]
              if (f) processFile(f, 'original')
            }}
          >
            <Avatar user={shownUser} size={84} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-dark btn-sm" onClick={() => fileRef.current?.click()}>
                  <Icon name="camera" size={14} /> {t('profile.changePhoto')}
                </button>
                {currentAvatarUrl && (
                  <button type="button" className="btn btn-outline btn-sm" onClick={clearPhoto}>
                    <Icon name="x" size={14} /> {t('create.remove')}
                  </button>
                )}
              </div>
              <p className="muted xs" style={{ marginTop: 6 }}>
                {t('profile.photoHint')} Drag &amp; drop supported.
              </p>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0]
                e.target.value = ''
                if (f) processFile(f, 'original')
              }}
            />
          </div>

          {preview && rawFileRef.current && (
            <div className="filter-strip" style={{ marginTop: 8 }}>
              {PHOTO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill ${filterId === f.id ? 'active' : ''}`}
                  onClick={() => applyFilter(f.id)}
                >
                  <span className="filter-dot" style={{ backgroundImage: `url(${preview})`, filter: getFilterCss(f.id) }} />
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="name">{t('profile.name')}</label>
          <input id="name" className="input" value={name} maxLength={100} onChange={(e) => setName(e.target.value)} />
        </div>

        <div className="field">
          <label htmlFor="bio">{t('profile.bio')}</label>
          <textarea
            id="bio"
            className="textarea"
            value={bio}
            maxLength={500}
            placeholder={t('profile.bioPh')}
            onChange={(e) => setBio(e.target.value)}
          />
          <span className="muted xs" style={{ textAlign: 'right' }}>
            {bio.length}/500
          </span>
        </div>

        {error && <p className="error-text">{error}</p>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>
            {t('create.cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t('common.loading') : t('profile.save')}
          </button>
        </div>
      </form>
    </div>
  )
}
