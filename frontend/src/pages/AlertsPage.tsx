import React, { useEffect, useState } from 'react';
import {
 AlertTriangle,
 CheckCircle2,
 Clock,
 ExternalLink,
 Mail,
 MapPin,
 MessageSquare,
 RefreshCw,
 Send,
 ShieldCheck,
} from 'lucide-react';
import { api } from '../api/client';
import { RiskBadge } from '../components/Badges';
import { MapFocusButton } from '../components/MapFocusButton';
import type {
 AlertNotification,
 AppSettings,
 DetectionRecord,
 MapFocusTarget,
 RiskCategory,
} from '../types';
import { mapTargetFromAlert } from '../utils/mapFocus';

const cardCls = 'rounded-md bg-white border border-[#d7dfdc] p-5';
const inputCls =
 'w-full rounded-lg border border-[#c8d5d1] bg-[#f6f7f5] px-3 py-2 text-xs text-[#142625] focus:border-[#1f6a5a] focus:outline-none focus:ring-2 focus:ring-[#1f6a5a]/15';

function formatDateTime(value: string | null): string {
 if (!value) return '—';
 const parsed = new Date(value);
 return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleString();
}

function deliveryLabel(status: string): string {
 if (status === 'demo_not_sent') return 'Demo notification – not sent';
 if (status === 'provider_accepted') return 'Provider accepted · delivery unconfirmed';
 if (status === 'failed') return 'Failed';
 return status.replace(/_/g, ' ');
}

function deliveryClass(status: string): string {
 if (status === 'demo_not_sent') return 'bg-[#edf5f2] text-[#185447] border-[#b9d5ce]';
 if (status === 'provider_accepted') return 'bg-[#eaf3f5] text-[#2f6b78] border-[#bcd8de]';
 if (status === 'failed') return 'bg-[#fbf1f1] text-[#b84a4a] border-[#efcaca]';
 return 'bg-[#f0f3f1] text-[#3f5250] border-[#c8d5d1]';
}

function approvalClass(status: string): string {
 if (status === 'pending_approval') return 'bg-[#fbf6ea] text-[#9a6708] border-[#ead9a8]';
 if (status === 'approved') return 'bg-[#edf5f2] text-[#185447] border-[#b9d5ce]';
 return 'bg-[#f0f3f1] text-[#3f5250] border-[#c8d5d1]';
}

interface AlertsPageProps {
 onViewOnMap: (target: MapFocusTarget) => void;
}

function AlertDetails({
 alert,
 demoMode,
 mapTarget,
 onViewOnMap,
}: {
 alert: AlertNotification;
 demoMode: boolean;
 mapTarget: MapFocusTarget | null;
 onViewOnMap: (target: MapFocusTarget) => void;
}) {
 return (
 <div className="space-y-3">
 <div className="flex flex-wrap items-center gap-2">
 <span className={`px-2 py-0.5 rounded-md border text-[10px] uppercase tracking-wide ${approvalClass(alert.approval_status)}`}>
 {alert.approval_status.replace('_', ' ')}
 </span>
 <RiskBadge category={alert.severity} score={alert.risk_score} />
 {alert.is_demo && (
 <span className="px-2 py-0.5 rounded-md bg-[#edf5f2] border border-[#b9d5ce] text-[#185447] text-[10px] uppercase tracking-wide">
 {demoMode ? 'Synthetic demo' : 'Demo record'}
 </span>
 )}
 </div>

 <div className="grid grid-cols-2 md:grid-cols-4 gap-3 text-[11px]">
 <div>
 <div className="text-[#4b5f5d]">Alert ID</div>
 <div className="font-mono text-[#142625] break-all">{alert.alert_code}</div>
 </div>
 <div>
 <div className="text-[#4b5f5d]">District</div>
 <div className="text-[#142625]">{alert.district}, Tamil Nadu</div>
 </div>
 <div>
 <div className="text-[#4b5f5d] flex items-center gap-1">
 <MapPin className="w-3 h-3" /> Coordinates
 </div>
 <div className="font-mono text-[#142625]">
 {alert.latitude.toFixed(5)}, {alert.longitude.toFixed(5)}
 </div>
 </div>
 <div>
 <div className="text-[#4b5f5d]">Detection date</div>
 <div className="text-[#142625]">{alert.detection_date}</div>
 </div>
 </div>

 <p className="text-[11px] text-[#3f5250] leading-relaxed bg-[#f6f7f5] border border-[#d7dfdc] rounded-lg p-2.5">
 {alert.summary}
 </p>

 <div className="flex flex-wrap items-center gap-3">
 <MapFocusButton target={mapTarget} onViewOnMap={onViewOnMap} />
 {alert.detection_id !== null && (
 <a
 href={api.evidencePdfUrl(alert.detection_id)}
 target="_blank"
 rel="noreferrer"
 className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#1f6a5a] hover:text-[#173f36]"
 >
 <ExternalLink className="w-3.5 h-3.5" /> Open evidence PDF for detection #{alert.detection_id}
 </a>
 )}
 </div>
 </div>
 );
}

export const AlertsPage: React.FC<AlertsPageProps> = ({ onViewOnMap }) => {
 const [alerts, setAlerts] = useState<AlertNotification[]>([]);
 const [detections, setDetections] = useState<DetectionRecord[]>([]);
 const [settings, setSettings] = useState<AppSettings | null>(null);
 const [selectedDetectionId, setSelectedDetectionId] = useState('');
 const [severity, setSeverity] = useState<RiskCategory | ''>('');
 const [note, setNote] = useState('');
 const [adminToken, setAdminToken] = useState('');
 const [approver, setApprover] = useState('');
 const [approvalNotes, setApprovalNotes] = useState<Record<number, string>>({});
 const [acknowledged, setAcknowledged] = useState<Record<number, boolean>>({});
 const [loading, setLoading] = useState(true);
 const [error, setError] = useState<string | null>(null);
 const [message, setMessage] = useState<string | null>(null);
 const [busy, setBusy] = useState<string | number | null>(null);

 const load = async (token = adminToken, actor = approver) => {
 setLoading(true);
 setError(null);
 try {
 const [alertRows, detectionRows, appSettings] = await Promise.all([
 api.getAlerts(token, actor),
 api.getDetections(),
 api.getSettings(),
 ]);
 setAlerts(alertRows);
 setDetections(detectionRows);
 setSettings(appSettings);
 if (!approver) setApprover(appSettings.profile.display_name);
 if (!selectedDetectionId && detectionRows.length > 0) setSelectedDetectionId(String(detectionRows[0].id));
 } catch (err) {
 setError(err instanceof Error ? err.message : 'Failed to load alert records.');
 } finally {
 setLoading(false);
 }
 };

 useEffect(() => {
 void load();
 // eslint-disable-next-line react-hooks/exhaustive-deps
 }, []);

 const handleCreate = async (event: React.FormEvent) => {
 event.preventDefault();
 setError(null);
 setMessage(null);
 if (!selectedDetectionId) {
 setError('Select a detection record first.');
 return;
 }
 setBusy('create');
 try {
 const created = await api.createAlert(
 {
 detection_id: Number(selectedDetectionId),
 severity: severity || undefined,
 note: note.trim() || undefined,
 },
 adminToken,
 approver
 );
 setAlerts((prev) => [created, ...prev]);
 setNote('');
 setSeverity('');
 setMessage('Alert drafted and held for manual approval. No notification has been sent.');
 } catch (err) {
 setError(err instanceof Error ? err.message : 'Failed to draft alert.');
 } finally {
 setBusy(null);
 }
 };

 const handleDecision = async (alert: AlertNotification, decision: 'approve' | 'cancel') => {
 setError(null);
 setMessage(null);
 if (decision === 'approve' && !acknowledged[alert.id]) {
 setError('Confirm that you reviewed the alert before approving notification.');
 return;
 }
 setBusy(alert.id);
 try {
 const updated =
 decision === 'approve'
 ? await api.approveAlert(
 alert.id,
 {
 approved_by: approver.trim() || settings?.profile.display_name || 'Administrator',
 note: approvalNotes[alert.id]?.trim() || '',
 },
 adminToken,
 approver
 )
 : await api.cancelAlert(alert.id, adminToken, approver);
 setAlerts((prev) => prev.map((a) => (a.id === alert.id ? updated : a)));
 setAcknowledged((prev) => ({ ...prev, [alert.id]: false }));
 setApprovalNotes((prev) => ({ ...prev, [alert.id]: '' }));
 setMessage(
 decision === 'cancel'
 ? 'Alert cancelled. No notification was sent.'
 : settings?.demo_mode
 ? 'Approved. Demo notification records were created; nothing was sent.'
 : 'Approved. Provider responses were recorded in history; final delivery is not confirmed.'
 );
 } catch (err) {
 setError(err instanceof Error ? err.message : 'Failed to update alert.');
 } finally {
 setBusy(null);
 }
 };

 const pending = alerts.filter((a) => a.approval_status === 'pending_approval');
 const history = alerts.filter((a) => a.approval_status !== 'pending_approval');
 const demoMode = settings?.demo_mode ?? true;

 return (
 <div className="space-y-6 max-w-7xl">
 <div className="flex flex-wrap items-center justify-between gap-3">
 <div>
 <h2 className="text-lg font-semibold text-[#142625]">Alerts & Notifications</h2>
 <p className="text-xs text-[#4b5f5d] mt-1">
 Draft alerts from detections, review them manually, and inspect SMS/email delivery history.
 </p>
 </div>
 <button
 onClick={() => void load()}
 disabled={loading}
 className="inline-flex items-center gap-2 rounded-lg border border-[#c8d5d1] bg-white hover:bg-[#f0f3f1] text-[#1f3331] px-3 py-2 text-xs font-semibold disabled:opacity-50"
 >
 <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
 {loading ? 'Loading…' : 'Refresh'}
 </button>
 </div>

 <div className="rounded-lg bg-[#edf5f2] border border-[#b9d5ce] px-4 py-3 text-xs text-[#173f36] flex flex-wrap items-center gap-x-4 gap-y-1">
 <span className="font-semibold">Demonstration scope: Tamil Nadu, India</span>
 <span>Alerts are derived from SYNTHETIC detections and are not reports of verified illegal mining.</span>
 <span className="font-semibold">Demo notifications are labelled “Demo notification – not sent”.</span>
 </div>

 {error && (
 <div className="rounded-lg bg-[#fbf1f1] border border-[#efcaca] px-4 py-3 text-xs text-[#b84a4a] flex items-start gap-2">
 <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" /> {error}
 </div>
 )}
 {message && (
 <div className="rounded-lg bg-[#edf5f2] border border-[#b9d5ce] px-4 py-3 text-xs text-[#185447] flex items-start gap-2">
 <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /> {message}
 </div>
 )}

 <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
 <section className={`${cardCls} xl:col-span-1 space-y-4`}>
 <div>
 <h3 className="text-sm font-semibold text-[#142625] flex items-center gap-2">
 <Send className="w-4 h-4 text-[#1f6a5a]" /> Draft alert
 </h3>
 <p className="text-[11px] text-[#4b5f5d] mt-1">
 A draft stays pending until an administrator explicitly approves it.
 </p>
 </div>

 <form onSubmit={handleCreate} className="space-y-3">
 <label className="block">
 <span className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Detection record</span>
 <select
 className={inputCls}
 value={selectedDetectionId}
 onChange={(e) => setSelectedDetectionId(e.target.value)}
 required
 >
 <option value="">Select a detection…</option>
 {detections.map((det) => (
 <option key={det.id} value={det.id}>
 #{det.id} · {det.district} · {det.risk_category} · {det.after_date}
 </option>
 ))}
 </select>
 </label>

 <label className="block">
 <span className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Severity override (optional)</span>
 <select
 className={inputCls}
 value={severity}
 onChange={(e) => setSeverity(e.target.value as RiskCategory | '')}
 >
 <option value="">Derive from risk threshold</option>
 {['low', 'medium', 'high', 'critical'].map((s) => (
 <option key={s} value={s}>
 {s}
 </option>
 ))}
 </select>
 </label>

 <label className="block">
 <span className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Reviewer note (optional)</span>
 <textarea
 className={`${inputCls} min-h-[72px] resize-y`}
 value={note}
 onChange={(e) => setNote(e.target.value)}
 placeholder="Context for the approver"
 maxLength={500}
 />
 </label>

 <button
 type="submit"
 disabled={busy === 'create' || detections.length === 0}
 className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#1f6a5a] hover:bg-[#185447] text-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
 >
 <Send className="w-3.5 h-3.5" />
 {busy === 'create' ? 'Drafting…' : 'Draft alert for review'}
 </button>
 </form>

 <div className="border-t border-[#d7dfdc] pt-4 space-y-3">
 <h3 className="text-sm font-semibold text-[#142625] flex items-center gap-2">
 <ShieldCheck className="w-4 h-4 text-[#1f6a5a]" /> Administrator access
 </h3>
 <label className="block">
 <span className="block text-[11px] font-medium text-[#4b5f5d] mb-1">Reviewer name</span>
 <input
 className={inputCls}
 value={approver}
 onChange={(e) => setApprover(e.target.value)}
 placeholder="Name recorded on approval"
 />
 </label>
 <label className="block">
 <span className="block text-[11px] font-medium text-[#4b5f5d] mb-1">
 X-Admin-Token {demoMode ? '(not required in demo mode)' : '(required in production)'}
 </span>
 <input
 type="password"
 autoComplete="off"
 className={inputCls}
 value={adminToken}
 onChange={(e) => setAdminToken(e.target.value)}
 placeholder="Session-only token"
 />
 </label>
 <p className="text-[10px] text-[#4b5f5d] leading-relaxed">
 The token is sent as a request header only. It is never stored in the demo database or browser storage.
 </p>
 </div>
 </section>

 <section className={`${cardCls} xl:col-span-2`}>
 <div className="flex items-center justify-between gap-3 mb-4">
 <h3 className="text-sm font-semibold text-[#142625] flex items-center gap-2">
 <Clock className="w-4 h-4 text-[#1f6a5a]" /> Review queue
 <span className="px-2 py-0.5 rounded-md bg-[#fbf6ea] border border-[#ead9a8] text-[#9a6708] text-[10px]">
 {pending.length} pending
 </span>
 </h3>
 </div>

 {pending.length === 0 ? (
 <p className="text-xs text-[#4b5f5d] rounded-lg border border-dashed border-[#c8d5d1] bg-[#f6f7f5] px-4 py-6 text-center">
 No alerts are awaiting approval.
 </p>
 ) : (
 <div className="space-y-4">
 {pending.map((alert) => (
 <div key={alert.id} className="rounded-lg border border-[#d7dfdc] bg-[#f6f7f5] p-4">
 <AlertDetails
 alert={alert}
 demoMode={demoMode}
 mapTarget={mapTargetFromAlert(alert, detections)}
 onViewOnMap={onViewOnMap}
 />
 <div className="mt-4 border-t border-[#d7dfdc] pt-3 space-y-3">
 <textarea
 className={`${inputCls} min-h-[56px] resize-y`}
 value={approvalNotes[alert.id] || ''}
 onChange={(e) => setApprovalNotes((prev) => ({ ...prev, [alert.id]: e.target.value }))}
 placeholder="Approval note (optional)"
 maxLength={500}
 />
 <label className="flex items-start gap-2 text-[11px] text-[#3f5250]">
 <input
 type="checkbox"
 className="mt-0.5 accent-[#1f6a5a]"
 checked={Boolean(acknowledged[alert.id])}
 onChange={(e) => setAcknowledged((prev) => ({ ...prev, [alert.id]: e.target.checked }))}
 />
 <span>
 I reviewed this synthetic alert and approve the configured notification action. In demo mode
 nothing is sent.
 </span>
 </label>
 <div className="flex flex-wrap gap-2">
 <button
 disabled={busy === alert.id || !acknowledged[alert.id]}
 onClick={() => void handleDecision(alert, 'approve')}
 className="inline-flex items-center gap-2 rounded-lg bg-[#1f6a5a] hover:bg-[#185447] text-white px-3 py-2 text-xs font-semibold disabled:opacity-50"
 >
 <CheckCircle2 className="w-3.5 h-3.5" />
 {busy === alert.id ? 'Processing…' : demoMode ? 'Approve demo simulation' : 'Approve & dispatch'}
 </button>
 <button
 disabled={busy === alert.id}
 onClick={() => void handleDecision(alert, 'cancel')}
 className="rounded-lg border border-[#c8d5d1] bg-white hover:bg-[#f0f3f1] text-[#1f3331] px-3 py-2 text-xs font-semibold disabled:opacity-50"
 >
 Cancel alert
 </button>
 </div>
 </div>
 </div>
 ))}
 </div>
 )}
 </section>
 </div>

 <section className={cardCls}>
 <h3 className="text-sm font-semibold text-[#142625] mb-1">Notification history</h3>
 <p className="text-[11px] text-[#4b5f5d] mb-4">
 Provider acceptance is not the same as verified delivery to a person or authority.
 </p>
 <div className="overflow-x-auto">
 <table className="w-full min-w-[900px] text-left text-xs">
 <thead className="bg-[#f6f7f5] text-[#4b5f5d] border-y border-[#d7dfdc]">
 <tr>
 <th className="px-3 py-2 font-medium">Alert / location</th>
 <th className="px-3 py-2 font-medium">Severity / risk</th>
 <th className="px-3 py-2 font-medium">Decision</th>
 <th className="px-3 py-2 font-medium">Delivery records</th>
 <th className="px-3 py-2 font-medium">Created</th>
 </tr>
 </thead>
 <tbody>
 {history.length === 0 && (
 <tr>
 <td colSpan={5} className="px-3 py-6 text-center text-[#4b5f5d]">
 No approved or cancelled alerts yet.
 </td>
 </tr>
 )}
 {history.map((alert) => (
 <tr key={alert.id} className="border-b border-[#d7dfdc] align-top">
 <td className="px-3 py-3">
 <div className="font-mono text-[#142625] break-all">{alert.alert_code}</div>
 <div className="text-[#4b5f5d] mt-0.5">
 {alert.district}, Tamil Nadu · {alert.latitude.toFixed(4)}, {alert.longitude.toFixed(4)}
 </div>
 <div className="text-[#6f7f7c] mt-0.5">Detected {alert.detection_date}</div>
 <div className="mt-1.5">
 <MapFocusButton
 target={mapTargetFromAlert(alert, detections)}
 onViewOnMap={onViewOnMap}
 label="Locate"
 />
 </div>
 {alert.detection_id !== null && (
 <a
 href={api.evidencePdfUrl(alert.detection_id)}
 target="_blank"
 rel="noreferrer"
 className="inline-flex items-center gap-1 mt-1 text-[#1f6a5a] hover:text-[#173f36]"
 >
 <ExternalLink className="w-3 h-3" /> Evidence
 </a>
 )}
 </td>
 <td className="px-3 py-3">
 <RiskBadge category={alert.severity} score={alert.risk_score} />
 </td>
 <td className="px-3 py-3">
 <div className={`inline-flex px-2 py-0.5 rounded-md border ${approvalClass(alert.approval_status)}`}>
 {alert.approval_status}
 </div>
 <div className="text-[#4b5f5d] mt-1">{alert.approved_by || '—'}</div>
 <div className="text-[#6f7f7c] mt-0.5">{formatDateTime(alert.approved_at)}</div>
 </td>
 <td className="px-3 py-3 space-y-2">
 {alert.deliveries.length === 0 ? (
 <span className="text-[#4b5f5d]">No delivery records</span>
 ) : (
 alert.deliveries.map((delivery) => (
 <div key={delivery.id} className="text-[11px]">
 <div className="flex items-center gap-1.5">
 {delivery.channel === 'sms' ? (
 <MessageSquare className="w-3 h-3 text-[#4b5f5d]" />
 ) : (
 <Mail className="w-3 h-3 text-[#4b5f5d]" />
 )}
 <span className={`px-2 py-0.5 rounded-md border ${deliveryClass(delivery.delivery_status)}`}>
 {deliveryLabel(delivery.delivery_status)}
 </span>
 </div>
 <div className="text-[#4b5f5d] mt-0.5">
 {delivery.channel.toUpperCase()} · {delivery.recipient_label} ·{' '}
 {formatDateTime(delivery.sent_at ?? delivery.created_at)}
 </div>
 <details className="mt-1 text-[#6f7f7c]">
 <summary className="cursor-pointer hover:text-[#142625]">Provider detail</summary>
 <p className="mt-1 whitespace-pre-wrap break-words font-mono text-[10px] bg-[#f6f7f5] border border-[#d7dfdc] rounded p-2">
 {delivery.provider_detail}
 </p>
 </details>
 </div>
 ))
 )}
 </td>
 <td className="px-3 py-3 text-[#4b5f5d]">{formatDateTime(alert.created_at)}</td>
 </tr>
 ))}
 </tbody>
 </table>
 </div>
 </section>
 </div>
 );
};

export default AlertsPage;
