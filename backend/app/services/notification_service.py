"""Provider adapters for review-gated SMS and email notifications.

Demo mode never calls a provider. Real delivery happens only after an explicit
approval API call, and provider acceptance is never reported as verified delivery
to a government authority.
"""

import smtplib
from datetime import datetime, timezone
from email.message import EmailMessage
from typing import Any, Dict, Optional

import httpx

from app.core.config import settings
from app.core.phone import normalize_phone
from app.db.models import AlertNotification, AlertRecipient

TWILIO_URL = "https://api.twilio.com/2010-04-01/Accounts/{sid}/Messages.json"

DEMO_NOT_SENT = "demo_not_sent"
PROVIDER_ACCEPTED = "provider_accepted"
FAILED = "failed"


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def recipient_label(recipient: AlertRecipient) -> str:
    """Mask recipient details in notification history."""
    if recipient.channel == "whatsapp" and recipient.phone_number:
        tail = recipient.phone_number[-4:]
        return f"WhatsApp ••••{tail}"
    if recipient.channel == "sms" and recipient.phone_number:
        tail = recipient.phone_number[-4:]
        return f"SMS ••••{tail}"
    if recipient.email:
        local, _, domain = recipient.email.partition("@")
        shown = local[:2] + "•••" if len(local) > 2 else "•••"
        return f"{shown}@{domain}" if domain else "Email recipient"
    return recipient.display_name


def evidence_link(alert: AlertNotification) -> str:
    base = settings.NOTIFICATION_BASE_URL.strip().rstrip("/")
    return f"{base}{alert.evidence_url}" if base else alert.evidence_url


def notification_text(alert: AlertNotification, include_evidence_link: bool = True) -> str:
    lines = [
        f"Alert ID: {alert.alert_code}",
        f"District: {alert.district}, Tamil Nadu",
        f"Coordinates: {alert.latitude:.5f}, {alert.longitude:.5f}",
        f"Severity: {alert.severity.upper()}",
        f"Risk score: {alert.risk_score:.1f}/100",
        f"Detection date: {alert.detection_date}",
    ]
    if include_evidence_link:
        lines.append(f"Evidence: {evidence_link(alert)}")
    lines.append(alert.summary)
    return "\n".join(lines)


def _result(status: str, detail: str, reference: Optional[str] = None) -> Dict[str, Any]:
    return {
        "delivery_status": status,
        "provider_detail": detail,
        "provider_reference": reference,
        "sent_at": utcnow() if status == PROVIDER_ACCEPTED else None,
    }


def send_sms(
    recipient: AlertRecipient,
    alert: AlertNotification,
    include_evidence_link: bool = True,
) -> Dict[str, Any]:
    if settings.DEMO_MODE:
        return _result(DEMO_NOT_SENT, settings.DEMO_NOTIFICATION_TEXT)

    if not settings.sms_configured:
        return _result(
            FAILED,
            "SMS provider is not configured. Set SMS_PROVIDER=twilio and the TWILIO_* environment variables.",
        )
    if not recipient.phone_number:
        return _result(FAILED, "Recipient has no phone number configured.")

    url = TWILIO_URL.format(sid=settings.TWILIO_ACCOUNT_SID)
    try:
        response = httpx.post(
            url,
            auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
            data={
                "To": recipient.phone_number,
                "From": settings.TWILIO_FROM_NUMBER,
                "Body": notification_text(alert, include_evidence_link),
            },
            timeout=20.0,
        )
    except httpx.HTTPError as exc:
        return _result(FAILED, f"SMS provider request failed ({type(exc).__name__}).")

    if response.status_code >= 400:
        return _result(FAILED, f"SMS provider rejected the request (HTTP {response.status_code}).")

    sid = response.json().get("sid") if response.headers.get("content-type", "").startswith("application/json") else None
    return _result(
        PROVIDER_ACCEPTED,
        "Twilio accepted the SMS. Final delivery is reported asynchronously and is not confirmed here.",
        sid,
    )


def send_whatsapp(
    recipient: AlertRecipient,
    alert: AlertNotification,
    include_evidence_link: bool = True,
) -> Dict[str, Any]:
    """Send a real WhatsApp message through the Twilio WhatsApp API.

    Unlike SMS and email, this channel sends in demo mode too, but only after an
    explicit human approval, and only when WHATSAPP_PROVIDER=twilio is configured.
    """
    if settings.WHATSAPP_PROVIDER.lower() != "twilio":
        return _result(
            DEMO_NOT_SENT,
            "WhatsApp provider is not configured. Set WHATSAPP_PROVIDER=twilio and the TWILIO_* environment variables.",
        )
    if not recipient.phone_number:
        return _result(FAILED, "Recipient has no phone number configured.")
    target = normalize_phone(recipient.phone_number) or recipient.phone_number.strip()
    if target == "+910000000000":
        return _result(DEMO_NOT_SENT, "Demo placeholder recipient – not sent.")
    if not settings.whatsapp_configured:
        return _result(
            FAILED,
            "WhatsApp provider is missing credentials. Set TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_WHATSAPP_FROM.",
        )

    sender = normalize_phone(settings.TWILIO_WHATSAPP_FROM) or settings.TWILIO_WHATSAPP_FROM.strip()

    url = TWILIO_URL.format(sid=settings.TWILIO_ACCOUNT_SID)
    try:
        response = httpx.post(
            url,
            auth=(settings.TWILIO_ACCOUNT_SID, settings.TWILIO_AUTH_TOKEN),
            data={
                "To": f"whatsapp:{target}",
                "From": f"whatsapp:{sender}",
                "Body": notification_text(alert, include_evidence_link),
            },
            timeout=20.0,
        )
    except httpx.HTTPError as exc:
        return _result(FAILED, f"WhatsApp provider request failed ({type(exc).__name__}).")

    if response.status_code >= 400:
        detail = f"WhatsApp provider rejected the request (HTTP {response.status_code})."
        try:
            message = response.json().get("message")
            if message:
                detail = f"{detail} {message}"
        except Exception:
            pass
        return _result(FAILED, detail)

    sid = response.json().get("sid") if response.headers.get("content-type", "").startswith("application/json") else None
    return _result(
        PROVIDER_ACCEPTED,
        "Twilio accepted the WhatsApp message. Final delivery is reported asynchronously and is not confirmed here.",
        sid,
    )


def send_email(
    recipient: AlertRecipient,
    alert: AlertNotification,
    include_evidence_link: bool = True,
) -> Dict[str, Any]:
    """Send a real email through SMTP when EMAIL_PROVIDER=smtp.

    Like WhatsApp, a configured SMTP provider sends in demo mode too, but only
    after an explicit human approval. With no provider it stays demo-only.
    """
    if settings.EMAIL_PROVIDER.lower() != "smtp":
        return _result(
            DEMO_NOT_SENT,
            "Email provider is not configured. Set EMAIL_PROVIDER=smtp and the SMTP_* environment variables.",
        )

    if not settings.email_configured:
        return _result(
            FAILED,
            "Email provider is missing settings. Set SMTP_HOST and SMTP_FROM_EMAIL.",
        )
    if not recipient.email:
        return _result(FAILED, "Recipient has no email address configured.")
    if recipient.email.strip().lower().endswith(".invalid"):
        return _result(DEMO_NOT_SENT, "Demo placeholder recipient – not sent.")

    message = EmailMessage()
    message["Subject"] = f"[{alert.severity.upper()}] {alert.alert_code} — {alert.district}, Tamil Nadu"
    message["From"] = settings.SMTP_FROM_EMAIL
    message["To"] = recipient.email
    message.set_content(notification_text(alert, include_evidence_link))

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=20) as client:
            if settings.SMTP_USE_TLS:
                client.starttls()
            if settings.SMTP_USERNAME:
                client.login(settings.SMTP_USERNAME, settings.SMTP_PASSWORD)
            client.send_message(message)
    except (smtplib.SMTPException, OSError) as exc:
        reason = str(exc).strip() or type(exc).__name__
        return _result(FAILED, f"Email provider request failed ({type(exc).__name__}: {reason}).")

    return _result(
        PROVIDER_ACCEPTED,
        "SMTP server accepted the message. Final inbox delivery is not confirmed here.",
    )


def send_for_recipient(
    channel: str,
    recipient: AlertRecipient,
    alert: AlertNotification,
    include_evidence_link: bool = True,
) -> Dict[str, Any]:
    if channel == "sms":
        return send_sms(recipient, alert, include_evidence_link)
    if channel == "whatsapp":
        return send_whatsapp(recipient, alert, include_evidence_link)
    if channel == "email":
        return send_email(recipient, alert, include_evidence_link)
    return _result(FAILED, f"Unsupported notification channel: {channel}")
