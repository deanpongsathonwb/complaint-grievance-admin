/**
 * ============================================================================
 * 13. ComplaintLineService.gs — LINE Messaging API Adapter (Admin GAS Only)
 * ============================================================================
 */

function sendComplaintLineNotification_(recipientLineId, eventType, payload, actorInfo) {
  const props = PropertiesService.getScriptProperties();
  const accessToken = String(props.getProperty('LINE_CHANNEL_ACCESS_TOKEN') || '').trim();
  const targetId = String(recipientLineId || props.getProperty('LINE_DEFAULT_RECIPIENT_ID') || '').trim();

  if (!accessToken || !targetId) {
    return { ok: false, skipped: true, reason: 'line_not_configured' };
  }

  const settingsMap = getComplaintNotificationSettings_();
  const isEnabled = settingsMap.enableLineNotification === undefined
    ? true
    : (settingsMap.enableLineNotification === true || settingsMap.enableLineNotification === 'true');
  if (!isEnabled) {
    return { ok: false, skipped: true, reason: 'line_notification_disabled' };
  }

  try {
    const rendered = buildComplaintNotificationTemplate_(eventType, payload);
    const resp = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
      method: 'post',
      contentType: 'application/json',
      headers: {
        Authorization: 'Bearer ' + accessToken
      },
      payload: JSON.stringify({
        to: targetId,
        messages: [
          {
            type: 'text',
            text: rendered.lineText
          }
        ]
      }),
      muteHttpExceptions: true
    });

    const statusCode = resp.getResponseCode();
    if (statusCode >= 200 && statusCode < 300) {
      logComplaintNotificationAudit_('NOTIFY_LINE_SENT', eventType, payload, actorInfo, 'LINE push dispatched');
      return { ok: true, statusCode: statusCode, recipientId: targetId };
    }

    logComplaintNotificationAudit_('NOTIFY_LINE_ERROR', eventType, payload, actorInfo, 'HTTP ' + statusCode);
    return { ok: false, statusCode: statusCode, reason: 'http_' + statusCode };
  } catch (err) {
    logComplaintNotificationAudit_('NOTIFY_LINE_ERROR', eventType, payload, actorInfo, String(err));
    return { ok: false, reason: String(err) };
  }
}
