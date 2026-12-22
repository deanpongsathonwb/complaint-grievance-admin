/**
 * ============================================================================
 * 03. Code.gs — Public Website GAS (Project A)
 * ============================================================================
 * Exposes ONLY public-safe endpoints. Never returns Users, Sessions,
 * AuditLogs, internalNotes, or non-public ComplaintHistories.
 */

const PUBLIC_CONSTANTS = {
  SYSTEM_DATABASE_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - System Database',
  REPORTING_DATABASE_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - Reporting Database',
  STORAGE_FOLDER_NAME: 'Storage',
  ROOT_FOLDER_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์'
};

function doGet() {
  const template = HtmlService.createTemplateFromFile('08. Index');
  template.fontConfig = FONT_CONFIG;
  return template
    .evaluate()
    .setTitle('ระบบรับเรื่องร้องเรียนและร้องทุกข์')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)
    .addMetaTag('viewport', 'width=device-width, initial-scale=1.0');
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

function serializePublicValue_(val) {
  return val instanceof Date ? val.toISOString() : val;
}

function parsePublicJson_(str, fallback) {
  if (!str) return fallback;
  if (typeof str !== 'string') return str;
  try {
    return JSON.parse(str);
  } catch (e) {
    return fallback;
  }
}

function getPublicSystemDb_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('SYSTEM_DATABASE_ID');
  if (savedId) {
    try {
      const f = DriveApp.getFileById(savedId);
      if (!f.isTrashed()) return SpreadsheetApp.openById(savedId);
    } catch (e) {}
  }

  const files = DriveApp.getFilesByName(PUBLIC_CONSTANTS.SYSTEM_DATABASE_NAME);
  while (files.hasNext()) {
    const f = files.next();
    if (!f.isTrashed() && f.getMimeType() === MimeType.GOOGLE_SHEETS) {
      props.setProperty('SYSTEM_DATABASE_ID', f.getId());
      return SpreadsheetApp.openById(f.getId());
    }
  }
  return null;
}

function getPublicStorageFolder_() {
  const props = PropertiesService.getScriptProperties();
  const savedId = props.getProperty('STORAGE_FOLDER_ID');
  if (savedId) {
    try {
      const f = DriveApp.getFolderById(savedId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }

  const roots = DriveApp.getFoldersByName(PUBLIC_CONSTANTS.ROOT_FOLDER_NAME);
  while (roots.hasNext()) {
    const r = roots.next();
    if (!r.isTrashed()) {
      const subs = r.getFoldersByName(PUBLIC_CONSTANTS.STORAGE_FOLDER_NAME);
      if (subs.hasNext()) {
        const st = subs.next();
        if (!st.isTrashed()) {
          props.setProperty('STORAGE_FOLDER_ID', st.getId());
          return st;
        }
      }
    }
  }
  return null;
}

function sheetToPublicObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const out = [];
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      obj[headers[j]] = serializePublicValue_(values[i][j]);
    }
    out.push(obj);
  }
  return out;
}

function sanitizePublicComplaint_(c, attachmentsByEntity) {
  const cid = String(c.id ?? '');
  const junctionAtts = attachmentsByEntity['complaint:' + cid];
  const fallbackAtts = c.attachmentsJson ? parsePublicJson_(c.attachmentsJson, []) : [];
  return {
    id: cid,
    trackingNumber: String(c.trackingNumber ?? ''),
    title: String(c.title ?? ''),
    description: String(c.description ?? ''),
    typeCode: String(c.typeCode ?? ''),
    categoryId: String(c.categoryId ?? ''),
    priority: String(c.priority ?? 'medium'),
    status: String(c.status ?? 'pending_intake'),
    isAnonymous: Boolean(c.isAnonymous === true || c.isAnonymous === 'true'),
    reporterName: Boolean(c.isAnonymous === true || c.isAnonymous === 'true') ? '' : String(c.reporterName ?? ''),
    reporterPhone: '',
    reporterEmail: '',
    reporterAddress: '',
    preferredContact: String(c.preferredContact ?? 'phone'),
    incidentDate: String(c.incidentDate ?? ''),
    incidentLocation: String(c.incidentLocation ?? ''),
    province: String(c.province ?? ''),
    district: String(c.district ?? ''),
    subdistrict: String(c.subdistrict ?? ''),
    departmentId: c.departmentId ? String(c.departmentId) : null,
    assignedOfficerId: null,
    intakeOfficerId: null,
    dueDate: c.dueDate ? String(c.dueDate) : null,
    attachments: (junctionAtts && junctionAtts.length > 0) ? junctionAtts : fallbackAtts,
    internalNotes: '',
    resolutionSummary: Boolean(c.isPublicResolution === true || c.isPublicResolution === 'true') ? String(c.resolutionSummary ?? '') : '',
    rejectionOrCloseReason: String(c.rejectionOrCloseReason ?? ''),
    isPublicResolution: Boolean(c.isPublicResolution === true || c.isPublicResolution === 'true'),
    createdAt: String(c.createdAt ?? ''),
    updatedAt: String(c.updatedAt ?? ''),
    completedAt: c.completedAt ? String(c.completedAt) : null
  };
}

function bumpPublicDataRevision_() {
  try {
    const props = PropertiesService.getScriptProperties();
    const next = Number(props.getProperty('DATA_REVISION') || '0') + 1;
    props.setProperty('DATA_REVISION', String(next));
    return next;
  } catch (e) {
    return 0;
  }
}

function computePublicLiveFingerprint_(sysDb) {
  const sheetNames = [
    'Departments', 'Categories', 'Complaints', 'ComplaintHistories',
    'News', 'Faqs', 'SatisfactionRatings', 'Settings',
    'FileMetadata', 'EntityAttachments'
  ];
  const parts = [];
  sheetNames.forEach(function (name) {
    const sh = sysDb.getSheetByName(name);
    if (!sh || sh.getLastRow() === 0) {
      parts.push(name + ':empty');
      return;
    }
    parts.push(name + ':' + JSON.stringify(sh.getDataRange().getValues()));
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
  const sysDb = getPublicSystemDb_();
  if (!sysDb) return { ok: false, revision: 0, fingerprint: '' };
  const rev = Number(PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0');
  const fingerprint = computePublicLiveFingerprint_(sysDb);
  return { ok: true, revision: rev, fingerprint: fingerprint };
}

function getPublicInitialData() {
  const sysDb = getPublicSystemDb_();
  if (!sysDb) {
    return {
      departments: [],
      categories: [],
      complaints: [],
      histories: [],
      news: [],
      faqs: [],
      ratings: [],
      settings: null,
      storageSync: { activeFileMap: {}, deletedFileIds: [] }
    };
  }

  const departments = sheetToPublicObjects_(sysDb.getSheetByName('Departments'))
    .filter(function (d) { return d.isActive === true || d.isActive === 'true'; })
    .map(function (d) { return Object.assign({}, d, { isActive: true }); });

  const categories = sheetToPublicObjects_(sysDb.getSheetByName('Categories'))
    .filter(function (c) { return c.isActive === true || c.isActive === 'true'; })
    .map(function (c) {
      return Object.assign({}, c, {
        typeName: c.typeName || (c.typeCode === 'CMP' ? 'ร้องเรียน' : c.typeCode === 'SUG' ? 'ข้อเสนอแนะ' : 'แจ้งเบาะแส'),
        slaDays: Number(c.slaDays || 15),
        isActive: true
      });
    });

  const fileMetaById = {};
  const activeFileMap = {};
  const deletedFileIds = [];
  const cache = CacheService.getScriptCache();

  sheetToPublicObjects_(sysDb.getSheetByName('FileMetadata')).forEach(function (fm) {
    if (!fm.id) return;
    if (fm.status === 'deleted') {
      deletedFileIds.push(fm.id);
      return;
    }
    fileMetaById[fm.id] = fm;
    if (fm.accessPolicy === 'public' && String(fm.mimeType || '').indexOf('image/') === 0 && fm.driveFileId) {
      const cached = cache.get('pub_file_' + fm.id);
      if (cached) {
        activeFileMap[fm.id] = cached;
      } else {
        try {
          const df = DriveApp.getFileById(fm.driveFileId);
          if (df.isTrashed()) {
            deletedFileIds.push(fm.id);
          } else {
            const bytes = df.getBlob().getBytes();
            if (bytes.length <= 250000) {
              const dataUri = 'data:' + fm.mimeType + ';base64,' + Utilities.base64Encode(bytes);
              activeFileMap[fm.id] = dataUri;
              if (dataUri.length < 90000) cache.put('pub_file_' + fm.id, dataUri, 600);
            }
          }
        } catch (e) {}
      }
    }
  });

  const attachmentsByEntity = {};
  sheetToPublicObjects_(sysDb.getSheetByName('EntityAttachments')).forEach(function (ea) {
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

  const allComplaints = sheetToPublicObjects_(sysDb.getSheetByName('Complaints'));
  const allRatings = sheetToPublicObjects_(sysDb.getSheetByName('SatisfactionRatings'));
  const totalComplaints = allComplaints.length;
  const resolvedComplaints = allComplaints.filter(function (c) {
    return c.status === 'resolved' || c.status === 'closed';
  }).length;
  const inProgressComplaints = allComplaints.filter(function (c) {
    return c.status === 'in_progress' || c.status === 'assigned' || c.status === 'accepted';
  }).length;
  let avgRating = 0;
  if (allRatings.length > 0) {
    const sum = allRatings.reduce(function (acc, r) {
      return acc + (Number(r.serviceScore || 0) + Number(r.speedScore || 0) + Number(r.communicationScore || 0) + Number(r.resolutionScore || 0)) / 4;
    }, 0);
    avgRating = Number((sum / allRatings.length).toFixed(2));
  }

  const news = sheetToPublicObjects_(sysDb.getSheetByName('News'))
    .filter(function (n) { return n.isPublished === true || n.isPublished === 'true'; })
    .map(function (n) { return Object.assign({}, n, { isPublished: true }); });

  const faqs = sheetToPublicObjects_(sysDb.getSheetByName('Faqs'))
    .filter(function (f) { return f.isPublished === true || f.isPublished === 'true'; })
    .map(function (f) { return Object.assign({}, f, { order: Number(f.order || 1), isPublished: true }); });

  const settingsRows = sheetToPublicObjects_(sysDb.getSheetByName('Settings'));
  let settings = null;
  if (settingsRows.length > 0) {
    settings = {};
    settingsRows.forEach(function (row) {
      let val = row.value;
      const vt = row.valueType || '';
      if (vt === 'boolean' || val === 'true' || val === 'false') val = val === true || val === 'true';
      else if (vt === 'json' || (typeof val === 'string' && (val.startsWith('[') || val.startsWith('{')))) val = parsePublicJson_(val, val);
      else if (vt === 'number' || row.key === 'slaDefaultDays' || row.key === 'maxAttachments' || row.key === 'maxFileSizeMb') val = Number(val);
      settings[row.key] = val;
    });
  }

  const rev = Number(PropertiesService.getScriptProperties().getProperty('DATA_REVISION') || '0');
  const fingerprint = computePublicLiveFingerprint_(sysDb);

  return {
    revision: rev,
    fingerprint: fingerprint,
    departments: departments,
    categories: categories,
    complaints: [],
    histories: [],
    ratings: [],
    publicStats: {
      total: totalComplaints,
      resolved: resolvedComplaints,
      inProgress: inProgressComplaints,
      avgRating: avgRating
    },
    news: news,
    faqs: faqs,
    settings: settings,
    storageSync: { activeFileMap: activeFileMap, deletedFileIds: deletedFileIds }
  };
}

function searchComplaintByTracking(query) {
  const normalized = String(query || '').trim().toUpperCase();
  if (!normalized) return null;
  const sysDb = getPublicSystemDb_();
  if (!sysDb) return null;

  const fileMetaById = {};
  sheetToPublicObjects_(sysDb.getSheetByName('FileMetadata')).forEach(function (fm) {
    if (fm.id && fm.status !== 'deleted') fileMetaById[fm.id] = fm;
  });
  const attachmentsByEntity = {};
  sheetToPublicObjects_(sysDb.getSheetByName('EntityAttachments')).forEach(function (ea) {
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

  const matchedRaw = sheetToPublicObjects_(sysDb.getSheetByName('Complaints')).find(function (c) {
    return String(c.trackingNumber || '').trim().toUpperCase() === normalized;
  });
  if (!matchedRaw) return null;
  const complaint = sanitizePublicComplaint_(matchedRaw, attachmentsByEntity);
  const histories = sheetToPublicObjects_(sysDb.getSheetByName('ComplaintHistories'))
    .filter(function (h) {
      return h.complaintId === complaint.id && (h.isVisibleToCitizen === true || h.isVisibleToCitizen === 'true');
    })
    .map(function (h) {
      return {
        id: h.id,
        complaintId: h.complaintId,
        actionType: h.actionType,
        fromStatus: h.fromStatus || null,
        toStatus: h.toStatus || null,
        actorId: null,
        actorName: 'เจ้าหน้าที่ผู้รับผิดชอบ',
        departmentId: h.departmentId || null,
        assignedToId: null,
        detail: h.detail || '',
        stepCompleted: h.stepCompleted || '',
        inspectionResult: h.inspectionResult || '',
        obstacles: h.obstacles || '',
        nextStep: h.nextStep || '',
        nextScheduleDate: h.nextScheduleDate || null,
        attachments: attachmentsByEntity['complaint_history:' + h.id] || [],
        isVisibleToCitizen: true,
        createdAt: h.createdAt
      };
    });
  const ratings = sheetToPublicObjects_(sysDb.getSheetByName('SatisfactionRatings'))
    .filter(function (r) { return r.complaintId === complaint.id; })
    .map(function (r) {
      return Object.assign({}, r, {
        trackingNumber: complaint.trackingNumber,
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

function submitPublicComplaint(complaint, historyItem, notifications) {
  if (!complaint || !complaint.id) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sysDb = getPublicSystemDb_();
    if (!sysDb) return { ok: false, error: 'Database unavailable' };
    const nowIso = new Date().toISOString();

    const cSheet = sysDb.getSheetByName('Complaints');
    const cHeaders = cSheet.getRange(1, 1, 1, cSheet.getLastColumn()).getValues()[0].map(String);
    const normTracking = String(complaint.trackingNumber || '').trim().toUpperCase();
    const normPhone = String(complaint.reporterPhone || '').replace(/[\s-]/g, '');
    const normEmail = String(complaint.reporterEmail || '').trim().toLowerCase();
    const normName = String(complaint.reporterName || '').trim();
    const normTitle = String(complaint.title || '').trim();
    const normDesc = String(complaint.description || '').trim();
    const cTargetRow = Math.max(cSheet.getLastRow() + 1, 2);
    cSheet.appendRow([
      String(complaint.id || '').trim(), normTracking, normTitle, normDesc,
      complaint.typeCode, complaint.categoryId, complaint.priority, complaint.status,
      Boolean(complaint.isAnonymous), normName,
      normPhone, normEmail,
      String(complaint.reporterAddress || '').trim(), complaint.preferredContact || 'phone',
      complaint.incidentDate || '', String(complaint.incidentLocation || '').trim(),
      complaint.province || '', complaint.district || '', complaint.subdistrict || '',
      complaint.departmentId || '', '', '', complaint.dueDate || '', '',
      '', '', Boolean(complaint.isPublicResolution),
      complaint.createdAt || nowIso, complaint.updatedAt || nowIso, ''
    ]);
    const writtenRow = cSheet.getLastRow();
    ['id', 'trackingNumber', 'reporterPhone', 'reporterEmail'].forEach(function (colName) {
      const idx = cHeaders.indexOf(colName);
      if (idx >= 0) cSheet.getRange(writtenRow, idx + 1).setNumberFormat('@');
    });

    if (historyItem && historyItem.id) {
      sysDb.getSheetByName('ComplaintHistories').appendRow([
        historyItem.id, historyItem.complaintId, historyItem.actionType,
        historyItem.fromStatus || '', historyItem.toStatus || '', '',
        historyItem.departmentId || '', '', historyItem.detail || '',
        historyItem.stepCompleted || '', '', '', historyItem.nextStep || '',
        '', Boolean(historyItem.isVisibleToCitizen), historyItem.createdAt || nowIso
      ]);
    }

    const eaSheet = sysDb.getSheetByName('EntityAttachments');
    if (eaSheet && Array.isArray(complaint.attachments)) {
      complaint.attachments.forEach(function (att) {
        if (att && att.id) {
          eaSheet.appendRow([
            'eatt-' + complaint.id + '-' + att.id, 'complaint', complaint.id, att.id, att.uploadedAt || nowIso
          ]);
        }
      });
    }

    const nSheet = sysDb.getSheetByName('Notifications');
    if (nSheet && Array.isArray(notifications)) {
      notifications.forEach(function (n) {
        nSheet.appendRow([
          n.id, n.recipientType, n.recipientUserId || '', n.complaintId || '',
          n.channel || 'system', n.title, n.message, Boolean(n.isRead), n.createdAt || nowIso
        ]);
      });
    }

    return { ok: true, id: complaint.id };
  } finally {
    lock.releaseLock();
  }
}

function submitPublicRating(rating) {
  if (!rating || !rating.id) return { ok: false };
  const lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    const sysDb = getPublicSystemDb_();
    if (!sysDb) return { ok: false };
    sysDb.getSheetByName('SatisfactionRatings').appendRow([
      rating.id, rating.complaintId, Number(rating.serviceScore || 5),
      Number(rating.speedScore || 5), Number(rating.communicationScore || 5),
      Number(rating.resolutionScore || 5), rating.comment || '',
      rating.createdAt || new Date().toISOString()
    ]);
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function uploadFileChunk(payload) {
  if (!payload || !payload.uploadId) return { ok: false };
  const cache = CacheService.getScriptCache();
  cache.put('chunk_' + payload.uploadId + '_' + payload.chunkIndex, String(payload.chunkData || ''), 600);
  cache.put('meta_' + payload.uploadId, JSON.stringify({ totalChunks: Number(payload.totalChunks || 1) }), 600);
  return { ok: true, chunkIndex: payload.chunkIndex };
}

function abortChunkedUpload(uploadId) {
  if (!uploadId) return { ok: true };
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('meta_' + uploadId);
  if (metaRaw) {
    const meta = parsePublicJson_(metaRaw, { totalChunks: 0 });
    for (let i = 0; i < Number(meta.totalChunks || 0); i++) {
      cache.remove('chunk_' + uploadId + '_' + i);
    }
    cache.remove('meta_' + uploadId);
  }
  return { ok: true };
}

function finalizeChunkedUpload(meta) {
  if (!meta || !meta.uploadId) return { ok: false };
  const cache = CacheService.getScriptCache();
  const metaRaw = cache.get('meta_' + meta.uploadId);
  const totalChunks = metaRaw ? Number(parsePublicJson_(metaRaw, { totalChunks: 1 }).totalChunks || 1) : 1;
  const chunks = [];
  for (let i = 0; i < totalChunks; i++) {
    const part = cache.get('chunk_' + meta.uploadId + '_' + i);
    if (part === null) {
      abortChunkedUpload(meta.uploadId);
      return { ok: false };
    }
    chunks.push(part);
  }
  const bytes = Utilities.base64Decode(chunks.join(''));
  abortChunkedUpload(meta.uploadId);

  const sysDb = getPublicSystemDb_();
  const storageFolder = getPublicStorageFolder_();
  if (!sysDb || !storageFolder) return { ok: false };

  const ym = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM');
  let target = storageFolder;
  ['complaints', 'evidence', ym].forEach(function (seg) {
    const it = target.getFoldersByName(seg);
    target = it.hasNext() ? it.next() : target.createFolder(seg);
  });
  if (meta.recordId) {
    const it = target.getFoldersByName(String(meta.recordId));
    target = it.hasNext() ? it.next() : target.createFolder(String(meta.recordId));
  }

  const fileId = Utilities.getUuid();
  const m = String(meta.mimeType || '').toLowerCase();
  const ext = m.indexOf('png') !== -1 ? 'png' : m.indexOf('pdf') !== -1 ? 'pdf' : 'jpg';
  const physicalName = fileId + '.' + ext;
  const blob = Utilities.newBlob(bytes, meta.mimeType || 'application/octet-stream', physicalName);
  const createdFile = target.createFile(blob);
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
  const checksum = meta.checksum || digest.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');

  sysDb.getSheetByName('FileMetadata').appendRow([
    fileId, createdFile.getId(), meta.fileName || physicalName,
    meta.mimeType || createdFile.getMimeType(), createdFile.getSize(),
    'complaints.evidence', 'complaint', meta.recordId || '',
    'Storage/complaints/evidence/' + ym + '/' + (meta.recordId ? meta.recordId + '/' : '') + physicalName,
    'restricted', 'complaints.evidence', checksum, createdFile.getUrl(),
    '', ym, 'active', '', 'citizen', new Date().toISOString(), ''
  ]);

  bumpPublicDataRevision_();
  return { ok: true, fileId: fileId, sizeBytes: createdFile.getSize(), mimeType: meta.mimeType };
}
