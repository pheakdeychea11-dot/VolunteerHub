import { useEffect, useMemo, useRef, useState } from 'react'
import { useLang } from '../../i18n/index.jsx'
import { getFilterCss, PHOTO_FILTERS, shrinkImage } from '../../utils/image.js'
import Icon from '../ui/Icon.jsx'

/**
 * Upgraded Photo Studio uploader:
 * - Click to browse, drag-and-drop, or paste an image from clipboard
 * - Built-in Photo Studio filters baked into the uploaded JPEG
 * - Supports existingUrl + onRemoveExisting when editing posts/events
 */
export default function ImageUpload({
  value,
  onChange,
  existingUrl = null,
  onRemoveExisting = null,
  maxSize = 1600,
  showFilters = true,
  compact = false,
  label = null,
}) {
  const { t } = useLang()
  const inputRef = useRef(null)
  const rawFileRef = useRef(null)
  const [dragging, setDragging] = useState(false)
  const [filterId, setFilterId] = useState('original')
  const [processing, setProcessing] = useState(false)
  const [localError, setLocalError] = useState('')

  const preview = useMemo(() => (value ? URL.createObjectURL(value) : null), [value])
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  async function processFile(file, nextFilter = 'original') {
    if (!file) return
    setLocalError('')
    setProcessing(true)
    try {
      rawFileRef.current = file
      setFilterId(nextFilter)
      const processed = await shrinkImage(file, maxSize, 0.86, nextFilter)
      onChange(processed)
    } catch (err) {
      setLocalError(err.message)
    } finally {
      setProcessing(false)
    }
  }

  async function applyFilter(nextFilter) {
    setFilterId(nextFilter)
    if (!rawFileRef.current) return
    setProcessing(true)
    try {
      const processed = await shrinkImage(rawFileRef.current, maxSize, 0.86, nextFilter)
      onChange(processed)
    } catch (err) {
      setLocalError(err.message)
    } finally {
      setProcessing(false)
    }
  }

  function handleClear() {
    rawFileRef.current = null
    setFilterId('original')
    setLocalError('')
    onChange(null)
  }

  function onDrop(e) {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer?.files?.[0]
    if (file) processFile(file, 'original')
  }

  function onPaste(e) {
    const item = Array.from(e.clipboardData?.items || []).find((i) => i.type.startsWith('image/'))
    if (item) {
      const file = item.getAsFile()
      if (file) processFile(file, 'original')
    }
  }

  const displayUrl = preview || existingUrl

  return (
    <div className="photo-studio" onPaste={onPaste}>
      {displayUrl ? (
        <div className="upload-preview-wrap">
          <div className="upload-preview">
            <img
              src={displayUrl}
              alt="Selected"
              style={preview ? { filter: processing ? 'opacity(0.6)' : 'none' } : undefined}
            />
            <div className="upload-preview-actions">
              <button
                type="button"
                className="btn btn-dark btn-sm"
                onClick={() => inputRef.current?.click()}
                disabled={processing}
              >
                <Icon name="camera" size={14} /> Change
              </button>
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => (preview ? handleClear() : onRemoveExisting?.())}
                disabled={processing}
              >
                <Icon name="x" size={14} /> {t('create.remove')}
              </button>
            </div>
          </div>

          {showFilters && preview && rawFileRef.current && (
            <div className="filter-strip" aria-label="Photo filters">
              {PHOTO_FILTERS.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  className={`filter-pill ${filterId === f.id ? 'active' : ''}`}
                  onClick={() => applyFilter(f.id)}
                  disabled={processing}
                >
                  <span
                    className="filter-dot"
                    style={{ backgroundImage: `url(${preview})`, filter: getFilterCss(f.id) }}
                  />
                  {f.label}
                </button>
              ))}
            </div>
          )}
        </div>
      ) : (
        <button
          type="button"
          className={`upload-drop ${dragging ? 'dragging' : ''} ${compact ? 'compact' : ''}`}
          style={{ width: '100%' }}
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
        >
          <span className="upload-icon-ring">
            <Icon name="camera" size={compact ? 20 : 26} strokeWidth={1.6} />
          </span>
          <p className="upload-title">{processing ? t('common.loading') : label || t('create.addPhoto')}</p>
          {!compact && <span className="muted xs">Drag &amp; drop, click to browse, or paste (JPG, PNG, WebP)</span>}
        </button>
      )}

      {localError && (
        <p className="error-text" style={{ marginTop: 6 }}>
          {localError}
        </p>
      )}

      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) processFile(f, 'original')
          e.target.value = ''
        }}
      />
    </div>
  )
}
