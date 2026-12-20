import { useState } from 'react'
import { toast } from '../../services/api.js'
import { submitBugReport } from '../../services/postService.js'
import ImageUpload from '../post/ImageUpload.jsx'
import Icon from './Icon.jsx'

export default function BugReportModal({ open, onClose }) {
  const [message, setMessage] = useState('')
  const [screenshot, setScreenshot] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  if (!open) return null

  async function submit(e) {
    e.preventDefault()
    setError('')
    if (message.trim().length < 5) {
      setError('Please describe the issue in at least 5 characters.')
      return
    }
    setBusy(true)
    try {
      await submitBugReport({
        message: message.trim(),
        pageUrl: window.location.pathname + window.location.search,
        screenshot,
      })
      toast('Thanks! Your bug report was sent to the VolunteerHub team.')
      setMessage('')
      setScreenshot(null)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" onClick={onClose}>
      <form className="card card-pad modal-card" onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="modal-head">
          <h3>Report a bug or feedback</h3>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>
        <p className="muted small">Tell us what happened and optionally attach a screenshot.</p>
        <textarea
          className="textarea"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Describe what went wrong or what we can improve…"
          maxLength={2000}
          autoFocus
        />
        <ImageUpload value={screenshot} onChange={setScreenshot} showFilters={false} compact label="Attach screenshot (optional)" />
        {error && <p className="error-text">{error}</p>}
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          <button type="button" className="btn btn-outline" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={busy || message.trim().length < 5}>
            {busy ? 'Sending…' : 'Send report'}
          </button>
        </div>
      </form>
    </div>
  )
}
