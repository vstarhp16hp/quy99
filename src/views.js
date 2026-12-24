function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;');
}

function renderLayout({ title, body, extraScripts = '' }) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <link rel="stylesheet" href="/lib/bootstrap/dist/css/bootstrap.min.css" />
    <link rel="stylesheet" href="/css/site.css?v=pAGv4ietcJNk_EwsQZ5BN9-K4MuNYS2a9wl4Jw-q9D0" />
    <link rel="stylesheet" href="/ZZZC_PRO.styles.css" />
</head>
<body>
    <main b-uzrcq8a87h role="main" class="container">
        ${body}
    </main>

    <script src="/lib/jquery/dist/jquery.min.js"></script>
    <script src="/lib/bootstrap/dist/js/bootstrap.bundle.min.js"></script>
    <script src="/js/site.js?v=hRQyftXiu1lLX2P9Ly9xa4gHJgLeR1uGN5qegUobtGo"></script>
    ${extraScripts}
</body>
</html>`;
}

function renderAlert(alert) {
  if (!alert || !alert.message) return '';
  const cls = alert.type === 'error' ? 'alert-danger-custom' : 'alert-success-custom';
  const icon = alert.type === 'error' ? 'fa-exclamation-circle' : 'fa-check-circle';
  return `
    <div class="alert-custom ${cls} mb-3">
        <i class="fas ${icon}"></i>
        <span>${esc(alert.message)}</span>
        <button type="button" class="alert-close" onclick="this.parentElement.style.display='none'">&times;</button>
    </div>`;
}

function renderLoginPage({ error = '', shake = false }) {
  const body = `
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

<div class="password-overlay">
    <div class="password-container ${shake ? 'shake' : ''}">
        <div class="password-header">
            <i class="fas fa-lock"></i> Xác thực mật khẩu
        </div>
        <div class="password-body">
            ${error ? `<div class="password-error mb-3"><i class="fas fa-exclamation-triangle"></i> ${esc(error)}</div>` : ''}
            <form method="post" action="/Login">
                <div class="mb-3">
                    <label class="form-label">Mật khẩu truy cập</label>
                    <div class="input-group">
                        <span class="input-group-text"><i class="fas fa-key"></i></span>
                        <input type="password" name="password" class="form-control" placeholder="Nhập mật khẩu web" autofocus required>
                    </div>
                </div>
                <button type="submit" class="btn btn-primary w-100">
                    <i class="fas fa-sign-in-alt"></i> Đăng nhập
                </button>
            </form>
        </div>
    </div>
</div>`;

  return renderLayout({ title: 'Đăng nhập', body });
}

function parseAccountFields(rawAccount) {
  const raw = String(rawAccount || '').trim();
  if (!raw) return { fields: [], secret: '' };
  const parts = raw.split('|').map(s => s.trim());
  const labels = ['Email', 'Mật khẩu Email', 'Tài khoản', 'Mật khẩu', '2FA / Token', 'Client ID'];
  let secret = '';
  const fields = parts.map((val, idx) => {
    const clean = val.replace(/\s+/g, '');
    if (!secret && /^[A-Z2-7]{16,64}$/i.test(clean) && idx >= 4) {
      secret = clean;
    }
    return {
      label: labels[idx] || `Thông tin ${idx + 1}`,
      value: val
    };
  });
  return { fields, secret };
}

function renderAccountCard({ currentAccount, kichdiemAccount, kichdiemPoolCount }) {
  let accountContent = `<p class="empty-message">Chưa có tài khoản nào được lấy.</p>`;
  let secret = '';

  if (currentAccount) {
    const parsed = parseAccountFields(currentAccount);
    secret = parsed.secret;

    const fieldsHtml = parsed.fields.map((f, i) => `
        <div class="mb-2">
            <label>${esc(f.label)}:</label>
            <div class="input-group mb-1">
                <input id="accountData${i}" type="text" class="form-control" value="${esc(f.value)}" readonly>
                <button class="btn btn-copy" type="button" onclick="copyText('accountData${i}')">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
            <span id="feedback-accountData${i}" class="copy-feedback">Đã copy!</span>
        </div>`).join('');

    const otpHtml = secret ? `
        <div class="mb-2">
            <label>Mã 2FA OTP (<span id="otpCountdown">--s</span>):</label>
            <div class="input-group mb-1">
                <input id="otpCurrent" type="text" class="form-control" value="Đang tải..." readonly>
                <button class="btn btn-copy" type="button" onclick="copyText('otpCurrent')">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
            <span id="feedback-otpCurrent" class="copy-feedback">Đã copy!</span>
        </div>` : '';

    const kichdiemHtml = kichdiemAccount ? `
        <div class="mt-3 p-2" style="background: var(--accent-light); border-radius: 6px; border: 1px solid var(--border-color);">
            <div class="mb-1" style="font-weight: 600; font-size: 13px;"><i class="fas fa-user-check"></i> Tài khoản Kích điểm:</div>
            <div class="input-group mb-1">
                <input id="kichdiemAccount" type="text" class="form-control" value="${esc(kichdiemAccount)}" readonly>
                <button class="btn btn-copy" type="button" onclick="copyText('kichdiemAccount')">
                    <i class="fas fa-copy"></i>
                </button>
            </div>
            <span id="feedback-kichdiemAccount" class="copy-feedback">Đã copy!</span>
        </div>` : '';

    accountContent = `
        ${fieldsHtml}
        ${otpHtml}
        <button id="getCodeBtn" type="button" class="btn btn-accent w-100 mt-2 mb-2">
            <i class="fas fa-key"></i> Lấy Code
        </button>
        <div id="codeResult" class="code-result mt-2" style="display: none;">
            <div class="code-header"><i class="fas fa-envelope-open"></i> Kết quả lấy Code</div>
            <div id="codeLoading" class="code-loading" style="display: none;">
                <div class="spinner"></div>
                <span>Đang lấy code từ mail...</span>
            </div>
            <div id="codeData" class="code-data" style="display: none;"></div>
            <div id="codeError" class="code-error" style="display: none;"></div>
        </div>
        ${kichdiemHtml}`;
  }

  const kichdiemDisabled = !currentAccount && kichdiemPoolCount === 0;
  const kichdiemButton = kichdiemDisabled
    ? `<button class="btn btn-accent w-100" disabled>
           <i class="fas fa-user-check"></i> Yêu cầu kích điểm
       </button>`
    : `<a href="/Home/GetKichDiem" class="btn btn-accent w-100">
           <i class="fas fa-user-check"></i> Yêu cầu kích điểm
       </a>`;

  return {
    secret,
    html: `
            <div class="card mb-3">
                <div class="card-header"><i class="fas fa-user"></i> Tài Khoản</div>
                <div class="card-body">
                    ${accountContent}

                    <!-- Nút lấy & kích tài khoản -->
                    <div class="d-flex flex-column align-items-center mt-3">
                        <a href="/Home/GetAccount" class="btn btn-primary w-100 mb-2">
                            <i class="fas fa-download"></i> Lấy Tài khoản
                        </a>
                        ${kichdiemButton}
                    </div>
                </div>
            </div>`
  };
}

function renderVideoCard(settings) {
  const regularButtons = settings.showRegularVideo ? `
                            <a href="/Home/GetRandomVideo?type=regular"
                               target="_blank" class="btn btn-video-action mb-2">
                                <i class="fas fa-play-circle"></i> Video Thường 60p
                            </a>
                            <a href="https://www.icloud.com/shortcuts/d13533ebdbf64f4cb02dd587e65eb30b"
                               target="_blank"
                               class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Thường 5p
                            </a>
                            <a href="https://www.icloud.com/shortcuts/8e77d69aafde4b41bbb982e21a08265c"
                               target="_blank"
                               class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Thường 180p
                            </a>` : '';

  const liteButtons = settings.showLiteVideo ? `
                            <a href="/Home/GetRandomVideo10?type=lite"
                               target="_blank" class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Lite 10p
                            </a>
                            <a href="/Home/GetRandomVideo?type=lite"
                               target="_blank" class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Lite 60p
                            </a>
                            <a href="https://www.icloud.com/shortcuts/3a486043bde84738abed7032e9d608c3"
                               target="_blank"
                               class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Lite 5p
                            </a>
                            <a href="https://www.icloud.com/shortcuts/87bb09da441a49a5b637534658b04578"
                               target="_blank"
                               class="btn btn-video-action">
                                <i class="fas fa-play-circle"></i> Video Lite 180p
                            </a>` : '';

  return `
            <div class="card mb-3">
                <div class="card-header"><i class="fas fa-film"></i> Xem Video</div>
                <div class="card-body">
                    <div class="video-buttons">
                        <a href="/Home/GetVideoFromFile"
                           target="_blank" class="btn btn-video-action mb-2">
                            <i class="fas fa-folder-open"></i> Video Custom (Kho)
                        </a>
                        ${regularButtons}
                        ${liteButtons}
                    </div>
                </div>
            </div>`;
}

function renderRandomEmailCard(randomEmail) {
  return `
            <div class="card mb-3">
                <div class="card-header"><i class="fas fa-envelope"></i> Email Rút tiền nhanh</div>
                <div class="card-body">
                    <div class="input-group mb-1">
                        <input id="randomEmail" type="text" class="form-control" value="${esc(randomEmail)}" readonly>
                        <button class="btn btn-copy" type="button" onclick="copyText('randomEmail')">
                            <i class="fas fa-copy"></i>
                        </button>
                    </div>
                    <span id="feedback-randomEmail" class="copy-feedback">Đã copy!</span>
                </div>
            </div>`;
}

function renderICloudCard(settings) {
  const hasICloud = Boolean(settings.icloudAccount || settings.icloudPassword);
  const inner = hasICloud ? `
                    <div class="mb-2">
                        <label>Tài khoản iCloud:</label>
                        <div class="input-group mb-1">
                            <input id="icloudAccount" type="text" class="form-control" value="${esc(settings.icloudAccount)}" readonly>
                            <button class="btn btn-copy" type="button" onclick="copyText('icloudAccount')">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                        <span id="feedback-icloudAccount" class="copy-feedback">Đã copy!</span>
                    </div>
                    <div>
                        <label>Mật khẩu iCloud:</label>
                        <div class="input-group mb-1">
                            <input id="icloudPassword" type="text" class="form-control" value="${esc(settings.icloudPassword)}" readonly>
                            <button class="btn btn-copy" type="button" onclick="copyText('icloudPassword')">
                                <i class="fas fa-copy"></i>
                            </button>
                        </div>
                        <span id="feedback-icloudPassword" class="copy-feedback">Đã copy!</span>
                    </div>` : `
                        <p class="empty-message">
                            Chưa có thông tin iCloud. <a href="/Settings">Cài đặt ngay</a>
                        </p>`;

  return `
            <div class="card mb-3">
                <div class="card-header"><i class="fas fa-cloud"></i> Thông tin iCloud</div>
                <div class="card-body">
                    ${inner}
                </div>
            </div>`;
}

function parseLinkGroupItem(raw, idx) {
  const text = String(raw || '').trim();
  const pipeIdx = text.indexOf('|');
  if (pipeIdx > 0) {
    return {
      label: text.slice(0, pipeIdx).trim(),
      url: text.slice(pipeIdx + 1).trim()
    };
  }
  return {
    label: `Link ${idx + 1}`,
    url: text
  };
}

function renderLinkGroupCard(linkGroups) {
  const inner = linkGroups.length > 0 ? `
                    <div class="video-buttons">
                        ${linkGroups.map((item, idx) => {
                          const parsed = parseLinkGroupItem(item, idx);
                          return `<a href="${esc(parsed.url)}" target="_blank" class="btn btn-video-action">
                                      <i class="fas fa-users"></i> ${esc(parsed.label)}
                                  </a>`;
                        }).join('')}
                    </div>` : `
                        <p class="empty-message">
                            Chưa có link nhóm. <a href="/LinkGroup/AddLinkGroup">Thêm ngay</a>
                        </p>`;

  return `
            <div class="card mb-3">
                <div class="card-header"><i class="fas fa-users"></i> Link Nhóm</div>
                <div class="card-body">
                    ${inner}
                </div>
            </div>`;
}

function renderHomePage({ settings, currentAccount, kichdiemAccount, kichdiemPoolCount, randomEmail, linkGroups, alert }) {
  const warningHtml = !settings.enablePasswordProtection ? `
        <div style="background: #fff3cd; border: 3px solid #ffc107; border-radius: 8px; padding: 20px; margin-bottom: 30px;">
            <div style="font-size: 18px; font-weight: bold; color: #856404; margin-bottom: 15px;">
                <i class="fas fa-shield-alt" style="font-size: 24px; margin-right: 10px;"></i>
                ⚠️ CẢNH BÁO BẢO MẬT
            </div>
            <div style="font-size: 16px; color: #333; line-height: 1.8; margin-bottom: 15px;">
                <p style="margin: 0 0 10px 0;">
                    <strong>Mật khẩu web chưa được bật!</strong>
                </p>
                <p style="margin: 0 0 10px 0;">
                    Vui lòng cài đặt mật khẩu web ngay trong Settings trước khi sử dụng bất kỳ chức năng nào khác.
                </p>
            </div>
            <a href="/Settings"
               style="display: inline-block; background: #ffc107; color: #333; padding: 12px 24px; border-radius: 5px; text-decoration: none; font-weight: bold; font-size: 16px; border: 2px solid #ff9800;">
                <i class="fas fa-cog" style="margin-right: 8px;"></i> Vào Settings để cài đặt bảo mật
            </a>
        </div>` : '';

  const accountRes = renderAccountCard({ currentAccount, kichdiemAccount, kichdiemPoolCount });

  const sections = [];
  if (settings.showAccountInfo) {
    sections.push({ key: 'AccountInfo', order: settings.sectionOrder.AccountInfo ?? 1, html: accountRes.html });
  }
  if (settings.showVideoList) {
    sections.push({ key: 'VideoList', order: settings.sectionOrder.VideoList ?? 2, html: renderVideoCard(settings) });
  }
  if (settings.showRandomEmail) {
    sections.push({ key: 'RandomEmail', order: settings.sectionOrder.RandomEmail ?? 3, html: renderRandomEmailCard(randomEmail) });
  }
  if (settings.showICloudInfo) {
    sections.push({ key: 'ICloudInfo', order: settings.sectionOrder.ICloudInfo ?? 4, html: renderICloudCard(settings) });
  }
  if (settings.showLinkGroup) {
    sections.push({ key: 'LinkGroup', order: settings.sectionOrder.LinkGroup ?? 5, html: renderLinkGroupCard(linkGroups) });
  }
  sections.sort((a, b) => a.order - b.order);

  const body = `
<meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

<div id="mainContent" class="container mt-4">
    ${renderAlert(alert)}
    ${warningHtml}

    <!-- Nút điều khiển -->
    <div class="mb-3">
        <button class="btn btn-settings w-100" onclick="window.open('/thayqr.jpg', '_blank');">
            <i class="fas fa-plus-circle"></i> Cài thêm web mới - Quét mã Zalo
        </button>
    </div>

    <div class="mb-3">
        <a href="/Settings" class="btn btn-settings w-100">
            <i class="fas fa-cog"></i> Cài đặt Hệ thống
        </a>
    </div>

    <div class="mb-3">
        <form method="post" action="/Login/Logout">
            <button type="submit" class="btn btn-danger w-100">
                <i class="fas fa-sign-out-alt"></i> Đăng xuất
            </button>
        </form>
    </div>

    ${sections.map(s => s.html).join('\n')}

    <div class="text-muted small mt-4 mb-3 px-3 py-3"
         style="line-height:1.6; border:1px solid rgba(0,0,0,.1); border-radius:.5rem; background:rgba(0,0,0,.02);">
        <div class="text-center mb-2" style="font-weight:600; font-size:.95rem;">
            <i class="fas fa-shield-alt"></i> Miễn trừ trách nhiệm
        </div>
        <p class="mb-2">
            Dịch vụ chỉ cung cấp nền tảng lưu trữ và quản lý tài khoản theo yêu cầu của khách hàng.
            Chúng tôi không sử dụng tài khoản của khách hàng ngoài các chức năng mà hệ thống cung cấp.
        </p>
        <p class="mb-3">
            Khách hàng có trách nhiệm tự bảo mật tài khoản, mật khẩu, email, số điện thoại, mã OTP
            và các thông tin liên quan.
        </p>

        <div class="mb-1" style="font-weight:600;">Tiếp nhận khiếu nại</div>
        <p class="mb-1">Chúng tôi không tiếp nhận, không điều tra và không giải quyết các khiếu nại như:</p>
        <ul class="mb-2" style="padding-left:1.25rem;">
            <li>"Website lấy tài khoản của tôi."</li>
            <li>"Hệ thống làm lộ tài khoản."</li>
            <li>Hoặc bất kỳ cáo buộc nào không có bằng chứng xác thực.</li>
        </ul>
        <p class="mb-3">Mọi khiếu nại chỉ dựa trên suy đoán hoặc cảm tính sẽ không được phản hồi.</p>

        <div class="mb-1" style="font-weight:600;">Các nguyên nhân có thể dẫn đến mất tài khoản hoặc mất phần thưởng</div>
        <p class="mb-1">
            Việc mất tài khoản hoặc mất phần thưởng có thể xuất phát từ nhiều nguyên nhân ngoài phạm vi
            kiểm soát của hệ thống, bao gồm nhưng không giới hạn:
        </p>
        <ul class="mb-2" style="padding-left:1.25rem;">
            <li>Sử dụng phần mềm, công cụ hoặc tiện ích hỗ trợ TikTok Lite của bên thứ ba.</li>
            <li>Đăng nhập hoặc cung cấp tài khoản cho website, ứng dụng hoặc dịch vụ đổi thưởng, rút thưởng của bên thứ ba.</li>
            <li>Thiết bị của khách hàng bị nhiễm virus, mã độc, phần mềm gián điệp hoặc bị truy cập trái phép.</li>
            <li>Nhân viên, cộng tác viên hoặc người được khách hàng cấp quyền truy cập tự ý sử dụng hoặc chiếm đoạt tài khoản, điểm thưởng hoặc tiền thưởng.</li>
            <li>Khách hàng làm lộ thông tin đăng nhập hoặc sử dụng cùng một tài khoản trên nhiều hệ thống khác nhau.</li>
        </ul>
        <p class="mb-2">Dịch vụ không chịu trách nhiệm đối với bất kỳ thiệt hại nào phát sinh từ các nguyên nhân nêu trên.</p>

        <p class="mb-0" style="font-weight:600;">
            Việc sử dụng dịch vụ đồng nghĩa với việc khách hàng đã đọc, hiểu và đồng ý với toàn bộ nội dung
            miễn trừ trách nhiệm này. Nếu không đồng ý, vui lòng không sử dụng dịch vụ.
        </p>
    </div>
</div> <!-- /#mainContent -->`;

  const extraScripts = `
    <!--──────── Disable features nếu chưa bật password protection ────────-->
    <script>
        var enablePasswordProtection = ${settings.enablePasswordProtection ? 'true' : 'false'};

        if (!enablePasswordProtection) {
            document.addEventListener("DOMContentLoaded", function() {
                var buttons = document.querySelectorAll(".btn-video-action, .btn-primary, .btn-accent, .btn-settings");
                buttons.forEach(btn => {
                    if (!btn.href || (!btn.href.includes("Settings") && !btn.href.includes("Logout"))) {
                        btn.disabled = true;
                        btn.style.opacity = "0.5";
                        btn.style.cursor = "not-allowed";
                        btn.onclick = function(e) {
                            e.preventDefault();
                            alert("⚠️ Vui lòng cài đặt mật khẩu web trong Settings trước khi sử dụng chức năng này!");
                            return false;
                        };
                    }
                });

                var forms = document.querySelectorAll("form");
                forms.forEach(form => {
                    if (!form.action.includes("Settings") && !form.action.includes("Logout")) {
                        form.onsubmit = function(e) {
                            e.preventDefault();
                            alert("⚠️ Vui lòng cài đặt mật khẩu web trong Settings trước khi sử dụng chức năng này!");
                            return false;
                        };
                    }
                });

                var getCodeBtn = document.getElementById("getCodeBtn");
                if (getCodeBtn) {
                    getCodeBtn.disabled = true;
                    getCodeBtn.style.opacity = "0.5";
                    getCodeBtn.style.cursor = "not-allowed";
                    getCodeBtn.onclick = function(e) {
                        e.preventDefault();
                        alert("⚠️ Vui lòng cài đặt mật khẩu web trong Settings trước khi sử dụng chức năng này!");
                        return false;
                    };
                }
            });
        }
    </script>

    <!--──────── copyText & GetCode ────────-->
    <script>
        function copyText(id){
            var inp=document.getElementById(id);
            inp.select(); inp.setSelectionRange(0,99999);
            document.execCommand("copy");
            var fb=document.getElementById("feedback-"+id);
            if (fb) { fb.style.display="block"; setTimeout(()=>fb.style.display="none",2000); }
        }

        document.addEventListener("DOMContentLoaded", function () {
            setTimeout(function() {
                document.querySelectorAll('.alert-custom').forEach(function(a) { a.style.display = 'none'; });
            }, 3000);

            var secret = '${esc(accountRes.secret)}';
            if (secret) {
                var otpInput = document.getElementById('otpCurrent');
                var countdown = document.getElementById('otpCountdown');
                var remain = 0;
                var period = 30;

                function refreshOtp() {
                    fetch('/Home/GetOtp?secret=' + encodeURIComponent(secret))
                        .then(r => r.json())
                        .then(d => {
                            if (d.status) {
                                otpInput.value = d.otp || '';
                                remain = d.remaining || period;
                                countdown.textContent = remain + 's';
                            }
                        })
                        .catch(() => {});
                }

                refreshOtp();
                setInterval(function () {
                    if (remain <= 1) { refreshOtp(); } else { remain--; countdown.textContent = remain + 's'; }
                }, 1000);
            }

            var btn = document.getElementById('getCodeBtn');
            if (!btn) return;

            btn.addEventListener('click', function () {
                if (!enablePasswordProtection) return;
                document.getElementById('codeResult').style.display = 'block';
                document.getElementById('codeLoading').style.display = 'flex';
                document.getElementById('codeData').style.display = 'none';
                document.getElementById('codeError').style.display = 'none';

                var arr = [], i = 0, el = document.getElementById('accountData' + i);
                while (el) { arr.push(el.value); el = document.getElementById('accountData' + (++i)); }

                var mailReadMode = '${esc(settings.mailReadMode)}';

                fetch('/Home/AnalyzeAccountData', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(arr)
                })
                    .then(r => r.json())
                    .then(d => {
                        if (!d.email) throw new Error('Thiếu dữ liệu email.');

                        if (mailReadMode.toLowerCase() === 'mailtm') {
                            var proxyUrl = 'https://flat-sound-90ad.old-forest-395c.workers.dev/';
                            return fetch(proxyUrl + 'token', {
                                method: 'POST',
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({ address: d.email, password: d.password })
                            })
                                .then(r => { if (!r.ok) throw new Error('Không đăng nhập được Mail TM: ' + r.status); return r.json(); })
                                .then(tokenData => {
                                    var token = tokenData.token;
                                    if (!token) throw new Error('Không lấy được token Mail TM.');
                                    return fetch(proxyUrl + 'messages?page=1', {
                                        headers: { 'Authorization': 'Bearer ' + token }
                                    });
                                })
                                .then(r => { if (!r.ok) throw new Error('Không lấy được danh sách mail: ' + r.status); return r.json(); })
                                .then(mailData => {
                                    var members = mailData['hydra:member'] || [];
                                    var otpCode = null;
                                    for (var m of members) {
                                        var subject = m.subject || '';
                                        var match = subject.match(/\\d{4,8}/);
                                        if (match) { otpCode = match[0]; break; }
                                    }
                                    if (otpCode) return { status: true, code: otpCode };
                                    return { status: false, message: 'Không tìm thấy mail chứa mã code OTP!' };
                                });
                        }

                        return fetch('/Home/GetCode', {
                            method: 'POST', headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: d.email, refreshToken: d.refreshToken, clientId: d.clientId, password: d.password })
                        }).then(r => r.json());
                    })
                    .then(d => {
                        document.getElementById('codeLoading').style.display = 'none';
                        var dataDiv = document.getElementById('codeData');
                        dataDiv.style.display = 'block';

                        if (d.status === true) {
                            dataDiv.innerHTML = \`
                                <div class="success-message">Lấy code thành công!</div>
                                <div class="mb-2">
                                    <label>Code:</label>
                                    <div class="input-group mb-1">
                                        <input id="resultCode" class="form-control" value="\${d.code || ''}" readonly>
                                        <button class="btn btn-copy" onclick="copyText('resultCode')"><i class="fas fa-copy"></i></button>
                                    </div><span id="feedback-resultCode" class="copy-feedback">Đã copy!</span>
                                </div>
                                <div class="mb-2">
                                    <label>Content:</label>
                                    <div class="input-group mb-1">
                                        <input id="resultContent" class="form-control" value="\${d.content || ''}" readonly>
                                        <button class="btn btn-copy" onclick="copyText('resultContent')"><i class="fas fa-copy"></i></button>
                                    </div><span id="feedback-resultContent" class="copy-feedback">Đã copy!</span>
                                </div>\`;
                        } else {
                            document.getElementById('codeError').style.display = 'block';
                            document.getElementById('codeError').textContent = d.message || 'Không có code mới.';
                        }
                    })
                    .catch(err => {
                        document.getElementById('codeLoading').style.display = 'none';
                        document.getElementById('codeError').style.display = 'block';
                        document.getElementById('codeError').textContent = err.message || 'Đã xảy ra lỗi.';
                    });
            });
        });
    </script>`;

  return renderLayout({ title: 'Trang chủ', body, extraScripts });
}

function renderSettingsPage({ settings, alert }) {
  const sortableDefs = [
    { key: 'VideoList', icon: 'fa-film', label: 'Danh sách Video', order: settings.sectionOrder.VideoList ?? 2 },
    { key: 'AccountInfo', icon: 'fa-user', label: 'Thông tin Tài khoản', order: settings.sectionOrder.AccountInfo ?? 1 },
    { key: 'RandomEmail', icon: 'fa-envelope', label: 'Email Ngẫu nhiên', order: settings.sectionOrder.RandomEmail ?? 3 },
    { key: 'ICloudInfo', icon: 'fa-cloud', label: 'Thông tin iCloud', order: settings.sectionOrder.ICloudInfo ?? 4 },
    { key: 'LinkGroup', icon: 'fa-users', label: 'Link Nhóm', order: settings.sectionOrder.LinkGroup ?? 5 }
  ].sort((a, b) => a.order - b.order);

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta name="viewport" content="width=device-width, initial-scale=1">

<div class="container mt-4">
    ${renderAlert(alert)}

    <!-- Nút điều khiển -->
    <div class="mb-3">
        <button class="btn btn-settings w-100" onclick="window.open('/thayqr.jpg', '_blank');">
            <i class="fas fa-plus-circle"></i> Cài thêm web mới - Quét mã Zalo
        </button>
    </div>

    <!-- Các nút thao tác chính -->
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-tools"></i> Thao tác nhanh
        </div>
        <div class="card-body">
            <div class="settings-actions">
                <a href="/Video/AddVideo" class="settings-action-btn">
                    <i class="fas fa-piggy-bank"></i>
                    <span>Thêm link Điểm danh heo</span>
                </a>
                <a href="/Link/AddLink" class="settings-action-btn">
                    <i class="fas fa-link"></i>
                    <span>Thêm Link</span>
                </a>
                <a href="/Account/AddAccount" class="settings-action-btn">
                    <i class="fas fa-user-plus"></i>
                    <span>Thêm Tài khoản</span>
                </a>
                <a href="/LinkGroup/AddLinkGroup" class="settings-action-btn">
                    <i class="fas fa-users"></i>
                    <span>Link Nhóm</span>
                </a>
                <a href="/Kichdiem" class="settings-action-btn">
                    <i class="fas fa-user-check"></i>
                    <span>Kích Điểm</span>
                </a>
            </div>
        </div>
    </div>

    <!-- Cài đặt đọc Mail -->
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-envelope-open-text"></i> Cài đặt Đọc Mail
        </div>
        <div class="card-body">
            <form method="post" action="/Settings/SaveMailSettings">
                <div class="mb-3">
                    <label class="form-label"><i class="fas fa-cog"></i> Phương thức đọc mail</label>
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="MailReadMode" id="modeOAuth2" value="OAuth2" ${settings.mailReadMode === 'OAuth2' ? 'checked' : ''}>
                        <label class="form-check-label" for="modeOAuth2">OAuth2</label>
                    </div>
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="MailReadMode" id="modeOAuth2Server2" value="OAuth2Server2" ${settings.mailReadMode === 'OAuth2Server2' ? 'checked' : ''}>
                        <label class="form-check-label" for="modeOAuth2Server2">Đọc mail qua Oauth2 Server 2</label>
                    </div>
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="MailReadMode" id="modeGraph" value="Graph" ${settings.mailReadMode === 'Graph' ? 'checked' : ''}>
                        <label class="form-check-label" for="modeGraph">Graph API</label>
                    </div>
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="MailReadMode" id="modeMailTM" value="MailTM" ${settings.mailReadMode === 'MailTM' ? 'checked' : ''}>
                        <label class="form-check-label" for="modeMailTM">Đọc mail qua Mail TM</label>
                    </div>
                    <div class="form-check">
                        <input class="form-check-input" type="radio" name="MailReadMode" id="modeFakeEmail" value="FakeEmail" ${settings.mailReadMode === 'FakeEmail' ? 'checked' : ''}>
                        <label class="form-check-label" for="modeFakeEmail">Đọc mail qua FakeEmail</label>
                    </div>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu cài đặt Mail
                </button>
            </form>
        </div>
    </div>

    <!-- Cài đặt bảo vệ bằng mật khẩu -->
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-lock"></i> Bảo vệ bằng mật khẩu
        </div>
        <div class="card-body">
            <form method="post" action="/Settings/SavePassSettings">
                <div class="setting-item">
                    <div class="setting-label">
                        <i class="fas fa-shield-alt"></i> Bật bảo vệ bằng mật khẩu
                    </div>
                    <div class="setting-control">
                        <label class="switch">
                            <input type="checkbox" name="EnablePasswordProtection" value="true" ${settings.enablePasswordProtection ? 'checked' : ''}>
                            <span class="slider round"></span>
                        </label>
                    </div>
                </div>

                <div class="mb-3 mt-3">
                    <label class="form-label">Mật khẩu</label>
                    <div class="input-group">
                        <span class="input-group-text"><i class="fas fa-key"></i></span>
                        <input type="password" id="passwordInput" name="Password" class="form-control" placeholder="Nhập mật khẩu mới (để trống để giữ nguyên)" value="">
                        <button type="button" class="btn btn-outline-secondary" id="togglePassword">
                            <i class="fas fa-eye"></i>
                        </button>
                    </div>
                    <div class="form-text text-muted mt-1">
                        <i class="fas fa-info-circle"></i> Mật khẩu hiện tại: ${esc(settings.password)}
                    </div>
                </div>

                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu cài đặt bảo vệ
                </button>
            </form>
        </div>
    </div>

    <!-- Cài đặt iCloud -->
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-cloud"></i> Cài đặt iCloud
        </div>
        <div class="card-body">
            <form method="post" action="/Settings/SaveICloud">
                <div class="mb-3">
                    <label class="form-label">Tài khoản iCloud</label>
                    <div class="input-group">
                        <span class="input-group-text"><i class="fas fa-user"></i></span>
                        <input type="text" name="account" class="form-control" placeholder="Nhập tài khoản iCloud" value="${esc(settings.icloudAccount)}" required>
                    </div>
                </div>
                <div class="mb-3">
                    <label class="form-label">Mật khẩu iCloud</label>
                    <div class="input-group">
                        <span class="input-group-text"><i class="fas fa-lock"></i></span>
                        <input type="password" name="password" class="form-control" placeholder="Nhập mật khẩu iCloud" value="${esc(settings.icloudPassword)}" required>
                    </div>
                    <div class="form-check mt-2">
                        <input class="form-check-input" type="checkbox" id="showPassword">
                        <label class="form-check-label" for="showPassword">
                            Hiển thị mật khẩu
                        </label>
                    </div>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu thông tin iCloud
                </button>
            </form>
        </div>
    </div>

    <!-- Cài đặt hiển thị -->
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-eye"></i> Cài đặt Hiển thị
        </div>
        <div class="card-body">
            <p class="text-muted mb-3">Bật/tắt các thành phần hiển thị trên trang chủ</p>

            <form method="post" action="/Settings/SaveDisplaySettings">
                <div class="settings-group">
                    <div class="settings-header">Nội dung</div>

                    <div class="setting-item">
                        <div class="setting-label">
                            <i class="fas fa-film"></i> Danh sách Video
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowVideoList" value="true" ${settings.showVideoList ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item sub-setting">
                        <div class="setting-label">
                            <i class="fas fa-play-circle"></i> Video Thường 60p
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowRegularVideo" value="true" ${settings.showRegularVideo ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item sub-setting">
                        <div class="setting-label">
                            <i class="fas fa-play-circle"></i> Video Lite 60p
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowLiteVideo" value="true" ${settings.showLiteVideo ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item">
                        <div class="setting-label">
                            <i class="fas fa-user"></i> Thông tin Tài khoản
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowAccountInfo" value="true" ${settings.showAccountInfo ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item">
                        <div class="setting-label">
                            <i class="fas fa-envelope"></i> Email Ngẫu nhiên
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowRandomEmail" value="true" ${settings.showRandomEmail ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item">
                        <div class="setting-label">
                            <i class="fas fa-cloud"></i> Thông tin iCloud
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowICloudInfo" value="true" ${settings.showICloudInfo ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>

                    <div class="setting-item">
                        <div class="setting-label">
                            <i class="fas fa-users"></i> Link Nhóm
                        </div>
                        <div class="setting-control">
                            <label class="switch">
                                <input type="checkbox" name="ShowLinkGroup" value="true" ${settings.showLinkGroup ? 'checked' : ''}>
                                <span class="slider round"></span>
                            </label>
                        </div>
                    </div>
                </div>

                <!-- Cài đặt thứ tự hiển thị -->
                <div class="settings-group mt-3">
                    <div class="settings-header">Thứ tự hiển thị</div>

                    <div id="sortable-sections" class="sortable-list">
                        ${sortableDefs.map(s => `
                        <div class="sortable-item" data-section="${s.key}">
                            <input type="hidden" name="${s.key}Order" value="${s.order}">
                            <div class="sortable-handle"><i class="fas fa-grip-lines"></i></div>
                            <div class="sortable-content">
                                <i class="fas ${s.icon}"></i> ${s.label}
                            </div>
                        </div>`).join('')}
                    </div>

                    <div class="mt-2 text-muted small">
                        <i class="fas fa-info-circle"></i> Kéo và thả để sắp xếp thứ tự hiển thị trên trang chủ
                    </div>
                </div>

                <div class="mt-3">
                    <button type="submit" class="btn btn-accent w-100">
                        <i class="fas fa-save"></i> Lưu Cài đặt Hiển thị
                    </button>
                </div>
            </form>
        </div>
    </div>

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại Trang chủ
        </a>
    </div>
</div>`;

  const extraScripts = `
    <script src="https://code.jquery.com/ui/1.12.1/jquery-ui.min.js"></script>
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            document.getElementById("showPassword").addEventListener("change", function() {
                var passwordInput = document.querySelector("input[name='password']");
                passwordInput.type = this.checked ? "text" : "password";
            });

            document.getElementById("togglePassword").addEventListener("click", function() {
                var passwordInput = document.getElementById("passwordInput");
                if (passwordInput.type === "password") {
                    passwordInput.type = "text";
                    this.innerHTML = '<i class="fas fa-eye-slash"></i>';
                } else {
                    passwordInput.type = "password";
                    this.innerHTML = '<i class="fas fa-eye"></i>';
                }
            });

            setTimeout(function() {
                document.querySelectorAll('.alert-custom').forEach(function(alert) {
                    alert.style.display = 'none';
                });
            }, 3000);

            $("#sortable-sections").sortable({
                handle: ".sortable-handle",
                update: function() {
                    $("#sortable-sections .sortable-item").each(function(index) {
                        var section = $(this).data("section");
                        $(this).find("input[name='" + section + "Order']").val(index + 1);
                    });
                }
            });
        });
    </script>`;

  return renderLayout({ title: 'Cài đặt Hệ thống', body, extraScripts });
}

function renderAddVideoPage({ videos, alert }) {
  const items = (videos || []).map(v =>
    typeof v === 'string' ? { url: v, note: '' } : { url: v?.url || '', note: v?.note || '' }
  );

  const listHtml = items.length === 0
    ? `<p class="empty-message">Chưa có link Điểm danh heo nào.</p>`
    : `
      <div class="action-buttons mb-3">
          <a href="/Video/DeleteAllVideos" class="btn btn-action btn-danger-custom" onclick="return confirm('Bạn có chắc muốn xoá tất cả link Điểm danh heo?')">
              <i class="fas fa-trash"></i> Xoá tất cả
          </a>
      </div>
      <div class="heo-list-header">
          <div class="heo-col-link">Link</div>
          <div class="heo-col-note">Ghi chú</div>
          <div class="heo-col-actions"></div>
      </div>
      <div id="videoList" class="video-list">
          ${items.map((item, idx) => `
          <div class="heo-item">
              <form method="post" action="/Video/UpdateVideo" class="heo-edit-form">
                  <input type="hidden" name="index" value="${idx}">
                  <input type="text" name="url" class="form-control heo-input-link" value="${esc(item.url)}" placeholder="Link..." required>
                  <input type="text" name="note" class="form-control heo-input-note" value="${esc(item.note)}" placeholder="Ghi chú...">
                  <button type="submit" class="btn btn-sm btn-accent" title="Lưu thay đổi">
                      <i class="fas fa-save"></i>
                  </button>
              </form>
              <a href="${esc(item.url)}" target="_blank" class="btn btn-sm btn-open-link" title="Mở link">
                  <i class="fas fa-external-link-alt"></i>
              </a>
              <a href="/Video/DeleteVideo?index=${idx}" class="btn btn-sm btn-danger-custom" title="Xoá">
                  <i class="fas fa-trash"></i>
              </a>
          </div>`).join('')}
      </div>`;

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta name="viewport" content="width=device-width, initial-scale=1">

<style>
    .heo-list-header {
        display: flex;
        gap: 6px;
        padding: 0 12px 6px 12px;
        font-size: 13px;
        font-weight: 600;
        color: var(--text-muted);
    }
    .heo-col-link { flex: 1.4; min-width: 0; }
    .heo-col-note { flex: 1; min-width: 0; }
    .heo-col-actions { width: 96px; flex: 0 0 auto; }
    .heo-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        background-color: var(--secondary-color);
        border-radius: 6px;
        border: 1px solid var(--border-color);
    }
    .heo-edit-form {
        display: flex;
        flex: 1;
        gap: 6px;
        align-items: center;
        margin: 0;
        min-width: 0;
    }
    .heo-input-link {
        flex: 1.4;
        min-width: 0;
        font-size: 14px;
        padding: 5px 8px;
    }
    .heo-input-note {
        flex: 1;
        min-width: 0;
        font-size: 14px;
        padding: 5px 8px;
    }
    .heo-item .btn-sm {
        flex: 0 0 auto;
        white-space: nowrap;
    }
    .btn-open-link {
        background-color: var(--secondary-color);
        border: 1px solid var(--border-color);
        color: var(--accent-color);
    }
    @media (max-width: 480px) {
        .heo-list-header { display: none; }
        .heo-item { flex-wrap: wrap; }
        .heo-edit-form { flex-wrap: wrap; width: 100%; }
        .heo-input-link, .heo-input-note { flex: 1 1 100%; }
    }
</style>

<div class="container mt-4">
    ${renderAlert(alert)}
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-piggy-bank"></i> Thêm link Điểm danh heo
        </div>
        <div class="card-body">
            <form method="post" action="/Video/SaveVideos">
                <div class="mb-3">
                    <label class="form-label">Danh sách link (mỗi link 1 dòng)</label>
                    <textarea name="videos" rows="5" class="form-control" placeholder="https://lite.tiktok.com/...&#10;https://lite.tiktok.com/..." required></textarea>
                </div>
                <div class="mb-3">
                    <label class="form-label">Ghi chú cho từng link (mỗi dòng tương ứng với 1 link ở trên)</label>
                    <textarea name="notes" rows="5" class="form-control" placeholder="Ghi chú link 1...&#10;Ghi chú link 2..."></textarea>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu Danh Sách
                </button>
            </form>
        </div>
    </div>

    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-list"></i> Danh sách link Điểm danh heo
        </div>
        <div class="card-body">
            ${listHtml}
        </div>
    </div>

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại
        </a>
    </div>
</div>`;

  const extraScripts = `
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            setTimeout(function() {
                document.querySelectorAll('.alert-custom').forEach(function(alert) {
                    alert.style.display = 'none';
                });
            }, 3000);
        });
    </script>`;

  return renderLayout({ title: 'Thêm link Điểm danh heo', body, extraScripts });
}

function renderAddLinkPage({ links, alert }) {
  const items = (links || []).map(l =>
    typeof l === 'string' ? { url: l, note: '' } : { url: l?.url || '', note: l?.note || '' }
  );

  const listHtml = items.length === 0
    ? `<p class="empty-message">Chưa có link nào.</p>`
    : `
      <div class="action-buttons mb-3">
          <button id="copyAllLinks" class="btn btn-action">
              <i class="fas fa-copy"></i> Copy tất cả
          </button>
          <button id="deleteAllLinks" class="btn btn-action btn-danger-custom">
              <i class="fas fa-trash"></i> Xoá tất cả
          </button>
      </div>
      <div id="copyFeedback" class="copy-feedback text-center mb-2">Đã copy tất cả link!</div>
      <div class="link-note-header">
          <div class="link-col-url">Link</div>
          <div class="link-col-note">Ghi chú</div>
          <div class="link-col-actions"></div>
      </div>
      <div class="link-list">
          ${items.map((item, idx) => `
          <div class="link-note-item">
              <form method="post" action="/Link/UpdateLink" class="link-note-form">
                  <input type="hidden" name="index" value="${idx}">
                  <input type="text" name="url" class="form-control link-input-url" value="${esc(item.url)}" placeholder="Link..." required>
                  <input type="text" name="note" class="form-control link-input-note" value="${esc(item.note)}" placeholder="Ghi chú...">
                  <button type="submit" class="btn btn-sm btn-accent" title="Lưu thay đổi">
                      <i class="fas fa-save"></i>
                  </button>
              </form>
              <a href="${esc(item.url)}" target="_blank" class="btn btn-sm btn-open-link" title="Mở link">
                  <i class="fas fa-external-link-alt"></i>
              </a>
              <a href="/Link/DeleteLink?index=${idx}" class="btn btn-sm btn-danger-custom" title="Xoá">
                  <i class="fas fa-trash"></i>
              </a>
          </div>`).join('')}
      </div>
      <textarea id="allLinksText" style="position: absolute; left: -9999px;">${esc(items.map(i => i.url).join('\n'))}</textarea>`;

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta name="viewport" content="width=device-width, initial-scale=1">

<style>
    .link-note-header {
        display: flex;
        gap: 6px;
        padding: 0 12px 6px 12px;
        font-size: 13px;
        font-weight: 600;
        color: var(--text-muted);
    }
    .link-col-url { flex: 1.4; min-width: 0; }
    .link-col-note { flex: 1; min-width: 0; }
    .link-col-actions { width: 96px; flex: 0 0 auto; }
    .link-note-item {
        display: flex;
        align-items: center;
        gap: 6px;
        padding: 8px 12px;
        background-color: var(--secondary-color);
        border-radius: 6px;
        border: 1px solid var(--border-color);
    }
    .link-note-form {
        display: flex;
        flex: 1;
        gap: 6px;
        align-items: center;
        margin: 0;
        min-width: 0;
    }
    .link-input-url {
        flex: 1.4;
        min-width: 0;
        font-size: 14px;
        padding: 5px 8px;
    }
    .link-input-note {
        flex: 1;
        min-width: 0;
        font-size: 14px;
        padding: 5px 8px;
    }
    .link-note-item .btn-sm {
        flex: 0 0 auto;
        white-space: nowrap;
    }
    .btn-open-link {
        background-color: var(--secondary-color);
        border: 1px solid var(--border-color);
        color: var(--accent-color);
    }
    @media (max-width: 480px) {
        .link-note-header { display: none; }
        .link-note-item { flex-wrap: wrap; }
        .link-note-form { flex-wrap: wrap; width: 100%; }
        .link-input-url, .link-input-note { flex: 1 1 100%; }
    }
</style>

<div class="container mt-4">
    ${renderAlert(alert)}
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-link"></i> Thêm Link
        </div>
        <div class="card-body">
            <form method="post" action="/Link/SaveLink">
                <div class="mb-3">
                    <label class="form-label">Danh sách link (mỗi link 1 dòng)</label>
                    <textarea name="link" rows="5" class="form-control" placeholder="https://lite.tiktok.com/...&#10;https://lite.tiktok.com/..." required></textarea>
                </div>
                <div class="mb-3">
                    <label class="form-label">Ghi chú cho từng link (mỗi dòng tương ứng với 1 link ở trên)</label>
                    <textarea name="notes" rows="5" class="form-control" placeholder="Ghi chú link 1...&#10;Ghi chú link 2..."></textarea>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu Link
                </button>
            </form>
        </div>
    </div>

    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-list"></i> Danh sách Link
        </div>
        <div class="card-body">
            ${listHtml}
        </div>
    </div>

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại
        </a>
    </div>

    <!-- Modal xác nhận xoá tất cả -->
    <div class="modal fade" id="confirmDeleteModal" tabindex="-1" aria-labelledby="confirmDeleteModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="confirmDeleteModalLabel">Xác nhận xoá</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <p class="text-danger">Cảnh báo: Tất cả link sẽ bị xoá và không thể khôi phục!</p>
                    <p>Bạn có chắc chắn muốn xoá tất cả link?</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Huỷ</button>
                    <button type="button" class="btn btn-danger-custom" id="confirmDelete">Xác nhận xoá</button>
                </div>
            </div>
        </div>
    </div>

    <!-- Modal xác nhận lần 2 -->
    <div class="modal fade" id="finalConfirmModal" tabindex="-1" aria-labelledby="finalConfirmModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="finalConfirmModalLabel">Xác nhận lần cuối</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <p class="text-danger fw-bold">ĐÂY LÀ HÀNH ĐỘNG KHÔNG THỂ HOÀN TÁC!</p>
                    <p>Bạn có thực sự chắc chắn muốn xoá tất cả link?</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Huỷ</button>
                    <a href="/Link/DeleteAllLinks" class="btn btn-danger-custom">Xoá tất cả</a>
                </div>
            </div>
        </div>
    </div>
</div>`;

  const extraScripts = `
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            var copyBtn = document.getElementById("copyAllLinks");
            if (copyBtn) {
                copyBtn.addEventListener("click", function() {
                    var allLinksText = document.getElementById("allLinksText");
                    allLinksText.select();
                    document.execCommand("copy");
                    var feedback = document.getElementById("copyFeedback");
                    feedback.style.display = "block";
                    setTimeout(function() { feedback.style.display = "none"; }, 2000);
                });
                document.getElementById("deleteAllLinks").addEventListener("click", function() {
                    new bootstrap.Modal(document.getElementById("confirmDeleteModal")).show();
                });
                document.getElementById("confirmDelete").addEventListener("click", function() {
                    bootstrap.Modal.getInstance(document.getElementById("confirmDeleteModal")).hide();
                    setTimeout(function() {
                        new bootstrap.Modal(document.getElementById("finalConfirmModal")).show();
                    }, 500);
                });
            }
        });
    </script>`;

  return renderLayout({ title: 'Thêm Link', body, extraScripts });
}

function renderAddAccountPage({ accounts, alert }) {
  const listHtml = accounts.length === 0 ? '' : `
    <div class="card mt-3">
        <div class="card-header">
            <i class="fas fa-list"></i> Kho Tài Khoản (${accounts.length})
        </div>
        <div class="card-body">
            <div class="link-list">
                ${accounts.map((acc, idx) => `
                <div class="link-item">
                    <span class="link-url">${esc(acc)}</span>
                    <a href="/Account/DeleteAccount?index=${idx}" class="btn btn-sm btn-danger-custom">
                        <i class="fas fa-trash"></i>
                    </a>
                </div>`).join('')}
            </div>
        </div>
    </div>`;

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

<div class="container mt-4">
    ${renderAlert(alert)}
    <div class="card">
        <div class="card-header">
            <i class="fas fa-user-plus"></i> Thêm Tài Khoản
        </div>
        <div class="card-body">
            <form method="post" action="/Account/SaveAccounts">
                <div class="mb-3">
                    <label class="form-label">Nhập danh sách tài khoản (Mỗi dòng: Email|EmailPass|User|Pass)</label>
                    <textarea class="form-control textarea-custom" name="accounts" rows="5"></textarea>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu
                </button>
            </form>
        </div>
    </div>

    ${listHtml}

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại
        </a>
    </div>
</div>`;

  return renderLayout({ title: 'Thêm Tài Khoản', body });
}

function renderAddLinkGroupPage({ linkGroups, alert }) {
  const listHtml = linkGroups.length === 0
    ? `<p class="empty-message">Chưa có link nhóm nào.</p>`
    : `
      <div class="action-buttons mb-3">
          <button id="copyAllLinks" class="btn btn-action">
              <i class="fas fa-copy"></i> Copy tất cả
          </button>
          <button id="deleteAllLinks" class="btn btn-action btn-danger-custom">
              <i class="fas fa-trash"></i> Xoá tất cả
          </button>
      </div>
      <div id="copyFeedback" class="copy-feedback text-center mb-2">Đã copy tất cả link!</div>
      <div class="link-list">
          ${linkGroups.map((item, idx) => {
            const parsed = parseLinkGroupItem(item, idx);
            return `
          <div class="link-item">
              <form method="post" action="/LinkGroup/UpdateLinkGroup" class="link-edit-form">
                  <input type="hidden" name="index" value="${idx}">
                  <input type="text" name="value" class="form-control link-edit-input" value="${esc(item)}" required>
                  <button type="submit" class="btn btn-sm btn-accent"><i class="fas fa-save"></i></button>
              </form>
              <a href="${esc(parsed.url)}" target="_blank" class="btn btn-sm btn-open-link"><i class="fas fa-external-link-alt"></i></a>
              <a href="/LinkGroup/DeleteLinkGroup?index=${idx}" class="btn btn-sm btn-danger-custom"><i class="fas fa-trash"></i></a>
          </div>`;
          }).join('')}
      </div>
      <textarea id="allLinksText" style="position: absolute; left: -9999px;">${esc(linkGroups.join('\n'))}</textarea>`;

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">
<meta name="viewport" content="width=device-width, initial-scale=1">

<style>
    .link-item { gap: 6px; }
    .link-edit-form { display: flex; flex: 1; gap: 6px; align-items: center; margin: 0; min-width: 0; }
    .link-edit-input { flex: 1; min-width: 0; font-size: 14px; padding: 4px 8px; }
    .link-item .btn-sm { flex: 0 0 auto; white-space: nowrap; }
    .btn-open-link { background-color: var(--secondary-color); border: 1px solid var(--border-color); color: var(--accent-color); }
</style>

<div class="container mt-4">
    ${renderAlert(alert)}
    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-users"></i> Thêm Link Nhóm
        </div>
        <div class="card-body">
            <form method="post" action="/LinkGroup/SaveLinkGroup">
                <div class="mb-3">
                    <label class="form-label">Link nhóm (mỗi dòng 1 link)</label>
                    <textarea name="links" class="form-control" rows="4" placeholder="Tên nhóm|https://...&#10;https://...&#10;..." required></textarea>
                    <small class="text-muted">Mỗi dòng một link, dán bao nhiêu cũng được. Đặt tên nút: gõ <b>Tên|link</b>. Chỉ dán link thì nút hiện "Link 1, Link 2...".</small>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu Link Nhóm
                </button>
            </form>
        </div>
    </div>

    <div class="card mb-3">
        <div class="card-header">
            <i class="fas fa-list"></i> Danh sách Link Nhóm
        </div>
        <div class="card-body">
            ${listHtml}
        </div>
    </div>

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại
        </a>
    </div>

    <div class="modal fade" id="confirmDeleteModal" tabindex="-1" aria-labelledby="confirmDeleteModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="confirmDeleteModalLabel">Xác nhận xoá</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <p class="text-danger">Cảnh báo: Tất cả link nhóm sẽ bị xoá và không thể khôi phục!</p>
                    <p>Bạn có chắc chắn muốn xoá tất cả link nhóm?</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Huỷ</button>
                    <button type="button" class="btn btn-danger-custom" id="confirmDelete">Xác nhận xoá</button>
                </div>
            </div>
        </div>
    </div>

    <div class="modal fade" id="finalConfirmModal" tabindex="-1" aria-labelledby="finalConfirmModalLabel" aria-hidden="true">
        <div class="modal-dialog modal-dialog-centered">
            <div class="modal-content">
                <div class="modal-header">
                    <h5 class="modal-title" id="finalConfirmModalLabel">Xác nhận lần cuối</h5>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="Close"></button>
                </div>
                <div class="modal-body">
                    <p class="text-danger fw-bold">ĐÂY LÀ HÀNH ĐỘNG KHÔNG THỂ HOÀN TÁC!</p>
                    <p>Bạn có thực sự chắc chắn muốn xoá tất cả link nhóm?</p>
                </div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">Huỷ</button>
                    <a href="/LinkGroup/DeleteAllLinkGroups" class="btn btn-danger-custom">Xoá tất cả</a>
                </div>
            </div>
        </div>
    </div>
</div>`;

  const extraScripts = `
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            var copyBtn = document.getElementById("copyAllLinks");
            if (copyBtn) {
                copyBtn.addEventListener("click", function() {
                    var allLinksText = document.getElementById("allLinksText");
                    allLinksText.select();
                    document.execCommand("copy");
                    var feedback = document.getElementById("copyFeedback");
                    feedback.style.display = "block";
                    setTimeout(function() { feedback.style.display = "none"; }, 2000);
                });
                document.getElementById("deleteAllLinks").addEventListener("click", function() {
                    new bootstrap.Modal(document.getElementById("confirmDeleteModal")).show();
                });
                document.getElementById("confirmDelete").addEventListener("click", function() {
                    bootstrap.Modal.getInstance(document.getElementById("confirmDeleteModal")).hide();
                    setTimeout(function() {
                        new bootstrap.Modal(document.getElementById("finalConfirmModal")).show();
                    }, 500);
                });
            }
        });
    </script>`;

  return renderLayout({ title: 'Thêm Link Nhóm', body, extraScripts });
}

function renderKichdiemPage({ accounts, alert }) {
  const listHtml = accounts.length === 0 ? '' : `
    <div class="card mt-3">
        <div class="card-header">
            <i class="fas fa-list"></i> Danh sách Tài Khoản Kích Điểm (${accounts.length})
        </div>
        <div class="card-body">
            <div class="link-list">
                ${accounts.map((acc, idx) => `
                <div class="link-item">
                    <span class="link-url">${esc(acc)}</span>
                    <a href="/Kichdiem/DeleteAccount?index=${idx}" class="btn btn-sm btn-danger-custom">
                        <i class="fas fa-trash"></i>
                    </a>
                </div>`).join('')}
            </div>
        </div>
    </div>`;

  const body = `
<link rel="stylesheet" href="/css/modern-style.css">
<link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css">

<div class="container mt-4">
    ${renderAlert(alert)}

    <div class="card">
        <div class="card-header">
            <i class="fas fa-user-check"></i> Quản lý Tài Khoản Kích Điểm
        </div>
        <div class="card-body">
            <form method="post" action="/Kichdiem/SaveAccounts">
                <div class="mb-3">
                    <label class="form-label">Danh sách tài khoản kích điểm (Mỗi dòng: Email|EmailPass|User|Pass)</label>
                    <textarea class="form-control textarea-custom" name="accounts" rows="5"></textarea>
                </div>
                <button type="submit" class="btn btn-accent w-100">
                    <i class="fas fa-save"></i> Lưu
                </button>
            </form>
        </div>
    </div>

    ${listHtml}

    <div class="mt-3">
        <a href="/" class="btn btn-secondary w-100">
            <i class="fas fa-arrow-left"></i> Quay lại
        </a>
    </div>
</div>`;

  const extraScripts = `
    <script>
        document.addEventListener("DOMContentLoaded", function() {
            setTimeout(function() {
                document.querySelectorAll('.alert-custom').forEach(function(alert) {
                    alert.style.display = 'none';
                });
            }, 3000);
        });
    </script>`;

  return renderLayout({ title: 'Quản lý Tài Khoản Kích Điểm', body, extraScripts });
}

module.exports = {
  renderHomePage,
  renderLoginPage,
  renderSettingsPage,
  renderAddVideoPage,
  renderAddLinkPage,
  renderAddAccountPage,
  renderAddLinkGroupPage,
  renderKichdiemPage
};
