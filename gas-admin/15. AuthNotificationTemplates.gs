/**
 * ============================================================================
 * 15. AuthNotificationTemplates.gs — Dedicated Auth Templates & Preview
 * ============================================================================
 * Strictly isolated from business/complaint notification templates.
 */

function escapeAuthHtml_(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getAuthSettingsMap_() {
  try {
    const sysDb = getSystemDatabase_();
    const rows = sheetToSerializedObjects_(sysDb.getSheetByName('Settings'));
    const map = {};
    rows.forEach(function (r) {
      map[String(r.key || '')] = r.value;
    });
    return map;
  } catch (e) {
    return {};
  }
}

function buildAuthNotificationTemplate_(eventType, payload) {
  const data = payload || {};
  const settingsMap = getAuthSettingsMap_();
  const systemName = SETUP_CONSTANTS.SYSTEM_NAME || 'ระบบรับเรื่องร้องเรียนและร้องทุกข์';
  const organizationName = String(settingsMap.systemOwner || 'สำนักงานศูนย์บริการรับเรื่องร้องเรียนและร้องทุกข์กลาง');
  const contactPhone = String(settingsMap.contactPhone || '');
  const contactEmail = String(settingsMap.contactEmail || '');

  const recipientName = String(data.fullName || data.username || 'เจ้าหน้าที่');
  const actionUrl = String(data.actionUrl || '');

  const presets = {
    auth_activation: {
      actionBadge: 'เปิดใช้งานบัญชี',
      subject: '[' + systemName + '] ลิงก์เปิดใช้งานบัญชีเจ้าหน้าที่และตั้งรหัสผ่าน',
      heading: 'เปิดใช้งานบัญชีผู้ใช้งานระบบ',
      introText: 'ผู้ดูแลระบบได้สร้างหรืออนุมัติบัญชีของท่านในระบบจัดการเรื่องร้องเรียนเรียบร้อยแล้ว กรุณากดปุ่มด้านล่างเพื่อตั้งรหัสผ่านและเปิดใช้งานบัญชี',
      actionButtonLabel: 'ตั้งรหัสผ่านและเปิดใช้งานบัญชี',
      expiresLabel: '24 ชั่วโมง'
    },
    password_reset: {
      actionBadge: 'กู้คืนรหัสผ่าน',
      subject: '[' + systemName + '] คำขอตั้งรหัสผ่านใหม่ (ใช้ได้ครั้งเดียว)',
      heading: 'คำขอกู้คืนและตั้งรหัสผ่านใหม่',
      introText: 'ระบบได้รับคำขอตั้งรหัสผ่านใหม่สำหรับบัญชีของท่าน กรุณากดปุ่มด้านล่างเพื่อกำหนดรหัสผ่านใหม่',
      actionButtonLabel: 'ตั้งรหัสผ่านใหม่',
      expiresLabel: '1 ชั่วโมง'
    },
    diagnostic_test: {
      actionBadge: 'ทดสอบระบบ Auth',
      subject: '[' + systemName + '] ทดสอบการส่งอีเมลระบบยืนยันตัวตน (Auth Diagnostic)',
      heading: 'ทดสอบการส่งอีเมลสำหรับเปิดใช้งานบัญชีและกู้คืนรหัสผ่าน',
      introText: 'อีเมลฉบับนี้ถูกส่งจากฟังก์ชัน testAuthEmailNotification เพื่อตรวจสอบความพร้อมของสิทธิ์ MailApp และเทมเพลตระบบยืนยันตัวตน',
      actionButtonLabel: 'เปิดหน้าจอเข้าสู่ระบบ',
      expiresLabel: 'สำหรับทดสอบเท่านั้น'
    }
  };

  const preset = presets[eventType] || presets.diagnostic_test;

  const tpl = HtmlService.createTemplateFromFile('18. AuthNotificationTemplate');
  tpl.subject = preset.subject;
  tpl.systemName = systemName;
  tpl.organizationName = organizationName;
  tpl.actionBadge = preset.actionBadge;
  tpl.heading = preset.heading;
  tpl.recipientName = recipientName;
  tpl.introText = preset.introText;
  tpl.actionUrl = actionUrl;
  tpl.actionButtonLabel = preset.actionButtonLabel;
  tpl.expiresLabel = preset.expiresLabel;
  tpl.contactPhone = contactPhone;
  tpl.contactEmail = contactEmail;

  const htmlBody = tpl.evaluate().getContent();
  const plainBody = [
    systemName + ' (' + organizationName + ')',
    '====================================',
    preset.heading,
    'เรียน คุณ' + recipientName,
    preset.introText,
    actionUrl ? 'ลิงก์ดำเนินการ (ใช้ได้ครั้งเดียว ภายใน ' + preset.expiresLabel + '): ' + actionUrl : '',
    '',
    'หมายเหตุ: หากท่านไม่ได้เป็นผู้ร้องขอ กรุณาเพิกเฉยต่อข้อความนี้'
  ].filter(Boolean).join('\n');

  const lineText = [
    '[' + preset.actionBadge + '] ' + systemName,
    'ผู้ใช้งาน: ' + recipientName + (data.username ? ' (' + data.username + ')' : ''),
    preset.heading,
    actionUrl ? 'ลิงก์ดำเนินการ: ' + actionUrl : 'กรุณาตรวจสอบคำขอกู้คืนบัญชีในหน้าจัดการระบบ'
  ].filter(Boolean).join('\n');

  return {
    subject: preset.subject,
    senderName: systemName,
    htmlBody: htmlBody,
    plainBody: plainBody,
    lineText: lineText
  };
}

function renderAuthNotificationPreviewPage_(e) {
  const requestedType = String((e && e.parameter && e.parameter.type) || 'auth_activation');
  const types = ['auth_activation', 'password_reset', 'diagnostic_test'];
  const activeType = types.indexOf(requestedType) !== -1 ? requestedType : 'auth_activation';
  const labels = {
    auth_activation: 'เปิดใช้งานบัญชี (auth_activation)',
    password_reset: 'กู้คืนรหัสผ่าน (password_reset)',
    diagnostic_test: 'ทดสอบระบบ (diagnostic_test)'
  };

  let baseUrl = '';
  try {
    baseUrl = String(ScriptApp.getService().getUrl() || '');
  } catch (err) {}

  const buttons = types.map(function (t) {
    const isActive = t === activeType;
    const style = isActive
      ? 'background:#0f172a;color:#fff;border:1px solid #0f172a;'
      : 'background:#fff;color:#1e293b;border:1px solid #cbd5e1;';
    return '<button type="button" id="auth-btn-' + t + '" data-type="' + t + '" onclick="switchAuthPreviewType(\'' + t + '\')" style="' + style + 'padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;">' +
      escapeAuthHtml_(labels[t] || t) + '</button>';
  }).join(' ');

  const panels = types.map(function (t) {
    const rendered = buildAuthNotificationTemplate_(t, {
      fullName: 'นายตัวอย่าง เจ้าหน้าที่',
      username: 'officer.sample',
      actionUrl: (baseUrl || 'https://script.google.com/macros/s/SAMPLE/dev') + '#/admin/auth-token?token=SAMPLE_ONE_TIME_TOKEN'
    });
    const displayStyle = t === activeType ? 'block' : 'none';
    return '<div id="auth-panel-' + t + '" class="auth-preview-panel" style="display:' + displayStyle + ';max-width:640px;margin:0 auto;">' +
      rendered.htmlBody + '</div>';
  }).join('');

  const pageHtml = '<!doctype html><html lang="th"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>ตัวอย่างเทมเพลต Auth Notification</title>' +
    '<style>*,*::before,*::after{box-sizing:border-box;}body{margin:0;background:#e2e8f0;font-family:"Noto Sans Thai",sans-serif;}</style>' +
    '<script>' +
    'function switchAuthPreviewType(t){' +
    'var panels=document.querySelectorAll(".auth-preview-panel");' +
    'for(var i=0;i<panels.length;i++){panels[i].style.display="none";}' +
    'var target=document.getElementById("auth-panel-"+t);' +
    'if(target){target.style.display="block";}' +
    'var btns=document.querySelectorAll("button[data-type]");' +
    'for(var j=0;j<btns.length;j++){' +
    'var active=btns[j].getAttribute("data-type")===t;' +
    'btns[j].style.background=active?"#0f172a":"#fff";' +
    'btns[j].style.color=active?"#fff":"#1e293b";' +
    'btns[j].style.borderColor=active?"#0f172a":"#cbd5e1";' +
    '}' +
    'try{if(window.google&&google.script&&google.script.history){google.script.history.replace(null,{preview:"notification",type:t},"");}}catch(err){}' +
    '}' +
    '</script>' +
    '</head><body>' +
    '<div style="width:100%;background:#fff;border-bottom:1px solid #cbd5e1;padding:12px 24px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;">' +
    '<strong style="font-size:13px;color:#0f172a;margin-right:4px;">Auth Template Preview (Creator Only):</strong>' + buttons +
    '</div>' +
    '<div style="width:100%;padding:16px 12px;">' + panels + '</div></body></html>';

  return HtmlService.createHtmlOutput(pageHtml)
    .setTitle('ตัวอย่างเทมเพลต Auth Notification')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
