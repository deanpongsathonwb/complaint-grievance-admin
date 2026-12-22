/**
 * ============================================================================
 * 12. ComplaintEmailService.gs — GAS MailApp Delivery Adapter (Admin GAS Only)
 * ============================================================================
 */

function sendComplaintEmailNotification_(recipientEmail, eventType, payload, actorInfo) {
  const email = String(recipientEmail || '').trim();
  if (!email) {
    return { ok: false, skipped: true, reason: 'missing_recipient_email' };
  }

  const settingsMap = getComplaintNotificationSettings_();
  const isEnabled = settingsMap.enableEmailNotification === undefined
    ? true
    : (settingsMap.enableEmailNotification === true || settingsMap.enableEmailNotification === 'true');
  if (!isEnabled) {
    return { ok: false, skipped: true, reason: 'email_notification_disabled' };
  }

  let remainingQuota = 0;
  try {
    remainingQuota = MailApp.getRemainingDailyQuota();
  } catch (err) {
    logComplaintNotificationAudit_('NOTIFY_MAIL_ERROR', eventType, payload, actorInfo, 'Quota check failed');
    return { ok: false, reason: 'quota_check_failed' };
  }

  if (remainingQuota <= 0) {
    logComplaintNotificationAudit_('NOTIFY_QUOTA_EXCEEDED', eventType, payload, actorInfo, 'Daily MailApp quota exhausted');
    return { ok: false, reason: 'quota_exceeded', remainingQuota: remainingQuota };
  }

  try {
    const rendered = buildComplaintNotificationTemplate_(eventType, payload);
    MailApp.sendEmail({
      to: email,
      subject: rendered.subject,
      body: rendered.plainBody,
      htmlBody: rendered.htmlBody,
      name: rendered.senderName
    });
    logComplaintNotificationAudit_('NOTIFY_MAIL_SENT', eventType, payload, actorInfo, 'Email dispatched');
    return { ok: true, recipient: email, remainingQuota: Math.max(0, remainingQuota - 1) };
  } catch (err) {
    logComplaintNotificationAudit_('NOTIFY_MAIL_ERROR', eventType, payload, actorInfo, String(err));
    return { ok: false, reason: String(err) };
  }
}

function logComplaintNotificationAudit_(action, eventType, payload, actorInfo, summaryText) {
  try {
    const sysDb = getSystemDatabase_();
    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (!auditSheet) return;
    const nowIso = new Date().toISOString();
    const actor = actorInfo || {};
    const tracking = payload && payload.trackingNumber ? String(payload.trackingNumber) : '';
    const nextRow = Math.max(auditSheet.getLastRow() + 1, 2);
    auditSheet.getRange(nextRow, 1, 1, 8).setValues([[
      'aud-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      String(actor.id || 'system'),
      String(actor.role || 'system'),
      String(action),
      'notification',
      tracking || String(eventType || 'complaint'),
      String(summaryText || ''),
      nowIso
    ]]);
  } catch (e) {
    // Never break business flow on audit write failure
  }
}
