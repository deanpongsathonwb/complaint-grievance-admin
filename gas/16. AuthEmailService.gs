/**
 * ============================================================================
 * 16. AuthEmailService.gs — GAS MailApp Adapter for Auth Only
 * ============================================================================
 */

function sendAuthEmailNotification_(recipientEmail, eventType, payload, actorInfo) {
  const email = String(recipientEmail || '').trim();
  if (!email) {
    return { ok: false, skipped: true, reason: 'missing_recipient_email' };
  }

  const settingsMap = getAuthSettingsMap_();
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
    logAuthDeliveryAudit_('MAIL_ERROR', eventType, payload, actorInfo, 'Quota check failed');
    return { ok: false, reason: 'quota_check_failed' };
  }

  if (remainingQuota <= 0) {
    logAuthDeliveryAudit_('QUOTA_EXCEEDED', eventType, payload, actorInfo, 'Daily MailApp quota exhausted');
    return { ok: false, reason: 'quota_exceeded', remainingQuota: remainingQuota };
  }

  try {
    const rendered = buildAuthNotificationTemplate_(eventType, payload);
    MailApp.sendEmail({
      to: email,
      subject: rendered.subject,
      body: rendered.plainBody,
      htmlBody: rendered.htmlBody,
      name: rendered.senderName
    });
    logAuthDeliveryAudit_('MAIL_SENT', eventType, payload, actorInfo, 'Auth email dispatched');
    return { ok: true, recipient: email, remainingQuota: Math.max(0, remainingQuota - 1) };
  } catch (err) {
    logAuthDeliveryAudit_('MAIL_ERROR', eventType, payload, actorInfo, String(err));
    return { ok: false, reason: String(err) };
  }
}

function logAuthDeliveryAudit_(action, eventType, payload, actorInfo, summaryText) {
  try {
    const sysDb = getSystemDatabase_();
    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (!auditSheet) return;
    const nowIso = new Date().toISOString();
    const actor = actorInfo || {};
    const targetUserId = payload && payload.userId ? String(payload.userId) : String(eventType || 'auth');
    const nextRow = Math.max(auditSheet.getLastRow() + 1, 2);
    auditSheet.getRange(nextRow, 1, 1, 8).setValues([[
      'aud-' + Date.now() + '-' + Math.floor(Math.random() * 1000),
      String(actor.id || 'system'),
      String(actor.role || 'system'),
      String(action),
      'auth_notification',
      targetUserId,
      String(summaryText || ''),
      nowIso
    ]]);
  } catch (e) {
    // Non-fatal audit logging
  }
}
