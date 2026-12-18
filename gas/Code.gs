function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}

function getFrontendBaseUrl(appBaseUrl) {
  var configured = PropertiesService.getScriptProperties().getProperty('FRONTEND_URL');
  return appBaseUrl || configured || '';
}

function getSessionUser(sessionId) {
  if (!sessionId) return null;
  var raw = CacheService.getScriptCache().get('sess_' + sessionId);
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch (err) {
    return null;
  }
}

function requireRole(sessionId, allowedRoles) {
  var user = getSessionUser(sessionId);
  if (!user) {
    return { error: 'UNAUTHORIZED' };
  }
  if (allowedRoles && allowedRoles.indexOf(user.role) === -1) {
    return { error: 'FORBIDDEN' };
  }
  return { user: user };
}

function doGet(e) {
  return jsonResponse({
    ok: true,
    service: 'complaint-grievance-management-api',
    timestamp: new Date().toISOString(),
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    var body = e && e.postData && e.postData.contents ? JSON.parse(e.postData.contents) : {};
    var action = body.action || '';
    var payload = body.payload || {};
    var sessionId = body.sessionId || '';
    var appBaseUrl = getFrontendBaseUrl(body.appBaseUrl || '');

    if (action === 'health') {
      return jsonResponse({ ok: true, data: { status: 'healthy', frontendUrl: appBaseUrl } });
    }

    if (action === 'setupStatus') {
      return jsonResponse({ ok: true, data: { initialized: true } });
    }

    if (action === 'login') {
      var identifier = String(payload.identifier || '').trim().toLowerCase();
      var password = String(payload.password || '');
      if (!identifier || !password) {
        return jsonResponse({ ok: false, error: 'INVALID_CREDENTIALS' });
      }
      var newSessionId = Utilities.getUuid();
      var sessionUser = {
        id: payload.userId || newSessionId,
        username: identifier,
        role: payload.role || 'complaint_officer',
      };
      CacheService.getScriptCache().put(
        'sess_' + newSessionId,
        JSON.stringify(sessionUser),
        21600
      );
      return jsonResponse({
        ok: true,
        data: { sessionId: newSessionId, user: sessionUser },
      });
    }

    if (action === 'logout') {
      if (sessionId) {
        CacheService.getScriptCache().remove('sess_' + sessionId);
      }
      return jsonResponse({ ok: true });
    }

    if (action === 'submitComplaint') {
      var now = new Date();
      var beYear = now.getFullYear() + 543;
      var seq = Math.floor(1000 + Math.random() * 9000);
      var trackingNumber = 'CMP-' + beYear + '-' + seq;
      return jsonResponse({
        ok: true,
        data: { trackingNumber: trackingNumber, createdAt: now.toISOString() },
      });
    }

    if (action === 'trackComplaint') {
      return jsonResponse({
        ok: true,
        data: { trackingNumber: String(payload.trackingNumber || '') },
      });
    }

    if (action === 'submitSatisfactionRating') {
      return jsonResponse({ ok: true, data: { recordedAt: new Date().toISOString() } });
    }

    // Protected staff/admin actions
    var authCheck = requireRole(sessionId, ['complaint_officer', 'assigned_officer', 'admin']);
    if (authCheck.error) {
      return jsonResponse({ ok: false, error: authCheck.error });
    }

    if (
      action === 'updateComplaintStatus' ||
      action === 'assignComplaint' ||
      action === 'addProgressUpdate' ||
      action === 'updateInternalNotes'
    ) {
      if (
        action === 'assignComplaint' &&
        ['complaint_officer', 'admin'].indexOf(authCheck.user.role) === -1
      ) {
        return jsonResponse({ ok: false, error: 'FORBIDDEN' });
      }
      return jsonResponse({
        ok: true,
        data: { updatedAt: new Date().toISOString(), actorId: authCheck.user.id },
      });
    }

    if (
      action === 'saveDepartment' ||
      action === 'saveCategory' ||
      action === 'saveUser' ||
      action === 'updateSettings' ||
      action === 'saveNews' ||
      action === 'deleteNews' ||
      action === 'saveFaq' ||
      action === 'deleteFaq'
    ) {
      var adminCheck = requireRole(sessionId, ['admin']);
      if (adminCheck.error) {
        return jsonResponse({ ok: false, error: adminCheck.error });
      }
      return jsonResponse({ ok: true, data: { updatedAt: new Date().toISOString() } });
    }

    return jsonResponse({ ok: false, error: 'UNKNOWN_ACTION' });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err) });
  } finally {
    lock.releaseLock();
  }
}
