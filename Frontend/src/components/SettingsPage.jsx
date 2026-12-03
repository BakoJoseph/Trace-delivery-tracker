import { useEffect, useRef, useState } from 'react'
import Reveal from './Reveal'
import Icon from './Icon'
import { getUserMessage } from '../services/userMessages'
import { updateProfile } from 'firebase/auth'
import { auth } from '../firebase'
import { fetchProfile, saveProfile, uploadProfilePhoto } from '../services/deliveryApi'

const defaults = {
  name: 'Jordan Davis',
  email: 'jordan.davis@example.com',
  phone: '+234 800 000 0000',
  emailUpdates: true,
  smsUpdates: true,
  pushUpdates: false,
  marketingUpdates: false,
  language: 'English',
  timeZone: 'Africa/Lagos',
}

function readSavedSettings(user) {
  try {
    const saved = JSON.parse(localStorage.getItem(`trace-settings-${user?.uid || 'guest'}`) || '{}')
    return { ...defaults, ...saved, name: user?.displayName || saved.name || defaults.name, email: user?.email || defaults.email }
  } catch {
    return { ...defaults, name: user?.displayName || defaults.name, email: user?.email || defaults.email }
  }
}

function PreferenceToggle({ title, description, checked, onChange }) {
  return <label className="preference-toggle"><span><strong>{title}</strong><small>{description}</small></span><input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} /><span className="toggle-track" aria-hidden="true"><i /></span></label>
}

function PreferenceSelect({ id, label, value, options, onChange }) {
  const [open, setOpen] = useState(false)
  const fieldRef = useRef(null)
  const selectedOption = options.find((option) => option.value === value) || options[0]

  useEffect(() => {
    if (!open) return undefined
    const closeOnOutsideClick = (event) => {
      if (!fieldRef.current?.contains(event.target)) setOpen(false)
    }
    const closeOnEscape = (event) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    document.addEventListener('keydown', closeOnEscape)
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick)
      document.removeEventListener('keydown', closeOnEscape)
    }
  }, [open])

  return <div className={`custom-select-field ${open ? 'is-open' : ''}`} ref={fieldRef}>
    <label id={`${id}-label`}>{label}</label>
    <button id={id} className="custom-select-trigger" type="button" role="combobox" aria-labelledby={`${id}-label`} aria-controls={`${id}-options`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)} onKeyDown={(event) => { if (event.key === 'ArrowDown') setOpen(true) }}>
      <span>{selectedOption.label}</span><Icon name="chevronDown" size={16}/>
    </button>
    {open && <div className="custom-select-menu" id={`${id}-options`} role="listbox" aria-labelledby={`${id}-label`}>
      {options.map((option) => <button key={option.value} className={`custom-select-option ${option.value === value ? 'selected' : ''}`} type="button" role="option" aria-selected={option.value === value} onClick={() => { onChange(option.value); setOpen(false) }}><span>{option.label}</span>{option.value === value && <Icon name="check" size={15}/>}</button>)}
    </div>}
  </div>
}

export default function SettingsPage({ user, onProfileUpdated }) {
  const [settings, setSettings] = useState(() => readSavedSettings(user))
  const [saved, setSaved] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')
  const [photoFile, setPhotoFile] = useState(null)
  const [photoPreview, setPhotoPreview] = useState(user?.photoURL || '')

  useEffect(() => {
    fetchProfile().then((profile) => setSettings((current) => ({ ...current, phone: profile.phoneNumber || '' }))).catch(() => {})
  }, [user?.uid])

  function update(field, value) {
    setSaved(false)
    setSettings((current) => ({ ...current, [field]: value }))
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) { setSaveError('Choose an image file.'); return }
    if (file.size > 5 * 1024 * 1024) { setSaveError('Choose an image smaller than 5 MB.'); return }
    setSaveError('')
    setPhotoFile(file)
    setPhotoPreview(URL.createObjectURL(file))
    setSaved(false)
  }

  async function saveSettings(event) {
    event.preventDefault()
    setSaving(true)
    setSaveError('')
    try {
      let photoURL = user?.photoURL || null
      if (photoFile) {
        const uploaded = await uploadProfilePhoto(photoFile)
        photoURL = uploaded.photoUrl
      }
      if (auth?.currentUser) await updateProfile(auth.currentUser, { displayName: settings.name.trim(), photoURL })
      await saveProfile({ phoneNumber: settings.phone.trim() })
      localStorage.setItem(`trace-settings-${user?.uid || 'guest'}`, JSON.stringify({ ...settings, email: user?.email || settings.email }))
      await auth.currentUser?.reload()
      onProfileUpdated?.({ uid: user.uid, email: user.email, displayName: settings.name.trim(), photoURL, phoneNumber: user.phoneNumber, providerData: user.providerData })
      setPhotoFile(null)
      setSaved(true)
    } catch (error) {
      setSaved(false)
      setSaveError(getUserMessage(error, 'We couldn’t save your profile right now. Please try again.'))
    } finally {
      setSaving(false)
    }
  }

  return <div className="page-content settings-page">
    <Reveal className="page-intro">
      <div>
        <div className="section-kicker">YOUR ACCOUNT</div>
        <h1>Settings</h1>
        <p>Manage your profile and how Trace keeps you updated.</p>
      </div>
    </Reveal>
    <form onSubmit={saveSettings}>
      <Reveal className="panel settings-panel" delay={0.12}>
        <div className="settings-section-heading"><div className="settings-section-icon"><Icon name="user" size={17} /></div><div><h2>Profile information</h2><p>Update the details connected to your account.</p></div></div>
        <div className="profile-photo-editor"><div className="profile-photo-preview">{photoPreview ? <img src={photoPreview} alt="Profile preview"/> : <span>{(settings.name || user?.email || 'T').slice(0, 1).toUpperCase()}</span>}</div><div><strong>Profile photo</strong><p>Choose an image up to 5 MB.</p><label className="photo-picker-button">Choose photo<input type="file" accept="image/*" onChange={choosePhoto}/></label></div></div>
        <div className="profile-fields"><label>Full name<input value={settings.name} onChange={(event) => update('name', event.target.value)} autoComplete="name" /></label><label>Email address<input type="email" value={user?.email || settings.email} readOnly autoComplete="email" /></label><label>Phone number<input type="tel" value={settings.phone} onChange={(event) => update('phone', event.target.value)} autoComplete="tel" placeholder="Add a phone number" /></label></div>
      </Reveal>
      <Reveal className="panel settings-panel" delay={0.25}>
        <div className="settings-section-heading"><div className="settings-section-icon orange"><Icon name="bell" size={17} /></div><div><h2>Notifications</h2><p>Choose which delivery updates you’d like to receive.</p></div></div>
        <div className="preference-list"><PreferenceToggle title="Email updates" description="Shipment progress and delivery confirmations" checked={settings.emailUpdates} onChange={(value) => update('emailUpdates', value)} /><PreferenceToggle title="SMS updates" description="Time-sensitive delivery notifications by text" checked={settings.smsUpdates} onChange={(value) => update('smsUpdates', value)} /><PreferenceToggle title="Push notifications" description="Updates from Trace on this device" checked={settings.pushUpdates} onChange={(value) => update('pushUpdates', value)} /><PreferenceToggle title="Product news" description="Occasional tips and news from Trace" checked={settings.marketingUpdates} onChange={(value) => update('marketingUpdates', value)} /></div>
      </Reveal>
      <Reveal className="panel settings-panel" delay={0.38}>
        <div className="settings-section-heading"><div className="settings-section-icon green"><Icon name="globe" size={17} /></div><div><h2>Regional preferences</h2><p>Set the language and time zone used for delivery updates.</p></div></div>
        <div className="profile-fields regional-fields"><PreferenceSelect id="language-select" label="Language" value={settings.language} onChange={(value) => update('language', value)} options={[{ value: 'English', label: 'English' }, { value: 'French', label: 'French' }]}/><PreferenceSelect id="timezone-select" label="Time zone" value={settings.timeZone} onChange={(value) => update('timeZone', value)} options={[{ value: 'Africa/Lagos', label: 'West Africa Time (Lagos)' }, { value: 'UTC', label: 'Coordinated Universal Time (UTC)' }]}/></div>
      </Reveal>
      <div className="settings-save-row">{saved && <span className="save-confirmation"><Icon name="check" size={15} />Profile saved</span>}{saveError && <span className="settings-save-error" role="alert">{saveError}</span>}<button className="save-button" type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save settings'} {!saving && <Icon name="arrow" size={15} />}</button></div>
    </form>
  </div>
}
