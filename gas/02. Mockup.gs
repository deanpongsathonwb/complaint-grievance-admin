/**
 * ============================================================================
 * 02. Mockup.gs — Standalone Seed & Drive Media Importer / Cleaner
 * ============================================================================
 * Sequential order:
 *   1. createMockupData()
 *   2. clearMockupData()
 *   3. clearMockupUsers()
 * Reads all mock data exclusively from 03. Seeds.html.
 * Plain-text password comparison (no hashing/encryption/salt).
 */

const MOCKUP_MANIFEST_KEY = 'MOCKUP_MANIFEST_JSON';

const REAL_PHOTO_URLS = {
  banners: [
    'https://images.unsplash.com/photo-1577495508048-b635879837f1?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1486406146926-c627a92ad1ab?auto=format&fit=crop&w=1200&q=80',
    'https://images.unsplash.com/photo-1497366216548-37526070297c?auto=format&fit=crop&w=1200&q=80'
  ],
  news: [
    'https://images.unsplash.com/photo-1517245386807-bb43f82c33c4?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1521791136064-7986c2920216?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1450101499163-c8848c66ca85?auto=format&fit=crop&w=900&q=80'
  ],
  avatars: [
    'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&w=300&q=80',
    'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=300&q=80'
  ],
  evidence: [
    'https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?auto=format&fit=crop&w=900&q=80',
    'https://images.unsplash.com/photo-1584467541268-b040f83be3fd?auto=format&fit=crop&w=900&q=80'
  ]
};

const MOCKUP_DOMAIN_MAP = {
  banners: { domainKey: 'portal.banners', basePath: ['portal', 'banners'], datePartition: false },
  news: { domainKey: 'news.media', basePath: ['news', 'media'], datePartition: true },
  avatars: { domainKey: 'users.avatars', basePath: ['users', 'avatars'], datePartition: false },
  evidence: { domainKey: 'complaints.evidence', basePath: ['complaints', 'evidence'], datePartition: true }
};

function createMockupData() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const env = ensureDatabasesForMockup_();
    const systemDb = env.systemDb;
    const storageFolder = env.storageFolder;

    // Only clean up if pre-existing mock data is actually detected
    if (hasExistingMockData_(systemDb)) {
      clearMockupDataUnlocked_();
    }

    const seeds = readSeedsFromHtml_();
    const nowIso = new Date().toISOString();
    const manifest = {
      hasMockData: true,
      idsBySheet: {},
      settingKeys: [],
      driveFileIds: [],
      createdAt: nowIso
    };

    // 1. Upload real photographic mockup images to Google Drive Storage/{domain}/{module}/...
    const fileMetaRows = [];
    const imageCatalog = seeds.images || {};
    ['banners', 'news', 'avatars', 'evidence'].forEach(function (group) {
      const list = Array.isArray(imageCatalog[group]) ? imageCatalog[group] : [];
      list.forEach(function (item, idx) {
        const uploaded = saveDataUriToDrive_(storageFolder, item.id, item.id, item.url, group, idx);
        if (uploaded) {
          manifest.driveFileIds.push(uploaded.driveFileId);
          fileMetaRows.push([
            item.id, uploaded.driveFileId, item.id, uploaded.mimeType,
            uploaded.sizeBytes, uploaded.domainKey, group, item.id,
            uploaded.storagePath, 'public', group, uploaded.checksum || '',
            uploaded.driveUrl, '', uploaded.partition || '', 'active', '',
            'system-mockup', nowIso, ''
          ]);
        }
      });
    });
    appendBatchRows_(systemDb.getSheetByName('FileMetadata'), fileMetaRows);
    manifest.idsBySheet.FileMetadata = fileMetaRows.map(function (r) { return r[0]; });

    // 2. Users (generic auth & core account identity only; PBKDF2-HMAC-SHA-256 passwordHash)
    const users = Array.isArray(seeds.users) ? seeds.users : [];
    const iterations = 10000;
    const userRows = users.map(function (u, idx) {
      const saltHex = generateSecureRandomHex(16);
      const hashHex = computePbkdf2HmacSha256(String(u.password || ''), saltHex, iterations);
      const passwordHash = saltHex + '$' + iterations + '$' + hashHex;
      return [
        u.id, u.username, u.email, passwordHash, u.fullName, u.role,
        u.status || 'active', Boolean(u.mustChangePassword),
        Boolean(u.isPrimaryAccount !== undefined ? u.isPrimaryAccount : idx === 0),
        u.createdAt || nowIso, u.updatedAt || nowIso, u.lastLoginAt || ''
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('Users'), userRows);
    manifest.idsBySheet.Users = users.map(function (u) { return u.id; });

    // 2b. UserProfiles (domain/profile links stored with userId foreign key)
    const profileRows = users.map(function (u) {
      return [
        'prof-' + u.id, u.id, u.departmentId || '', u.position || '',
        u.phone || '', u.avatarId || '', u.createdAt || nowIso, u.updatedAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('UserProfiles'), profileRows);
    manifest.idsBySheet.UserProfiles = profileRows.map(function (r) { return r[0]; });

    // 3. Departments
    const depts = Array.isArray(seeds.departments) ? seeds.departments : [];
    const deptRows = depts.map(function (d) {
      return [
        d.id, d.code, d.name, d.description || '', d.phone || '',
        d.email || '', d.headName || '', Boolean(d.isActive),
        d.createdAt || nowIso, d.updatedAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('Departments'), deptRows);
    manifest.idsBySheet.Departments = depts.map(function (d) { return d.id; });

    // 4. Categories (3NF: typeName derived from Constants.html on read)
    const cats = Array.isArray(seeds.categories) ? seeds.categories : [];
    const catRows = cats.map(function (c) {
      return [
        c.id, c.typeCode, c.name, c.description || '',
        c.defaultDepartmentId || '', Number(c.slaDays || 15), c.iconKey || '',
        Boolean(c.isActive), c.createdAt || nowIso, c.updatedAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('Categories'), catRows);
    manifest.idsBySheet.Categories = cats.map(function (c) { return c.id; });

    // 5. Complaints (1NF: attachments stored in EntityAttachments junction sheet)
    const complaints = Array.isArray(seeds.complaints) ? seeds.complaints : [];
    const entityAttachmentRows = [];
    const complaintRows = complaints.map(function (c) {
      (Array.isArray(c.attachments) ? c.attachments : []).forEach(function (att) {
        if (att && att.id) {
          entityAttachmentRows.push([
            'eatt-' + c.id + '-' + att.id, 'complaint', c.id, att.id, att.uploadedAt || nowIso
          ]);
        }
      });
      return [
        c.id, c.trackingNumber, c.title, c.description, c.typeCode, c.categoryId,
        c.priority, c.status, Boolean(c.isAnonymous), c.reporterName || '',
        c.reporterPhone || '', c.reporterEmail || '', c.reporterAddress || '',
        c.preferredContact || 'phone', c.incidentDate || '', c.incidentLocation || '',
        c.province || '', c.district || '', c.subdistrict || '',
        c.departmentId || '', c.assignedOfficerId || '', c.intakeOfficerId || '',
        c.dueDate || '', c.internalNotes || '',
        c.resolutionSummary || '', c.rejectionOrCloseReason || '',
        Boolean(c.isPublicResolution), c.createdAt || nowIso, c.updatedAt || nowIso,
        c.completedAt || ''
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('Complaints'), complaintRows);
    manifest.idsBySheet.Complaints = complaints.map(function (c) { return c.id; });

    // 6. ComplaintHistories (1NF/3NF: actorName resolved from Users; attachments in EntityAttachments)
    const histories = Array.isArray(seeds.complaintHistories) ? seeds.complaintHistories : [];
    const historyRows = histories.map(function (h) {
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
    appendBatchRows_(systemDb.getSheetByName('ComplaintHistories'), historyRows);
    manifest.idsBySheet.ComplaintHistories = histories.map(function (h) { return h.id; });

    appendBatchRows_(systemDb.getSheetByName('EntityAttachments'), entityAttachmentRows);
    manifest.idsBySheet.EntityAttachments = entityAttachmentRows.map(function (r) { return r[0]; });

    // 7. AuditLogs (3NF: actorName resolved from Users)
    const audits = Array.isArray(seeds.auditLogs) ? seeds.auditLogs : [];
    const auditRows = audits.map(function (a) {
      return [
        a.id, a.actorId, a.actorRole, a.action,
        a.targetType, a.targetId, a.summary || '', a.createdAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('AuditLogs'), auditRows);
    manifest.idsBySheet.AuditLogs = audits.map(function (a) { return a.id; });

    // 8. Notifications (3NF: trackingNumber resolved from Complaints via complaintId)
    const notifs = Array.isArray(seeds.notifications) ? seeds.notifications : [];
    const notifRows = notifs.map(function (n) {
      return [
        n.id, n.recipientType, n.recipientUserId || '', n.complaintId || '',
        n.channel || 'system', n.title, n.message,
        Boolean(n.isRead), n.createdAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('Notifications'), notifRows);
    manifest.idsBySheet.Notifications = notifs.map(function (n) { return n.id; });

    // 9. News
    const news = Array.isArray(seeds.news) ? seeds.news : [];
    const newsRows = news.map(function (n) {
      return [
        n.id, n.title, n.summary || '', n.content || '', n.category || '',
        n.imageId || '', n.publishedAt || nowIso, Boolean(n.isPublished)
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('News'), newsRows);
    manifest.idsBySheet.News = news.map(function (n) { return n.id; });

    // 10. Faqs
    const faqs = Array.isArray(seeds.faqs) ? seeds.faqs : [];
    const faqRows = faqs.map(function (f) {
      return [f.id, f.question, f.answer, Number(f.order || 1), Boolean(f.isPublished)];
    });
    appendBatchRows_(systemDb.getSheetByName('Faqs'), faqRows);
    manifest.idsBySheet.Faqs = faqs.map(function (f) { return f.id; });

    // 11. SatisfactionRatings (3NF: trackingNumber resolved from Complaints via complaintId)
    const ratings = Array.isArray(seeds.satisfactionRatings) ? seeds.satisfactionRatings : [];
    const ratingRows = ratings.map(function (r) {
      return [
        r.id, r.complaintId, Number(r.serviceScore || 5),
        Number(r.speedScore || 5), Number(r.communicationScore || 5),
        Number(r.resolutionScore || 5), r.comment || '', r.createdAt || nowIso
      ];
    });
    appendBatchRows_(systemDb.getSheetByName('SatisfactionRatings'), ratingRows);
    manifest.idsBySheet.SatisfactionRatings = ratings.map(function (r) { return r.id; });

    // 12. Categorized Settings (category, key, value, valueType, updatedAt)
    const settingsObj = seeds.settings || {};
    const existingSettingsKeys = {};
    const settingsSheet = systemDb.getSheetByName('Settings');
    if (settingsSheet && settingsSheet.getLastRow() > 1) {
      settingsSheet.getRange(2, 2, settingsSheet.getLastRow() - 1, 1).getValues().forEach(function (r) {
        existingSettingsKeys[String(r[0])] = true;
      });
    }
    const settingRows = [];
    Object.keys(settingsObj).forEach(function (k) {
      if (!existingSettingsKeys[k]) {
        const rawVal = settingsObj[k];
        const valueType = Array.isArray(rawVal) || (typeof rawVal === 'object' && rawVal !== null)
          ? 'json'
          : typeof rawVal;
        const val = valueType === 'json' ? JSON.stringify(rawVal) : String(rawVal);
        const cat = k.indexOf('enable') === 0 ? 'notification'
          : (k.indexOf('sla') === 0 || k.indexOf('max') === 0 || k.indexOf('allow') === 0 || k.indexOf('allowed') === 0) ? 'complaint'
          : 'organization';
        settingRows.push([cat, k, val, valueType, nowIso]);
        manifest.settingKeys.push(k);
      }
    });
    appendBatchRows_(settingsSheet, settingRows);

    // 13. Normalized RolePermissions (roleId, permissionKey, allowed, updatedAt)
    const rpRows = [
      ['admin', 'manage_all', true, nowIso],
      ['complaint_officer', 'intake_and_assign', true, nowIso],
      ['assigned_officer', 'update_assigned_progress', true, nowIso]
    ];
    appendBatchRows_(systemDb.getSheetByName('RolePermissions'), rpRows);
    manifest.idsBySheet.RolePermissions = ['admin', 'complaint_officer', 'assigned_officer'];

    PropertiesService.getScriptProperties().setProperty(MOCKUP_MANIFEST_KEY, JSON.stringify(manifest));

    // Synchronize derived Reporting Database from System Database
    syncReportingDatabaseUnlocked_();
    try {
      const p = PropertiesService.getScriptProperties();
      p.setProperty('DATA_REVISION', String(Number(p.getProperty('DATA_REVISION') || '0') + 1));
    } catch (e) {}

    return { ok: true, manifest: manifest };
  } finally {
    lock.releaseLock();
  }
}

function clearMockupData() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    return clearMockupDataUnlocked_();
  } finally {
    lock.releaseLock();
  }
}

function clearMockupDataUnlocked_() {
  const props = PropertiesService.getScriptProperties();
  const sysId = props.getProperty('SYSTEM_DATABASE_ID');
  if (!sysId) return { ok: true, skipped: true };

  const sysDb = SpreadsheetApp.openById(sysId);
  const manifestRaw = props.getProperty(MOCKUP_MANIFEST_KEY);
  const manifest = manifestRaw ? JSON.parse(manifestRaw) : { idsBySheet: {}, settingKeys: [], driveFileIds: [] };

  const idsBySheet = manifest.idsBySheet || {};

  // Collect and positively verify mock users (matching both id AND username against 03. Seeds.html) BEFORE deleting rows
  const verifiedMockUserIdSet = {};
  const seedUsersById = {};
  try {
    const seeds = readSeedsFromHtml_();
    (Array.isArray(seeds.users) ? seeds.users : []).forEach(function (u) {
      if (u && u.id) seedUsersById[String(u.id)] = String(u.username || '').trim().toLowerCase();
    });
  } catch (e) {}
  const usersSheet = sysDb.getSheetByName('Users');
  if (usersSheet && usersSheet.getLastRow() > 1 && Object.keys(seedUsersById).length > 0) {
    const userVals = usersSheet.getDataRange().getValues();
    const uHeaders = userVals[0].map(String);
    const idIdx = uHeaders.indexOf('id');
    const unameIdx = uHeaders.indexOf('username');
    for (let i = 1; i < userVals.length; i++) {
      const uid = String(userVals[i][idIdx >= 0 ? idIdx : 0] || '');
      const uname = String(userVals[i][unameIdx >= 0 ? unameIdx : 1] || '').trim().toLowerCase();
      if (Object.prototype.hasOwnProperty.call(seedUsersById, uid) && seedUsersById[uid] === uname) {
        verifiedMockUserIdSet[uid] = true;
      }
    }
  }

  // Purge matching Sessions rows belonging exclusively to verified mock users
  if (Object.keys(verifiedMockUserIdSet).length > 0) {
    deleteRowsWhere_(sysDb.getSheetByName('Sessions'), function (row, headers) {
      const userId = String(row[headers.indexOf('userId')] || '');
      return Boolean(verifiedMockUserIdSet[userId]);
    });
  }

  Object.keys(idsBySheet).forEach(function (sheetName) {
    if (sheetName === 'Users') {
      deleteMatchingRowsByFirstCol_(sysDb.getSheetByName('Users'), verifiedMockUserIdSet);
      return;
    }
    const idSet = {};
    (idsBySheet[sheetName] || []).forEach(function (id) { idSet[id] = true; });
    deleteMatchingRowsByFirstCol_(sysDb.getSheetByName(sheetName), idSet);
  });

  const settingSet = {};
  (manifest.settingKeys || []).forEach(function (k) { settingSet[k] = true; });
  deleteRowsWhere_(sysDb.getSheetByName('Settings'), function (row, headers) {
    const keyCol = headers.indexOf('key');
    return Boolean(settingSet[String(row[keyCol >= 0 ? keyCol : 0])]);
  });

  const cache = CacheService.getScriptCache();
  ((idsBySheet.FileMetadata) || []).forEach(function (fid) {
    try { cache.remove('file_data_' + fid); } catch (e) {}
  });

  (manifest.driveFileIds || []).forEach(function (fileId) {
    try {
      DriveApp.getFileById(fileId).setTrashed(true);
    } catch (e) {}
  });

  const storageId = props.getProperty('STORAGE_FOLDER_ID');
  if (storageId) {
    try {
      pruneEmptySubfolders_(DriveApp.getFolderById(storageId));
    } catch (e) {}
  }

  props.deleteProperty(MOCKUP_MANIFEST_KEY);
  syncReportingDatabaseUnlocked_();
  try {
    props.setProperty('DATA_REVISION', String(Number(props.getProperty('DATA_REVISION') || '0') + 1));
  } catch (e) {}
  return { ok: true };
}

function clearMockupUsers() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);

  try {
    const props = PropertiesService.getScriptProperties();
    const sysId = props.getProperty('SYSTEM_DATABASE_ID');
    if (!sysId) return { ok: true, skipped: true };

    const sysDb = SpreadsheetApp.openById(sysId);
    const manifestRaw = props.getProperty(MOCKUP_MANIFEST_KEY);
    const manifest = manifestRaw ? JSON.parse(manifestRaw) : { idsBySheet: {}, driveFileIds: [] };

    // Positively verify Mockup Users against 03. Seeds.html (both id AND username)
    const seeds = readSeedsFromHtml_();
    const seedUsersById = {};
    (Array.isArray(seeds.users) ? seeds.users : []).forEach(function (u) {
      if (u && u.id) seedUsersById[String(u.id)] = String(u.username || '').trim().toLowerCase();
    });

    const verifiedUserIdSet = {};
    const usersSheet = sysDb.getSheetByName('Users');
    if (usersSheet && usersSheet.getLastRow() > 1 && Object.keys(seedUsersById).length > 0) {
      const userVals = usersSheet.getDataRange().getValues();
      const uHeaders = userVals[0].map(String);
      const idIdx = uHeaders.indexOf('id');
      const unameIdx = uHeaders.indexOf('username');
      for (let i = 1; i < userVals.length; i++) {
        const uid = String(userVals[i][idIdx >= 0 ? idIdx : 0] || '');
        const uname = String(userVals[i][unameIdx >= 0 ? unameIdx : 1] || '').trim().toLowerCase();
        if (Object.prototype.hasOwnProperty.call(seedUsersById, uid) && seedUsersById[uid] === uname) {
          verifiedUserIdSet[uid] = true;
        }
      }
    }

    if (Object.keys(verifiedUserIdSet).length === 0) {
      return { ok: true, deletedUsers: 0 };
    }

    // 1. Delete verified Mockup Users from Users
    deleteMatchingRowsByFirstCol_(sysDb.getSheetByName('Users'), verifiedUserIdSet);

    // 2. Delete verified UserProfiles linked via userId FK
    const manifestProfileSet = {};
    ((manifest.idsBySheet && manifest.idsBySheet.UserProfiles) || []).forEach(function (pid) {
      manifestProfileSet[String(pid)] = true;
    });
    deleteRowsWhere_(sysDb.getSheetByName('UserProfiles'), function (row, headers) {
      const id = String(row[headers.indexOf('id')] || '');
      const userId = String(row[headers.indexOf('userId')] || '');
      return Boolean(verifiedUserIdSet[userId] && manifestProfileSet[id]);
    });

    // 3. Delete Sessions belonging exclusively to verified Mockup Users
    deleteRowsWhere_(sysDb.getSheetByName('Sessions'), function (row, headers) {
      const userId = String(row[headers.indexOf('userId')] || '');
      return Boolean(verifiedUserIdSet[userId]);
    });

    // 4. Delete Notifications addressed exclusively to verified Mockup Users
    deleteRowsWhere_(sysDb.getSheetByName('Notifications'), function (row, headers) {
      const rType = String(row[headers.indexOf('recipientType')] || '');
      const rUserId = String(row[headers.indexOf('recipientUserId')] || '');
      return rType === 'officer' && Boolean(verifiedUserIdSet[rUserId]);
    });

    // 5. Delete AuditLogs exclusively created by verified Mockup Users AND tracked in manifest
    const manifestAuditSet = {};
    ((manifest.idsBySheet && manifest.idsBySheet.AuditLogs) || []).forEach(function (aid) {
      manifestAuditSet[String(aid)] = true;
    });
    deleteRowsWhere_(sysDb.getSheetByName('AuditLogs'), function (row, headers) {
      const id = String(row[headers.indexOf('id')] || '');
      const actorId = String(row[headers.indexOf('actorId')] || '');
      return Boolean(verifiedUserIdSet[actorId] && manifestAuditSet[id]);
    });

    // 6. Delete FileMetadata & Drive files exclusively owned by verified Mockup Users (e.g., users.avatars)
    const manifestFileSet = {};
    ((manifest.idsBySheet && manifest.idsBySheet.FileMetadata) || []).forEach(function (fid) {
      manifestFileSet[String(fid)] = true;
    });
    const trashedDriveIds = {};
    deleteRowsWhere_(sysDb.getSheetByName('FileMetadata'), function (row, headers) {
      const id = String(row[headers.indexOf('id')] || '');
      const domainKey = String(row[headers.indexOf('domainKey')] || '');
      const recordId = String(row[headers.indexOf('recordId')] || '');
      const driveId = String(row[headers.indexOf('driveFileId')] || '');
      const isOwnedByMockUser = domainKey === 'users.avatars' && Boolean(verifiedUserIdSet[recordId]) && Boolean(manifestFileSet[id]);
      if (isOwnedByMockUser && driveId) {
        try {
          DriveApp.getFileById(driveId).setTrashed(true);
          trashedDriveIds[driveId] = true;
        } catch (e) {}
      }
      return isOwnedByMockUser;
    });

    // 7. Update manifest & re-sync Reporting Database
    if (manifest.idsBySheet) {
      manifest.idsBySheet.Users = [];
      manifest.idsBySheet.UserProfiles = [];
    }
    if (Array.isArray(manifest.driveFileIds)) {
      manifest.driveFileIds = manifest.driveFileIds.filter(function (did) {
        return !trashedDriveIds[String(did)];
      });
    }
    const storageId = props.getProperty('STORAGE_FOLDER_ID');
    if (storageId) {
      try {
        pruneEmptySubfolders_(DriveApp.getFolderById(storageId));
      } catch (e) {}
    }

    props.setProperty(MOCKUP_MANIFEST_KEY, JSON.stringify(manifest));
    syncReportingDatabaseUnlocked_();
    try {
      props.setProperty('DATA_REVISION', String(Number(props.getProperty('DATA_REVISION') || '0') + 1));
    } catch (e) {}

    return { ok: true, deletedUsers: Object.keys(verifiedUserIdSet).length };
  } finally {
    lock.releaseLock();
  }
}

function readSeedsFromHtml_() {
  const html = HtmlService.createHtmlOutputFromFile('03. Seeds').getContent();
  const match = html.match(/<script[^>]*id=["']gas-seed["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match || !match[1]) {
    throw new Error('Unable to locate #gas-seed JSON in 03. Seeds.html');
  }
  return JSON.parse(match[1].replace(/<\\\//g, '</'));
}

function ensureDatabasesForMockup_() {
  const props = PropertiesService.getScriptProperties();
  let needsSetup = props.getProperty('SETUP_COMPLETED') !== 'true' ||
    !props.getProperty('SYSTEM_DATABASE_ID') ||
    !props.getProperty('REPORTING_DATABASE_ID') ||
    !props.getProperty('STORAGE_FOLDER_ID');

  if (!needsSetup) {
    try {
      const sysFile = DriveApp.getFileById(props.getProperty('SYSTEM_DATABASE_ID'));
      const repFile = DriveApp.getFileById(props.getProperty('REPORTING_DATABASE_ID'));
      const stFolder = DriveApp.getFolderById(props.getProperty('STORAGE_FOLDER_ID'));
      if (sysFile.isTrashed() || repFile.isTrashed() || stFolder.isTrashed()) {
        needsSetup = true;
      }
    } catch (e) {
      needsSetup = true;
    }
  }

  if (needsSetup) {
    initialSetupUnlocked_();
  } else {
    const sysDb = SpreadsheetApp.openById(props.getProperty('SYSTEM_DATABASE_ID'));
    const repDb = SpreadsheetApp.openById(props.getProperty('REPORTING_DATABASE_ID'));
    createSheetSchemas(sysDb, SYSTEM_SCHEMAS);
    createSheetSchemas(repDb, REPORTING_SCHEMAS);
  }

  const sysId = props.getProperty('SYSTEM_DATABASE_ID');
  props.setProperty('SPREADSHEET_ID', sysId);
  props.setProperty('SETUP_COMPLETED', 'true');

  return {
    systemDb: SpreadsheetApp.openById(sysId),
    reportingDb: SpreadsheetApp.openById(props.getProperty('REPORTING_DATABASE_ID')),
    storageFolder: DriveApp.getFolderById(props.getProperty('STORAGE_FOLDER_ID'))
  };
}

function pruneEmptySubfolders_(folder) {
  if (!folder || folder.isTrashed()) return false;
  const subIter = folder.getFolders();
  while (subIter.hasNext()) {
    const child = subIter.next();
    if (!child.isTrashed()) {
      const childEmpty = pruneEmptySubfolders_(child);
      if (childEmpty) {
        child.setTrashed(true);
      }
    }
  }
  const hasFiles = folder.getFiles().hasNext();
  const hasSubfolders = folder.getFolders().hasNext();
  return !hasFiles && !hasSubfolders;
}

function hasExistingMockData_(systemDb) {
  const props = PropertiesService.getScriptProperties();
  const manifestRaw = props.getProperty(MOCKUP_MANIFEST_KEY);
  if (manifestRaw) {
    try {
      const m = JSON.parse(manifestRaw);
      if (m && m.hasMockData) return true;
    } catch (e) {}
  }
  const usersSheet = systemDb.getSheetByName('Users');
  if (usersSheet && usersSheet.getLastRow() > 1) {
    const ids = usersSheet.getRange(2, 1, usersSheet.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).indexOf('user-') === 0) return true;
    }
  }
  return false;
}

function getOrCreateChildFolder_(parent, name) {
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function getOrCreateMockupPartition_(storageFolder, group, recordId) {
  const cfg = MOCKUP_DOMAIN_MAP[group] || { domainKey: 'general.files', basePath: ['general', 'files'], datePartition: true };
  let current = storageFolder;
  const pathParts = cfg.basePath.slice();
  cfg.basePath.forEach(function (segment) {
    current = getOrCreateChildFolder_(current, segment);
  });

  let partition = '';
  if (cfg.datePartition) {
    partition = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM');
    current = getOrCreateChildFolder_(current, partition);
    pathParts.push(partition);
  }
  if (recordId) {
    current = getOrCreateChildFolder_(current, String(recordId));
    pathParts.push(String(recordId));
  }

  return {
    domainKey: cfg.domainKey,
    partition: partition,
    storagePath: 'Storage/' + pathParts.join('/'),
    folder: current
  };
}

function computeBytesSha256_(bytes) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, bytes);
  return digest.map(function (b) {
    const v = (b < 0 ? b + 256 : b).toString(16);
    return v.length === 1 ? '0' + v : v;
  }).join('');
}

function saveDataUriToDrive_(storageFolder, id, name, dataUri, group, index) {
  const part = getOrCreateMockupPartition_(storageFolder, group, id);
  const photoPool = REAL_PHOTO_URLS[group] || [];
  let blob = null;
  let mimeType = 'image/jpeg';
  let ext = 'jpg';

  if (photoPool.length > 0) {
    const photoUrl = photoPool[index % photoPool.length];
    try {
      const resp = UrlFetchApp.fetch(photoUrl, { muteHttpExceptions: true });
      if (resp.getResponseCode() === 200) {
        const fetchedBlob = resp.getBlob();
        mimeType = fetchedBlob.getContentType() || 'image/jpeg';
        ext = mimeType.indexOf('png') !== -1 ? 'png' : 'jpg';
        blob = fetchedBlob.setName(Utilities.getUuid() + '.' + ext);
      }
    } catch (e) {}
  }

  if (!blob && dataUri && String(dataUri).indexOf('data:') === 0) {
    const parts = String(dataUri).split(',');
    if (parts.length >= 2) {
      const meta = parts[0];
      const body = parts[1];
      const mimeMatch = meta.match(/^data:([^;]+)/i);
      mimeType = mimeMatch ? mimeMatch[1] : 'image/svg+xml';
      ext = mimeType.indexOf('svg') !== -1 ? 'svg' : 'png';
      const uuidName = Utilities.getUuid() + '.' + ext;
      blob = meta.indexOf(';base64') !== -1
        ? Utilities.newBlob(Utilities.base64Decode(body), mimeType, uuidName)
        : Utilities.newBlob(decodeURIComponent(body), mimeType, uuidName);
    }
  }

  if (!blob) return null;

  const checksum = computeBytesSha256_(blob.getBytes());
  const file = part.folder.createFile(blob);
  return {
    driveFileId: file.getId(),
    mimeType: mimeType,
    sizeBytes: file.getSize(),
    checksum: checksum,
    domainKey: part.domainKey,
    storagePath: part.storagePath + '/' + blob.getName(),
    partition: part.partition,
    driveUrl: file.getUrl()
  };
}

function appendBatchRows_(sheet, rows) {
  if (!sheet || !rows || rows.length === 0) return;
  const startRow = Math.max(sheet.getLastRow() + 1, 2);
  sheet.getRange(startRow, 1, rows.length, rows[0].length).setValues(rows);
}

function deleteMatchingRowsByFirstCol_(sheet, idSet) {
  if (!sheet || sheet.getLastRow() < 2 || Object.keys(idSet).length === 0) return;
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const kept = [];
  for (let i = 1; i < values.length; i++) {
    const key = String(values[i][0]);
    if (!idSet[key]) {
      kept.push(values[i]);
    }
  }
  sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
  if (kept.length > 0) {
    sheet.getRange(2, 1, kept.length, headers.length).setValues(kept);
  }
}

function deleteRowsWhere_(sheet, predicate) {
  if (!sheet || sheet.getLastRow() < 2) return;
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const kept = [];
  for (let i = 1; i < values.length; i++) {
    if (!predicate(values[i], headers)) {
      kept.push(values[i]);
    }
  }
  if (kept.length === values.length - 1) return;
  sheet.getRange(2, 1, sheet.getLastRow() - 1, headers.length).clearContent();
  if (kept.length > 0) {
    sheet.getRange(2, 1, kept.length, headers.length).setValues(kept);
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
