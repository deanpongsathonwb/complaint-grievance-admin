/**
 * ============================================================================
 * 11. ComplaintNotificationTemplates.gs — Business Notification Templates & Preview
 * ============================================================================
 */

function escapeComplaintHtml_(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getComplaintNotificationSettings_() {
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

function buildComplaintNotificationTemplate_(eventType, payload) {
  const data = payload || {};
  const settingsMap = getComplaintNotificationSettings_();
  const systemName = SETUP_CONSTANTS.SYSTEM_NAME || 'ระบบรับเรื่องร้องเรียนและร้องทุกข์';
  const organizationName = String(settingsMap.systemOwner || 'สำนักงานศูนย์บริการรับเรื่องร้องเรียนและร้องทุกข์กลาง');
  const contactPhone = String(settingsMap.contactPhone || '');
  const contactEmail = String(settingsMap.contactEmail || '');

  const trackingNumber = String(data.trackingNumber || 'CMP-2569-0001');
  const complaintTitle = String(data.title || 'แจ้งซ่อมแซมไฟฟ้าส่องสว่างสาธารณะ');
  const departmentName = String(data.departmentName || '');
  const detailNote = String(data.detail || '');
  const updatedAtText = String(data.updatedAtText || Utilities.formatDate(new Date(), 'Asia/Bangkok', 'dd/MM/yyyy HH:mm น.'));

  const presets = {
    submitted: {
      eventBadge: 'รับเรื่องใหม่',
      statusLabel: 'รอรับเรื่อง',
      subject: '[' + systemName + '] ยืนยันการรับเรื่องร้องเรียน ' + trackingNumber,
      heading: 'ยืนยันการส่งเรื่องร้องเรียนสำเร็จ',
      introText: 'ระบบได้รับเรื่องร้องเรียนของท่านเรียบร้อยแล้ว ท่านสามารถใช้เลขที่อ้างอิงด้านล่างเพื่อติดตามความคืบหน้าได้ตลอดเวลา',
      footerInstruction: 'เจ้าหน้าที่จะตรวจสอบรายละเอียดเบื้องต้นและดำเนินการตามขั้นตอนโดยเร็วที่สุด'
    },
    accepted: {
      eventBadge: 'รับเรื่องแล้ว',
      statusLabel: 'รับเรื่องแล้ว',
      subject: '[' + systemName + '] เจ้าหน้าที่รับเรื่อง ' + trackingNumber + ' แล้ว',
      heading: 'เจ้าหน้าที่ได้ตรวจรับเรื่องร้องเรียนของท่านแล้ว',
      introText: 'เรื่องร้องเรียนของท่านผ่านการตรวจสอบเบื้องต้นและอยู่ระหว่างการส่งต่อให้หน่วยงานที่รับผิดชอบดำเนินการ',
      footerInstruction: 'ท่านสามารถติดตามผลการดำเนินงานได้ผ่านหน้าตรวจสอบสถานะบนเว็บไซต์'
    },
    awaiting_info: {
      eventBadge: 'ขอข้อมูลเพิ่มเติม',
      statusLabel: 'รอข้อมูลเพิ่มเติม',
      subject: '[' + systemName + '] ขอข้อมูลเพิ่มเติมสำหรับเรื่อง ' + trackingNumber,
      heading: 'เจ้าหน้าที่ขอข้อมูลหรือหลักฐานเพิ่มเติม',
      introText: 'เพื่อให้การตรวจสอบข้อเท็จจริงเป็นไปอย่างครบถ้วน กรุณาตรวจสอบรายละเอียดเพิ่มเติมที่เจ้าหน้าที่แจ้งไว้ด้านล่าง',
      footerInstruction: 'กรุณาติดต่อเจ้าหน้าที่หรือส่งข้อมูลเพิ่มเติมโดยอ้างอิงเลขที่ ' + trackingNumber
    },
    assigned: {
      eventBadge: 'มอบหมายงาน',
      statusLabel: 'มอบหมายเจ้าหน้าที่แล้ว',
      subject: '[' + systemName + '] มอบหมายงานเรื่องร้องเรียน ' + trackingNumber,
      heading: 'มีการมอบหมายเรื่องร้องเรียนให้ผู้รับผิดชอบ',
      introText: 'ระบบได้มอบหมายเรื่องร้องเรียนเลขที่ ' + trackingNumber + ' ให้เจ้าหน้าที่ผู้รับผิดชอบดำเนินการตรวจสอบและแก้ไขแล้ว',
      footerInstruction: 'กรุณาเข้าสู่ระบบจัดการเรื่องร้องเรียนเพื่อตรวจสอบรายละเอียดและบันทึกความคืบหน้า'
    },
    progress_updated: {
      eventBadge: 'อัปเดตความคืบหน้า',
      statusLabel: String(data.statusLabel || 'กำลังดำเนินการ'),
      subject: '[' + systemName + '] อัปเดตความคืบหน้าเรื่อง ' + trackingNumber,
      heading: 'มีความคืบหน้าใหม่สำหรับเรื่องร้องเรียนของท่าน',
      introText: 'เจ้าหน้าที่ผู้รับผิดชอบได้บันทึกความคืบหน้าการดำเนินงานล่าสุดเรียบร้อยแล้ว',
      footerInstruction: 'ท่านสามารถดูไทม์ไลน์ความคืบหน้าทั้งหมดได้ที่หน้าตรวจสอบสถานะ'
    },
    completed: {
      eventBadge: 'ดำเนินการเสร็จสิ้น',
      statusLabel: 'ดำเนินการเสร็จสิ้น',
      subject: '[' + systemName + '] แจ้งผลการดำเนินการเสร็จสิ้น ' + trackingNumber,
      heading: 'เรื่องร้องเรียนของท่านดำเนินการเสร็จสิ้นแล้ว',
      introText: 'หน่วยงานที่รับผิดชอบได้ดำเนินการแก้ไขปัญหาและสรุปผลการดำเนินงานเรียบร้อยแล้ว',
      footerInstruction: 'ขอขอบคุณที่ร่วมแจ้งข้อมูล ท่านสามารถร่วมประเมินความพึงพอใจการให้บริการได้ผ่านหน้าติดตามสถานะ'
    }
  };

  const preset = presets[eventType] || presets.progress_updated;

  const tpl = HtmlService.createTemplateFromFile('14. ComplaintNotificationTemplate');
  tpl.subject = preset.subject;
  tpl.systemName = systemName;
  tpl.organizationName = organizationName;
  tpl.eventBadge = preset.eventBadge;
  tpl.heading = preset.heading;
  tpl.introText = preset.introText;
  tpl.trackingNumber = trackingNumber;
  tpl.complaintTitle = complaintTitle;
  tpl.statusLabel = preset.statusLabel;
  tpl.departmentName = departmentName;
  tpl.updatedAtText = updatedAtText;
  tpl.detailNote = detailNote;
  tpl.footerInstruction = preset.footerInstruction;
  tpl.contactPhone = contactPhone;
  tpl.contactEmail = contactEmail;

  const htmlBody = tpl.evaluate().getContent();
  const plainBody = [
    systemName + ' (' + organizationName + ')',
    '====================================',
    preset.heading,
    preset.introText,
    '',
    'เลขที่อ้างอิง: ' + trackingNumber,
    'หัวข้อเรื่อง: ' + complaintTitle,
    'สถานะปัจจุบัน: ' + preset.statusLabel,
    departmentName ? 'หน่วยงานรับผิดชอบ: ' + departmentName : '',
    'วันเวลาที่อัปเดต: ' + updatedAtText,
    detailNote ? 'รายละเอียดเพิ่มเติม: ' + detailNote : '',
    '',
    preset.footerInstruction
  ].filter(Boolean).join('\n');

  const lineText = [
    '[' + preset.eventBadge + '] ' + trackingNumber,
    'เรื่อง: ' + complaintTitle,
    'สถานะ: ' + preset.statusLabel,
    departmentName ? 'หน่วยงาน: ' + departmentName : '',
    detailNote ? 'รายละเอียด: ' + detailNote : ''
  ].filter(Boolean).join('\n');

  return {
    subject: preset.subject,
    senderName: systemName,
    htmlBody: htmlBody,
    plainBody: plainBody,
    lineText: lineText
  };
}

function renderComplaintNotificationPreviewPage_(e) {
  const requestedType = String((e && e.parameter && e.parameter.type) || 'submitted');
  const types = ['submitted', 'accepted', 'awaiting_info', 'assigned', 'progress_updated', 'completed'];
  const activeType = types.indexOf(requestedType) !== -1 ? requestedType : 'submitted';
  const labels = {
    submitted: 'รับเรื่องใหม่',
    accepted: 'รับเรื่องแล้ว',
    awaiting_info: 'ขอข้อมูลเพิ่มเติม',
    assigned: 'มอบหมายงาน',
    progress_updated: 'อัปเดตความคืบหน้า',
    completed: 'เสร็จสิ้น'
  };

  const buttons = types.map(function (t) {
    const isActive = t === activeType;
    const style = isActive
      ? 'background:#1e3a8a;color:#fff;border:1px solid #1e3a8a;'
      : 'background:#fff;color:#1e293b;border:1px solid #cbd5e1;';
    return '<button type="button" id="btn-' + t + '" data-type="' + t + '" onclick="switchPreviewType(\'' + t + '\')" style="' + style + 'padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;white-space:nowrap;">' +
      escapeComplaintHtml_(labels[t] || t) + '</button>';
  }).join(' ');

  const panels = types.map(function (t) {
    const rendered = buildComplaintNotificationTemplate_(t, {
      trackingNumber: 'CMP-2569-0099',
      title: 'ตัวอย่าง: ถนนชำรุดและไฟฟ้าส่องสว่างดับบริเวณซอย 5',
      departmentName: 'กองช่างและสาธารณูปโภค',
      detail: 'เจ้าหน้าที่ลงพื้นที่ตรวจสอบเบื้องต้นแล้ว อยู่ระหว่างจัดเตรียมอุปกรณ์ซ่อมแซม'
    });
    const displayStyle = t === activeType ? 'block' : 'none';
    return '<div id="panel-' + t + '" class="preview-panel" style="display:' + displayStyle + ';max-width:640px;margin:0 auto;">' +
      rendered.htmlBody + '</div>';
  }).join('');

  const pageHtml = '<!doctype html><html lang="th"><head><meta charset="UTF-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1.0">' +
    '<title>ตัวอย่างเทมเพลตแจ้งเตือนเรื่องร้องเรียน</title>' +
    '<style>*,*::before,*::after{box-sizing:border-box;}body{margin:0;background:#e2e8f0;font-family:"Noto Sans Thai",sans-serif;}</style>' +
    '<script>' +
    'function switchPreviewType(t){' +
    'var panels=document.querySelectorAll(".preview-panel");' +
    'for(var i=0;i<panels.length;i++){panels[i].style.display="none";}' +
    'var target=document.getElementById("panel-"+t);' +
    'if(target){target.style.display="block";}' +
    'var btns=document.querySelectorAll("button[data-type]");' +
    'for(var j=0;j<btns.length;j++){' +
    'var active=btns[j].getAttribute("data-type")===t;' +
    'btns[j].style.background=active?"#1e3a8a":"#fff";' +
    'btns[j].style.color=active?"#fff":"#1e293b";' +
    'btns[j].style.borderColor=active?"#1e3a8a":"#cbd5e1";' +
    '}' +
    'try{if(window.google&&google.script&&google.script.history){google.script.history.replace(null,{preview:"complaint_notification",type:t},"");}}catch(err){}' +
    '}' +
    '</script>' +
    '</head><body>' +
    '<div style="width:100%;background:#fff;border-bottom:1px solid #cbd5e1;padding:12px 24px;display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:center;">' +
    '<strong style="font-size:13px;color:#0f172a;margin-right:4px;">ตัวอย่างเทมเพลตแจ้งเตือน (Creator Preview):</strong>' + buttons +
    '</div>' +
    '<div style="width:100%;padding:16px 12px;">' + panels + '</div></body></html>';

  return HtmlService.createHtmlOutput(pageHtml)
    .setTitle('ตัวอย่างเทมเพลตแจ้งเตือนเรื่องร้องเรียน')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}
