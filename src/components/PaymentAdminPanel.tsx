import { useEffect, useState, type FormEvent } from 'react'
import { Check, Plus, Save, Trash2 } from 'lucide-react'
import { PaymentReviewPanel } from './PaymentReviewPanel'
import { ApiRequestError } from '../services/http'
import {
  getAdminPaymentSettings,
  saveAdminPaymentSettings,
  type PaymentMethod,
  type PaymentMethodType,
  type PaymentSettings,
} from '../services/payments'

const emptySettings: PaymentSettings = {
  enabled: false,
  amount: 0,
  currency: 'ETB',
  accessDurationDays: 30,
  detailsVisibilityMinutes: 10,
  methods: [],
}

function emptyMethod(type: PaymentMethodType, index: number): PaymentMethod {
  const label = type === 'telebirr' ? 'Telebirr' : type === 'mobile_banking' ? 'Mobile banking' : 'Bank transfer'
  return {
    type,
    label,
    institutionName: null,
    accountHolder: '',
    recipientValue: '',
    instructions: '',
    isEnabled: true,
    displayOrder: index,
  }
}

export function PaymentAdminPanel() {
  const [settings, setSettings] = useState<PaymentSettings>(emptySettings)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    let active = true
    void getAdminPaymentSettings().then((loaded) => {
      if (active) setSettings(loaded)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof ApiRequestError ? loadError.message : 'Could not load payment settings.')
    }).finally(() => {
      if (active) setLoading(false)
    })
    return () => { active = false }
  }, [])

  function updateMethod(index: number, patch: Partial<PaymentMethod>) {
    setSettings((current) => ({
      ...current,
      methods: current.methods.map((method, methodIndex) => methodIndex === index ? { ...method, ...patch } : method),
    }))
  }

  async function saveSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError('')
    setNotice('')
    try {
      setSettings(await saveAdminPaymentSettings(settings))
      setNotice('Payment settings saved.')
    } catch (saveError) {
      setError(saveError instanceof ApiRequestError ? saveError.message : 'Could not save payment settings.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <div className="empty-state">Loading payment settings…</div>

  return (
    <div className="payment-admin">
      {error && <div className="admin-message error" role="alert">{error}</div>}
      {notice && <div className="admin-message success" role="status"><Check size={15} />{notice}</div>}
      <form className="payment-card payment-settings-form" onSubmit={(event) => { void saveSettings(event) }}>
        <div className="section-heading"><div><h2>Payment access settings</h2><p>Payments are off by default. Existing free student accounts stay free.</p></div></div>
        <label className="payment-admin-toggle"><input id="payment-enabled" name="paymentEnabled" type="checkbox" checked={settings.enabled} onChange={(event) => setSettings((current) => ({ ...current, enabled: event.target.checked }))} /><span><strong>Require payment for new registrations</strong><small>New users need reviewer approval before learning access is enabled.</small></span></label>
        <div className="payment-admin-fields">
          <label className="payment-admin-field"><span>Registration amount</span><input id="payment-amount" name="paymentAmount" className="auth-input" type="number" min="0" max="100000000" step="0.01" value={settings.amount} onChange={(event) => setSettings((current) => ({ ...current, amount: event.target.value }))} /></label>
          <label className="payment-admin-field"><span>Currency code</span><input id="payment-currency" name="paymentCurrency" className="auth-input" maxLength={3} pattern="[A-Z]{3}" required value={settings.currency} onChange={(event) => setSettings((current) => ({ ...current, currency: event.target.value.toUpperCase() }))} /></label>
          <label className="payment-admin-field"><span>Access duration (days)</span><input id="payment-access-duration" name="paymentAccessDuration" className="auth-input" type="number" min="1" max="3650" step="1" required value={settings.accessDurationDays} onChange={(event) => setSettings((current) => ({ ...current, accessDurationDays: Number(event.target.value) }))} /></label>
          <label className="payment-admin-field"><span>Account detail visibility (minutes)</span><input id="payment-details-visibility" name="paymentDetailsVisibility" className="auth-input" type="number" min="1" max="1440" step="1" required value={settings.detailsVisibilityMinutes} onChange={(event) => setSettings((current) => ({ ...current, detailsVisibilityMinutes: Number(event.target.value) }))} /></label>
        </div>

        <div className="payment-admin-method-heading"><div><h3>Payment recipients</h3><p>Numbers and account details are hidden until a student requests them.</p></div>
          <div className="payment-admin-add">
            <button className="secondary-button" type="button" onClick={() => setSettings((current) => ({ ...current, methods: [...current.methods, emptyMethod('telebirr', current.methods.length)] }))}><Plus size={14} />Telebirr</button>
            <button className="secondary-button" type="button" onClick={() => setSettings((current) => ({ ...current, methods: [...current.methods, emptyMethod('mobile_banking', current.methods.length)] }))}><Plus size={14} />Mobile bank</button>
            <button className="secondary-button" type="button" onClick={() => setSettings((current) => ({ ...current, methods: [...current.methods, emptyMethod('bank_transfer', current.methods.length)] }))}><Plus size={14} />Bank transfer</button>
          </div>
        </div>
        {settings.methods.length === 0 ? <p className="payment-empty-methods">Add at least one payment method before enabling payments.</p>
          : <div className="payment-admin-methods">{settings.methods.map((method, index) => (
            <fieldset className="payment-admin-method" key={method.id ?? `method-${index}`}>
              <legend>{method.label || 'Payment method'}</legend>
              <div className="payment-admin-fields">
                <label className="payment-admin-field"><span>Method type</span><select id={`payment-method-type-${index}`} name={`paymentMethodType-${index}`} className="auth-input" value={method.type} onChange={(event) => updateMethod(index, { type: event.target.value as PaymentMethodType })}>
                  <option value="telebirr">Telebirr</option><option value="mobile_banking">Mobile banking</option><option value="bank_transfer">Bank transfer</option>
                </select></label>
                <label className="payment-admin-field"><span>Display name</span><input id={`payment-method-label-${index}`} name={`paymentMethodLabel-${index}`} className="auth-input" required maxLength={80} value={method.label} onChange={(event) => updateMethod(index, { label: event.target.value })} /></label>
                <label className="payment-admin-field"><span>Bank / service name (optional)</span><input id={`payment-method-institution-${index}`} name={`paymentMethodInstitution-${index}`} className="auth-input" maxLength={120} value={method.institutionName ?? ''} onChange={(event) => updateMethod(index, { institutionName: event.target.value || null })} /></label>
                <label className="payment-admin-field"><span>Account holder</span><input id={`payment-method-holder-${index}`} name={`paymentMethodHolder-${index}`} className="auth-input" required maxLength={120} value={method.accountHolder} onChange={(event) => updateMethod(index, { accountHolder: event.target.value })} /></label>
                <label className="payment-admin-field"><span>Account number / Telebirr phone</span><input id={`payment-method-recipient-${index}`} name={`paymentMethodRecipient-${index}`} className="auth-input" required maxLength={120} value={method.recipientValue} onChange={(event) => updateMethod(index, { recipientValue: event.target.value })} /></label>
                <label className="payment-admin-field"><span>Payment instructions</span><input id={`payment-method-instructions-${index}`} name={`paymentMethodInstructions-${index}`} className="auth-input" maxLength={1000} value={method.instructions} onChange={(event) => updateMethod(index, { instructions: event.target.value })} /></label>
              </div>
              <div className="payment-admin-method-actions">
                <label className="admin-checkbox"><input id={`payment-method-enabled-${index}`} name={`paymentMethodEnabled-${index}`} type="checkbox" checked={method.isEnabled} onChange={(event) => updateMethod(index, { isEnabled: event.target.checked })} />Available to students</label>
                <button className="admin-delete-button" type="button" aria-label={`Remove ${method.label}`} title="Remove method" onClick={() => setSettings((current) => ({ ...current, methods: current.methods.filter((_, methodIndex) => methodIndex !== index) }))}><Trash2 size={15} /></button>
              </div>
            </fieldset>
          ))}</div>}
        <div className="admin-form-actions"><button className="primary-button" type="submit" disabled={saving}><Save size={16} />{saving ? 'Saving…' : 'Save payment settings'}</button></div>
      </form>
      <PaymentReviewPanel />
    </div>
  )
}
