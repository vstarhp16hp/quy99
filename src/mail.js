const crypto = require('node:crypto');

function generateRandomString(len = 10) {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) {
    out += chars[bytes[i] % chars.length];
  }
  return out;
}

function generateQuickEmail(mailReadMode) {
  const prefix = generateRandomString(10);
  if (mailReadMode === 'MailTM') {
    return `${prefix}@mail.tm`;
  }
  if (mailReadMode === 'FakeEmail') {
    return `${prefix}@fakeemail.local`;
  }
  return `${prefix}@chưa khả dụng`;
}

/**
 * Parses raw account parts (from accountData0..N inputs) to extract email, password, refreshToken, clientId, secret.
 * Supports formats like:
 *   Email|EmailPass|User|Pass
 *   Email|Password|RefreshToken|ClientId
 *   User|Pass|Email|EmailPass|Secret
 */
function analyzeAccountParts(parts) {
  const tokens = (Array.isArray(parts) ? parts : [])
    .flatMap(p => String(p || '').split('|'))
    .map(s => s.trim())
    .filter(Boolean);

  let email = '';
  let password = '';
  let refreshToken = '';
  let clientId = '';
  let secret = '';

  const emailIdx = tokens.findIndex(t => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(t));
  if (emailIdx !== -1) {
    email = tokens[emailIdx];
    if (tokens[emailIdx + 1]) {
      password = tokens[emailIdx + 1];
    }
  } else if (tokens.length > 0) {
    email = tokens[0];
    password = tokens[1] || '';
  }

  for (const t of tokens) {
    if (!refreshToken && (t.startsWith('M.') || t.length > 60)) {
      refreshToken = t;
    } else if (!clientId && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(t)) {
      clientId = t;
    } else if (!secret && /^[A-Z2-7]{16,64}$/i.test(t.replace(/\s+/g, ''))) {
      secret = t.replace(/\s+/g, '');
    }
  }

  return { email, password, refreshToken, clientId, secret };
}

/**
 * Fetches OTP code using the configured mail mode.
 * For OAuth2 / Graph, requires valid refreshToken & clientId; calls Microsoft token/graph or returns informative error.
 */
async function fetchMailCode({ email, refreshToken, clientId, password }, mailReadMode) {
  if (!email) {
    return { status: false, message: 'Thiếu dữ liệu email.' };
  }

  if (mailReadMode === 'Graph' || mailReadMode === 'OAuth2' || mailReadMode === 'OAuth2Server2') {
    if (!refreshToken || !clientId) {
      return {
        status: false,
        message: 'Tài khoản chưa có RefreshToken / ClientId để đọc mail qua ' + mailReadMode + '.'
      };
    }

    try {
      const tokenParams = new URLSearchParams({
        client_id: clientId,
        grant_type: 'refresh_token',
        refresh_token: refreshToken,
        scope: 'https://graph.microsoft.com/Mail.Read offline_access'
      });

      const tokenRes = await fetch('https://login.microsoftonline.com/common/oauth2/v2.0/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: tokenParams.toString()
      });

      if (!tokenRes.ok) {
        return { status: false, message: 'Không lấy được access token (' + tokenRes.status + ').' };
      }

      const tokenData = await tokenRes.json();
      if (!tokenData.access_token) {
        return { status: false, message: 'Access token không hợp lệ.' };
      }

      const msgRes = await fetch('https://graph.microsoft.com/v1.0/me/messages?$top=10&$orderby=receivedDateTime desc', {
        headers: { Authorization: 'Bearer ' + tokenData.access_token }
      });

      if (!msgRes.ok) {
        return { status: false, message: 'Không đọc được hộp thư (' + msgRes.status + ').' };
      }

      const msgData = await msgRes.json();
      const messages = msgData.value || [];
      for (const m of messages) {
        const subject = m.subject || '';
        const preview = m.bodyPreview || '';
        const combined = subject + ' ' + preview;
        const match = combined.match(/\b(\d{4,8})\b/);
        if (match) {
          return {
            status: true,
            code: match[1],
            content: subject || preview
          };
        }
      }

      return { status: false, message: 'Không có code mới.' };
    } catch (err) {
      return { status: false, message: 'Lỗi kết nối mail: ' + (err.message || 'Unknown error') };
    }
  }

  return {
    status: false,
    message: `Chưa tìm thấy code mới cho chế độ ${mailReadMode || 'mặc định'}.`
  };
}

module.exports = {
  generateQuickEmail,
  analyzeAccountParts,
  fetchMailCode
};
