/**
 * ============================================================================
 * 07. Code.gs — Web App Entrypoint, Dual-DB Routing & Session Persistence
 * ============================================================================
 */

function getSetupStatus_() {
  try {
    const sysDb = getSystemDatabase_();
    const usersSheet = sysDb.getSheetByName('Users');
    const requiresSetup = !usersSheet || usersSheet.getLastRow() < 2;
    return { requiresSetup: requiresSetup };
  } catch (e) {
    return { requiresSetup: false };
  }
}

function isCreatorTestPreviewAllowed_() {
  try {
    const svcUrl = String(ScriptApp.getService().getUrl() || '');
    if (!/\/dev$/i.test(svcUrl)) return false;
    const active = String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
    const effective = String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
    return Boolean(active && effective && active === effective);
  } catch (e) {
    return false;
  }
}

function doGet(e) {
  try {
    const svcUrl = String(ScriptApp.getService().getUrl() || '').trim();
    if (svcUrl && /\/exec$/i.test(svcUrl)) {
      PropertiesService.getScriptProperties().setProperty('WEB_APP_URL', svcUrl);
    }
  } catch (err) {}

  const previewParam = e && e.parameter ? String(e.parameter.preview || '') : '';
  if (previewParam === 'complaint_notification' && isCreatorTestPreviewAllowed_()) {
    return renderComplaintNotificationPreviewPage_(e);
  }
  if (previewParam === 'notification' && isCreatorTestPreviewAllowed_()) {
    return renderAuthNotificationPreviewPage_(e);
  }

  const template = HtmlService.createTemplateFromFile('19. Index');
  template.fontConfig = FONT_CONFIG;
  template.setupStatus = getSetupStatus_();
  template.stripPreviewParams = Boolean(previewParam || (e && e.parameter && e.parameter.type));
  return template
    .evaluate()
    .setTitle('ระบบจัดการเรื่องร้องเรียนและร้องทุกข์ - สำหรับเจ้าหน้าที่')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function serializeValue_(val) {
  if (val instanceof Date) {
    return val.toISOString();
  }
  return val;
}

function getSystemDatabase_() {
  const props = PropertiesService.getScriptProperties();
  let sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
  let ss = null;

  if (sysId) {
    try {
      const file = DriveApp.getFileById(sysId);
      if (!file.isTrashed()) {
        ss = SpreadsheetApp.openById(sysId);
      }
    } catch (e) {
      sysId = null;
    }
  }

  if (!ss) {
    const files = DriveApp.getFilesByName(SETUP_CONSTANTS.SYSTEM_DATABASE_NAME);
    while (files.hasNext()) {
      const f = files.next();
      if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_SHEETS) {
        ss = SpreadsheetApp.openById(f.getId());
        props.setProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID, ss.getId());
        break;
      }
    }
  }

  if (!ss) {
    const setupRes = initialSetup();
    ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID));
    return ss;
  }

  // Only run schema creation when a required sheet is actually missing
  const existingNames = ss.getSheets().map(function (s) { return s.getName(); });
  const hasMissing = Object.keys(SYSTEM_SCHEMAS).some(function (name) {
    return existingNames.indexOf(name) === -1;
  });
  if (hasMissing) {
    createSheetSchemas(ss, SYSTEM_SCHEMAS);
  }
  return ss;
}

function getReportingDatabase_() {
  const props = PropertiesService.getScriptProperties();
  let repId = props.getProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID);
  let ss = null;

  if (repId) {
    try {
      const file = DriveApp.getFileById(repId);
      if (!file.isTrashed()) {
        ss = SpreadsheetApp.openById(repId);
      }
    } catch (e) {
      repId = null;
    }
  }

  if (!ss) {
    const files = DriveApp.getFilesByName(SETUP_CONSTANTS.REPORTING_DATABASE_NAME);
    while (files.hasNext()) {
      const f = files.next();
      if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_SHEETS) {
        ss = SpreadsheetApp.openById(f.getId());
        props.setProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID, ss.getId());
        break;
      }
    }
  }

  if (!ss) {
    initialSetup();
    ss = SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID));
    return ss;
  }

  createSheetSchemas(ss, REPORTING_SCHEMAS);
  return ss;
}

function sheetToSerializedObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const result = [];
  for (let i = 1; i < values.length; i++) {
    const rowObj = {};
    for (let j = 0; j < headers.length; j++) {
      rowObj[headers[j]] = serializeValue_(values[i][j]);
    }
    result.push(rowObj);
  }
  return result;
}

function parseJsonSafe_(str, fallback) {
  if (!str) return fallback;
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch (e) {
    return fallback;
  }
}

function bumpDataRevision_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const next = Number(props.getProperty('DATA_REVISION') || '0') + 1;
    props.setProperty('DATA_REVISION', String(next));
    return next;
  } catch (e) {
    return 0;
  }
}

function computeLiveSystemFingerprint_(sysDb) {
  const sheetNames = [
    'Users', 'UserProfiles', 'Departments', 'Categories',
    'Complaints', 'ComplaintHistories', 'Notifications',
    'News', 'Faqs', 'SatisfactionRatings', 'Settings',
    'FileMetadata', 'EntityAttachments', 'Sessions'
  ];
  const parts = [];
  sheetNames.forEach(function (name) {
    const sh = sysDb.getSheetByName(name);
    if (!sh || sh.getLastRow() === 0) {
      parts.push(name + ':empty');
      return;
    }
    const vals = sh.getDataRange().getValues();
    parts.push(name + ':' + JSON.stringify(vals));
  });
  const rev = PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0';
  parts.push('rev:' + rev);
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, parts.join('|'));
  return digest.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function getSyncStatus(options) {
  const sysDb = getSystemDatabase_();
  const cache = CacheService.getScriptCache();
  const nowMs = Date.now();
  const lastDriveCheck = Number(cache.get('last_drive_sync_ms') || '0');
  const shouldCheckDrive = Boolean(options && options.checkDrive) || (nowMs - lastDriveCheck >= 30000);
  if (shouldCheckDrive) {
    try {
      const prevSync = syncDriveMetadata_(sysDb);
      cache.put('last_drive_sync_ms', String(nowMs), 60);
      if (prevSync && Array.isArray(prevSync.deletedFileIds) && prevSync.deletedFileIds.length > 0) {
        bumpDataRevision_();
      }
    } catch (e) {}
  }

  const rev = Number(PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0');
  const usersSheet = sysDb.getSheetByName('Users');
  const setupCompleted = Boolean(usersSheet && usersSheet.getLastRow() >= 2);
  const fingerprint = computeLiveSystemFingerprint_(sysDb);

  return {
    ok: true,
    revision: rev,
    fingerprint: fingerprint,
    setupCompleted: setupCompleted
  };
}

function getPublicBootstrapData() {
  const sysDb = getSystemDatabase_();
  const settingsRows = sheetToSerializedObjects_(sysDb.getSheetByName('Settings'));
  let settings = null;
  if (settingsRows.length > 0) {
    settings = {};
    settingsRows.forEach(function (row) {
      let val = row.value;
      const vt = row.valueType || '';
      if (vt === 'boolean' || val === 'true' || val === 'false') {
        val = val === true || val === 'true';
      } else if (vt === 'json' || (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{')))) {
        val = parseJsonSafe_(val, val);
      } else if (vt === 'number' || row.key === 'slaDefaultDays' || row.key === 'maxAttachments' || row.key === 'maxFileSizeMb') {
        val = Number(val);
      }
      settings[row.key] = val;
    });
  }
  const usersSheet = sysDb.getSheetByName('Users');
  return {
    ok: true,
    settings: settings,
    setupCompleted: Boolean(usersSheet && usersSheet.getLastRow() >= 2)
  };
}

function getInitialData(sessionId) {
  const sysDb = getSystemDatabase_();
  const sessCheck = validateSession(sessionId);
  if (!sessCheck || !sessCheck.ok) {
    const boot = getPublicBootstrapData();
    const rev = Number(PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0');
    return {
      ok: false,
      unauthenticated: true,
      revision: rev,
      fingerprint: computeLiveSystemFingerprint_(sysDb),
      settings: boot.settings
    };
  }

  const profilesByUserId = {};
  sheetToSerializedObjects_(sysDb.getSheetByName('UserProfiles')).forEach(function (p) {
    if (p.userId) {
      profilesByUserId[p.userId] = p;
    }
  });

  const usersById = {};
  const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users')).map(function (u) {
    const uid = String(u.id ?? '');
    const profile = profilesByUserId[uid] || {};
    const hydrated = {
      id: uid,
      username: String(u.username ?? ''),
      email: String(u.email ?? ''),
      password: '',
      mustChangePassword: Boolean(u.mustSetPassword === true || u.mustSetPassword === 'true' || u.mustChangePassword === true || u.mustChangePassword === 'true'),
      isPrimaryAccount: Boolean(u.isPrimaryAccount === true || u.isPrimaryAccount === 'true'),
      fullName: String(u.fullName ?? ''),
      phone: String(profile.phone ?? ''),
      role: String(u.roleKey || u.roleId || u.role || ''),
      departmentId: profile.departmentId ? String(profile.departmentId) : null,
      position: String(profile.position ?? ''),
      status: String(u.status ?? 'active'),
      avatarId: String(profile.avatarId ?? ''),
      createdAt: String(u.createdAt ?? ''),
      updatedAt: String(u.updatedAt ?? ''),
      lastLoginAt: u.lastLoginAt ? String(u.lastLoginAt) : null
    };
    usersById[uid] = hydrated;
    return hydrated;
  });

  const departments = sheetToSerializedObjects_(sysDb.getSheetByName('Departments')).map(function (d) {
    return Object.assign({}, d, {
      isActive: Boolean(d.isActive === true || d.isActive === 'true')
    });
  });

  const categories = sheetToSerializedObjects_(sysDb.getSheetByName('Categories')).map(function (c) {
    return Object.assign({}, c, {
      typeName: c.typeName || (c.typeCode === 'CMP' ? 'ร้องเรียน' : c.typeCode === 'SUG' ? 'ข้อเสนอแนะ' : 'แจ้งเบาะแส'),
      slaDays: Number(c.slaDays || 15),
      isActive: Boolean(c.isActive === true || c.isActive === 'true')
    });
  });

  const fileMetaById = {};
  sheetToSerializedObjects_(sysDb.getSheetByName('FileMetadata')).forEach(function (fm) {
    if (fm.id && fm.status !== 'deleted') {
      fileMetaById[fm.id] = fm;
    }
  });

  const attachmentsByEntity = {};
  sheetToSerializedObjects_(sysDb.getSheetByName('EntityAttachments')).forEach(function (ea) {
    const key = ea.entityType + ':' + ea.entityId;
    if (!attachmentsByEntity[key]) attachmentsByEntity[key] = [];
    const fm = fileMetaById[ea.fileId];
    if (fm) {
      attachmentsByEntity[key].push({
        id: fm.id,
        name: fm.fileName,
        sizeBytes: Number(fm.sizeBytes || 0),
        mimeType: fm.mimeType,
        url: 'gas-file://' + fm.id,
        uploadedAt: ea.createdAt || fm.createdAt
      });
    }
  });

  const trackingByComplaintId = {};
  const complaints = sheetToSerializedObjects_(sysDb.getSheetByName('Complaints')).map(function (c) {
    const cid = String(c.id ?? '');
    const tnum = String(c.trackingNumber ?? '');
    trackingByComplaintId[cid] = tnum;
    const junctionAtts = attachmentsByEntity['complaint:' + cid];
    const fallbackAtts = c.attachmentsJson ? parseJsonSafe_(c.attachmentsJson, []) : [];
    return Object.assign({}, c, {
      id: cid,
      trackingNumber: tnum,
      typeCode: String(c.typeCode ?? ''),
      categoryId: String(c.categoryId ?? ''),
      reporterPhone: String(c.reporterPhone ?? ''),
      reporterEmail: String(c.reporterEmail ?? ''),
      isAnonymous: Boolean(c.isAnonymous === true || c.isAnonymous === 'true'),
      isPublicResolution: Boolean(c.isPublicResolution === true || c.isPublicResolution === 'true'),
      departmentId: c.departmentId ? String(c.departmentId) : null,
      assignedOfficerId: c.assignedOfficerId ? String(c.assignedOfficerId) : null,
      intakeOfficerId: c.intakeOfficerId ? String(c.intakeOfficerId) : null,
      dueDate: c.dueDate ? String(c.dueDate) : null,
      completedAt: c.completedAt ? String(c.completedAt) : null,
      attachments: (junctionAtts && junctionAtts.length > 0) ? junctionAtts : fallbackAtts
    });
  });

  const histories = sheetToSerializedObjects_(sysDb.getSheetByName('ComplaintHistories')).map(function (h) {
    const junctionAtts = attachmentsByEntity['complaint_history:' + h.id];
    const fallbackAtts = h.attachmentsJson ? parseJsonSafe_(h.attachmentsJson, []) : [];
    const actor = h.actorId ? usersById[h.actorId] : null;
    return Object.assign({}, h, {
      fromStatus: h.fromStatus || null,
      toStatus: h.toStatus || null,
      actorId: h.actorId || null,
      actorName: h.actorName || (actor ? actor.fullName : 'ระบบ'),
      departmentId: h.departmentId || null,
      assignedToId: h.assignedToId || null,
      nextScheduleDate: h.nextScheduleDate || null,
      isVisibleToCitizen: Boolean(h.isVisibleToCitizen === true || h.isVisibleToCitizen === 'true'),
      attachments: (junctionAtts && junctionAtts.length > 0) ? junctionAtts : fallbackAtts
    });
  });

  const auditLogs = sheetToSerializedObjects_(sysDb.getSheetByName('AuditLogs')).map(function (a) {
    const actor = a.actorId ? usersById[a.actorId] : null;
    return Object.assign({}, a, {
      actorName: a.actorName || (actor ? actor.fullName : a.actorId)
    });
  });

  const notifications = sheetToSerializedObjects_(sysDb.getSheetByName('Notifications')).map(function (n) {
    return Object.assign({}, n, {
      trackingNumber: n.trackingNumber || trackingByComplaintId[n.complaintId] || '',
      recipientUserId: n.recipientUserId || null,
      isRead: Boolean(n.isRead === true || n.isRead === 'true')
    });
  });

  const news = sheetToSerializedObjects_(sysDb.getSheetByName('News')).map(function (n) {
    return Object.assign({}, n, {
      isPublished: Boolean(n.isPublished === true || n.isPublished === 'true')
    });
  });

  const faqs = sheetToSerializedObjects_(sysDb.getSheetByName('Faqs')).map(function (f) {
    return Object.assign({}, f, {
      order: Number(f.order || 1),
      isPublished: Boolean(f.isPublished === true || f.isPublished === 'true')
    });
  });

  const ratings = sheetToSerializedObjects_(sysDb.getSheetByName('SatisfactionRatings')).map(function (r) {
    return Object.assign({}, r, {
      trackingNumber: r.trackingNumber || trackingByComplaintId[r.complaintId] || '',
      serviceScore: Number(r.serviceScore || 0),
      speedScore: Number(r.speedScore || 0),
      communicationScore: Number(r.communicationScore || 0),
      resolutionScore: Number(r.resolutionScore || 0)
    });
  });

  const settingsRows = sheetToSerializedObjects_(sysDb.getSheetByName('Settings'));
  let settings = null;
  if (settingsRows.length > 0) {
    settings = {};
    settingsRows.forEach(function (row) {
      let val = row.value;
      const vt = row.valueType || '';
      if (vt === 'boolean' || val === 'true' || val === 'false') {
        val = val === true || val === 'true';
      } else if (vt === 'json' || (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{')))) {
        val = parseJsonSafe_(val, val);
      } else if (vt === 'number' || row.key === 'slaDefaultDays' || row.key === 'maxAttachments' || row.key === 'maxFileSizeMb') {
        val = Number(val);
      }
      settings[row.key] = val;
    });
  }

  let storageSync = { activeFileMap: {}, deletedFileIds: [] };
  try {
    storageSync = syncDriveMetadata_(sysDb);
  } catch (e) {
    // Non-fatal: never block users/activeSessionIds hydration
  }
  const nowIso = new Date().toISOString();
  const activeSessionIds = sheetToSerializedObjects_(sysDb.getSheetByName('Sessions'))
    .filter(function (s) {
      return String(s.status || '') === 'active' && (!s.expiresAt || String(s.expiresAt) >= nowIso);
    })
    .map(function (s) { return String(s.sessionId || ''); })
    .filter(Boolean);

  const rev = Number(PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0');
  const fingerprint = computeLiveSystemFingerprint_(sysDb);

  return {
    revision: rev,
    fingerprint: fingerprint,
    users: users,
    activeSessionIds: activeSessionIds,
    departments: departments,
    categories: categories,
    complaints: complaints,
    histories: histories,
    auditLogs: auditLogs,
    notifications: notifications,
    news: news,
    faqs: faqs,
    ratings: ratings,
    settings: settings,
    storageSync: storageSync
  };
}

function getReportingData() {
  const repDb = getReportingDatabase_();
  return {
    summaryStats: sheetToSerializedObjects_(repDb.getSheetByName('SummaryStats')),
    departmentMetrics: sheetToSerializedObjects_(repDb.getSheetByName('DepartmentMetrics')),
    categoryMetrics: sheetToSerializedObjects_(repDb.getSheetByName('CategoryMetrics')),
    monthlyTrends: sheetToSerializedObjects_(repDb.getSheetByName('MonthlyTrends')),
    slaCompliance: sheetToSerializedObjects_(repDb.getSheetByName('SlaCompliance')),
    satisfactionSummary: sheetToSerializedObjects_(repDb.getSheetByName('SatisfactionSummary')),
    syncHistory: sheetToSerializedObjects_(repDb.getSheetByName('SyncHistory'))
  };
}

function checkRateLimit_(bucket, key, maxAttempts, windowSeconds) {
  const cache = CacheService.getScriptCache();
  const safeKey = 'rl_' + String(bucket) + '_' + Utilities.base64EncodeWebSafe(String(key || 'anon')).slice(0, 48);
  const raw = cache.get(safeKey);
  const count = raw ? Number(raw) : 0;
  if (count >= maxAttempts) {
    return { allowed: false, count: count, cacheKey: safeKey };
  }
  return { allowed: true, count: count, cacheKey: safeKey };
}

function incrementRateLimit_(cacheKey, currentCount, windowSeconds) {
  try {
    CacheService.getScriptCache().put(cacheKey, String(Number(currentCount || 0) + 1), windowSeconds);
  } catch (e) {}
}

function clearRateLimit_(bucket, key) {
  try {
    const safeKey = 'rl_' + String(bucket) + '_' + Utilities.base64EncodeWebSafe(String(key || 'anon')).slice(0, 48);
    CacheService.getScriptCache().remove(safeKey);
  } catch (e) {}
}

function logSecurityAudit_(sysDb, actorId, actorRole, action, entityType, entityId, detail) {
  try {
    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (!auditSheet) return;
    const headers = auditSheet.getRange(1, 1, 1, auditSheet.getLastColumn()).getValues()[0].map(String);
    const row = new Array(headers.length).fill('');
    const setCol = function (name, val) {
      const idx = headers.indexOf(name);
      if (idx !== -1) row[idx] = val;
    };
    setCol('id', 'aud-' + Date.now() + '-' + Math.floor(Math.random() * 1000));
    setCol('actorId', String(actorId || 'system'));
    setCol('actorRole', String(actorRole || 'system'));
    setCol('action', String(action || ''));
    setCol('entityType', String(entityType || 'auth'));
    setCol('entityId', String(entityId || ''));
    setCol('detail', String(detail || ''));
    setCol('createdAt', new Date().toISOString());
    auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, headers.length).setValues([row]);
  } catch (e) {}
}

function loginUserSession(identifier, password) {
  const sysDb = getSystemDatabase_();
  const normalized = String(identifier || '').trim().toLowerCase();
  const rl = checkRateLimit_('login', normalized || 'empty', 5, 900);
  if (!rl.allowed) {
    logSecurityAudit_(sysDb, 'anonymous', 'anonymous', 'LOGIN_RATE_LIMITED', 'auth', normalized, 'Exceeded 5 failed login attempts in 15 minutes');
    return { ok: false, reason: 'rate_limited' };
  }

  const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
  const rawPassword = String(password || '');

  const matched = users.find(function (u) {
    const uname = String(u.username || '').trim().toLowerCase();
    const uemail = String(u.email || '').trim().toLowerCase();
    return uname === normalized || uemail === normalized;
  });

  if (!matched) {
    incrementRateLimit_(rl.cacheKey, rl.count, 900);
    return { ok: false, reason: 'invalid_credentials' };
  }

  const storedHash = String(matched.passwordHash || matched.password || '').trim();
  const mustReset = Boolean(matched.mustSetPassword === true || matched.mustSetPassword === 'true');
  if (mustReset || !storedHash) {
    incrementRateLimit_(rl.cacheKey, rl.count, 900);
    return { ok: false, reason: 'invalid_credentials' };
  }
  const isPasswordValid = verifyPbkdf2Password_(rawPassword, storedHash);
  if (!isPasswordValid) {
    incrementRateLimit_(rl.cacheKey, rl.count, 900);
    return { ok: false, reason: 'invalid_credentials' };
  }
  if (String(matched.status || '') !== 'active') {
    return { ok: false, reason: 'inactive_account' };
  }
  clearRateLimit_('login', normalized || 'empty');

  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const sessionId = 'sess-' + Utilities.getUuid();

  const sessionsSheet = sysDb.getSheetByName('Sessions');
  const sHeaders = sessionsSheet.getRange(1, 1, 1, sessionsSheet.getLastColumn()).getValues()[0].map(String);
  const newRow = new Array(sHeaders.length).fill('');
  const setCol = function (name, val) {
    const idx = sHeaders.indexOf(name);
    if (idx !== -1) newRow[idx] = val;
  };
  setCol('sessionId', sessionId);
  setCol('userId', String(matched.id || ''));
  setCol('roleKey', String(matched.roleKey || matched.roleId || matched.role || ''));
  setCol('createdAt', now.toISOString());
  setCol('expiresAt', expires.toISOString());
  setCol('lastActiveAt', now.toISOString());
  setCol('status', 'active');
  const targetRow = Math.max(sessionsSheet.getLastRow() + 1, 2);
  sessionsSheet.getRange(targetRow, 1, 1, sHeaders.length).setValues([newRow]);

  const profilesByUserId = {};
  sheetToSerializedObjects_(sysDb.getSheetByName('UserProfiles')).forEach(function (p) {
    if (p.userId) profilesByUserId[String(p.userId)] = p;
  });
  const profile = profilesByUserId[String(matched.id || '')] || {};

  return {
    ok: true,
    sessionId: sessionId,
    user: {
      id: String(matched.id || ''),
      username: String(matched.username || ''),
      email: String(matched.email || ''),
      password: '',
      mustChangePassword: Boolean(matched.mustSetPassword === true || matched.mustSetPassword === 'true'),
      isPrimaryAccount: Boolean(matched.isPrimaryAccount === true || matched.isPrimaryAccount === 'true'),
      fullName: String(matched.fullName || ''),
      phone: String(profile.phone || ''),
      role: String(matched.roleKey || matched.roleId || matched.role || ''),
      departmentId: profile.departmentId ? String(profile.departmentId) : null,
      position: String(profile.position || ''),
      status: String(matched.status || 'active'),
      avatarId: String(profile.avatarId || ''),
      createdAt: String(matched.createdAt || ''),
      updatedAt: String(matched.updatedAt || ''),
      lastLoginAt: now.toISOString()
    }
  };
}

function validateSession(sessionId) {
  if (!sessionId) return { ok: false };
  const sysDb = getSystemDatabase_();
  const sessionsSheet = sysDb.getSheetByName('Sessions');
  const sessions = sheetToSerializedObjects_(sessionsSheet);
  const sHeaders = sessionsSheet.getRange(1, 1, 1, sessionsSheet.getLastColumn()).getValues()[0].map(String);
  const statusCol = sHeaders.indexOf('status') + 1;
  const lastActiveCol = sHeaders.indexOf('lastActiveAt') + 1;
  const nowIso = new Date().toISOString();

  for (let i = 0; i < sessions.length; i++) {
    const s = sessions[i];
    if (s.sessionId === sessionId && s.status === 'active') {
      if (s.expiresAt && s.expiresAt < nowIso) {
        if (statusCol > 0) sessionsSheet.getRange(i + 2, statusCol).setValue('expired');
        return { ok: false, reason: 'expired' };
      }
      if (lastActiveCol > 0) sessionsSheet.getRange(i + 2, lastActiveCol).setValue(nowIso);
      return { ok: true, session: s };
    }
  }
  return { ok: false, reason: 'not_found' };
}

function logoutUserSession(sessionId) {
  if (!sessionId) return { ok: true };
  const sysDb = getSystemDatabase_();
  const sessionsSheet = sysDb.getSheetByName('Sessions');
  const values = sessionsSheet.getDataRange().getValues();
  const sHeaders = values[0].map(String);
  const sidIdx = sHeaders.indexOf('sessionId');
  const statusCol = sHeaders.indexOf('status') + 1;
  for (let i = 1; i < values.length; i++) {
    if (sidIdx >= 0 && String(values[i][sidIdx]) === String(sessionId)) {
      if (statusCol > 0) sessionsSheet.getRange(i + 1, statusCol).setValue('revoked');
      break;
    }
  }
  return { ok: true };
}

function syncEntityState(payload) {
  return saveAppData(payload);
}

function saveAppData(payload) {
  if (!payload || typeof payload !== 'object') return { ok: false };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, reason: 'lock_busy' };

  try {
    const sysDb = getSystemDatabase_();
    const sessCheck = validateSession(payload.sessionId);
    if (!sessCheck || !sessCheck.ok || !sessCheck.session) {
      return { ok: false, error: 'Unauthorized' };
    }
    const actorRole = String(sessCheck.session.roleKey || sessCheck.session.role || '');
    const rbac = getRolePermissionsCached_(sysDb);
    const actorPerms = rbac[actorRole] || {};
    const isAdminActor = actorRole === 'admin' || Boolean(actorPerms.manage_all || actorPerms.manage_system);
    if (!isAdminActor && (Array.isArray(payload.users) || payload.settings)) {
      const hasExistingUsers = sysDb.getSheetByName('Users') && sysDb.getSheetByName('Users').getLastRow() >= 2;
      if (hasExistingUsers && Array.isArray(payload.users)) {
        // Non-admin roles cannot overwrite Users or Settings
        delete payload.users;
        delete payload.settings;
      }
    }
    const nowIso = new Date().toISOString();

    if (payload.expectedUpdatedAtById && typeof payload.expectedUpdatedAtById === 'object') {
      const checkMap = payload.expectedUpdatedAtById;
      const checkSheetConflict = function (sheetName, items) {
        if (!Array.isArray(items)) return false;
        const rows = sheetToSerializedObjects_(sysDb.getSheetByName(sheetName));
        const byId = {};
        rows.forEach(function (r) { byId[String(r.id || '')] = String(r.updatedAt || ''); });
        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          if (item && item.id && Object.prototype.hasOwnProperty.call(checkMap, item.id)) {
            const expected = String(checkMap[item.id] || '');
            const actual = byId[String(item.id)] || '';
            if (actual && expected && actual !== expected) {
              return true;
            }
          }
        }
        return false;
      };
      if (
        checkSheetConflict('Complaints', payload.complaints) ||
        checkSheetConflict('Users', payload.users) ||
        checkSheetConflict('Departments', payload.departments) ||
        checkSheetConflict('Categories', payload.categories)
      ) {
        return {
          ok: false,
          code: 'CONFLICT',
          reason: 'CONFLICT',
          latestData: getInitialData()
        };
      }
    }

    if (Array.isArray(payload.users)) {
      const existingUsers = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
      const existingById = {};
      existingUsers.forEach(function (eu) {
        existingById[String(eu.id || '')] = eu;
      });

      const seenUsernames = {};
      const seenEmails = {};
      const revokedUserIds = {};

      const userRows = payload.users.map(function (u) {
        const uid = String(u.id || '');
        const existing = existingById[uid];
        const normUname = String(u.username || '').trim().toLowerCase();
        const normEmail = String(u.email || '').trim().toLowerCase();
        if (normUname && seenUsernames[normUname]) {
          throw new Error('Duplicate username: ' + normUname);
        }
        if (normEmail && seenEmails[normEmail]) {
          throw new Error('Duplicate email: ' + normEmail);
        }
        if (normUname) seenUsernames[normUname] = true;
        if (normEmail) seenEmails[normEmail] = true;

        const isPrimary = existing
          ? Boolean(existing.isPrimaryAccount === true || existing.isPrimaryAccount === 'true')
          : Boolean(u.isPrimaryAccount);

        let finalHash = existing ? String(existing.passwordHash || existing.password || '') : '';
        const incomingPwd = String(u.password || '');
        if (incomingPwd && !isPrimary) {
          if (!validatePasswordStrength_(incomingPwd)) {
            throw new Error('Password does not meet security policy');
          }
          const saltHex = generateSecureRandomHex(16);
          const derivedHex = computePbkdf2HmacSha256(incomingPwd, saltHex, 10000);
          finalHash = saltHex + '$10000$' + derivedHex;
          revokedUserIds[uid] = true;
        }

        const nextRole = isPrimary ? 'admin' : String(u.role || '');
        const nextStatus = isPrimary ? 'active' : String(u.status || 'active');
        if (existing) {
          const prevRole = String(existing.roleKey || existing.roleId || existing.role || '');
          const prevStatus = String(existing.status || 'active');
          if (prevRole !== nextRole || (nextStatus !== 'active' && prevStatus !== nextStatus)) {
            revokedUserIds[uid] = true;
          }
        }

        return [
          uid.trim(), normUname, normEmail, finalHash,
          String(u.fullName || '').trim(), nextRole,
          nextStatus, Boolean(u.mustChangePassword),
          isPrimary,
          u.createdAt || nowIso, u.updatedAt || nowIso, u.lastLoginAt || ''
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('Users'), userRows);

      if (Object.keys(revokedUserIds).length > 0) {
        revokeSessionsForUsers_(sysDb, revokedUserIds, null);
      }

      const profileRows = payload.users.map(function (u) {
        return [
          'prof-' + String(u.id || '').trim(), String(u.id || '').trim(), String(u.departmentId || '').trim(),
          String(u.position || '').trim(), String(u.phone || '').replace(/[\s-]/g, ''),
          String(u.avatarId || '').trim(), u.createdAt || nowIso, u.updatedAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('UserProfiles'), profileRows);
    }

    if (Array.isArray(payload.departments)) {
      const rows = payload.departments.map(function (d) {
        return [
          String(d.id || '').trim(), String(d.code || '').trim().toUpperCase(),
          String(d.name || '').trim(), String(d.description || '').trim(),
          String(d.phone || '').replace(/[\s-]/g, ''), String(d.email || '').trim().toLowerCase(),
          String(d.headName || '').trim(), Boolean(d.isActive),
          d.createdAt || nowIso, d.updatedAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('Departments'), rows);
    }

    if (Array.isArray(payload.categories)) {
      const rows = payload.categories.map(function (c) {
        return [
          c.id, c.typeCode, c.name, c.description || '',
          c.defaultDepartmentId || '', Number(c.slaDays || 15), c.iconKey || '',
          Boolean(c.isActive), c.createdAt || nowIso, c.updatedAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('Categories'), rows);
    }

    const entityAttachmentRows = [];
    if (Array.isArray(payload.complaints)) {
      const rows = payload.complaints.map(function (c) {
        (Array.isArray(c.attachments) ? c.attachments : []).forEach(function (att) {
          if (att && att.id) {
            entityAttachmentRows.push([
              'eatt-' + c.id + '-' + att.id, 'complaint', c.id, att.id, att.uploadedAt || nowIso
            ]);
          }
        });
        return [
          String(c.id || '').trim(), String(c.trackingNumber || '').trim().toUpperCase(),
          String(c.title || '').trim(), String(c.description || '').trim(), c.typeCode, c.categoryId,
          c.priority, c.status, Boolean(c.isAnonymous), String(c.reporterName || '').trim(),
          String(c.reporterPhone || '').replace(/[\s-]/g, ''), String(c.reporterEmail || '').trim().toLowerCase(),
          String(c.reporterAddress || '').trim(),
          c.preferredContact || 'phone', c.incidentDate || '', String(c.incidentLocation || '').trim(),
          c.province || '', c.district || '', c.subdistrict || '',
          c.departmentId || '', c.assignedOfficerId || '', c.intakeOfficerId || '',
          c.dueDate || '', c.internalNotes || '',
          c.resolutionSummary || '', c.rejectionOrCloseReason || '',
          Boolean(c.isPublicResolution), c.createdAt || nowIso, c.updatedAt || nowIso,
          c.completedAt || ''
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('Complaints'), rows);
    }

    if (Array.isArray(payload.histories)) {
      const rows = payload.histories.map(function (h) {
        (Array.isArray(h.attachments) ? h.attachments : []).forEach(function (att) {
          if (att && att.id) {
            entityAttachmentRows.push([
              'eatt-' + h.id + '-' + att.id, 'complaint_history', h.id, att.id, att.uploadedAt || nowIso
            ]);
          }
        });
        return [
          h.id, h.complaintId, h.actionType, h.fromStatus || '', h.toStatus || '',
          h.actorId || '', h.departmentId || '', h.assignedToId || '',
          h.detail || '', h.stepCompleted || '', h.inspectionResult || '',
          h.obstacles || '', h.nextStep || '', h.nextScheduleDate || '',
          Boolean(h.isVisibleToCitizen), h.createdAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('ComplaintHistories'), rows);
    }

    if (Array.isArray(payload.complaints) || Array.isArray(payload.histories)) {
      replaceSheetRows_(sysDb.getSheetByName('EntityAttachments'), entityAttachmentRows);
    }

    if (Array.isArray(payload.notifications)) {
      const existingNotifIds = {};
      sheetToSerializedObjects_(sysDb.getSheetByName('Notifications')).forEach(function (n) {
        if (n.id) existingNotifIds[String(n.id)] = true;
      });
      const newNotifications = payload.notifications.filter(function (n) {
        return n && n.id && !existingNotifIds[String(n.id)];
      });

      const rows = payload.notifications.map(function (n) {
        return [
          n.id, n.recipientType, n.recipientUserId || '', n.complaintId || '',
          n.channel || 'system', n.title, n.message,
          Boolean(n.isRead), n.createdAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('Notifications'), rows);

      if (newNotifications.length > 0) {
        try {
          const props = PropertiesService.getScriptProperties();
          const rev = Number(props.getProperty('DATA_REVISION') || '0') + 1;
          props.setProperty('DATA_REVISION', String(rev));
        } catch (e) {}
        dispatchNewComplaintNotifications_(sysDb, newNotifications, payload.complaints || []);
      }
    }

    if (Array.isArray(payload.auditLogs)) {
      const rows = payload.auditLogs.map(function (a) {
        return [
          a.id, a.actorId, a.actorRole, a.action,
          a.targetType, a.targetId, a.summary || '', a.createdAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('AuditLogs'), rows);
    }

    if (Array.isArray(payload.news)) {
      const rows = payload.news.map(function (n) {
        return [
          n.id, n.title, n.summary || '', n.content || '', n.category || '',
          n.imageId || '', n.publishedAt || nowIso, Boolean(n.isPublished)
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('News'), rows);
    }

    if (Array.isArray(payload.faqs)) {
      const rows = payload.faqs.map(function (f) {
        return [f.id, f.question, f.answer, Number(f.order || 1), Boolean(f.isPublished)];
      });
      replaceSheetRows_(sysDb.getSheetByName('Faqs'), rows);
    }

    if (Array.isArray(payload.ratings)) {
      const rows = payload.ratings.map(function (r) {
        return [
          r.id, r.complaintId, Number(r.serviceScore || 5),
          Number(r.speedScore || 5), Number(r.communicationScore || 5),
          Number(r.resolutionScore || 5), r.comment || '', r.createdAt || nowIso
        ];
      });
      replaceSheetRows_(sysDb.getSheetByName('SatisfactionRatings'), rows);
    }

    if (payload.settings && typeof payload.settings === 'object') {
      const sRows = Object.keys(payload.settings).map(function (k) {
        const v = payload.settings[k];
        const valueType = Array.isArray(v) || (typeof v === 'object' && v !== null) ? 'json' : typeof v;
        const serialized = valueType === 'json' ? JSON.stringify(v) : String(v);
        const cat = k.indexOf('enable') === 0 ? 'notification'
          : (k.indexOf('sla') === 0 || k.indexOf('max') === 0 || k.indexOf('allow') === 0 || k.indexOf('allowed') === 0) ? 'complaint'
          : 'organization';
        return [cat, k, serialized, valueType, nowIso];
      });
      replaceSheetRows_(sysDb.getSheetByName('Settings'), sRows);
    }

    syncReportingDatabase();
    const newRev = bumpDataRevision_();
    const newFp = computeLiveSystemFingerprint_(sysDb);
    return { ok: true, revision: newRev, fingerprint: newFp };
  } finally {
    lock.releaseLock();
  }
}

function searchComplaintByTracking(query) {
  const normalized = String(query || '').trim().toUpperCase();
  if (!normalized) return null;

  const sysDb = getSystemDatabase_();
  const complaints = sheetToSerializedObjects_(sysDb.getSheetByName('Complaints'));
  const foundRaw = complaints.find(function (c) {
    return String(c.trackingNumber || '').trim().toUpperCase() === normalized;
  });
  if (!foundRaw) return null;

  const complaint = Object.assign({}, foundRaw, {
    isAnonymous: Boolean(foundRaw.isAnonymous === true || foundRaw.isAnonymous === 'true'),
    isPublicResolution: Boolean(foundRaw.isPublicResolution === true || foundRaw.isPublicResolution === 'true'),
    departmentId: foundRaw.departmentId || null,
    assignedOfficerId: foundRaw.assignedOfficerId || null,
    intakeOfficerId: foundRaw.intakeOfficerId || null,
    dueDate: foundRaw.dueDate || null,
    completedAt: foundRaw.completedAt || null,
    attachments: parseJsonSafe_(foundRaw.attachmentsJson, [])
  });

  const histories = sheetToSerializedObjects_(sysDb.getSheetByName('ComplaintHistories'))
    .filter(function (h) { return h.complaintId === complaint.id; })
    .map(function (h) {
      return Object.assign({}, h, {
        fromStatus: h.fromStatus || null,
        toStatus: h.toStatus || null,
        actorId: h.actorId || null,
        departmentId: h.departmentId || null,
        assignedToId: h.assignedToId || null,
        nextScheduleDate: h.nextScheduleDate || null,
        isVisibleToCitizen: Boolean(h.isVisibleToCitizen === true || h.isVisibleToCitizen === 'true'),
        attachments: parseJsonSafe_(h.attachmentsJson, [])
      });
    });

  const ratings = sheetToSerializedObjects_(sysDb.getSheetByName('SatisfactionRatings'))
    .filter(function (r) { return r.complaintId === complaint.id; })
    .map(function (r) {
      return Object.assign({}, r, {
        serviceScore: Number(r.serviceScore || 0),
        speedScore: Number(r.speedScore || 0),
        communicationScore: Number(r.communicationScore || 0),
        resolutionScore: Number(r.resolutionScore || 0)
      });
    });

  return {
    complaint: complaint,
    histories: histories,
    ratings: ratings
  };
}

function getStorageFolder_() {
  const props = PropertiesService.getScriptProperties();
  const storageId = props.getProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID);
  if (storageId) {
    try {
      const f = DriveApp.getFolderById(storageId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  initialSetup();
  return DriveApp.getFolderById(PropertiesService.getScriptProperties().getProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID));
}

const STORAGE_DOMAIN_REGISTRY = {
  'complaints.evidence': {
    basePath: ['complaints', 'evidence'],
    entityType: 'complaint',
    datePartition: true,
    entitySubfolder: true,
    accessPolicy: 'restricted'
  },
  'complaints.progress': {
    basePath: ['complaints', 'progress'],
    entityType: 'complaint_history',
    datePartition: true,
    entitySubfolder: true,
    accessPolicy: 'restricted'
  },
  'users.avatars': {
    basePath: ['users', 'avatars'],
    entityType: 'user',
    datePartition: false,
    entitySubfolder: true,
    accessPolicy: 'internal'
  },
  'news.media': {
    basePath: ['news', 'media'],
    entityType: 'news',
    datePartition: true,
    entitySubfolder: false,
    accessPolicy: 'public'
  },
  'portal.banners': {
    basePath: ['portal', 'banners'],
    entityType: 'portal',
    datePartition: false,
    entitySubfolder: false,
    accessPolicy: 'public'
  }
};

function getOrCreateFolderNode_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function resolveStorageTargetFolder_(storageFolder, domainKey, recordId, date) {
  const cfg = STORAGE_DOMAIN_REGISTRY[domainKey] || {
    basePath: String(domainKey || 'general.files').split('.'),
    entityType: 'general',
    datePartition: true,
    entitySubfolder: Boolean(recordId),
    accessPolicy: 'restricted'
  };

  let current = storageFolder;
  const pathParts = cfg.basePath.slice();
  cfg.basePath.forEach(function (segment) {
    current = getOrCreateFolderNode_(current, segment);
  });

  let partition = '';
  if (cfg.datePartition) {
    partition = Utilities.formatDate(date || new Date(), 'Asia/Bangkok', 'yyyy-MM');
    current = getOrCreateFolderNode_(current, partition);
    pathParts.push(partition);
  }

  const cleanRecordId = recordId ? String(recordId).trim() : '';
  if (cfg.entitySubfolder && cleanRecordId) {
    current = getOrCreateFolderNode_(current, cleanRecordId);
    pathParts.push(cleanRecordId);
  }

  return {
    domainKey: domainKey || 'general.files',
    entityType: cfg.entityType,
    recordId: cleanRecordId,
    accessPolicy: cfg.accessPolicy,
    partition: partition,
    storagePath: 'Storage/' + pathParts.join('/'),
    folder: current
  };
}

function getOrCreatePartitionFolder_(storageFolder, date) {
  return resolveStorageTargetFolder_(storageFolder, 'complaints.evidence', '', date);
}

function getExtensionFromMime_(mimeType, fileName) {
  const m = String(mimeType || '').toLowerCase();
  if (m === 'image/jpeg' || m === 'image/jpg') return 'jpg';
  if (m === 'image/png') return 'png';
  if (m === 'image/webp') return 'webp';
  if (m === 'image/svg+xml') return 'svg';
  if (m === 'application/pdf') return 'pdf';
  const parts = String(fileName || '').split('.');
  return parts.length > 1 ? parts.pop().toLowerCase() : 'bin';
}

function uploadFileChunk(payload) {
  if (!payload || !payload.uploadId) return { ok: false };
  const cache = CacheService.getScriptCache();
  const key = 'chunk_' + payload.uploadId + '_' + payload.chunkIndex;
  cache.put(key, String(payload.chunkData || ''), 600);
  cache.put('meta_' + payload.uploadId, JSON.stringify({ totalChunks: Number(payload.totalChunks || 1) }), 600);
  return { ok: true, chunkIndex: payload.chunkIndex };
}

function abortChunkedUpload(uploadId) {
  if (!uploadId) return { ok: true };
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('meta_' + uploadId);
  if (metaRaw) {
    const meta = parseJsonSafe_(metaRaw, { totalChunks: 0 });
    for (let i = 0; i < Number(meta.totalChunks || 0); i++) {
      cache.remove('chunk_' + uploadId + '_' + i);
    }
    cache.remove('meta_' + uploadId);
  }
  return { ok: true };
}

function finalizeChunkedUpload(meta) {
  if (!meta || !meta.uploadId) return { ok: false, error: 'Invalid upload metadata' };
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('meta_' + meta.uploadId);
  const totalChunks = metaRaw ? Number(parseJsonSafe_(metaRaw, { totalChunks: 1 }).totalChunks || 1) : 1;

  const chunks = [];
  for (let i = 0; i < totalChunks; i++) {
    const part = cache.get('chunk_' + meta.uploadId + '_' + i);
    if (part === null) {
      abortChunkedUpload(meta.uploadId);
      return { ok: false, error: 'Missing upload chunk' };
    }
    chunks.push(part);
  }

  const bytes = Utilities.base64Decode(chunks.join(''));
  abortChunkedUpload(meta.uploadId);

  const sysDb = getSystemDatabase_();
  const fileSheet = sysDb.getSheetByName('FileMetadata');
  const existingFiles = sheetToSerializedObjects_(fileSheet);

  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
  const checksum = meta.checksum || digest.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');

  for (let i = 0; i < existingFiles.length; i++) {
    const row = existingFiles[i];
    if (row.checksum === checksum && row.status !== 'deleted') {
      try {
        const df = DriveApp.getFileById(row.driveFileId);
        if (!df.isTrashed()) {
          return {
            ok: true,
            fileId: row.id,
            sizeBytes: Number(row.sizeBytes || bytes.length),
            mimeType: row.mimeType,
            deduplicated: true
          };
        }
      } catch (e) {}
    }
  }

  const domainKey = meta.domainKey || (meta.category === 'avatar' ? 'users.avatars' : meta.category === 'news' ? 'news.media' : 'complaints.evidence');
  const storageFolder = getStorageFolder_();
  const target = resolveStorageTargetFolder_(storageFolder, domainKey, meta.recordId || '', new Date());
  const fileId = Utilities.getUuid();
  const ext = getExtensionFromMime_(meta.mimeType, meta.fileName);
  const physicalName = fileId + '.' + ext;

  const blob = Utilities.newBlob(bytes, meta.mimeType || 'application/octet-stream', physicalName);
  const createdFile = target.folder.createFile(blob);
  const nowIso = new Date().toISOString();

  fileSheet.appendRow([
    fileId,
    createdFile.getId(),
    meta.fileName || physicalName,
    meta.mimeType || createdFile.getMimeType(),
    createdFile.getSize(),
    target.domainKey,
    target.entityType,
    target.recordId,
    target.storagePath + '/' + physicalName,
    target.accessPolicy,
    meta.category || 'evidence',
    checksum,
    createdFile.getUrl(),
    '',
    target.partition,
    'active',
    '',
    meta.uploadedBy || 'user',
    nowIso,
    ''
  ]);

  return {
    ok: true,
    fileId: fileId,
    storagePath: target.storagePath + '/' + physicalName,
    sizeBytes: createdFile.getSize(),
    mimeType: meta.mimeType || createdFile.getMimeType()
  };
}

function replaceStoredFile(oldFileId, newUploadMeta) {
  const res = finalizeChunkedUpload(newUploadMeta);
  if (res && res.ok && oldFileId && oldFileId !== res.fileId) {
    softDeleteFile(oldFileId);
  }
  return res;
}

function softDeleteFile(fileId) {
  if (!fileId) return { ok: false };
  const sysDb = getSystemDatabase_();
  const sheet = sysDb.getSheetByName('FileMetadata');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const statusCol = headers.indexOf('status') + 1;
  const deletedAtCol = headers.indexOf('deletedAt') + 1;
  const driveIdCol = headers.indexOf('driveFileId');

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(fileId)) {
      const driveId = String(values[i][driveIdCol] || '');
      if (driveId) {
        try { DriveApp.getFileById(driveId).setTrashed(true); } catch (e) {}
      }
      if (statusCol > 0) sheet.getRange(i + 1, statusCol).setValue('deleted');
      if (deletedAtCol > 0) sheet.getRange(i + 1, deletedAtCol).setValue(new Date().toISOString());
      CacheService.getScriptCache().remove('file_data_' + fileId);
      return { ok: true };
    }
  }
  return { ok: false };
}

function restoreSoftDeletedFile(fileId) {
  if (!fileId) return { ok: false };
  const sysDb = getSystemDatabase_();
  const sheet = sysDb.getSheetByName('FileMetadata');
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const statusCol = headers.indexOf('status') + 1;
  const deletedAtCol = headers.indexOf('deletedAt') + 1;
  const driveIdCol = headers.indexOf('driveFileId');

  for (let i = 1; i < values.length; i++) {
    if (String(values[i][0]) === String(fileId)) {
      const driveId = String(values[i][driveIdCol] || '');
      if (driveId) {
        try { DriveApp.getFileById(driveId).setTrashed(false); } catch (e) {}
      }
      if (statusCol > 0) sheet.getRange(i + 1, statusCol).setValue('active');
      if (deletedAtCol > 0) sheet.getRange(i + 1, deletedAtCol).setValue('');
      return { ok: true };
    }
  }
  return { ok: false };
}

function getProtectedFileDataUrl(fileId, sessionId) {
  const cleanId = String(fileId || '').replace(/^gas-file:\/\//, '').trim();
  if (!cleanId) return { ok: false, error: 'Missing fileId' };

  const sessionCheck = validateSession(sessionId);
  if (!sessionCheck || !sessionCheck.ok || !sessionCheck.session) {
    return { ok: false, error: 'Unauthorized' };
  }

  const sysDb = getSystemDatabase_();
  const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
  const user = users.find(function (u) {
    return String(u.id) === String(sessionCheck.session.userId) && String(u.status) === 'active';
  });
  if (!user) return { ok: false, error: 'Unauthorized' };

  const rows = sheetToSerializedObjects_(sysDb.getSheetByName('FileMetadata'));
  const row = rows.find(function (r) { return String(r.id) === cleanId; });
  if (!row || !row.driveFileId || String(row.status) === 'deleted') {
    return { ok: false, deleted: true, error: 'File not found' };
  }

  const rolePerms = getRolePermissionsCached_(sysDb);
  const perms = rolePerms[user.roleKey] || {};
  const canViewAll = Boolean(perms.view_all_complaints || perms.manage_complaints || perms.manage_system || perms.view_reports);
  if (String(row.entityType) === 'complaint' && row.recordId && !canViewAll) {
    const complaints = sheetToSerializedObjects_(sysDb.getSheetByName('Complaints'));
    const comp = complaints.find(function (c) { return String(c.id) === String(row.recordId); });
    if (comp) {
      const profiles = sheetToSerializedObjects_(sysDb.getSheetByName('UserProfiles'));
      const profile = profiles.find(function (p) { return String(p.userId) === String(user.id); });
      const userDeptId = profile ? String(profile.departmentId || '') : '';
      const isAssigned = String(comp.assignedOfficerId || '') === String(user.id);
      const isSameDept = userDeptId && String(comp.departmentId || '') === userDeptId;
      if (!isAssigned && !isSameDept) {
        return { ok: false, error: 'Forbidden' };
      }
    }
  }

  const cache = CacheService.getScriptCache();
  const cached = cache.get('prot_file_' + cleanId);
  if (cached) {
    return {
      ok: true,
      dataUrl: cached,
      mimeType: String(row.mimeType || 'application/octet-stream'),
      fileName: String(row.fileName || cleanId)
    };
  }

  try {
    const file = DriveApp.getFileById(row.driveFileId);
    if (file.isTrashed()) return { ok: false, deleted: true, error: 'File deleted' };
    const blob = file.getBlob();
    const mime = String(row.mimeType || blob.getContentType() || 'application/octet-stream');
    const dataUrl = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
    if (dataUrl.length < 90000) {
      cache.put('prot_file_' + cleanId, dataUrl, 600);
    }
    return {
      ok: true,
      dataUrl: dataUrl,
      mimeType: mime,
      fileName: String(row.fileName || file.getName() || cleanId)
    };
  } catch (e) {
    return { ok: false, deleted: true, error: String(e) };
  }
}

function getFileDataUri(fileId) {
  const cleanId = String(fileId || '').replace(/^gas-file:\/\//, '').trim();
  const sysDb = getSystemDatabase_();
  const rows = sheetToSerializedObjects_(sysDb.getSheetByName('FileMetadata'));
  const row = rows.find(function (r) { return String(r.id) === cleanId; });
  if (!row || !row.driveFileId || String(row.status) === 'deleted') return { ok: false, deleted: true };
  if (String(row.accessPolicy || 'private') !== 'public') {
    return { ok: false, error: 'Protected file requires session' };
  }

  const cache = CacheService.getScriptCache();
  const cached = cache.get('file_data_' + cleanId);
  if (cached) return { ok: true, dataUri: cached };

  try {
    const file = DriveApp.getFileById(row.driveFileId);
    if (file.isTrashed()) return { ok: false, deleted: true };
    const blob = file.getBlob();
    const mime = row.mimeType || blob.getContentType() || 'application/octet-stream';
    const dataUri = 'data:' + mime + ';base64,' + Utilities.base64Encode(blob.getBytes());
    if (dataUri.length < 90000) {
      cache.put('file_data_' + cleanId, dataUri, 600);
    }
    return { ok: true, dataUri: dataUri };
  } catch (e) {
    return { ok: false, deleted: true };
  }
}

function syncDriveMetadata_(sysDb) {
  const sheet = sysDb.getSheetByName('FileMetadata');
  if (!sheet || sheet.getLastRow() < 2) {
    return { activeFileMap: {}, deletedFileIds: [] };
  }

  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const idIdx = headers.indexOf('id');
  const driveIdIdx = headers.indexOf('driveFileId');
  const mimeIdx = headers.indexOf('mimeType');
  const policyIdx = headers.indexOf('accessPolicy');
  const statusIdx = headers.indexOf('status');
  const deletedAtIdx = headers.indexOf('deletedAt');

  const cache = CacheService.getScriptCache();
  const activeFileMap = {};
  const deletedFileIds = [];

  for (let i = 1; i < values.length; i++) {
    const fileId = String(values[i][idIdx] || '');
    const driveId = String(values[i][driveIdIdx] || '');
    const mime = String(values[i][mimeIdx] || 'image/jpeg');
    const accessPolicy = policyIdx >= 0 ? String(values[i][policyIdx] || 'private') : 'private';
    const currentStatus = statusIdx >= 0 ? String(values[i][statusIdx] || 'active') : 'active';
    if (!fileId || !driveId) continue;

    let isTrashed = false;
    let fileObj = null;
    try {
      fileObj = DriveApp.getFileById(driveId);
      isTrashed = fileObj.isTrashed();
    } catch (e) {
      isTrashed = true;
    }

    if (isTrashed) {
      if (currentStatus !== 'deleted' && statusIdx >= 0) {
        sheet.getRange(i + 1, statusIdx + 1).setValue('deleted');
        if (deletedAtIdx >= 0) sheet.getRange(i + 1, deletedAtIdx + 1).setValue(new Date().toISOString());
      }
      cache.remove('file_data_' + fileId);
      cache.remove('prot_file_' + fileId);
      deletedFileIds.push(fileId);
    } else {
      if (currentStatus === 'deleted' && statusIdx >= 0) {
        sheet.getRange(i + 1, statusIdx + 1).setValue('active');
        if (deletedAtIdx >= 0) sheet.getRange(i + 1, deletedAtIdx + 1).setValue('');
      }
      if (accessPolicy === 'public' && mime.indexOf('image/') === 0) {
        const cached = cache.get('file_data_' + fileId);
        if (cached) {
          activeFileMap[fileId] = cached;
        } else if (fileObj) {
          try {
            const bytes = fileObj.getBlob().getBytes();
            if (bytes.length <= 250000) {
              const dataUri = 'data:' + mime + ';base64,' + Utilities.base64Encode(bytes);
              activeFileMap[fileId] = dataUri;
              if (dataUri.length < 90000) {
                cache.put('file_data_' + fileId, dataUri, 600);
              }
            }
          } catch (e) {}
        }
      }
    }
  }

  return { activeFileMap: activeFileMap, deletedFileIds: deletedFileIds };
}

function migrateLegacyImages() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const sysDb = getSystemDatabase_();
    const storageFolder = getStorageFolder_();
    const fileSheet = sysDb.getSheetByName('FileMetadata');
    const existingFiles = sheetToSerializedObjects_(fileSheet);
    const checksumMap = {};
    existingFiles.forEach(function (f) {
      if (f.checksum && f.status !== 'deleted') checksumMap[f.checksum] = f.id;
    });

    const migrated = [];
    const failed = [];

    function migrateUrlToStorage(rawUrl, domainKey, recordId, category) {
      if (!rawUrl || (rawUrl.indexOf('http') !== 0 && rawUrl.indexOf('data:image/') !== 0)) {
        return rawUrl;
      }
      let blob = null;
      let mime = 'image/jpeg';
      try {
        if (rawUrl.indexOf('data:image/') === 0) {
          const parts = rawUrl.split(',');
          const m = parts[0].match(/^data:([^;]+)/i);
          mime = m ? m[1] : 'image/png';
          const bytes = parts[0].indexOf(';base64') !== -1
            ? Utilities.base64Decode(parts[1])
            : Utilities.newBlob(decodeURIComponent(parts[1])).getBytes();
          blob = Utilities.newBlob(bytes, mime, 'legacy.' + getExtensionFromMime_(mime, ''));
        } else {
          const resp = UrlFetchApp.fetch(rawUrl, { muteHttpExceptions: true });
          if (resp.getResponseCode() !== 200) throw new Error('HTTP ' + resp.getResponseCode());
          blob = resp.getBlob();
          mime = blob.getContentType() || 'image/jpeg';
          if (mime.indexOf('image/') !== 0) throw new Error('Invalid image mime');
        }
        const bytes = blob.getBytes();
        const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
        const checksum = digest.map(function (b) {
          const v = (b < 0 ? b + 256 : b).toString(16);
          return v.length === 1 ? '0' + v : v;
        }).join('');

        if (checksumMap[checksum]) {
          migrated.push({ legacyUrl: rawUrl, fileId: checksumMap[checksum], deduplicated: true });
          return checksumMap[checksum];
        }

        const target = resolveStorageTargetFolder_(storageFolder, domainKey, recordId || '', new Date());
        const fileId = Utilities.getUuid();
        const ext = getExtensionFromMime_(mime, '');
        const physicalName = fileId + '.' + ext;
        blob.setName(physicalName);
        const createdFile = target.folder.createFile(blob);
        fileSheet.appendRow([
          fileId, createdFile.getId(), physicalName, mime,
          createdFile.getSize(), target.domainKey, target.entityType,
          target.recordId, target.storagePath + '/' + physicalName,
          target.accessPolicy, category, checksum, createdFile.getUrl(),
          '', target.partition, 'active', rawUrl, 'legacy-migration',
          new Date().toISOString(), ''
        ]);
        checksumMap[checksum] = fileId;
        migrated.push({ legacyUrl: rawUrl, fileId: fileId, deduplicated: false });
        return fileId;
      } catch (err) {
        failed.push({ legacyUrl: rawUrl, error: String(err) });
        return rawUrl;
      }
    }

    const newsSheet = sysDb.getSheetByName('News');
    if (newsSheet && newsSheet.getLastRow() > 1) {
      const vals = newsSheet.getDataRange().getValues();
      const idCol = vals[0].indexOf('id');
      const imgCol = vals[0].indexOf('imageId');
      if (imgCol >= 0) {
        for (let i = 1; i < vals.length; i++) {
          const curr = String(vals[i][imgCol] || '');
          const next = migrateUrlToStorage(curr, 'news.media', idCol >= 0 ? vals[i][idCol] : '', 'news');
          if (next !== curr) newsSheet.getRange(i + 1, imgCol + 1).setValue(next);
        }
      }
    }

    const profilesSheet = sysDb.getSheetByName('UserProfiles');
    if (profilesSheet && profilesSheet.getLastRow() > 1) {
      const vals = profilesSheet.getDataRange().getValues();
      const userIdCol = vals[0].indexOf('userId');
      const avatarCol = vals[0].indexOf('avatarId');
      if (avatarCol >= 0) {
        for (let i = 1; i < vals.length; i++) {
          const curr = String(vals[i][avatarCol] || '');
          const next = migrateUrlToStorage(curr, 'users.avatars', userIdCol >= 0 ? vals[i][userIdCol] : '', 'avatars');
          if (next !== curr) profilesSheet.getRange(i + 1, avatarCol + 1).setValue(next);
        }
      }
    }

    return { ok: true, migratedCount: migrated.length, failedCount: failed.length, migrated: migrated, failed: failed };
  } finally {
    lock.releaseLock();
  }
}

function hexToBase64(hex) {
  const clean = String(hex || '').replace(/[^0-9a-f]/gi, '');
  const bytes = [];
  for (let i = 0; i < clean.length; i += 2) {
    const val = parseInt(clean.substr(i, 2), 16);
    bytes.push(val > 127 ? val - 256 : val);
  }
  return Utilities.base64Encode(bytes);
}

function bytesToHex(bytes) {
  const hex = [];
  for (let i = 0; i < bytes.length; i++) {
    const v = (bytes[i] < 0 ? bytes[i] + 256 : bytes[i]).toString(16);
    hex.push(v.length === 1 ? '0' + v : v);
  }
  return hex.join('');
}

function generateSecureRandomHex(byteLength) {
  const len = Number(byteLength || 16);
  const seed = Utilities.getUuid() + '|' + new Date().getTime() + '|' + Math.random();
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, seed);
  return bytesToHex(digest).slice(0, len * 2);
}

function computePbkdf2HmacSha256(passwordStr, saltHex, iterations) {
  const iters = Number(iterations || 10000);
  const keyBytes = Utilities.newBlob(String(passwordStr || '')).getBytes();
  const initialInput = Utilities.base64Decode(hexToBase64(String(saltHex || '') + '00000001'));
  let u = Utilities.computeHmacSha256Signature(initialInput, keyBytes);
  const dk = [];
  for (let i = 0; i < u.length; i++) {
    dk[i] = u[i];
  }
  for (let j = 2; j <= iters; j++) {
    u = Utilities.computeHmacSha256Signature(u, keyBytes);
    for (let k = 0; k < dk.length; k++) {
      dk[k] = dk[k] ^ u[k];
    }
  }
  return bytesToHex(dk);
}

function constantTimeEqual_(a, b) {
  const strA = String(a || '');
  const strB = String(b || '');
  if (strA.length !== strB.length) return false;
  let diff = 0;
  for (let i = 0; i < strA.length; i++) {
    diff |= strA.charCodeAt(i) ^ strB.charCodeAt(i);
  }
  return diff === 0;
}

function verifyPbkdf2Password_(passwordStr, storedHash) {
  const parts = String(storedHash || '').split('$');
  if (parts.length !== 3) return false;
  const saltHex = parts[0];
  const iterations = parseInt(parts[1], 10);
  const expectedHex = parts[2];
  if (!saltHex || !iterations || !expectedHex) return false;
  const computedHex = computePbkdf2HmacSha256(passwordStr, saltHex, iterations);
  return constantTimeEqual_(computedHex.toLowerCase(), expectedHex.toLowerCase());
}

function dispatchNewComplaintNotifications_(sysDb, newNotifications, payloadComplaints) {
  try {
    const complaints = Array.isArray(payloadComplaints) && payloadComplaints.length > 0
      ? payloadComplaints
      : sheetToSerializedObjects_(sysDb.getSheetByName('Complaints'));
    const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
    const complaintMap = {};
    complaints.forEach(function (c) {
      if (c && c.id) complaintMap[String(c.id)] = c;
    });
    const userMap = {};
    users.forEach(function (u) {
      if (u && u.id) userMap[String(u.id)] = u;
    });

    newNotifications.slice(0, 5).forEach(function (n) {
      const comp = n.complaintId ? complaintMap[String(n.complaintId)] : null;
      const eventPayload = {
        trackingNumber: comp ? comp.trackingNumber : (n.trackingNumber || ''),
        title: comp ? comp.title : n.title,
        detail: n.message
      };
      const eventType = comp && comp.status === 'completed'
        ? 'completed'
        : comp && comp.status === 'awaiting_info'
          ? 'awaiting_info'
          : 'progress_updated';

      if (n.recipientType === 'citizen' && comp && comp.reporterEmail) {
        sendComplaintEmailNotification_(comp.reporterEmail, eventType, eventPayload, { id: 'system', role: 'system' });
      } else if (n.recipientType === 'officer') {
        const officer = n.recipientUserId ? userMap[String(n.recipientUserId)] : null;
        if (officer && officer.email) {
          sendComplaintEmailNotification_(officer.email, 'assigned', eventPayload, { id: 'system', role: 'system' });
        }
        sendComplaintLineNotification_('', 'assigned', eventPayload, { id: 'system', role: 'system' });
      }
    });
  } catch (e) {
    // Non-fatal: In-App Notifications already saved
  }
}

function validatePasswordStrength_(password) {
  const raw = String(password || '');
  return raw.length >= 8 && /[A-Z]/.test(raw) && /[a-z]/.test(raw) && /[0-9]/.test(raw);
}

function getRolePermissionsCached_(sysDb) {
  const cache = CacheService.getScriptCache();
  const cached = cache.get('rbac_matrix_v1');
  if (cached) {
    try { return JSON.parse(cached); } catch (e) {}
  }
  const rows = sheetToSerializedObjects_(sysDb.getSheetByName('RolePermissions'));
  const matrix = {};
  rows.forEach(function (r) {
    const rk = String(r.roleKey || r.roleId || r.role || '');
    const pk = String(r.permissionKey || r.permission || '');
    const allowed = Boolean(r.allowed === true || r.allowed === 'true');
    if (rk && pk) {
      if (!matrix[rk]) matrix[rk] = {};
      matrix[rk][pk] = allowed;
    }
  });
  try {
    cache.put('rbac_matrix_v1', JSON.stringify(matrix), 300);
  } catch (e) {}
  return matrix;
}

function invalidateRbacCache_() {
  try {
    CacheService.getScriptCache().remove('rbac_matrix_v1');
  } catch (e) {}
}

function revokeSessionsForUsers_(sysDb, userIdSet, exceptSessionId) {
  const sessionsSheet = sysDb.getSheetByName('Sessions');
  if (!sessionsSheet || sessionsSheet.getLastRow() < 2) return;
  const values = sessionsSheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const sidIdx = headers.indexOf('sessionId');
  const uidIdx = headers.indexOf('userId');
  const statusIdx = headers.indexOf('status');
  if (uidIdx === -1 || statusIdx === -1) return;

  let changed = false;
  for (let i = 1; i < values.length; i++) {
    const uid = String(values[i][uidIdx] || '');
    const sid = sidIdx >= 0 ? String(values[i][sidIdx] || '') : '';
    if (userIdSet[uid] && (!exceptSessionId || sid !== String(exceptSessionId)) && String(values[i][statusIdx]) === 'active') {
      values[i][statusIdx] = 'revoked';
      changed = true;
    }
  }
  if (changed) {
    sessionsSheet.getRange(2, 1, values.length - 1, headers.length).setValues(values.slice(1));
  }
}

function completePrimarySetup(payload) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sysDb = getSystemDatabase_();
    const usersSheet = sysDb.getSheetByName('Users');
    if (usersSheet && usersSheet.getLastRow() >= 2) {
      return { ok: false, error: 'Setup already completed' };
    }

    const username = String(payload && payload.username || '').trim().toLowerCase();
    const email = String(payload && payload.email || '').trim().toLowerCase();
    const fullName = String(payload && payload.fullName || '').trim();
    const password = String(payload && payload.password || '');

    if (!username || !email || !fullName) {
      return { ok: false, error: 'Missing required fields' };
    }
    if (!validatePasswordStrength_(password)) {
      return { ok: false, error: 'Password does not meet security policy' };
    }

    const nowIso = new Date().toISOString();
    const saltHex = generateSecureRandomHex(16);
    const derivedHex = computePbkdf2HmacSha256(password, saltHex, 10000);
    const passwordHash = saltHex + '$10000$' + derivedHex;
    const primaryId = 'u-primary';

    usersSheet.getRange(2, 1, 1, 12).setValues([[
      primaryId, username, email, passwordHash, fullName, 'admin',
      'active', false, true, nowIso, nowIso, nowIso
    ]]);

    const profilesSheet = sysDb.getSheetByName('UserProfiles');
    if (profilesSheet) {
      profilesSheet.getRange(Math.max(profilesSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'prof-' + primaryId, primaryId, '', 'ผู้ดูแลหลักระบบ', '', 'avatar-01', nowIso, nowIso
      ]]);
    }

    const rpSheet = sysDb.getSheetByName('RolePermissions');
    if (rpSheet && rpSheet.getLastRow() < 2) {
      replaceSheetRows_(rpSheet, [
        ['admin', 'manage_all', true, nowIso],
        ['complaint_officer', 'intake_and_assign', true, nowIso],
        ['assigned_officer', 'update_assigned_progress', true, nowIso]
      ]);
      invalidateRbacCache_();
    }

    const sessionId = 'sess-' + Utilities.getUuid();
    const expires = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const sessionsSheet = sysDb.getSheetByName('Sessions');
    sessionsSheet.getRange(Math.max(sessionsSheet.getLastRow() + 1, 2), 1, 1, 7).setValues([[
      sessionId, primaryId, 'admin', nowIso, expires, nowIso, 'active'
    ]]);

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'aud-' + Date.now(), primaryId, 'admin', 'PRIMARY_ACCOUNT_BOOTSTRAP',
        'user', primaryId, 'Bootstrap primary account ' + username, nowIso
      ]]);
    }

    return {
      ok: true,
      sessionId: sessionId,
      user: {
        id: primaryId,
        username: username,
        email: email,
        password: '',
        mustChangePassword: false,
        isPrimaryAccount: true,
        fullName: fullName,
        phone: '',
        role: 'admin',
        departmentId: null,
        position: 'ผู้ดูแลหลักระบบ',
        status: 'active',
        avatarId: 'avatar-01',
        createdAt: nowIso,
        updatedAt: nowIso,
        lastLoginAt: nowIso
      }
    };
  } finally {
    lock.releaseLock();
  }
}

function changeOwnPassword(sessionId, currentPassword, newPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sessCheck = validateSession(sessionId);
    if (!sessCheck.ok || !sessCheck.session) {
      return { ok: false, error: 'Invalid or expired session' };
    }
    if (!validatePasswordStrength_(newPassword)) {
      return { ok: false, error: 'Password does not meet security policy' };
    }

    const sysDb = getSystemDatabase_();
    const usersSheet = sysDb.getSheetByName('Users');
    const values = usersSheet.getDataRange().getValues();
    const headers = values[0].map(String);
    const idIdx = headers.indexOf('id');
    const hashIdx = headers.indexOf('passwordHash') >= 0 ? headers.indexOf('passwordHash') : headers.indexOf('password');
    const roleIdx = headers.indexOf('roleKey') >= 0 ? headers.indexOf('roleKey') : headers.indexOf('roleId');
    const updatedIdx = headers.indexOf('updatedAt');
    const targetUserId = String(sessCheck.session.userId || '');

    for (let i = 1; i < values.length; i++) {
      if (String(values[i][idIdx]) === targetUserId) {
        const storedHash = String(values[i][hashIdx] || '');
        if (!verifyPbkdf2Password_(String(currentPassword || ''), storedHash)) {
          return { ok: false, error: 'Current password is incorrect' };
        }
        const saltHex = generateSecureRandomHex(16);
        const derivedHex = computePbkdf2HmacSha256(String(newPassword || ''), saltHex, 10000);
        const nextHash = saltHex + '$10000$' + derivedHex;
        const nowIso = new Date().toISOString();

        usersSheet.getRange(i + 1, hashIdx + 1).setNumberFormat('@').setValue(nextHash);
        if (updatedIdx >= 0) {
          usersSheet.getRange(i + 1, updatedIdx + 1).setValue(nowIso);
        }

        const revSet = {};
        revSet[targetUserId] = true;
        revokeSessionsForUsers_(sysDb, revSet, sessionId);

        const auditSheet = sysDb.getSheetByName('AuditLogs');
        if (auditSheet) {
          auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
            'aud-' + Date.now(), targetUserId, String(values[i][roleIdx] || 'admin'),
            'CHANGE_OWN_PASSWORD', 'user', targetUserId, 'Self-service password change', nowIso
          ]]);
        }
        return { ok: true };
      }
    }
    return { ok: false, error: 'User not found' };
  } finally {
    lock.releaseLock();
  }
}

function transferPrimaryOwnership(sessionId, targetUserId, currentPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sessCheck = validateSession(sessionId);
    if (!sessCheck.ok || !sessCheck.session) {
      return { ok: false, error: 'Invalid or expired session' };
    }

    const sysDb = getSystemDatabase_();
    const usersSheet = sysDb.getSheetByName('Users');
    const values = usersSheet.getDataRange().getValues();
    const headers = values[0].map(String);
    const idIdx = headers.indexOf('id');
    const hashIdx = headers.indexOf('passwordHash') >= 0 ? headers.indexOf('passwordHash') : headers.indexOf('password');
    const primaryIdx = headers.indexOf('isPrimaryAccount');
    const roleIdx = headers.indexOf('roleKey') >= 0 ? headers.indexOf('roleKey') : headers.indexOf('roleId');
    const statusIdx = headers.indexOf('status');
    const updatedIdx = headers.indexOf('updatedAt');

    const actorId = String(sessCheck.session.userId || '');
    let actorRow = -1;
    let targetRow = -1;

    for (let i = 1; i < values.length; i++) {
      const uid = String(values[i][idIdx] || '');
      if (uid === actorId) actorRow = i;
      if (uid === String(targetUserId || '')) targetRow = i;
    }

    if (actorRow === -1 || targetRow === -1 || actorRow === targetRow) {
      return { ok: false, error: 'Invalid transfer target' };
    }

    const isActorPrimary = values[actorRow][primaryIdx] === true || values[actorRow][primaryIdx] === 'true';
    if (!isActorPrimary) {
      return { ok: false, error: 'Only primary account can transfer ownership' };
    }

    if (!verifyPbkdf2Password_(String(currentPassword || ''), String(values[actorRow][hashIdx] || ''))) {
      return { ok: false, error: 'Current password is incorrect' };
    }

    const targetRole = String(values[targetRow][roleIdx] || '');
    const targetStatus = String(values[targetRow][statusIdx] || '');
    if (targetRole !== 'admin' || targetStatus !== 'active') {
      return { ok: false, error: 'Target must be an active administrator' };
    }

    const nowIso = new Date().toISOString();
    values[actorRow][primaryIdx] = false;
    values[targetRow][primaryIdx] = true;
    if (updatedIdx >= 0) {
      values[actorRow][updatedIdx] = nowIso;
      values[targetRow][updatedIdx] = nowIso;
    }
    usersSheet.getRange(2, 1, values.length - 1, headers.length).setValues(values.slice(1));

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'aud-' + Date.now(), actorId, 'admin', 'TRANSFER_PRIMARY_OWNERSHIP',
        'user', String(targetUserId), 'fromUserId=' + actorId + ' toUserId=' + targetUserId, nowIso
      ]]);
    }

    return { ok: true, users: getInitialData().users };
  } finally {
    lock.releaseLock();
  }
}

function sha256Hex_(input) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(input || ''));
  return bytesToHex(digest);
}

function verifyPrimaryRecoveryToken(token) {
  const rawToken = String(token || '').trim();
  const sysDb = getSystemDatabase_();
  const rl = checkRateLimit_('primary_recovery_verify', rawToken.slice(0, 16) || 'empty', 10, 900);
  if (!rl.allowed) {
    logSecurityAudit_(sysDb, 'anonymous', 'anonymous', 'PRIMARY_RECOVERY_RATE_LIMITED', 'auth', rawToken.slice(0, 8), 'Exceeded 10 recovery token checks in 15 minutes');
    return { ok: false, reason: 'rate_limited' };
  }
  if (!rawToken) {
    incrementRateLimit_(rl.cacheKey, rl.count, 900);
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const tokensSheet = sysDb.getSheetByName('AuthTokens');
  if (!tokensSheet || tokensSheet.getLastRow() < 2) {
    incrementRateLimit_(rl.cacheKey, rl.count, 900);
    return { ok: false, reason: 'invalid_or_expired' };
  }

  const tokenHash = sha256Hex_(rawToken);
  const values = tokensSheet.getDataRange().getValues();
  const tHeaders = values[0].map(String);
  const hashIdx = tHeaders.indexOf('tokenHash');
  const uidIdx = tHeaders.indexOf('userId');
  const purpIdx = tHeaders.indexOf('purpose');
  const expIdx = tHeaders.indexOf('expiresAt');
  const usedIdx = tHeaders.indexOf('usedAt');
  const nowIso = new Date().toISOString();

  for (let i = 1; i < values.length; i++) {
    const rowHash = String(values[i][hashIdx] || '');
    const purpose = purpIdx >= 0 ? String(values[i][purpIdx] || '') : '';
    const usedAt = String(values[i][usedIdx] || '').trim();
    const expiresAt = String(values[i][expIdx] || '').trim();
    if (
      purpose === 'primary_setup' &&
      constantTimeEqual_(rowHash, tokenHash) &&
      usedAt === '' &&
      (!expiresAt || expiresAt >= nowIso)
    ) {
      const targetUserId = String(values[i][uidIdx] || '');
      const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
      const matched = users.find(function (u) { return String(u.id || '') === targetUserId; });
      if (!matched) {
        return { ok: false, reason: 'invalid_or_expired' };
      }
      return {
        ok: true,
        username: String(matched.username || ''),
        fullName: String(matched.fullName || '')
      };
    }
  }

  incrementRateLimit_(rl.cacheKey, rl.count, 900);
  return { ok: false, reason: 'invalid_or_expired' };
}

function completePrimaryRecoveryPassword(token, newPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const rawToken = String(token || '').trim();
    const pwd = String(newPassword || '');
    const sysDb = getSystemDatabase_();
    const rl = checkRateLimit_('primary_recovery_submit', rawToken.slice(0, 16) || 'empty', 5, 900);
    if (!rl.allowed) {
      logSecurityAudit_(sysDb, 'anonymous', 'anonymous', 'PRIMARY_RECOVERY_RATE_LIMITED', 'auth', rawToken.slice(0, 8), 'Exceeded 5 recovery submissions in 15 minutes');
      return { ok: false, reason: 'rate_limited', error: 'rate_limited' };
    }
    if (!rawToken) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, reason: 'invalid_or_expired', error: 'Missing token' };
    }
    if (!validatePasswordStrength_(pwd)) {
      return { ok: false, reason: 'weak_password', error: 'Password does not meet security policy' };
    }

    const tokensSheet = sysDb.getSheetByName('AuthTokens');
    if (!tokensSheet || tokensSheet.getLastRow() < 2) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, reason: 'invalid_or_expired', error: 'Invalid or expired token' };
    }

    const tokenHash = sha256Hex_(rawToken);
    const values = tokensSheet.getDataRange().getValues();
    const tHeaders = values[0].map(String);
    const hashIdx = tHeaders.indexOf('tokenHash');
    const uidIdx = tHeaders.indexOf('userId');
    const purpIdx = tHeaders.indexOf('purpose');
    const expIdx = tHeaders.indexOf('expiresAt');
    const usedIdx = tHeaders.indexOf('usedAt');
    const nowIso = new Date().toISOString();

    let matchedRow = -1;
    let targetUserId = '';
    for (let i = 1; i < values.length; i++) {
      const rowHash = String(values[i][hashIdx] || '');
      const purpose = purpIdx >= 0 ? String(values[i][purpIdx] || '') : '';
      const usedAt = String(values[i][usedIdx] || '').trim();
      const expiresAt = String(values[i][expIdx] || '').trim();
      if (
        purpose === 'primary_setup' &&
        constantTimeEqual_(rowHash, tokenHash) &&
        usedAt === '' &&
        (!expiresAt || expiresAt >= nowIso)
      ) {
        matchedRow = i;
        targetUserId = String(values[i][uidIdx] || '');
        break;
      }
    }

    if (matchedRow === -1 || !targetUserId) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, reason: 'invalid_or_expired', error: 'Invalid or expired token' };
    }
    clearRateLimit_('primary_recovery_submit', rawToken.slice(0, 16) || 'empty');
    clearRateLimit_('primary_recovery_verify', rawToken.slice(0, 16) || 'empty');

    const usersSheet = sysDb.getSheetByName('Users');
    const uValues = usersSheet.getDataRange().getValues();
    const uHeaders = uValues[0].map(String);
    const uIdIdx = uHeaders.indexOf('id');
    const uHashIdx = uHeaders.indexOf('passwordHash') >= 0 ? uHeaders.indexOf('passwordHash') : uHeaders.indexOf('password');
    const uMustIdx = uHeaders.indexOf('mustSetPassword');
    const uUpdIdx = uHeaders.indexOf('updatedAt');
    const uRoleIdx = uHeaders.indexOf('roleKey') >= 0 ? uHeaders.indexOf('roleKey') : uHeaders.indexOf('roleId');

    let userRow = -1;
    let userRole = 'admin';
    for (let i = 1; i < uValues.length; i++) {
      if (String(uValues[i][uIdIdx] || '') === targetUserId) {
        userRow = i;
        userRole = String(uValues[i][uRoleIdx] || 'admin');
        break;
      }
    }
    if (userRow === -1) {
      return { ok: false, reason: 'invalid_or_expired', error: 'User not found' };
    }

    const saltHex = generateSecureRandomHex(16);
    const derivedHex = computePbkdf2HmacSha256(pwd, saltHex, 10000);
    const nextHash = saltHex + '$10000$' + derivedHex;

    usersSheet.getRange(userRow + 1, uHashIdx + 1).setNumberFormat('@').setValue(nextHash);
    if (uMustIdx >= 0) usersSheet.getRange(userRow + 1, uMustIdx + 1).setValue(false);
    if (uUpdIdx >= 0) usersSheet.getRange(userRow + 1, uUpdIdx + 1).setValue(nowIso);

    tokensSheet.getRange(matchedRow + 1, usedIdx + 1).setNumberFormat('@').setValue(nowIso);

    const revSet = {};
    revSet[targetUserId] = true;
    revokeSessionsForUsers_(sysDb, revSet, null);

    logSecurityAudit_(
      sysDb,
      targetUserId,
      userRole,
      'PRIMARY_PASSWORD_RECOVERED',
      'user',
      targetUserId,
      'Primary account password recovered via single-use recovery token'
    );
    bumpDataRevision_();

    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function getWebAppBaseUrl_() {
  try {
    return String(ScriptApp.getService().getUrl() || '');
  } catch (e) {
    return '';
  }
}

function issueAccountActivationToken(sessionId, targetUserId) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sessCheck = validateSession(sessionId);
    if (!sessCheck.ok || !sessCheck.session) {
      return { ok: false, error: 'Invalid or expired session' };
    }

    const sysDb = getSystemDatabase_();
    const rbac = getRolePermissionsCached_(sysDb);
    const actorRole = String(sessCheck.session.roleKey || sessCheck.session.role || '');
    if (!(rbac[actorRole] && rbac[actorRole].manage_all)) {
      return { ok: false, error: 'Insufficient permissions' };
    }

    const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
    const targetUser = users.find(function (u) { return String(u.id || '') === String(targetUserId || ''); });
    if (!targetUser) {
      return { ok: false, error: 'User not found' };
    }

    const rawToken = generateSecureRandomHex(24);
    const tokenHash = sha256Hex_(rawToken);
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();

    const tokensSheet = sysDb.getSheetByName('AuthTokens');
    if (tokensSheet) {
      const tHeaders = tokensSheet.getRange(1, 1, 1, tokensSheet.getLastColumn()).getValues()[0].map(String);
      const row = new Array(tHeaders.length).fill('');
      const setT = function (name, val) {
        const idx = tHeaders.indexOf(name);
        if (idx !== -1) row[idx] = val;
      };
      setT('id', 'tok-' + Date.now() + '-' + Math.floor(Math.random() * 1000));
      setT('tokenHash', tokenHash);
      setT('userId', String(targetUser.id));
      setT('purpose', 'activation');
      setT('expiresAt', expiresIso);
      setT('usedAt', '');
      setT('createdBy', String(sessCheck.session.userId || ''));
      setT('createdAt', nowIso);
      const targetRow = Math.max(tokensSheet.getLastRow() + 1, 2);
      tokensSheet.getRange(targetRow, 1, 1, tHeaders.length).setValues([row]);
    }

    const actionUrl = getWebAppBaseUrl_() + '#/admin/auth-token?token=' + encodeURIComponent(rawToken);
    const mailRes = sendAuthEmailNotification_(
      String(targetUser.email || ''),
      'auth_activation',
      {
        userId: String(targetUser.id),
        username: String(targetUser.username || ''),
        fullName: String(targetUser.fullName || ''),
        actionUrl: actionUrl
      },
      { id: String(sessCheck.session.userId || ''), role: actorRole }
    );

    try {
      const props = PropertiesService.getScriptProperties();
      const rev = Number(props.getProperty('DATA_REVISION') || '0') + 1;
      props.setProperty('DATA_REVISION', String(rev));
    } catch (e) {}

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'aud-' + Date.now(), String(sessCheck.session.userId || ''), actorRole,
        'AUTH_TOKEN_ISSUED', 'user', String(targetUser.id),
        'Issued single-use activation link (emailSent=' + Boolean(mailRes.ok) + ')', nowIso
      ]]);
    }

    return {
      ok: true,
      emailSent: Boolean(mailRes.ok),
      fallbackUrl: actionUrl,
      reason: mailRes.reason || ''
    };
  } finally {
    lock.releaseLock();
  }
}

function requestPasswordReset(identifier) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const normalized = String(identifier || '').trim().toLowerCase();
    if (!normalized) {
      return { ok: true };
    }

    const sysDb = getSystemDatabase_();
    const rl = checkRateLimit_('pwd_reset', normalized, 5, 900);
    if (!rl.allowed) {
      logSecurityAudit_(sysDb, 'anonymous', 'anonymous', 'PASSWORD_RESET_RATE_LIMITED', 'auth', normalized, 'Exceeded 5 password reset requests in 15 minutes');
      return { ok: false, reason: 'rate_limited' };
    }
    incrementRateLimit_(rl.cacheKey, rl.count, 900);

    const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
    const matched = users.find(function (u) {
      return (
        String(u.username || '').trim().toLowerCase() === normalized ||
        String(u.email || '').trim().toLowerCase() === normalized
      ) && String(u.status || '') === 'active';
    });

    // Anti-enumeration: always return { ok: true }
    if (!matched) {
      return { ok: true };
    }

    const rawToken = generateSecureRandomHex(24);
    const tokenHash = sha256Hex_(rawToken);
    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + 60 * 60 * 1000).toISOString();

    const tokensSheet = sysDb.getSheetByName('AuthTokens');
    if (tokensSheet) {
      const tHeaders = tokensSheet.getRange(1, 1, 1, tokensSheet.getLastColumn()).getValues()[0].map(String);
      const row = new Array(tHeaders.length).fill('');
      const setT = function (name, val) {
        const idx = tHeaders.indexOf(name);
        if (idx !== -1) row[idx] = val;
      };
      setT('id', 'tok-' + Date.now() + '-' + Math.floor(Math.random() * 1000));
      setT('tokenHash', tokenHash);
      setT('userId', String(matched.id));
      setT('purpose', 'password_reset');
      setT('expiresAt', expiresIso);
      setT('usedAt', '');
      setT('createdBy', 'self_service');
      setT('createdAt', nowIso);
      const targetRow = Math.max(tokensSheet.getLastRow() + 1, 2);
      tokensSheet.getRange(targetRow, 1, 1, tHeaders.length).setValues([row]);
    }

    const actionUrl = getWebAppBaseUrl_() + '#/admin/auth-token?token=' + encodeURIComponent(rawToken);
    sendAuthEmailNotification_(
      String(matched.email || ''),
      'password_reset',
      {
        userId: String(matched.id),
        username: String(matched.username || ''),
        fullName: String(matched.fullName || ''),
        actionUrl: actionUrl
      },
      { id: String(matched.id), role: String(matched.roleKey || matched.role || '') }
    );

    // Notify all active admins via In-App Notifications + LINE Bot API
    const notifSheet = sysDb.getSheetByName('Notifications');
    if (notifSheet) {
      const admins = users.filter(function (u) {
        return String(u.roleKey || u.role || '') === 'admin' && String(u.status || '') === 'active';
      });
      const nRows = admins.map(function (adm, idx) {
        return [
          'ntf-pwd-' + Date.now() + '-' + idx,
          'officer',
          String(adm.id),
          '',
          'system',
          'คำขอกู้คืนรหัสผ่านเจ้าหน้าที่',
          'บัญชี ' + String(matched.fullName || matched.username) + ' ได้ส่งคำขอกู้คืนรหัสผ่าน',
          false,
          nowIso
        ];
      });
      if (nRows.length > 0) {
        const startRow = Math.max(notifSheet.getLastRow() + 1, 2);
        notifSheet.getRange(startRow, 1, nRows.length, 9).setValues(nRows);
      }
    }

    sendAuthLineNotification_(
      '',
      'password_reset',
      {
        userId: String(matched.id),
        username: String(matched.username || ''),
        fullName: String(matched.fullName || ''),
        actionUrl: ''
      },
      { id: String(matched.id), role: String(matched.roleKey || matched.role || '') }
    );

    try {
      const props = PropertiesService.getScriptProperties();
      const rev = Number(props.getProperty('DATA_REVISION') || '0') + 1;
      props.setProperty('DATA_REVISION', String(rev));
    } catch (e) {}

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'aud-' + Date.now(), String(matched.id), String(matched.roleKey || matched.role || ''),
        'PASSWORD_RESET_REQUESTED', 'user', String(matched.id),
        'Password reset token requested', nowIso
      ]]);
    }

    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function completeAuthTokenAction(token, newPassword) {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const rawToken = String(token || '').trim();
    const pwd = String(newPassword || '');
    const sysDb = getSystemDatabase_();
    const rl = checkRateLimit_('auth_token', rawToken.slice(0, 16) || 'empty', 5, 900);
    if (!rl.allowed) {
      logSecurityAudit_(sysDb, 'anonymous', 'anonymous', 'AUTH_TOKEN_RATE_LIMITED', 'auth', rawToken.slice(0, 8), 'Exceeded 5 token redemption attempts in 15 minutes');
      return { ok: false, reason: 'rate_limited', error: 'rate_limited' };
    }
    if (!rawToken) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, error: 'Missing token' };
    }
    if (!validatePasswordStrength_(pwd)) {
      return { ok: false, error: 'Password does not meet security policy' };
    }

    const tokensSheet = sysDb.getSheetByName('AuthTokens');
    if (!tokensSheet || tokensSheet.getLastRow() < 2) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, error: 'Invalid or expired token' };
    }

    const tokenHash = sha256Hex_(rawToken);
    const values = tokensSheet.getDataRange().getValues();
    const tHeaders = values[0].map(String);
    const hashIdx = tHeaders.indexOf('tokenHash');
    const uidIdx = tHeaders.indexOf('userId');
    const expIdx = tHeaders.indexOf('expiresAt');
    const usedIdx = tHeaders.indexOf('usedAt');
    const nowIso = new Date().toISOString();

    let matchedRow = -1;
    let targetUserId = '';
    for (let i = 1; i < values.length; i++) {
      const rowHash = String(values[i][hashIdx] || '');
      const usedAt = String(values[i][usedIdx] || '').trim();
      const expiresAt = String(values[i][expIdx] || '').trim();
      if (constantTimeEqual_(rowHash, tokenHash) && usedAt === '' && (!expiresAt || expiresAt >= nowIso)) {
        matchedRow = i;
        targetUserId = String(values[i][uidIdx] || '');
        break;
      }
    }

    if (matchedRow === -1 || !targetUserId) {
      incrementRateLimit_(rl.cacheKey, rl.count, 900);
      return { ok: false, error: 'Invalid or expired token' };
    }
    clearRateLimit_('auth_token', rawToken.slice(0, 16) || 'empty');

    const usersSheet = sysDb.getSheetByName('Users');
    const uValues = usersSheet.getDataRange().getValues();
    const uHeaders = uValues[0].map(String);
    const uIdIdx = uHeaders.indexOf('id');
    const uHashIdx = uHeaders.indexOf('passwordHash') >= 0 ? uHeaders.indexOf('passwordHash') : uHeaders.indexOf('password');
    const uMustIdx = uHeaders.indexOf('mustSetPassword');
    const uUpdIdx = uHeaders.indexOf('updatedAt');
    const uRoleIdx = uHeaders.indexOf('roleKey') >= 0 ? uHeaders.indexOf('roleKey') : uHeaders.indexOf('roleId');

    let userRow = -1;
    let userRole = 'assigned_officer';
    for (let i = 1; i < uValues.length; i++) {
      if (String(uValues[i][uIdIdx] || '') === targetUserId) {
        userRow = i;
        userRole = String(uValues[i][uRoleIdx] || 'assigned_officer');
        break;
      }
    }
    if (userRow === -1) {
      return { ok: false, error: 'User not found' };
    }

    const saltHex = generateSecureRandomHex(16);
    const derivedHex = computePbkdf2HmacSha256(pwd, saltHex, 10000);
    const nextHash = saltHex + '$10000$' + derivedHex;

    usersSheet.getRange(userRow + 1, uHashIdx + 1).setNumberFormat('@').setValue(nextHash);
    if (uMustIdx >= 0) usersSheet.getRange(userRow + 1, uMustIdx + 1).setValue(false);
    if (uUpdIdx >= 0) usersSheet.getRange(userRow + 1, uUpdIdx + 1).setValue(nowIso);

    tokensSheet.getRange(matchedRow + 1, usedIdx + 1).setNumberFormat('@').setValue(nowIso);

    const revSet = {};
    revSet[targetUserId] = true;
    revokeSessionsForUsers_(sysDb, revSet, null);

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, 8).setValues([[
        'aud-' + Date.now(), targetUserId, userRole, 'AUTH_TOKEN_CONSUMED',
        'user', targetUserId, 'Password set via single-use auth token', nowIso
      ]]);
    }

    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function verifyBackupAdminAuth_(sessionId) {
  const sessCheck = validateSession(sessionId);
  if (!sessCheck || !sessCheck.ok || !sessCheck.session) {
    return { ok: false, error: 'Unauthorized' };
  }
  const sysDb = getSystemDatabase_();
  const users = sheetToSerializedObjects_(sysDb.getSheetByName('Users'));
  const actor = users.find(function (u) {
    return String(u.id || '') === String(sessCheck.session.userId || '') && String(u.status || '') === 'active';
  });
  if (!actor) return { ok: false, error: 'Unauthorized' };
  const roleKey = String(actor.roleKey || actor.roleId || actor.role || '');
  const rbac = getRolePermissionsCached_(sysDb);
  const perms = rbac[roleKey] || {};
  if (roleKey !== 'admin' && !perms.manage_system && !perms.manage_all) {
    return { ok: false, error: 'Forbidden' };
  }
  return { ok: true, actor: actor, roleKey: roleKey, sysDb: sysDb };
}

function getOrCreateBackupsFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('BACKUPS_FOLDER_ID');
  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  const rootId = props.getProperty('ROOT_FOLDER_ID');
  let parent = DriveApp.getRootFolder();
  if (rootId) {
    try {
      const rf = DriveApp.getFolderById(rootId);
      if (!rf.isTrashed()) parent = rf;
    } catch (e) {}
  }
  const iter = parent.getFoldersByName('Backups');
  const folder = iter.hasNext() ? iter.next() : parent.createFolder('Backups');
  props.setProperty('BACKUPS_FOLDER_ID', folder.getId());
  return folder;
}

function pruneExpiredBackups_(backupsRoot, keepCount, currentSnapshotId) {
  const limit = Math.max(1, Number(keepCount || 5));
  const folders = [];
  const iter = backupsRoot.getFolders();
  while (iter.hasNext()) {
    const f = iter.next();
    if (!f.isTrashed()) {
      folders.push({ folder: f, id: f.getId(), name: f.getName(), created: f.getDateCreated().getTime() });
    }
  }
  folders.sort(function (a, b) { return b.created - a.created; });
  for (let i = limit; i < folders.length; i++) {
    if (folders[i].id !== currentSnapshotId) {
      try { folders[i].folder.setTrashed(true); } catch (e) {}
    }
  }
}

function upsertManifestFile_(snapshotFolder, manifestObj) {
  const content = JSON.stringify(manifestObj, null, 2);
  const existing = snapshotFolder.getFilesByName('manifest.json');
  if (existing.hasNext()) {
    existing.next().setContent(content);
  } else {
    snapshotFolder.createFile('manifest.json', content, MimeType.PLAIN_TEXT);
  }
}

function startFullSystemBackup(sessionId, retentionCount) {
  const auth = verifyBackupAdminAuth_(sessionId);
  if (!auth.ok) return { ok: false, error: auth.error };

  const lock = LockService.getScriptLock();
  lock.waitLock(25000);
  try {
    const sysDb = auth.sysDb;
    const props = PropertiesService.getScriptProperties();
    const backupsRoot = getOrCreateBackupsFolder_();
    const now = new Date();
    const nowIso = now.toISOString();
    const folderTs = nowIso.replace(/[:.]/g, '-');
    const snapshotFolder = backupsRoot.createFolder(folderTs);
    const backupId = 'bkp-' + Utilities.getUuid();

    DriveApp.getFileById(sysDb.getId()).makeCopy('System Database - ' + folderTs, snapshotFolder);
    const repId = props.getProperty('REPORTING_DATABASE_ID');
    if (repId) {
      try {
        DriveApp.getFileById(repId).makeCopy('Reporting Database - ' + folderTs, snapshotFolder);
      } catch (e) {}
    }

    const entitySheets = [
      'Settings', 'Departments', 'Categories', 'RolePermissions', 'Users', 'UserProfiles',
      'FileMetadata', 'Complaints', 'ComplaintHistories', 'EntityAttachments',
      'News', 'Faqs', 'SatisfactionRatings', 'Notifications', 'AuditLogs'
    ];
    const entityRowCounts = {};
    entitySheets.forEach(function (name) {
      const sh = sysDb.getSheetByName(name);
      entityRowCounts[name] = sh ? Math.max(0, sh.getLastRow() - 1) : 0;
    });

    const allFiles = sheetToSerializedObjects_(sysDb.getSheetByName('FileMetadata'));
    const activeFiles = allFiles.filter(function (f) {
      return String(f.status || 'active') !== 'deleted' && Boolean(f.driveFileId);
    });
    const fileMappings = activeFiles.map(function (f) {
      return {
        id: String(f.id || ''),
        driveFileId: String(f.driveFileId || ''),
        fileName: String(f.fileName || ''),
        folderPath: String(f.storagePath || f.folderPath || ''),
        checksum: String(f.checksum || ''),
        mimeType: String(f.mimeType || ''),
        sizeBytes: Number(f.sizeBytes || 0)
      };
    });

    const storageSubfolder = activeFiles.length > 0 ? snapshotFolder.createFolder('Storage') : null;
    const manifest = {
      backupId: backupId,
      schemaVersion: '3NF-v1',
      backupTimestamp: nowIso,
      createdBy: String(auth.actor.id || ''),
      backupStatus: activeFiles.length === 0 ? 'verified' : 'in_progress',
      entityRowCounts: entityRowCounts,
      fileCount: fileMappings.length,
      fileMetadataMappings: fileMappings
    };
    upsertManifestFile_(snapshotFolder, manifest);

    const jobState = {
      backupId: backupId,
      snapshotFolderId: snapshotFolder.getId(),
      snapshotUrl: snapshotFolder.getUrl(),
      storageSubfolderId: storageSubfolder ? storageSubfolder.getId() : '',
      files: fileMappings,
      totalCount: fileMappings.length,
      copiedCount: 0,
      failedCount: 0,
      retentionCount: Math.max(1, Number(retentionCount || 5)),
      actorId: String(auth.actor.id || ''),
      actorRole: auth.roleKey,
      manifest: manifest
    };

    if (fileMappings.length === 0) {
      pruneExpiredBackups_(backupsRoot, jobState.retentionCount, snapshotFolder.getId());
      logSecurityAudit_(sysDb, jobState.actorId, jobState.actorRole, 'SYSTEM_BACKUP_CREATED', 'backup', snapshotFolder.getId(), 'Verified snapshot (0 active files)');
      return {
        ok: true,
        status: 'verified',
        backupId: backupId,
        snapshotFolderId: snapshotFolder.getId(),
        snapshotUrl: snapshotFolder.getUrl(),
        copiedCount: 0,
        totalCount: 0,
        failedCount: 0,
        cursor: 0
      };
    }

    CacheService.getScriptCache().put('backup_job_' + backupId, JSON.stringify(jobState), 1800);
    return continueBackup(sessionId, backupId, 0);
  } finally {
    lock.releaseLock();
  }
}

function continueBackup(sessionId, backupId, cursor) {
  const auth = verifyBackupAdminAuth_(sessionId);
  if (!auth.ok) return { ok: false, error: auth.error };

  const cache = CacheService.getScriptCache();
  const raw = cache.get('backup_job_' + String(backupId || ''));
  if (!raw) return { ok: false, error: 'Backup job expired or not found' };

  const job = JSON.parse(raw);
  const startMs = Date.now();
  const storageSubfolder = job.storageSubfolderId ? DriveApp.getFolderById(job.storageSubfolderId) : null;
  let idx = Math.max(0, Number(cursor || 0));
  let batchProcessed = 0;

  while (idx < job.totalCount && batchProcessed < 15 && (Date.now() - startMs) < 35000) {
    const item = job.files[idx];
    try {
      const srcFile = DriveApp.getFileById(item.driveFileId);
      if (!srcFile.isTrashed() && storageSubfolder) {
        srcFile.makeCopy(item.fileName || (item.id + '.bin'), storageSubfolder);
        job.copiedCount += 1;
      } else {
        job.failedCount += 1;
      }
    } catch (e) {
      job.failedCount += 1;
    }
    idx += 1;
    batchProcessed += 1;
  }

  if (idx >= job.totalCount) {
    const finalStatus = job.failedCount === 0 ? 'verified' : 'partial';
    const snapshotFolder = DriveApp.getFolderById(job.snapshotFolderId);
    job.manifest.backupStatus = finalStatus;
    job.manifest.verifiedAt = new Date().toISOString();
    job.manifest.copiedCount = job.copiedCount;
    job.manifest.failedCount = job.failedCount;
    upsertManifestFile_(snapshotFolder, job.manifest);

    const backupsRoot = getOrCreateBackupsFolder_();
    pruneExpiredBackups_(backupsRoot, job.retentionCount, job.snapshotFolderId);
    cache.remove('backup_job_' + String(backupId || ''));

    logSecurityAudit_(
      auth.sysDb,
      job.actorId,
      job.actorRole,
      'SYSTEM_BACKUP_CREATED',
      'backup',
      job.snapshotFolderId,
      'Status=' + finalStatus + ', copied=' + job.copiedCount + '/' + job.totalCount
    );

    return {
      ok: true,
      status: finalStatus,
      backupId: job.backupId,
      snapshotFolderId: job.snapshotFolderId,
      snapshotUrl: job.snapshotUrl,
      copiedCount: job.copiedCount,
      totalCount: job.totalCount,
      failedCount: job.failedCount,
      cursor: idx
    };
  }

  cache.put('backup_job_' + String(backupId || ''), JSON.stringify(job), 1800);
  return {
    ok: true,
    status: 'in_progress',
    backupId: job.backupId,
    snapshotFolderId: job.snapshotFolderId,
    snapshotUrl: job.snapshotUrl,
    copiedCount: job.copiedCount,
    totalCount: job.totalCount,
    failedCount: job.failedCount,
    cursor: idx
  };
}

function listSystemBackups(sessionId) {
  const auth = verifyBackupAdminAuth_(sessionId);
  if (!auth.ok) return { ok: false, error: auth.error, backups: [] };

  const backupsRoot = getOrCreateBackupsFolder_();
  const list = [];
  const iter = backupsRoot.getFolders();
  while (iter.hasNext()) {
    const f = iter.next();
    if (f.isTrashed()) continue;
    let status = 'verified';
    let fileCount = 0;
    let createdAt = f.getDateCreated().toISOString();
    try {
      const mIter = f.getFilesByName('manifest.json');
      if (mIter.hasNext()) {
        const m = JSON.parse(mIter.next().getBlob().getDataAsString());
        status = m.backupStatus || status;
        fileCount = Number(m.fileCount || 0);
        createdAt = m.backupTimestamp || createdAt;
      }
    } catch (e) {}
    list.push({
      id: f.getId(),
      name: f.getName(),
      url: f.getUrl(),
      status: status,
      fileCount: fileCount,
      createdAt: createdAt
    });
  }
  list.sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); });
  return { ok: true, backups: list };
}

function anonymizeComplaintPII(sessionId, complaintId) {
  const auth = verifyBackupAdminAuth_(sessionId);
  const sessCheck = validateSession(sessionId);
  if (!sessCheck || !sessCheck.ok || !sessCheck.session) {
    return { ok: false, error: 'Unauthorized' };
  }
  const actorRole = String(sessCheck.session.roleKey || sessCheck.session.role || '');
  if (!auth.ok && actorRole !== 'complaint_officer') {
    return { ok: false, error: 'Forbidden' };
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sysDb = getSystemDatabase_();
    const cSheet = sysDb.getSheetByName('Complaints');
    if (!cSheet || cSheet.getLastRow() < 2) return { ok: false, error: 'Not found' };

    const vals = cSheet.getDataRange().getValues();
    const headers = vals[0].map(String);
    const idIdx = headers.indexOf('id');
    const anonIdx = headers.indexOf('isAnonymous');
    const nameIdx = headers.indexOf('reporterName');
    const phoneIdx = headers.indexOf('reporterPhone');
    const emailIdx = headers.indexOf('reporterEmail');
    const addrIdx = headers.indexOf('reporterAddress');
    const updIdx = headers.indexOf('updatedAt');
    const nowIso = new Date().toISOString();

    let foundRow = -1;
    for (let i = 1; i < vals.length; i++) {
      if (String(vals[i][idIdx] || '') === String(complaintId || '')) {
        foundRow = i;
        break;
      }
    }
    if (foundRow === -1) return { ok: false, error: 'Not found' };

    if (anonIdx >= 0) cSheet.getRange(foundRow + 1, anonIdx + 1).setValue(true);
    if (nameIdx >= 0) cSheet.getRange(foundRow + 1, nameIdx + 1).setValue('');
    if (phoneIdx >= 0) cSheet.getRange(foundRow + 1, phoneIdx + 1).setValue('');
    if (emailIdx >= 0) cSheet.getRange(foundRow + 1, emailIdx + 1).setValue('');
    if (addrIdx >= 0) cSheet.getRange(foundRow + 1, addrIdx + 1).setValue('');
    if (updIdx >= 0) cSheet.getRange(foundRow + 1, updIdx + 1).setValue(nowIso);

    // Trash linked evidence files in Drive & mark FileMetadata deleted
    const eaSheet = sysDb.getSheetByName('EntityAttachments');
    const fileIdsToDelete = {};
    if (eaSheet && eaSheet.getLastRow() >= 2) {
      const eaVals = eaSheet.getDataRange().getValues();
      const eaHeaders = eaVals[0].map(String);
      const eTypeIdx = eaHeaders.indexOf('entityType');
      const eIdIdx = eaHeaders.indexOf('entityId');
      const fIdIdx = eaHeaders.indexOf('fileId');
      for (let i = 1; i < eaVals.length; i++) {
        if (String(eaVals[i][eTypeIdx] || '') === 'complaint' && String(eaVals[i][eIdIdx] || '') === String(complaintId)) {
          fileIdsToDelete[String(eaVals[i][fIdIdx] || '')] = true;
        }
      }
    }
    const fmSheet = sysDb.getSheetByName('FileMetadata');
    if (fmSheet && fmSheet.getLastRow() >= 2 && Object.keys(fileIdsToDelete).length > 0) {
      const fmVals = fmSheet.getDataRange().getValues();
      const fmHeaders = fmVals[0].map(String);
      const fmIdIdx = fmHeaders.indexOf('id');
      const fmDriveIdx = fmHeaders.indexOf('driveFileId');
      const fmStatusIdx = fmHeaders.indexOf('status');
      const fmDelIdx = fmHeaders.indexOf('deletedAt');
      for (let i = 1; i < fmVals.length; i++) {
        const fid = String(fmVals[i][fmIdIdx] || '');
        if (fileIdsToDelete[fid]) {
          const did = String(fmVals[i][fmDriveIdx] || '');
          if (did) {
            try { DriveApp.getFileById(did).setTrashed(true); } catch (e) {}
          }
          if (fmStatusIdx >= 0) fmSheet.getRange(i + 1, fmStatusIdx + 1).setValue('deleted');
          if (fmDelIdx >= 0) fmSheet.getRange(i + 1, fmDelIdx + 1).setValue(nowIso);
        }
      }
    }

    logSecurityAudit_(
      sysDb,
      String(sessCheck.session.userId || ''),
      actorRole,
      'DSAR_ANONYMIZE_COMPLAINT',
      'complaint',
      String(complaintId),
      'Anonymized reporter PII and trashed linked attachments per PDPA DSAR'
    );
    bumpDataRevision_();
    return { ok: true, latestData: getInitialData(sessionId) };
  } finally {
    lock.releaseLock();
  }
}

function purgeExpiredSecurityRecords(sessionId) {
  const auth = verifyBackupAdminAuth_(sessionId);
  if (!auth.ok) return { ok: false, error: auth.error };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sysDb = auth.sysDb;
    const cutoff7d = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
    const cutoff30d = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString();
    const nowIso = new Date().toISOString();
    let purgedCount = 0;

    const purgeRows = function (sheetName, predicate) {
      const sh = sysDb.getSheetByName(sheetName);
      if (!sh || sh.getLastRow() < 2) return;
      const vals = sh.getDataRange().getValues();
      const headers = vals[0].map(String);
      for (let i = vals.length - 1; i >= 1; i--) {
        if (predicate(vals[i], headers)) {
          sh.deleteRow(i + 1);
          purgedCount += 1;
        }
      }
    };

    purgeRows('Sessions', function (row, h) {
      const st = String(row[h.indexOf('status')] || '');
      const exp = String(row[h.indexOf('expiresAt')] || '');
      return (st !== 'active' && exp && exp < cutoff7d) || (exp && exp < cutoff7d);
    });

    purgeRows('AuthTokens', function (row, h) {
      const exp = String(row[h.indexOf('expiresAt')] || '');
      const used = String(row[h.indexOf('usedAt')] || '');
      return (used && used < cutoff7d) || (exp && exp < cutoff7d);
    });

    purgeRows('FileMetadata', function (row, h) {
      const st = String(row[h.indexOf('status')] || '');
      const del = String(row[h.indexOf('deletedAt')] || '');
      return st === 'deleted' && del && del < cutoff30d;
    });

    logSecurityAudit_(
      sysDb,
      String(auth.actor.id || ''),
      auth.roleKey,
      'RETENTION_PURGE_EXECUTED',
      'system',
      'retention-policy',
      'Purged ' + purgedCount + ' expired sessions/tokens/deleted file records at ' + nowIso
    );
    bumpDataRevision_();
    return { ok: true, purgedCount: purgedCount };
  } finally {
    lock.releaseLock();
  }
}

function exportPortableMigrationBundle(sessionId) {
  const auth = verifyBackupAdminAuth_(sessionId);
  if (!auth.ok) return { ok: false, error: auth.error };

  const sysDb = auth.sysDb;
  const fkOrder = [
    'Settings', 'Departments', 'Categories', 'RolePermissions', 'Users', 'UserProfiles',
    'FileMetadata', 'Complaints', 'ComplaintHistories', 'EntityAttachments',
    'News', 'Faqs', 'SatisfactionRatings', 'Notifications', 'AuditLogs'
  ];
  const tables = {};
  const rowCounts = {};

  fkOrder.forEach(function (sheetName) {
    let rows = sheetToSerializedObjects_(sysDb.getSheetByName(sheetName));
    if (sheetName === 'Users') {
      rows = rows.map(function (u) {
        const clean = Object.assign({}, u);
        delete clean.passwordHash;
        delete clean.password;
        clean.requiresPasswordResetOnTarget = true;
        return clean;
      });
    }
    tables[sheetName] = rows;
    rowCounts[sheetName] = rows.length;
  });

  const nowIso = new Date().toISOString();
  const bundle = {
    manifest: {
      schemaVersion: '3NF-v1',
      exportedAt: nowIso,
      exportedBy: String(auth.actor.id || ''),
      targetPlatforms: ['Supabase', 'PostgreSQL', 'S3'],
      fkDependencyOrder: fkOrder,
      excludedSecurityEntities: ['Sessions', 'AuthTokens', 'Users.passwordHash'],
      rowCounts: rowCounts
    },
    tables: tables
  };

  logSecurityAudit_(
    sysDb,
    String(auth.actor.id || ''),
    auth.roleKey,
    'PORTABLE_MIGRATION_EXPORTED',
    'backup',
    'portable-3nf',
    'Exported 3NF portable bundle excluding credentials and sessions'
  );

  return { ok: true, bundle: bundle };
}
