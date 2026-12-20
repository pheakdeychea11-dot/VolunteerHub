import { useEffect, useState } from 'react'
import Icon from './Icon.jsx'

/** Open the global photo lightbox from anywhere in the app. */
export function openLightbox(src, caption = '') {
  if (!src) return
  window.dispatchEvent(new CustomEvent('vh-lightbox', { detail: { src, caption } }))
}

export default function PhotoLightbox() {
  const [item, setItem] = useState(null)

  useEffect(() => {
    const onOpen = (e) => setItem(e.detail)
    window.addEventListener('vh-lightbox', onOpen)
    return () => window.removeEventListener('vh-lightbox', onOpen)
  }, [])

  useEffect(() => {
    if (!item) return
    const onKey = (e) => {
      if (e.key === 'Escape') setItem(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [item])

  if (!item) return null

  return (
    <div className="lightbox-backdrop" role="dialog" aria-modal="true" onClick={() => setItem(null)}>
      <div className="lightbox-frame" onClick={(e) => e.stopPropagation()}>
        <div className="lightbox-bar">
          <span className="lightbox-caption">{item.caption || 'Photo'}</span>
          <div style={{ display: 'flex', gap: 8 }}>
            <a
              href={item.src}
              download
              target="_blank"
              rel="noreferrer"
              className="btn btn-dark btn-sm"
              title="Open original"
            >
              <Icon name="download" size={15} />
            </a>
            <button type="button" className="btn btn-dark btn-sm" onClick={() => setItem(null)} aria-label="Close">
              <Icon name="x" size={16} />
            </button>
          </div>
        </div>
        <img src={item.src} alt={item.caption || ''} className="lightbox-img" />
      </div>
    </div>
  )
}
