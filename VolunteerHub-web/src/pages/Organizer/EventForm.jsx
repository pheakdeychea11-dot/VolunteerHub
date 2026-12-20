import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import LocationPicker from '../../components/event/LocationPicker.jsx'
import ImageUpload from '../../components/post/ImageUpload.jsx'
import { useAsync } from '../../hooks/useAsync.js'
import { useLang } from '../../i18n/index.jsx'
import { toast } from '../../services/api.js'
import { categoryName, createCategory, getCategories } from '../../services/categoryService.js'
import { CITIES } from '../../services/eventService.js'
import { createEvent, getEventRaw, updateEvent } from '../../services/organizerService.js'
import { resolveMediaUrl } from '../../utils/image.js'
import { localDate } from '../../utils/mappers.js'

const pad = (n) => String(n).padStart(2, '0')
const timeOf = (d) => `${pad(d.getHours())}:${pad(d.getMinutes())}`

function hoursBetween(start, end) {
  const [h1, m1] = start.split(':').map(Number)
  const [h2, m2] = end.split(':').map(Number)
  const diff = (h2 * 60 + m2 - (h1 * 60 + m1)) / 60
  return diff > 0 ? Math.round(diff * 2) / 2 : 0
}

function tomorrow() {
  const d = new Date()
  d.setDate(d.getDate() + 1)
  return localDate(d)
}

const EMPTY = {
  title: '',
  description: '',
  categoryId: '',
  place: '',
  city: 'Phnom Penh',
  date: tomorrow(),
  start: '07:00',
  end: '11:00',
  hours: 4,
  capacity: 30,
}

export default function EventForm() {
  const { id } = useParams()
  const isEdit = Boolean(id)
  const { t, lang } = useLang()
  const navigate = useNavigate()
  const categories = useAsync(getCategories, [])
  const [newCat, setNewCat] = useState(null)
  const [catBusy, setCatBusy] = useState(false)
  const [catError, setCatError] = useState('')
  const existing = useAsync(() => (isEdit ? getEventRaw(id) : Promise.resolve(null)), [id])

  const [v, setV] = useState(EMPTY)
  const [cover, setCover] = useState(null)
  const [removeCover, setRemoveCover] = useState(false)
  const [pin, setPin] = useState(null)
  const [hoursTouched, setHoursTouched] = useState(isEdit)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const loaded = existing.data
  useEffect(() => {
    if (!loaded) return
    const s = new Date(loaded.starts_at)
    const e = new Date(loaded.ends_at)
    const [place, ...rest] = (loaded.location || '').split(',')
    setV({
      title: loaded.title,
      description: loaded.description,
      categoryId: String(loaded.category?.id ?? ''),
      place: place.trim(),
      city: rest.join(',').trim() || 'Phnom Penh',
      date: localDate(s),
      start: timeOf(s),
      end: timeOf(e),
      hours: loaded.hours,
      capacity: loaded.capacity,
    })
    setPin(loaded.latitude != null ? { lat: loaded.latitude, lng: loaded.longitude } : null)
    setRemoveCover(false)
  }, [loaded])

  const firstCategory = categories.data?.[0]?.id
  const categoryId = v.categoryId || (firstCategory ? String(firstCategory) : '')

  async function addCategory() {
    setCatError('')
    if (!newCat?.en.trim()) return setCatError(t('org.catErrName'))
    setCatBusy(true)
    try {
      const cat = await createCategory(newCat.en.trim(), newCat.km.trim())
      categories.setData((list) => (list?.some((c) => c.id === cat.id) ? list : [...(list || []), cat]))
      setV((old) => ({ ...old, categoryId: String(cat.id) }))
      setNewCat(null)
      toast(t('org.catAdded', { name: categoryName(cat, lang) }))
    } catch (err) {
      setCatError(err.message)
    } finally {
      setCatBusy(false)
    }
  }

  const set = (k) => (e) => {
    const value = e.target.value
    if (k === 'categoryId' && value === '__new') {
      setNewCat({ en: '', km: '' })
      setCatError('')
      return
    }
    setV((old) => {
      const next = { ...old, [k]: value }
      if ((k === 'start' || k === 'end') && !hoursTouched) next.hours = hoursBetween(next.start, next.end)
      return next
    })
    if (k === 'hours') setHoursTouched(true)
  }

  const cities = useMemo(() => (v.city && !CITIES.includes(v.city) ? [...CITIES, v.city] : CITIES), [v.city])

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (!v.title.trim() || !v.description.trim() || !v.place.trim()) return setError(t('org.errRequired'))
    if (hoursBetween(v.start, v.end) <= 0) return setError(t('org.errTime'))
    const startsAt = new Date(`${v.date}T${v.start}`)
    if (!isEdit && startsAt <= new Date()) return setError(t('org.errPast'))

    setBusy(true)
    try {
      const values = {
        title: v.title.trim(),
        description: v.description.trim(),
        categoryId,
        location: [v.place.trim(), v.city].filter(Boolean).join(', '),
        startsAt: `${v.date} ${v.start}`,
        endsAt: `${v.date} ${v.end}`,
        hours: v.hours,
        capacity: v.capacity,
        cover,
        removeCover: removeCover && !cover,
        latitude: pin?.lat ?? '',
        longitude: pin?.lng ?? '',
      }
      if (isEdit) {
        await updateEvent(id, values)
        toast(t('org.saved'))
      } else {
        await createEvent(values)
        toast(t('org.created'))
      }
      navigate('/organizer')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (isEdit && existing.loading) return <div className="page empty">{t('common.loading')}</div>
  if (isEdit && existing.error) return <div className="page empty">{existing.error.message}</div>

  const existingCoverUrl = isEdit && !removeCover ? resolveMediaUrl(loaded?.cover_url) : null

  return (
    <div className="page" style={{ maxWidth: 680 }}>
      <form className="card card-pad event-form" onSubmit={submit} noValidate>
        <h1 style={{ fontSize: 22 }}>{isEdit ? t('org.editTitle') : t('org.createTitle')}</h1>
        {!isEdit && <p className="muted small">{t('org.reviewNote')}</p>}

        <div className="field">
          <label htmlFor="title">{t('org.fTitle')}</label>
          <input id="title" className="input" value={v.title} onChange={set('title')} maxLength={150} placeholder={t('org.fTitlePh')} />
        </div>

        <div className="field">
          <label htmlFor="cat">{t('search.category')}</label>
          <select id="cat" className="select" value={newCat ? '__new' : categoryId} onChange={set('categoryId')}>
            {categories.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name_en === c.name_km ? c.name_en : `${c.name_en} · ${c.name_km}`}
              </option>
            ))}
            <option value="__new">{t('org.catNew')}</option>
          </select>

          {newCat && (
            <div className="new-category">
              <div className="form-row">
                <div className="field">
                  <label htmlFor="cat-en">{t('org.catNameEn')}</label>
                  <input
                    id="cat-en"
                    className="input"
                    placeholder="Animal care"
                    maxLength={50}
                    autoFocus
                    value={newCat.en}
                    onChange={(e) => setNewCat((c) => ({ ...c, en: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCategory())}
                  />
                </div>
                <div className="field">
                  <label htmlFor="cat-km">{t('org.catNameKm')}</label>
                  <input
                    id="cat-km"
                    className="input"
                    placeholder="ថែទាំសត្វ"
                    maxLength={50}
                    value={newCat.km}
                    onChange={(e) => setNewCat((c) => ({ ...c, km: e.target.value }))}
                    onKeyDown={(e) => e.key === 'Enter' && (e.preventDefault(), addCategory())}
                  />
                </div>
              </div>
              {catError && <p className="error-text">{catError}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-outline btn-sm" onClick={() => setNewCat(null)}>
                  {t('create.cancel')}
                </button>
                <button type="button" className="btn btn-dark btn-sm" onClick={addCategory} disabled={catBusy}>
                  {catBusy ? t('common.loading') : t('org.catAdd')}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="field">
          <label htmlFor="desc">{t('event.about')}</label>
          <textarea id="desc" className="textarea" value={v.description} onChange={set('description')} maxLength={5000} placeholder={t('org.fDescPh')} />
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="place">{t('org.fPlace')}</label>
            <input id="place" className="input" value={v.place} onChange={set('place')} maxLength={150} placeholder={t('org.fPlacePh')} />
          </div>
          <div className="field">
            <label htmlFor="city">{t('org.fCity')}</label>
            <select id="city" className="select input" value={v.city} onChange={set('city')}>
              {cities.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="field">
          <span style={{ fontSize: 14, fontWeight: 500 }}>{t('map.label')}</span>
          <LocationPicker value={pin} onChange={setPin} city={v.city} />
        </div>

        <div className="form-row three">
          <div className="field">
            <label htmlFor="date">{t('hours.date')}</label>
            <input id="date" type="date" className="input" value={v.date} min={isEdit ? undefined : localDate(new Date())} onChange={set('date')} />
          </div>
          <div className="field">
            <label htmlFor="start">{t('org.fStart')}</label>
            <input id="start" type="time" className="input" value={v.start} onChange={set('start')} />
          </div>
          <div className="field">
            <label htmlFor="end">{t('org.fEnd')}</label>
            <input id="end" type="time" className="input" value={v.end} onChange={set('end')} />
          </div>
        </div>

        <div className="form-row">
          <div className="field">
            <label htmlFor="hours">{t('org.fHours')}</label>
            <input id="hours" type="number" className="input" min="0.5" max="24" step="0.5" value={v.hours} onChange={set('hours')} />
            <span className="muted xs">{t('org.fHoursHint')}</span>
          </div>
          <div className="field">
            <label htmlFor="cap">{t('org.fCapacity')}</label>
            <input id="cap" type="number" className="input" min="1" max="1000" value={v.capacity} onChange={set('capacity')} />
          </div>
        </div>

        <div className="field">
          <span style={{ fontSize: 14, fontWeight: 500 }}>{t('org.fCover')}</span>
          <ImageUpload
            value={cover}
            onChange={(f) => {
              setCover(f)
              if (f) setRemoveCover(false)
            }}
            existingUrl={existingCoverUrl}
            onRemoveExisting={() => setRemoveCover(true)}
          />
        </div>

        {error && <p className="error-text">{error}</p>}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={() => navigate(-1)}>
            {t('create.cancel')}
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || !categoryId}>
            {busy ? t('common.loading') : isEdit ? t('profile.save') : t('org.submit')}
          </button>
        </div>
      </form>
    </div>
  )
}
