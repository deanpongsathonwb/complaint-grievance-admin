/**
 * ============================================================================
 * 01. Setup.gs — Standalone Self-Initializing Installation Architecture
 * ============================================================================
 * Completely self-contained, idempotent, retry-safe, transaction-safe.
 * Does NOT depend on other .gs files, HTML files, or getActiveSpreadsheet().
 * Contains ZERO mock, sample, seed, or demo data.
 * All sheets are created with headers only (0 data rows) during initialSetup().
 */

const SETUP_CONSTANTS = {
  SYSTEM_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์',
  ADMIN_WEB_APP_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - Admin Web App',
  PUBLIC_WEB_APP_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - Public Web App',
  PUBLIC_PRE_SETUP_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์สำหรับประชาชน',
  STORAGE_FOLDER_NAME: 'Storage',
  SYSTEM_DATABASE_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - System Database',
  REPORTING_DATABASE_NAME: 'ระบบรับเรื่องร้องเรียนและร้องทุกข์ - Reporting Database',
  SETUP_VERSION: '2.0.0',
  MAX_RETRIES: 3,
  RETRY_BASE_MS: 500,
  LOCK_TIMEOUT_MS: 30000,
  SYNC_INTERVAL_HOURS: 1,
  PROPS: {
    SYSTEM_NAME: 'SYSTEM_NAME',
    ROOT_FOLDER_ID: 'ROOT_FOLDER_ID',
    STORAGE_FOLDER_ID: 'STORAGE_FOLDER_ID',
    SYSTEM_DATABASE_ID: 'SYSTEM_DATABASE_ID',
    REPORTING_DATABASE_ID: 'REPORTING_DATABASE_ID',
    PUBLIC_SCRIPT_ID: 'PUBLIC_SCRIPT_ID',
    SYSTEM_DATABASE_NAME: 'SYSTEM_DATABASE_NAME',
    REPORTING_DATABASE_NAME: 'REPORTING_DATABASE_NAME',
    DATABASE_SYNC_ENABLED: 'DATABASE_SYNC_ENABLED',
    DATABASE_SYNC_MODE: 'DATABASE_SYNC_MODE',
    DATABASE_SYNC_STATUS: 'DATABASE_SYNC_STATUS',
    DATABASE_LAST_SYNC_AT: 'DATABASE_LAST_SYNC_AT',
    SETUP_COMPLETED: 'SETUP_COMPLETED',
    SETUP_VERSION: 'SETUP_VERSION',
    SETUP_TIMESTAMP: 'SETUP_TIMESTAMP',
    SYSTEM_CONFIG_JSON: 'SYSTEM_CONFIG_JSON',
    RBAC_POLICY_JSON: 'RBAC_POLICY_JSON',
    PERFORMANCE_CONFIG_JSON: 'PERFORMANCE_CONFIG_JSON',
    PRE_SETUP_BACKUP_JSON: 'PRE_SETUP_BACKUP_JSON'
  }
};

function initialSetup() {
  const lock = LockService.getScriptLock();
  lock.waitLock(SETUP_CONSTANTS.LOCK_TIMEOUT_MS);
  try {
    return initialSetupUnlocked_();
  } finally {
    lock.releaseLock();
  }
}

function restoreSetup() {
  const lock = LockService.getScriptLock();
  lock.waitLock(SETUP_CONSTANTS.LOCK_TIMEOUT_MS);

  try {
    setupLogger('INFO', 'Starting restoreSetup');
    const props = PropertiesService.getScriptProperties();
    const rootId = props.getProperty(SETUP_CONSTANTS.PROPS.ROOT_FOLDER_ID);
    const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
    const repId = props.getProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID);
    const storageId = props.getProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID);
    const backupRaw = props.getProperty(SETUP_CONSTANTS.PROPS.PRE_SETUP_BACKUP_JSON);

    if (!rootId && !sysId && !repId && !storageId && !backupRaw) {
      setupLogger('INFO', 'restoreSetup skipped: environment already in pre-setup state');
      return { ok: true, alreadyRestored: true };
    }

    ScriptApp.getProjectTriggers().forEach(function (trigger) {
      ScriptApp.deleteTrigger(trigger);
    });

    restoreDatabase();
    restoreScriptOriginalLocation_(backupRaw, rootId);

    if (storageId) {
      try {
        DriveApp.getFolderById(storageId).setTrashed(true);
      } catch (err) {
        setupLogger('WARN', 'Unable to trash Storage folder', String(err));
      }
    }

    if (rootId) {
      try {
        const rootFolder = DriveApp.getFolderById(rootId);
        const backupsIter = rootFolder.getFoldersByName('Backups');
        while (backupsIter.hasNext()) {
          const backupsFolder = backupsIter.next();
          backupsFolder.setName(SETUP_CONSTANTS.SYSTEM_NAME + ' - Backups');
          backupsFolder.moveTo(DriveApp.getRootFolder());
        }
        rootFolder.setTrashed(true);
      } catch (err) {
        setupLogger('WARN', 'Unable to trash Root folder', String(err));
      }
    }

    props.deleteAllProperties();
    PropertiesService.getUserProperties().deleteAllProperties();
    try {
      CacheService.getScriptCache().remove('SYSTEM_READY');
    } catch (err) {
      setupLogger('WARN', 'Cache clear warning', String(err));
    }

    setupLogger('INFO', 'restoreSetup completed');
    return { ok: true };
  } finally {
    lock.releaseLock();
  }
}

function setupPasswordHashing() {
  const lock = LockService.getScriptLock();
  lock.waitLock(SETUP_CONSTANTS.LOCK_TIMEOUT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
    if (!sysId) {
      return { ok: false, reason: 'SYSTEM_DATABASE_ID not configured' };
    }

    const sysDb = SpreadsheetApp.openById(sysId);
    const usersSheet = sysDb.getSheetByName('Users');
    if (!usersSheet || usersSheet.getLastRow() < 1) {
      return { ok: true, migratedCount: 0 };
    }

    const lastCol = usersSheet.getLastColumn();
    const headers = usersSheet.getRange(1, 1, 1, lastCol).getValues()[0].map(String);
    let hashColIdx = headers.indexOf('passwordHash');
    const legacyPwdIdx = headers.indexOf('password');

    if (hashColIdx === -1 && legacyPwdIdx !== -1) {
      usersSheet.getRange(1, legacyPwdIdx + 1).setValue('passwordHash');
      headers[legacyPwdIdx] = 'passwordHash';
      hashColIdx = legacyPwdIdx;
    }

    if (hashColIdx === -1) {
      return { ok: false, reason: 'passwordHash column not found in Users' };
    }

    const lastRow = usersSheet.getLastRow();
    if (lastRow < 2) {
      return { ok: true, migratedCount: 0 };
    }

    const hashRange = usersSheet.getRange(2, hashColIdx + 1, lastRow - 1, 1);
    hashRange.setNumberFormat('@');
    const hashValues = hashRange.getValues();
    const pbkdf2Pattern = /^[0-9a-f]{32,}\$\d+\$[0-9a-f]{64}$/i;
    let migratedCount = 0;
    const iterations = 10000;

    for (let i = 0; i < hashValues.length; i++) {
      const currentVal = String(hashValues[i][0] || '').trim();
      if (currentVal && !pbkdf2Pattern.test(currentVal)) {
        const saltHex = generateSecureRandomHex(16);
        const derivedHex = computePbkdf2HmacSha256(currentVal, saltHex, iterations);
        hashValues[i][0] = saltHex + '$' + iterations + '$' + derivedHex;
        migratedCount += 1;
      }
    }

    if (migratedCount > 0) {
      hashRange.setValues(hashValues);
    }

    setupLogger('INFO', 'setupPasswordHashing completed', { migratedCount: migratedCount });
    return { ok: true, migratedCount: migratedCount };
  } finally {
    lock.releaseLock();
  }
}

function removeIsMock() {
  const lock = LockService.getScriptLock();
  lock.waitLock(SETUP_CONSTANTS.LOCK_TIMEOUT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
    if (!sysId) {
      return { ok: true, skipped: true, removedColumns: 0 };
    }

    const sysDb = SpreadsheetApp.openById(sysId);
    const sheets = sysDb.getSheets();
    let removedColumns = 0;

    sheets.forEach(function (sheet) {
      if (sheet.getLastRow() < 1 || sheet.getLastColumn() < 1) return;
      const headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(String);
      const isMockIdx = headers.indexOf('isMock');
      if (isMockIdx >= 0) {
        const existingFilter = sheet.getFilter();
        if (existingFilter) {
          existingFilter.remove();
        }
        sheet.deleteColumn(isMockIdx + 1);
        removedColumns += 1;
        if (sheet.getLastColumn() >= 1 && sheet.getLastRow() >= 1) {
          sheet.getRange(1, 1, sheet.getLastRow(), sheet.getLastColumn()).createFilter();
        }
      }
    });

    if (removedColumns > 0) {
      try {
        const nextRev = Number(props.getProperty('DATA_REVISION') || '0') + 1;
        props.setProperty('DATA_REVISION', String(nextRev));
      } catch (e) {}
    }

    if (typeof syncReportingDatabase === 'function') {
      try { syncReportingDatabase(); } catch (e) {}
    }

    setupLogger('INFO', 'removeIsMock completed', { removedColumns: removedColumns });
    return { ok: true, removedColumns: removedColumns };
  } finally {
    lock.releaseLock();
  }
}

function resetUserPrimaryPassword(optionalNewPassword) {
  // หากต้องการกำหนดรหัสผ่านใหม่ทันทีจากการกด Run ใน Apps Script Editor:
  // ให้กรอกรหัสผ่านใหม่ในตัวแปร DIRECT_NEW_PASSWORD ด้านล่าง (ต้องยาว >= 8 ตัว มีพิมพ์ใหญ่ พิมพ์เล็ก และตัวเลข)
  // หากเว้นว่างไว้ ระบบจะล้างรหัสผ่านเดิมและสร้างลิงก์ Recovery Token (#/admin/setup?token=...) อายุ 30 นาทีแทน
  const DIRECT_NEW_PASSWORD = '';
  const directPwd = String(optionalNewPassword !== undefined ? optionalNewPassword : DIRECT_NEW_PASSWORD);

  const lock = LockService.getScriptLock();
  lock.waitLock(SETUP_CONSTANTS.LOCK_TIMEOUT_MS);

  try {
    const props = PropertiesService.getScriptProperties();
    const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
    if (!sysId) {
      return { ok: false, error: 'System Database not initialized' };
    }

    const sysDb = SpreadsheetApp.openById(sysId);
    const usersSheet = sysDb.getSheetByName('Users');
    if (!usersSheet || usersSheet.getLastRow() < 2) {
      return { ok: false, error: 'Primary account not found' };
    }

    const uValues = usersSheet.getDataRange().getValues();
    const uHeaders = uValues[0].map(String);
    const idIdx = uHeaders.indexOf('id');
    const unameIdx = uHeaders.indexOf('username');
    const emailIdx = uHeaders.indexOf('email');
    const hashIdx = uHeaders.indexOf('passwordHash') >= 0 ? uHeaders.indexOf('passwordHash') : uHeaders.indexOf('password');
    const mustIdx = uHeaders.indexOf('mustSetPassword');
    const primaryIdx = uHeaders.indexOf('isPrimaryAccount');
    const roleIdx = uHeaders.indexOf('roleKey') >= 0 ? uHeaders.indexOf('roleKey') : uHeaders.indexOf('roleId');
    const updatedIdx = uHeaders.indexOf('updatedAt');

    let primaryRow = -1;
    let primaryUserId = '';
    let primaryUsername = '';
    let primaryEmail = '';
    let primaryRole = 'admin';

    for (let i = 1; i < uValues.length; i++) {
      const uid = idIdx >= 0 ? String(uValues[i][idIdx] || '') : '';
      const isPrim = primaryIdx >= 0 && (uValues[i][primaryIdx] === true || String(uValues[i][primaryIdx]) === 'true');
      if (uid === 'u-primary' || isPrim) {
        primaryRow = i;
        primaryUserId = uid;
        primaryUsername = unameIdx >= 0 ? String(uValues[i][unameIdx] || '') : '';
        primaryEmail = emailIdx >= 0 ? String(uValues[i][emailIdx] || '') : '';
        primaryRole = roleIdx >= 0 ? String(uValues[i][roleIdx] || 'admin') : 'admin';
        break;
      }
    }

    if (primaryRow === -1 || !primaryUserId) {
      return { ok: false, error: 'Primary account not found' };
    }

    const now = new Date();
    const nowIso = now.toISOString();
    const expiresIso = new Date(now.getTime() + 30 * 60 * 1000).toISOString();
    const hasDirectPassword = directPwd.length > 0;

    if (hasDirectPassword) {
      const isStrong =
        directPwd.length >= 8 &&
        /[A-Z]/.test(directPwd) &&
        /[a-z]/.test(directPwd) &&
        /[0-9]/.test(directPwd);
      if (!isStrong) {
        Logger.log('ERROR: Password must be at least 8 characters and include uppercase, lowercase, and a digit.');
        return { ok: false, error: 'Password does not meet security policy' };
      }
      const saltHex = generateSecureRandomHex(16);
      const derivedHex = computePbkdf2HmacSha256(directPwd, saltHex, 10000);
      const nextHash = saltHex + '$10000$' + derivedHex;
      if (hashIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, hashIdx + 1).setNumberFormat('@').setValue(nextHash);
      }
      if (mustIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, mustIdx + 1).setValue(false);
      }
      if (updatedIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, updatedIdx + 1).setValue(nowIso);
      }
    } else {
      if (hashIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, hashIdx + 1).setNumberFormat('@').setValue('');
      }
      if (mustIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, mustIdx + 1).setValue(true);
      }
      if (updatedIdx >= 0) {
        usersSheet.getRange(primaryRow + 1, updatedIdx + 1).setValue(nowIso);
      }
    }

    const sessionsSheet = sysDb.getSheetByName('Sessions');
    if (sessionsSheet && sessionsSheet.getLastRow() >= 2) {
      const sValues = sessionsSheet.getDataRange().getValues();
      const sHeaders = sValues[0].map(String);
      const sUidIdx = sHeaders.indexOf('userId');
      const sStatusIdx = sHeaders.indexOf('status');
      if (sUidIdx >= 0 && sStatusIdx >= 0) {
        for (let i = 1; i < sValues.length; i++) {
          if (String(sValues[i][sUidIdx] || '') === primaryUserId && String(sValues[i][sStatusIdx]) === 'active') {
            sessionsSheet.getRange(i + 1, sStatusIdx + 1).setValue('revoked');
          }
        }
      }
    }

    const tokensSheet = sysDb.getSheetByName('AuthTokens');
    if (tokensSheet) {
      const tHeaders = tokensSheet.getRange(1, 1, 1, tokensSheet.getLastColumn()).getValues()[0].map(String);
      const tIdIdx = tHeaders.indexOf('id');
      const tHashIdx = tHeaders.indexOf('tokenHash');
      const tUidIdx = tHeaders.indexOf('userId');
      const tPurpIdx = tHeaders.indexOf('purpose');
      const tExpIdx = tHeaders.indexOf('expiresAt');
      const tUsedIdx = tHeaders.indexOf('usedAt');

      if (tokensSheet.getLastRow() >= 2 && tUidIdx >= 0 && tPurpIdx >= 0 && tUsedIdx >= 0) {
        const tValues = tokensSheet.getDataRange().getValues();
        for (let i = 1; i < tValues.length; i++) {
          if (
            String(tValues[i][tUidIdx] || '') === primaryUserId &&
            String(tValues[i][tPurpIdx] || '') === 'primary_setup' &&
            String(tValues[i][tUsedIdx] || '').trim() === ''
          ) {
            tokensSheet.getRange(i + 1, tUsedIdx + 1).setNumberFormat('@').setValue(nowIso);
          }
        }
      }

      if (hasDirectPassword) {
        Logger.log('=== PRIMARY ACCOUNT PASSWORD RESET (DIRECT) ===');
        Logger.log('User: ' + primaryUsername + ' (' + primaryUserId + ') password updated directly and active sessions revoked.');
      } else {
        const rawTokenSeed = Utilities.getUuid() + '|' + now.getTime() + '|' + Math.random();
        const rawBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, rawTokenSeed);
        const rawToken = rawBytes.slice(0, 24).map(function (b) {
          const v = (b < 0 ? b + 256 : b).toString(16);
          return v.length === 1 ? '0' + v : v;
        }).join('');
        const hashBytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, rawToken);
        const tokenHash = hashBytes.map(function (b) {
          const v = (b < 0 ? b + 256 : b).toString(16);
          return v.length === 1 ? '0' + v : v;
        }).join('');

        const tRow = new Array(tHeaders.length).fill('');
        const setT = function (name, val) {
          const idx = tHeaders.indexOf(name);
          if (idx !== -1) tRow[idx] = val;
        };
        setT('id', 'tok-prim-' + now.getTime());
        setT('tokenHash', tokenHash);
        setT('userId', primaryUserId);
        setT('purpose', 'primary_setup');
        setT('expiresAt', expiresIso);
        setT('usedAt', '');
        setT('createdBy', 'setup_recovery');
        setT('createdAt', nowIso);

        const targetRow = Math.max(tokensSheet.getLastRow() + 1, 2);
        tokensSheet.getRange(targetRow, 1, 1, tHeaders.length).setValues([tRow]);
        [tIdIdx, tHashIdx, tUidIdx, tPurpIdx, tExpIdx, tUsedIdx].forEach(function (cIdx) {
          if (cIdx >= 0) tokensSheet.getRange(targetRow, cIdx + 1).setNumberFormat('@');
        });

        const cachedUrl = String(props.getProperty('WEB_APP_URL') || '').trim();
        let serviceUrl = cachedUrl;
        if (!serviceUrl) {
          try { serviceUrl = String(ScriptApp.getService().getUrl() || '').trim(); } catch (e) {}
        }
        const hashFragment = '#/admin/auth-token?token=' + encodeURIComponent(rawToken);
        const fullUrl = serviceUrl ? (serviceUrl + hashFragment) : hashFragment;

        Logger.log('=== PRIMARY ACCOUNT PASSWORD RECOVERY ===');
        Logger.log('User: ' + primaryUsername + ' (' + primaryUserId + ')');
        Logger.log('Recovery URL (valid until ' + expiresIso + '): ' + fullUrl);
        if (!serviceUrl) {
          Logger.log('Note: WEB_APP_URL not cached yet. Append "' + hashFragment + '" to your deployed Web App /exec URL.');
        }

        if (primaryEmail && primaryEmail.indexOf('@') > 0) {
          try {
            MailApp.sendEmail({
              to: primaryEmail,
              subject: '[' + SETUP_CONSTANTS.SYSTEM_NAME + '] แจ้งเตือนการรีเซ็ตรหัสผ่านบัญชีผู้ดูแลหลัก',
              body: 'มีการสั่งรีเซ็ตรหัสผ่านบัญชีผู้ดูแลหลัก (' + primaryUsername + ') จาก Google Apps Script Editor เมื่อ ' + nowIso + '\nหากท่านไม่ได้เป็นผู้ดำเนินการ กรุณาตรวจสอบระบบและบัญชี Google ที่ถือสิทธิ์สคริปต์ทันที'
            });
          } catch (e) {}
        }
      }
    }

    const auditSheet = sysDb.getSheetByName('AuditLogs');
    if (auditSheet) {
      const aHeaders = auditSheet.getRange(1, 1, 1, auditSheet.getLastColumn()).getValues()[0].map(String);
      const aRow = new Array(aHeaders.length).fill('');
      const setA = function (name, val) {
        const idx = aHeaders.indexOf(name);
        if (idx !== -1) aRow[idx] = val;
      };
      setA('id', 'aud-rec-' + now.getTime());
      setA('actorId', primaryUserId);
      setA('actorRole', primaryRole);
      setA('action', hasDirectPassword ? 'PRIMARY_PASSWORD_RESET_DIRECT' : 'PRIMARY_PASSWORD_RESET_ISSUED');
      setA('entityType', 'user');
      setA('entityId', primaryUserId);
      setA('detail', hasDirectPassword
        ? 'Primary account password set directly via Apps Script Editor'
        : 'Primary account password cleared and single-use 30-min recovery token issued');
      setA('createdAt', nowIso);
      auditSheet.getRange(Math.max(auditSheet.getLastRow() + 1, 2), 1, 1, aHeaders.length).setValues([aRow]);
    }

    try {
      const nextRev = Number(props.getProperty('DATA_REVISION') || '0') + 1;
      props.setProperty('DATA_REVISION', String(nextRev));
    } catch (e) {}

    return { ok: true, userId: primaryUserId, expiresAt: expiresIso };
  } finally {
    lock.releaseLock();
  }
}

function initialSetupUnlocked_() {
  const createdTracker = { folderIds: [], fileIds: [] };
  try {
    setupLogger('INFO', 'Starting initialSetup for ' + SETUP_CONSTANTS.SYSTEM_NAME);
    capturePreSetupBackup_();

    const structure = organizeProjectDriveStructure_(createdTracker);
    const dbs = createDatabase(structure.rootFolder, createdTracker);

    createSheets(dbs.systemDb, dbs.reportingDb);
    cleanupDefaultSheets(dbs.systemDb);
    cleanupDefaultSheets(dbs.reportingDb);

    initializeDatabaseConfig(dbs.systemDb, dbs.reportingDb);
    initializeDatabaseSync();
    initializeSystemConfig();
    initializeDefaultData();
    initializeCache();
    initializeTriggers();
    initializeScriptProperties();

    const state = validateSetupState();
    setupLogger('INFO', 'initialSetup completed successfully', state);
    return { ok: true, state: state };
  } catch (err) {
    setupLogger('ERROR', 'initialSetup failed', String(err));
    rollbackSetupOnFailure(createdTracker);
    throw err;
  }
}

function restoreScriptOriginalLocation_(backupRaw, excludeFolderId) {
  try {
    const scriptFile = DriveApp.getFileById(ScriptApp.getScriptId());
    if (backupRaw) {
      const backup = JSON.parse(backupRaw);
      if (backup.originalScriptName) {
        scriptFile.setName(backup.originalScriptName);
      }
      const parentIds = Array.isArray(backup.originalParentFolderIds) ? backup.originalParentFolderIds : [];
      let restoredFolder = null;
      for (let i = 0; i < parentIds.length; i++) {
        if (parentIds[i] !== excludeFolderId) {
          try {
            const candidate = DriveApp.getFolderById(parentIds[i]);
            if (!candidate.isTrashed()) {
              restoredFolder = candidate;
              break;
            }
          } catch (e) {}
        }
      }
      scriptFile.moveTo(restoredFolder || DriveApp.getRootFolder());
      if (backup.publicScriptBackup && backup.publicScriptBackup.scriptId) {
        try {
          const pubFile = DriveApp.getFileById(backup.publicScriptBackup.scriptId);
          if (backup.publicScriptBackup.originalScriptName) {
            pubFile.setName(backup.publicScriptBackup.originalScriptName);
          }
          const pubParents = Array.isArray(backup.publicScriptBackup.originalParentFolderIds)
            ? backup.publicScriptBackup.originalParentFolderIds
            : [];
          let pubRestored = null;
          for (let j = 0; j < pubParents.length; j++) {
            if (pubParents[j] !== excludeFolderId) {
              try {
                const c = DriveApp.getFolderById(pubParents[j]);
                if (!c.isTrashed()) {
                  pubRestored = c;
                  break;
                }
              } catch (e) {}
            }
          }
          pubFile.moveTo(pubRestored || DriveApp.getRootFolder());
        } catch (err) {
          setupLogger('WARN', 'Unable to restore Public script original location/name', String(err));
        }
      }
    } else if (excludeFolderId) {
      scriptFile.moveTo(DriveApp.getRootFolder());
    }
  } catch (err) {
    setupLogger('WARN', 'Unable to restore script original location/name', String(err));
  }
}

function capturePreSetupBackup_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty(SETUP_CONSTANTS.PROPS.PRE_SETUP_BACKUP_JSON)) {
    return;
  }
  try {
    const scriptFile = DriveApp.getFileById(ScriptApp.getScriptId());
    const parentIds = [];
    const parents = scriptFile.getParents();
    while (parents.hasNext()) {
      parentIds.push(parents.next().getId());
    }
    const backup = {
      originalScriptName: scriptFile.getName(),
      originalParentFolderIds: parentIds,
      publicScriptBackup: null,
      capturedAt: new Date().toISOString()
    };
    const pubFile = findCompanionPublicScript_(props);
    if (pubFile) {
      const pubParents = [];
      const pp = pubFile.getParents();
      while (pp.hasNext()) pubParents.push(pp.next().getId());
      backup.publicScriptBackup = {
        scriptId: pubFile.getId(),
        originalScriptName: pubFile.getName(),
        originalParentFolderIds: pubParents
      };
      props.setProperty(SETUP_CONSTANTS.PROPS.PUBLIC_SCRIPT_ID, pubFile.getId());
    }
    props.setProperty(SETUP_CONSTANTS.PROPS.PRE_SETUP_BACKUP_JSON, JSON.stringify(backup));
  } catch (err) {
    setupLogger('WARN', 'Unable to capture pre-setup backup', String(err));
  }
}

const SYSTEM_SCHEMAS = {
  Users: [
    'id', 'username', 'email', 'passwordHash', 'fullName', 'roleKey',
    'status', 'mustSetPassword', 'isPrimaryAccount', 'createdAt', 'updatedAt', 'lastLoginAt'
  ],
  UserProfiles: [
    'id', 'userId', 'departmentId', 'position', 'phone', 'avatarId', 'createdAt', 'updatedAt'
  ],
  Departments: [
    'id', 'code', 'name', 'description', 'phone', 'email',
    'headName', 'isActive', 'createdAt', 'updatedAt'
  ],
  Categories: [
    'id', 'typeCode', 'name', 'description',
    'defaultDepartmentId', 'slaDays', 'iconKey', 'isActive', 'createdAt', 'updatedAt'
  ],
  Complaints: [
    'id', 'trackingNumber', 'title', 'description', 'typeCode', 'categoryId',
    'priority', 'status', 'isAnonymous', 'reporterName', 'reporterPhone',
    'reporterEmail', 'reporterAddress', 'preferredContact', 'incidentDate',
    'incidentLocation', 'province', 'district', 'subdistrict', 'departmentId',
    'assignedOfficerId', 'intakeOfficerId', 'dueDate', 'internalNotes',
    'resolutionSummary', 'rejectionOrCloseReason', 'isPublicResolution',
    'createdAt', 'updatedAt', 'completedAt'
  ],
  ComplaintHistories: [
    'id', 'complaintId', 'actionType', 'fromStatus', 'toStatus', 'actorId',
    'departmentId', 'assignedToId', 'detail', 'stepCompleted',
    'inspectionResult', 'obstacles', 'nextStep', 'nextScheduleDate',
    'isVisibleToCitizen', 'createdAt'
  ],
  EntityAttachments: [
    'id', 'entityType', 'entityId', 'fileId', 'createdAt'
  ],
  AuditLogs: [
    'id', 'actorId', 'actorRole', 'action',
    'targetType', 'targetId', 'summary', 'createdAt'
  ],
  Notifications: [
    'id', 'recipientType', 'recipientUserId', 'complaintId',
    'channel', 'title', 'message', 'isRead', 'createdAt'
  ],
  News: [
    'id', 'title', 'summary', 'content', 'category', 'imageId',
    'publishedAt', 'isPublished'
  ],
  Faqs: [
    'id', 'question', 'answer', 'order', 'isPublished'
  ],
  SatisfactionRatings: [
    'id', 'complaintId', 'serviceScore', 'speedScore',
    'communicationScore', 'resolutionScore', 'comment', 'createdAt'
  ],
  Settings: [
    'category', 'key', 'value', 'valueType', 'updatedAt'
  ],
  RolePermissions: [
    'roleKey', 'permissionKey', 'allowed', 'updatedAt'
  ],
  FileMetadata: [
    'id', 'driveFileId', 'fileName', 'mimeType', 'sizeBytes', 'domainKey',
    'entityType', 'recordId', 'storagePath', 'accessPolicy', 'category',
    'checksum', 'driveUrl', 'thumbnailUrl', 'partition', 'status', 'legacyUrl',
    'uploadedBy', 'createdAt', 'deletedAt'
  ],
  Sessions: [
    'sessionId', 'userId', 'roleKey', 'createdAt', 'expiresAt', 'lastActiveAt', 'status'
  ],
  AuthTokens: [
    'id', 'tokenHash', 'userId', 'purpose', 'expiresAt', 'usedAt', 'createdBy', 'createdAt'
  ]
};

const SYSTEM_TAB_ORDER = [
  'Complaints', 'ComplaintHistories', 'EntityAttachments', 'SatisfactionRatings',
  'Departments', 'Categories', 'News', 'Faqs',
  'Users', 'UserProfiles', 'RolePermissions', 'Sessions', 'AuthTokens',
  'Notifications', 'AuditLogs', 'FileMetadata', 'Settings'
];

const REPORTING_TAB_ORDER = [
  'SummaryStats', 'DepartmentMetrics', 'CategoryMetrics',
  'SatisfactionSummary', 'MonthlyTrends', 'SlaCompliance', 'SyncHistory'
];

const TEXT_FORMAT_COLUMNS = {
  id: true, userId: true, roleKey: true, departmentId: true, defaultDepartmentId: true,
  categoryId: true, complaintId: true, entityId: true, fileId: true, driveFileId: true,
  sessionId: true, assignedOfficerId: true, intakeOfficerId: true, actorId: true,
  assignedToId: true, recipientUserId: true, targetId: true, avatarId: true, imageId: true,
  trackingNumber: true, code: true, typeCode: true, username: true, email: true,
  passwordHash: true, fullName: true, phone: true, reporterPhone: true, reporterEmail: true,
  checksum: true, partition: true, recordId: true, tokenHash: true, purpose: true, usedAt: true, createdBy: true,
  yearMonth: true, syncId: true, metricKey: true,
  createdAt: true, updatedAt: true, lastLoginAt: true, expiresAt: true, lastActiveAt: true,
  deletedAt: true, dueDate: true, completedAt: true, incidentDate: true,
  nextScheduleDate: true, publishedAt: true, syncedAt: true
};

const ENUM_VALIDATIONS = {
  'Users.status': ['active', 'inactive', 'suspended'],
  'Users.roleKey': ['admin', 'complaint_officer', 'assigned_officer'],
  'Complaints.priority': ['low', 'medium', 'high', 'urgent'],
  'Complaints.status': [
    'pending_intake', 'accepted', 'investigating', 'awaiting_info',
    'in_progress', 'proposed_closure', 'completed', 'rejected', 'closed'
  ],
  'FileMetadata.status': ['active', 'deleted'],
  'Sessions.status': ['active', 'expired', 'revoked']
};

const REPORTING_SCHEMAS = {
  SummaryStats: [
    'metricKey', 'metricLabel', 'metricValue', 'updatedAt'
  ],
  DepartmentMetrics: [
    'departmentId', 'departmentName', 'totalAssigned', 'inProgressCount',
    'completedCount', 'overdueCount', 'avgResolutionDays', 'updatedAt'
  ],
  CategoryMetrics: [
    'categoryId', 'categoryName', 'typeCode', 'totalCount', 'completedCount',
    'slaDays', 'slaComplianceRate', 'updatedAt'
  ],
  MonthlyTrends: [
    'yearMonth', 'submittedCount', 'completedCount', 'rejectedOrClosedCount', 'updatedAt'
  ],
  SlaCompliance: [
    'complaintId', 'trackingNumber', 'categoryId', 'departmentId', 'slaDays',
    'dueDate', 'completedAt', 'status', 'isOverdue', 'updatedAt'
  ],
  SatisfactionSummary: [
    'totalRatings', 'avgServiceScore', 'avgSpeedScore', 'avgCommunicationScore',
    'avgResolutionScore', 'overallAverage', 'updatedAt'
  ],
  SyncHistory: [
    'syncId', 'syncMode', 'status', 'recordsProcessed', 'durationMs', 'errorMessage', 'syncedAt'
  ]
};

function setupLogger(level, message, details) {
  const entry = {
    timestamp: new Date().toISOString(),
    level: level || 'INFO',
    message: String(message || ''),
    details: details !== undefined ? details : null
  };
  Logger.log(JSON.stringify(entry));
  return entry;
}

function setupRetry_(fn, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= SETUP_CONSTANTS.MAX_RETRIES; attempt++) {
    try {
      return fn();
    } catch (err) {
      lastError = err;
      setupLogger('WARN', 'Retry attempt ' + attempt + ' failed for ' + label, String(err));
      if (attempt < SETUP_CONSTANTS.MAX_RETRIES) {
        Utilities.sleep(SETUP_CONSTANTS.RETRY_BASE_MS * attempt);
      }
    }
  }
  throw lastError;
}

function findOrCreateFolderByName_(name, parentFolder) {
  const iter = parentFolder
    ? parentFolder.getFoldersByName(name)
    : DriveApp.getFoldersByName(name);
  if (iter.hasNext()) {
    return { folder: iter.next(), created: false };
  }
  const folder = parentFolder
    ? parentFolder.createFolder(name)
    : DriveApp.createFolder(name);
  return { folder: folder, created: true };
}

function findOrCreateSpreadsheetInFolder_(name, folder, propKey) {
  const props = PropertiesService.getScriptProperties();
  const existingId = props.getProperty(propKey);
  if (existingId) {
    try {
      const ss = SpreadsheetApp.openById(existingId);
      const file = DriveApp.getFileById(existingId);
      if (!file.isTrashed()) {
        if (ss.getName() !== name) {
          ss.rename(name);
        }
        return { spreadsheet: ss, created: false };
      }
    } catch (err) {
      setupLogger('WARN', 'Existing spreadsheet ID invalid for ' + propKey, String(err));
    }
  }

  const files = folder.getFilesByName(name);
  while (files.hasNext()) {
    const file = files.next();
    if (!file.isTrashed() && file.getMimeType() === MimeType.GOOGLE_SHEETS) {
      const ss = SpreadsheetApp.openById(file.getId());
      props.setProperty(propKey, ss.getId());
      return { spreadsheet: ss, created: false };
    }
  }

  const ss = setupRetry_(function () {
    return SpreadsheetApp.create(name);
  }, 'SpreadsheetApp.create:' + name);

  const file = DriveApp.getFileById(ss.getId());
  file.moveTo(folder);
  props.setProperty(propKey, ss.getId());
  return { spreadsheet: ss, created: true };
}

function organizeProjectDriveStructure_(createdTracker) {
  const props = PropertiesService.getScriptProperties();
  let rootFolder = null;
  const savedRootId = props.getProperty(SETUP_CONSTANTS.PROPS.ROOT_FOLDER_ID);

  if (savedRootId) {
    try {
      const candidate = DriveApp.getFolderById(savedRootId);
      if (!candidate.isTrashed()) {
        rootFolder = candidate;
        if (rootFolder.getName() !== SETUP_CONSTANTS.SYSTEM_NAME) {
          rootFolder.setName(SETUP_CONSTANTS.SYSTEM_NAME);
        }
      }
    } catch (err) {
      setupLogger('WARN', 'Saved ROOT_FOLDER_ID not accessible', String(err));
    }
  }

  if (!rootFolder) {
    const rootRes = findOrCreateFolderByName_(SETUP_CONSTANTS.SYSTEM_NAME, null);
    rootFolder = rootRes.folder;
    if (rootRes.created) {
      createdTracker.folderIds.push(rootFolder.getId());
    }
  }
  props.setProperty(SETUP_CONSTANTS.PROPS.ROOT_FOLDER_ID, rootFolder.getId());

  let storageFolder = null;
  const savedStorageId = props.getProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID);
  if (savedStorageId) {
    try {
      const candidateStorage = DriveApp.getFolderById(savedStorageId);
      if (!candidateStorage.isTrashed()) {
        storageFolder = candidateStorage;
      }
    } catch (err) {
      setupLogger('WARN', 'Saved STORAGE_FOLDER_ID not accessible', String(err));
    }
  }

  if (!storageFolder) {
    const storageRes = findOrCreateFolderByName_(SETUP_CONSTANTS.STORAGE_FOLDER_NAME, rootFolder);
    storageFolder = storageRes.folder;
    if (storageRes.created) {
      createdTracker.folderIds.push(storageFolder.getId());
    }
  }
  props.setProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID, storageFolder.getId());

  try {
    const scriptFile = DriveApp.getFileById(ScriptApp.getScriptId());
    if (scriptFile.getName() !== SETUP_CONSTANTS.ADMIN_WEB_APP_NAME) {
      scriptFile.setName(SETUP_CONSTANTS.ADMIN_WEB_APP_NAME);
    }
    scriptFile.moveTo(rootFolder);
  } catch (err) {
    setupLogger('WARN', 'Unable to move/rename Admin Apps Script file in Drive', String(err));
  }

  try {
    const pubFile = findCompanionPublicScript_(props);
    if (pubFile) {
      props.setProperty(SETUP_CONSTANTS.PROPS.PUBLIC_SCRIPT_ID, pubFile.getId());
      if (pubFile.getName() !== SETUP_CONSTANTS.PUBLIC_WEB_APP_NAME) {
        pubFile.setName(SETUP_CONSTANTS.PUBLIC_WEB_APP_NAME);
      }
      pubFile.moveTo(rootFolder);
    }
  } catch (err) {
    setupLogger('WARN', 'Unable to move/rename Public Apps Script file in Drive', String(err));
  }

  return { rootFolder: rootFolder, storageFolder: storageFolder };
}

function findCompanionPublicScript_(props) {
  const savedId = props.getProperty(SETUP_CONSTANTS.PROPS.PUBLIC_SCRIPT_ID);
  if (savedId) {
    try {
      const f = DriveApp.getFileById(savedId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  const candidates = [SETUP_CONSTANTS.PUBLIC_PRE_SETUP_NAME, SETUP_CONSTANTS.PUBLIC_WEB_APP_NAME];
  for (let i = 0; i < candidates.length; i++) {
    const iter = DriveApp.getFilesByName(candidates[i]);
    while (iter.hasNext()) {
      const f = iter.next();
      if (!f.isTrashed()) return f;
    }
  }
  return null;
}

function createSystemDatabase(rootFolder, createdTracker) {
  const folder = rootFolder || organizeProjectDriveStructure_(createdTracker || { folderIds: [], fileIds: [] }).rootFolder;
  const res = findOrCreateSpreadsheetInFolder_(
    SETUP_CONSTANTS.SYSTEM_DATABASE_NAME,
    folder,
    SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID
  );
  if (res.created && createdTracker) {
    createdTracker.fileIds.push(res.spreadsheet.getId());
  }
  return res.spreadsheet;
}

function createReportingDatabase(rootFolder, createdTracker) {
  const folder = rootFolder || organizeProjectDriveStructure_(createdTracker || { folderIds: [], fileIds: [] }).rootFolder;
  const res = findOrCreateSpreadsheetInFolder_(
    SETUP_CONSTANTS.REPORTING_DATABASE_NAME,
    folder,
    SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID
  );
  if (res.created && createdTracker) {
    createdTracker.fileIds.push(res.spreadsheet.getId());
  }
  return res.spreadsheet;
}

function createDatabase(rootFolder, createdTracker) {
  const systemDb = createSystemDatabase(rootFolder, createdTracker);
  const reportingDb = createReportingDatabase(rootFolder, createdTracker);
  return { systemDb: systemDb, reportingDb: reportingDb };
}

function createSheetSchemas(spreadsheet, schemas) {
  if (!spreadsheet || !schemas) return [];
  const existingSheets = {};
  spreadsheet.getSheets().forEach(function (sheet) {
    existingSheets[sheet.getName()] = sheet;
  });

  const createdOrVerified = [];
  Object.keys(schemas).forEach(function (sheetName) {
    const headers = schemas[sheetName];
    let sheet = existingSheets[sheetName];
    if (!sheet) {
      sheet = spreadsheet.insertSheet(sheetName);
    }

    const lastCol = sheet.getLastColumn();
    const firstRowEmpty = lastCol === 0 || sheet.getRange(1, 1).getValue() === '';
    if (firstRowEmpty && headers.length > 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#1e3a8a')
        .setFontColor('#ffffff')
        .setVerticalAlignment('middle');
      sheet.setRowHeight(1, 32);
      sheet.setFrozenRows(1);
      if (!sheet.getFilter()) {
        sheet.getRange(1, 1, 1, headers.length).createFilter();
      }
    } else if (headers.length > lastCol) {
      const missingHeaders = headers.slice(lastCol);
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length).setValues([missingHeaders]);
      sheet.getRange(1, lastCol + 1, 1, missingHeaders.length)
        .setFontWeight('bold')
        .setBackground('#1e3a8a')
        .setFontColor('#ffffff')
        .setVerticalAlignment('middle');
    }

    applySheetHygiene_(sheet, sheetName, headers);
    createdOrVerified.push(sheetName);
  });

  return createdOrVerified;
}

function applySheetHygiene_(sheet, sheetName, headers) {
  try {
    // 1. Delete unused trailing columns beyond schema headers
    const maxCols = sheet.getMaxColumns();
    if (maxCols > headers.length) {
      sheet.deleteColumns(headers.length + 1, maxCols - headers.length);
    }

    // 2. Trim excessive blank rows (keep at most 20 buffer rows beyond data)
    const lastRow = Math.max(sheet.getLastRow(), 1);
    const targetMaxRows = Math.max(lastRow + 15, 25);
    const maxRows = sheet.getMaxRows();
    if (maxRows > targetMaxRows) {
      sheet.deleteRows(targetMaxRows + 1, maxRows - targetMaxRows);
    }

    // 3. Enforce Plain Text (@) formatting on IDs, FKs, codes, phones, ISO dates
    const rowCount = Math.max(sheet.getMaxRows() - 1, 1);
    headers.forEach(function (colName, idx) {
      const colNum = idx + 1;
      if (TEXT_FORMAT_COLUMNS[colName]) {
        sheet.getRange(2, colNum, rowCount, 1).setNumberFormat('@');
      }
      const ruleValues = ENUM_VALIDATIONS[sheetName + '.' + colName];
      if (ruleValues) {
        const rule = SpreadsheetApp.newDataValidation()
          .requireValueInList(ruleValues, true)
          .setAllowInvalid(false)
          .build();
        sheet.getRange(2, colNum, rowCount, 1).setDataValidation(rule);
      }
    });
  } catch (err) {
    setupLogger('WARN', 'Sheet hygiene warning for ' + sheetName, String(err));
  }
}

function organizeSheetTabs_(spreadsheet, orderedNames) {
  if (!spreadsheet || !Array.isArray(orderedNames)) return;
  let pos = 1;
  orderedNames.forEach(function (name) {
    const sheet = spreadsheet.getSheetByName(name);
    if (sheet) {
      spreadsheet.setActiveSheet(sheet);
      spreadsheet.moveActiveSheet(pos);
      pos += 1;
    }
  });
}

function createSheets(systemDb, reportingDb) {
  const sysResult = systemDb ? createSheetSchemas(systemDb, SYSTEM_SCHEMAS) : [];
  const repResult = reportingDb ? createSheetSchemas(reportingDb, REPORTING_SCHEMAS) : [];
  if (systemDb) organizeSheetTabs_(systemDb, SYSTEM_TAB_ORDER);
  if (reportingDb) organizeSheetTabs_(reportingDb, REPORTING_TAB_ORDER);
  return { systemSheets: sysResult, reportingSheets: repResult };
}

function cleanupDefaultSheets(spreadsheet) {
  if (!spreadsheet) return;
  const defaultSheet = spreadsheet.getSheetByName('Sheet1') || spreadsheet.getSheetByName('แผ่นงาน1');
  if (defaultSheet && spreadsheet.getSheets().length > 1) {
    spreadsheet.deleteSheet(defaultSheet);
  }
}

function initializeDatabaseConfig(systemDb, reportingDb) {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    [SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID]: systemDb.getId(),
    [SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID]: reportingDb.getId(),
    [SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_NAME]: SETUP_CONSTANTS.SYSTEM_DATABASE_NAME,
    [SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_NAME]: SETUP_CONSTANTS.REPORTING_DATABASE_NAME
  }, false);
}

function initializeDatabaseSync() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    [SETUP_CONSTANTS.PROPS.DATABASE_SYNC_ENABLED]: 'true',
    [SETUP_CONSTANTS.PROPS.DATABASE_SYNC_MODE]: 'incremental',
    [SETUP_CONSTANTS.PROPS.DATABASE_SYNC_STATUS]: 'idle',
    [SETUP_CONSTANTS.PROPS.DATABASE_LAST_SYNC_AT]: new Date().toISOString()
  }, false);
}

function initializeScriptProperties() {
  const props = PropertiesService.getScriptProperties();
  props.setProperties({
    [SETUP_CONSTANTS.PROPS.SYSTEM_NAME]: SETUP_CONSTANTS.SYSTEM_NAME,
    [SETUP_CONSTANTS.PROPS.SETUP_VERSION]: SETUP_CONSTANTS.SETUP_VERSION,
    [SETUP_CONSTANTS.PROPS.SETUP_TIMESTAMP]: new Date().toISOString(),
    [SETUP_CONSTANTS.PROPS.SETUP_COMPLETED]: 'true'
  }, false);

  // Initialize LINE Messaging API keys as empty only if not already set
  ['LINE_CHANNEL_ACCESS_TOKEN', 'LINE_CHANNEL_SECRET', 'LINE_DEFAULT_RECIPIENT_ID'].forEach(function (k) {
    if (props.getProperty(k) === null) {
      props.setProperty(k, '');
    }
  });
}

function initializeSystemConfig() {
  const props = PropertiesService.getScriptProperties();
  const userProps = PropertiesService.getUserProperties();

  const systemConfig = {
    systemName: SETUP_CONSTANTS.SYSTEM_NAME,
    environment: 'production',
    locale: 'th-TH',
    timeZone: 'Asia/Bangkok',
    sessionTtlHours: 24,
    maxAttachmentSizeMb: 10
  };
  props.setProperty(SETUP_CONSTANTS.PROPS.SYSTEM_CONFIG_JSON, JSON.stringify(systemConfig));
  userProps.setProperty('LOCALE', 'th-TH');
}

function initializeDefaultData() {
  // Stores RBAC & security policy metadata in Script Properties ONLY.
  // Does NOT insert any rows into any spreadsheet sheet during initialSetup().
  const props = PropertiesService.getScriptProperties();
  const rbacPolicy = {
    roles: ['admin', 'complaint_officer', 'assigned_officer'],
    defaultRole: 'complaint_officer',
    accessPolicy: 'role_based',
    plainTextPasswordComparison: true
  };
  props.setProperty(SETUP_CONSTANTS.PROPS.RBAC_POLICY_JSON, JSON.stringify(rbacPolicy));
}

function initializeCache() {
  const props = PropertiesService.getScriptProperties();
  const perfConfig = {
    cacheEnabled: true,
    cacheTtlSeconds: 300,
    batchSize: 500,
    indexingEnabled: true
  };
  props.setProperty(SETUP_CONSTANTS.PROPS.PERFORMANCE_CONFIG_JSON, JSON.stringify(perfConfig));
  try {
    const cache = CacheService.getScriptCache();
    cache.put('SYSTEM_READY', 'true', 300);
  } catch (err) {
    setupLogger('WARN', 'Cache initialization warning', String(err));
  }
}

function initializeTriggers() {
  const existing = ScriptApp.getProjectTriggers();
  const managedHandlers = {
    syncReportingDatabase: true
  };

  existing.forEach(function (trigger) {
    if (managedHandlers[trigger.getHandlerFunction()]) {
      ScriptApp.deleteTrigger(trigger);
    }
  });

  ScriptApp.newTrigger('syncReportingDatabase')
    .timeBased()
    .everyHours(SETUP_CONSTANTS.SYNC_INTERVAL_HOURS)
    .create();
}

function validateDatabaseState() {
  const props = PropertiesService.getScriptProperties();
  const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
  const repId = props.getProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID);
  if (!sysId || !repId) {
    return { valid: false, reason: 'Missing database IDs in ScriptProperties' };
  }

  try {
    const sysDb = SpreadsheetApp.openById(sysId);
    const repDb = SpreadsheetApp.openById(repId);
    const sysSheetNames = sysDb.getSheets().map(function (s) { return s.getName(); });
    const repSheetNames = repDb.getSheets().map(function (s) { return s.getName(); });

    const missingSys = Object.keys(SYSTEM_SCHEMAS).filter(function (name) {
      return sysSheetNames.indexOf(name) === -1;
    });
    const missingRep = Object.keys(REPORTING_SCHEMAS).filter(function (name) {
      return repSheetNames.indexOf(name) === -1;
    });

    return {
      valid: missingSys.length === 0 && missingRep.length === 0,
      missingSystemSheets: missingSys,
      missingReportingSheets: missingRep
    };
  } catch (err) {
    return { valid: false, reason: String(err) };
  }
}

function validateSetupState() {
  const props = PropertiesService.getScriptProperties();
  const rootId = props.getProperty(SETUP_CONSTANTS.PROPS.ROOT_FOLDER_ID);
  const storageId = props.getProperty(SETUP_CONSTANTS.PROPS.STORAGE_FOLDER_ID);
  const dbState = validateDatabaseState();
  return {
    setupCompleted: props.getProperty(SETUP_CONSTANTS.PROPS.SETUP_COMPLETED) === 'true',
    rootFolderValid: Boolean(rootId),
    storageFolderValid: Boolean(storageId),
    databaseValid: dbState.valid,
    details: dbState
  };
}

function rollbackSetupOnFailure(createdTracker) {
  if (!createdTracker) return;
  setupLogger('ERROR', 'Rolling back partial setup resources', createdTracker);

  // Move Apps Script project out of any newly created folder BEFORE trashing folders
  const props = PropertiesService.getScriptProperties();
  const backupRaw = props.getProperty(SETUP_CONSTANTS.PROPS.PRE_SETUP_BACKUP_JSON);
  const rootId = props.getProperty(SETUP_CONSTANTS.PROPS.ROOT_FOLDER_ID);
  restoreScriptOriginalLocation_(backupRaw, rootId);

  (createdTracker.fileIds || []).forEach(function (fileId) {
    try {
      DriveApp.getFileById(fileId).setTrashed(true);
    } catch (err) {
      setupLogger('WARN', 'Rollback file cleanup failed: ' + fileId, String(err));
    }
  });

  (createdTracker.folderIds || []).forEach(function (folderId) {
    try {
      DriveApp.getFolderById(folderId).setTrashed(true);
    } catch (err) {
      setupLogger('WARN', 'Rollback folder cleanup failed: ' + folderId, String(err));
    }
  });
}

function syncReportingDatabase() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, reason: 'Could not acquire sync lock' };
  }
  try {
    return syncReportingDatabaseUnlocked_();
  } finally {
    lock.releaseLock();
  }
}

function syncReportingDatabaseUnlocked_() {

  const startMs = Date.now();
  const props = PropertiesService.getScriptProperties();
  try {
    const sysId = props.getProperty(SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID);
    const repId = props.getProperty(SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID);
    if (!sysId || !repId) {
      return { ok: false, reason: 'Database IDs not configured' };
    }

    const sysDb = SpreadsheetApp.openById(sysId);
    const repDb = SpreadsheetApp.openById(repId);
    createSheetSchemas(repDb, REPORTING_SCHEMAS);

    const complaintsSheet = sysDb.getSheetByName('Complaints');
    const departmentsSheet = sysDb.getSheetByName('Departments');
    const categoriesSheet = sysDb.getSheetByName('Categories');
    const ratingsSheet = sysDb.getSheetByName('SatisfactionRatings');

    const complaints = readSheetAsObjects_(complaintsSheet);
    const departments = readSheetAsObjects_(departmentsSheet);
    const categories = readSheetAsObjects_(categoriesSheet);
    const ratings = readSheetAsObjects_(ratingsSheet);

    const nowIso = new Date().toISOString();

    // If System Database has no operational rows yet, keep Reporting Database sheets empty (headers only).
    if (complaints.length === 0 && departments.length === 0 && categories.length === 0 && ratings.length === 0) {
      Object.keys(REPORTING_SCHEMAS).forEach(function (name) {
        const s = repDb.getSheetByName(name);
        if (s && s.getLastRow() > 1) {
          s.getRange(2, 1, s.getLastRow() - 1, s.getLastColumn()).clearContent();
        }
      });
      props.setProperties({
        [SETUP_CONSTANTS.PROPS.DATABASE_SYNC_STATUS]: 'idle',
        [SETUP_CONSTANTS.PROPS.DATABASE_LAST_SYNC_AT]: nowIso
      }, false);
      return { ok: true, recordsProcessed: 0 };
    }

    // 1. SummaryStats
    const completedCount = complaints.filter(function (c) {
      return c.status === 'completed' || c.status === 'closed';
    }).length;
    const inProgressCount = complaints.filter(function (c) {
      return c.status !== 'completed' && c.status !== 'closed' && c.status !== 'rejected';
    }).length;
    const summaryRows = [
      ['total_complaints', 'เรื่องร้องเรียนทั้งหมด', complaints.length, nowIso],
      ['in_progress_complaints', 'กำลังดำเนินการ', inProgressCount, nowIso],
      ['completed_complaints', 'ดำเนินการแล้วเสร็จ', completedCount, nowIso],
      ['total_departments', 'หน่วยงานทั้งหมด', departments.length, nowIso],
      ['total_categories', 'หมวดหมู่ทั้งหมด', categories.length, nowIso],
      ['total_ratings', 'การประเมินความพึงพอใจ', ratings.length, nowIso]
    ];
    replaceSheetRows_(repDb.getSheetByName('SummaryStats'), summaryRows);

    // 2. DepartmentMetrics
    const deptRows = departments.map(function (dept) {
      const deptComplaints = complaints.filter(function (c) { return c.departmentId === dept.id; });
      const deptDone = deptComplaints.filter(function (c) { return c.status === 'completed' || c.status === 'closed'; });
      const deptActive = deptComplaints.filter(function (c) {
        return c.status !== 'completed' && c.status !== 'closed' && c.status !== 'rejected';
      });
      const deptOverdue = deptActive.filter(function (c) {
        return c.dueDate && new Date(c.dueDate).getTime() < Date.now();
      });
      return [
        dept.id, dept.name, deptComplaints.length, deptActive.length,
        deptDone.length, deptOverdue.length, 0, nowIso
      ];
    });
    replaceSheetRows_(repDb.getSheetByName('DepartmentMetrics'), deptRows);

    // 3. CategoryMetrics
    const catRows = categories.map(function (cat) {
      const catComplaints = complaints.filter(function (c) { return c.categoryId === cat.id; });
      const catDone = catComplaints.filter(function (c) { return c.status === 'completed' || c.status === 'closed'; });
      const rate = catComplaints.length > 0 ? Math.round((catDone.length / catComplaints.length) * 100) : 0;
      return [
        cat.id, cat.name, cat.typeCode, catComplaints.length,
        catDone.length, cat.slaDays || 15, rate, nowIso
      ];
    });
    replaceSheetRows_(repDb.getSheetByName('CategoryMetrics'), catRows);

    // 4. MonthlyTrends
    const monthMap = {};
    complaints.forEach(function (c) {
      const ym = String(c.createdAt || '').slice(0, 7) || nowIso.slice(0, 7);
      if (!monthMap[ym]) {
        monthMap[ym] = { submitted: 0, completed: 0, rejected: 0 };
      }
      monthMap[ym].submitted += 1;
      if (c.status === 'completed' || c.status === 'closed') monthMap[ym].completed += 1;
      if (c.status === 'rejected') monthMap[ym].rejected += 1;
    });
    const trendRows = Object.keys(monthMap).sort().map(function (ym) {
      return [ym, monthMap[ym].submitted, monthMap[ym].completed, monthMap[ym].rejected, nowIso];
    });
    replaceSheetRows_(repDb.getSheetByName('MonthlyTrends'), trendRows);

    // 5. SlaCompliance
    const slaRows = complaints.map(function (c) {
      const isOverdue = Boolean(
        c.dueDate &&
        c.status !== 'completed' &&
        c.status !== 'closed' &&
        c.status !== 'rejected' &&
        new Date(c.dueDate).getTime() < Date.now()
      );
      return [
        c.id, c.trackingNumber, c.categoryId, c.departmentId || '',
        15, c.dueDate || '', c.completedAt || '', c.status, isOverdue, nowIso
      ];
    });
    replaceSheetRows_(repDb.getSheetByName('SlaCompliance'), slaRows);

    // 6. SatisfactionSummary
    if (ratings.length > 0) {
      let s1 = 0, s2 = 0, s3 = 0, s4 = 0;
      ratings.forEach(function (r) {
        s1 += Number(r.serviceScore || 0);
        s2 += Number(r.speedScore || 0);
        s3 += Number(r.communicationScore || 0);
        s4 += Number(r.resolutionScore || 0);
      });
      const n = ratings.length;
      const a1 = Number((s1 / n).toFixed(2));
      const a2 = Number((s2 / n).toFixed(2));
      const a3 = Number((s3 / n).toFixed(2));
      const a4 = Number((s4 / n).toFixed(2));
      const overall = Number(((a1 + a2 + a3 + a4) / 4).toFixed(2));
      replaceSheetRows_(repDb.getSheetByName('SatisfactionSummary'), [[n, a1, a2, a3, a4, overall, nowIso]]);
    } else {
      replaceSheetRows_(repDb.getSheetByName('SatisfactionSummary'), []);
    }

    // 7. SyncHistory
    const syncSheet = repDb.getSheetByName('SyncHistory');
    if (syncSheet) {
      syncSheet.appendRow([
        'sync-' + Date.now(),
        props.getProperty(SETUP_CONSTANTS.PROPS.DATABASE_SYNC_MODE) || 'incremental',
        'success',
        complaints.length,
        Date.now() - startMs,
        '',
        nowIso
      ]);
    }

    props.setProperties({
      [SETUP_CONSTANTS.PROPS.DATABASE_SYNC_STATUS]: 'success',
      [SETUP_CONSTANTS.PROPS.DATABASE_LAST_SYNC_AT]: nowIso
    }, false);

    return { ok: true, recordsProcessed: complaints.length };
  } catch (err) {
    props.setProperty(SETUP_CONSTANTS.PROPS.DATABASE_SYNC_STATUS, 'error');
    setupLogger('ERROR', 'syncReportingDatabase failed', String(err));
    return { ok: false, error: String(err) };
  }
}

function readSheetAsObjects_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0];
  const rows = [];
  for (let i = 1; i < values.length; i++) {
    const obj = {};
    for (let j = 0; j < headers.length; j++) {
      const val = values[i][j];
      obj[headers[j]] = val instanceof Date ? val.toISOString() : val;
    }
    rows.push(obj);
  }
  return rows;
}

function replaceSheetRows_(sheet, rows) {
  if (!sheet) return;
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow > 1 && lastCol > 0) {
    sheet.getRange(2, 1, lastRow - 1, lastCol).clearContent();
  }
  if (rows && rows.length > 0) {
    const headers = lastCol > 0 ? sheet.getRange(1, 1, 1, lastCol).getValues()[0] : [];
    headers.forEach(function (colName, idx) {
      if (TEXT_FORMAT_COLUMNS[colName]) {
        sheet.getRange(2, idx + 1, rows.length, 1).setNumberFormat('@');
      }
    });
    sheet.getRange(2, 1, rows.length, rows[0].length).setValues(rows);
  }
}

function restoreDatabase() {
  const props = PropertiesService.getScriptProperties();
  [
    SETUP_CONSTANTS.PROPS.SYSTEM_DATABASE_ID,
    SETUP_CONSTANTS.PROPS.REPORTING_DATABASE_ID
  ].forEach(function (propKey) {
    const id = props.getProperty(propKey);
    if (id) {
      try {
        DriveApp.getFileById(id).setTrashed(true);
      } catch (err) {
        setupLogger('WARN', 'Unable to trash database ' + propKey, String(err));
      }
    }
  });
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
  // Concatenate saltHex + 4-byte big-endian block index 1 so Utilities.base64Decode returns a pure Java byte[]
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

function testComplaintEmailNotification(recipientEmail) {
  const targetEmail = String(recipientEmail || Session.getActiveUser().getEmail() || '').trim();
  let remainingQuota = 0;
  try {
    remainingQuota = MailApp.getRemainingDailyQuota();
  } catch (err) {
    const failRes = { ok: false, recipient: targetEmail, remainingQuota: 0, reason: String(err) };
    Logger.log(JSON.stringify(failRes));
    return failRes;
  }

  if (!targetEmail) {
    const res = { ok: false, recipient: '', remainingQuota: remainingQuota, reason: 'missing_recipient_email' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  if (remainingQuota <= 0) {
    const res = { ok: false, recipient: targetEmail, remainingQuota: 0, reason: 'quota_exceeded' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  const rendered = buildComplaintNotificationTemplate_('submitted', {
    trackingNumber: 'CMP-TEST-0001',
    title: 'ทดสอบระบบแจ้งเตือนอีเมลเรื่องร้องเรียน',
    departmentName: 'ศูนย์รับเรื่องร้องเรียนและร้องทุกข์',
    detail: 'ข้อความทดสอบจากฟังก์ชัน testComplaintEmailNotification'
  });

  MailApp.sendEmail({
    to: targetEmail,
    subject: rendered.subject,
    body: rendered.plainBody,
    htmlBody: rendered.htmlBody,
    name: rendered.senderName
  });

  const okRes = { ok: true, recipient: targetEmail, remainingQuota: Math.max(0, remainingQuota - 1) };
  Logger.log(JSON.stringify(okRes));
  return okRes;
}

function testComplaintLineNotification(recipientId) {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty('LINE_CHANNEL_ACCESS_TOKEN') || '').trim();
  const targetId = String(recipientId || props.getProperty('LINE_DEFAULT_RECIPIENT_ID') || '').trim();

  if (!token || !targetId) {
    const res = { ok: false, recipientId: targetId, statusCode: 0, reason: 'LINE_CHANNEL_ACCESS_TOKEN or LINE_DEFAULT_RECIPIENT_ID not configured' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  const rendered = buildComplaintNotificationTemplate_('assigned', {
    trackingNumber: 'CMP-TEST-0001',
    title: 'ทดสอบระบบแจ้งเตือน LINE Messaging API',
    departmentName: 'ศูนย์รับเรื่องร้องเรียนและร้องทุกข์',
    detail: 'ข้อความทดสอบจากฟังก์ชัน testComplaintLineNotification'
  });

  const resp = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({
      to: targetId,
      messages: [{ type: 'text', text: rendered.lineText }]
    }),
    muteHttpExceptions: true
  });

  const code = resp.getResponseCode();
  const res = { ok: code >= 200 && code < 300, recipientId: targetId, statusCode: code, reason: code >= 200 && code < 300 ? '' : resp.getContentText() };
  Logger.log(JSON.stringify(res));
  return res;
}

function testAuthEmailNotification(recipientEmail) {
  const targetEmail = String(recipientEmail || Session.getActiveUser().getEmail() || '').trim();
  let remainingQuota = 0;
  try {
    remainingQuota = MailApp.getRemainingDailyQuota();
  } catch (err) {
    const failRes = { ok: false, recipient: targetEmail, remainingQuota: 0, reason: String(err) };
    Logger.log(JSON.stringify(failRes));
    return failRes;
  }

  if (!targetEmail) {
    const res = { ok: false, recipient: '', remainingQuota: remainingQuota, reason: 'missing_recipient_email' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  if (remainingQuota <= 0) {
    const res = { ok: false, recipient: targetEmail, remainingQuota: 0, reason: 'quota_exceeded' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  const rendered = buildAuthNotificationTemplate_('diagnostic_test', {
    fullName: targetEmail,
    actionUrl: String(ScriptApp.getService().getUrl() || '')
  });

  MailApp.sendEmail({
    to: targetEmail,
    subject: rendered.subject,
    body: rendered.plainBody,
    htmlBody: rendered.htmlBody,
    name: rendered.senderName
  });

  const okRes = { ok: true, recipient: targetEmail, remainingQuota: Math.max(0, remainingQuota - 1) };
  Logger.log(JSON.stringify(okRes));
  return okRes;
}

function testAuthLineNotification(recipientId) {
  const props = PropertiesService.getScriptProperties();
  const token = String(props.getProperty('LINE_CHANNEL_ACCESS_TOKEN') || '').trim();
  const targetId = String(recipientId || props.getProperty('LINE_DEFAULT_RECIPIENT_ID') || '').trim();

  if (!token || !targetId) {
    const res = { ok: false, recipientId: targetId, statusCode: 0, reason: 'LINE_CHANNEL_ACCESS_TOKEN or LINE_DEFAULT_RECIPIENT_ID not configured' };
    Logger.log(JSON.stringify(res));
    return res;
  }

  const rendered = buildAuthNotificationTemplate_('diagnostic_test', {
    fullName: 'ผู้ดูแลระบบ (ทดสอบ Auth LINE)',
    actionUrl: String(ScriptApp.getService().getUrl() || '')
  });

  const resp = UrlFetchApp.fetch('https://api.line.me/v2/bot/message/push', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify({
      to: targetId,
      messages: [{ type: 'text', text: rendered.lineText }]
    }),
    muteHttpExceptions: true
  });

  const code = resp.getResponseCode();
  const res = { ok: code >= 200 && code < 300, recipientId: targetId, statusCode: code, reason: code >= 200 && code < 300 ? '' : resp.getContentText() };
  Logger.log(JSON.stringify(res));
  return res;
}
