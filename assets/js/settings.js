<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>সদস্য ও সেটিংস | অরুণি ছাত্রাবাস (ARUNI CHATRABAS)</title>
  <link rel="stylesheet" href="assets/css/style.css">
  <style>
    .two-col-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }
    .form-group { margin-bottom: 12px; }
    .form-group label {
      display: block;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 5px;
    }
    .form-control {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border);
      border-radius: 6px;
      font-size: 0.95rem;
      background: #fff;
    }
    .form-control:focus {
      outline: none;
      border-color: var(--primary);
    }
    .quick-tags {
      display: flex;
      flex-wrap: wrap;
      gap: 6px;
      margin-top: 6px;
    }
    .tag-btn {
      background: #f1f5f9;
      border: 1px solid #cbd5e1;
      padding: 3px 10px;
      border-radius: 15px;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .tag-btn:hover { background: #e2e8f0; }
  </style>
</head>
<body>

  <!-- কমন হেডার ও নেভিগেশন বার -->
  <header class="main-header">
    <div class="container header-content">
      <div class="brand">
        <h1>অরুণি ছাত্রাবাস <span class="en-title">(ARUNI CHATRABAS)</span></h1>
        <p class="location">📍 গোমস্তাপাড়া, রংপুর</p>
      </div>
      <div class="header-actions">
        <span id="current-month-badge" class="badge">ডিসেম্বর ২০২৬</span>
        <button id="admin-toggle-btn" class="btn btn-outline">🔒 Admin Login</button>
      </div>
    </div>

    <nav class="main-nav">
      <div class="container nav-links">
        <a href="index.html">📊 ড্যাশবোর্ড</a>
        <a href="bazaar.html">🛒 বাজার</a>
        <a href="meals.html">🍽️ মিল</a>
        <a href="settings.html" class="active">⚙️ সদস্য ও সেটিংস</a>
      </div>
    </nav>
  </header>

  <main class="container">

    <!-- [Admin Only] এন্ট্রি ফর্মসমূহ -->
    <div class="admin-only" style="display: none;">
      <div class="two-col-grid">
        
        <!-- ফর্ম ১: নতুন সদস্য যোগ / টাকা জমা -->
        <section class="card" style="border-top: 4px solid var(--green); margin-bottom: 0;">
          <div class="section-header">
            <h3>👤 সদস্য যোগ / টাকা জমা (Deposit)</h3>
          </div>
          <p style="font-size: 0.85rem; color: var(--muted); margin-bottom: 12px;">
            নতুন সদস্যের নাম লিখলে নতুন যুক্ত হবে। আগের সদস্যের নাম সিলেক্ট করলে পূর্বের জমার সাথে নতুন টাকা যোগ হবে।
          </p>

          <form id="member-deposit-form">
            <div class="form-group">
              <label for="existing-member-select">আগের সদস্য নির্বাচন (অথবা নিচে নতুন নাম লিখুন)</label>
              <select id="existing-member-select" class="form-control">
                <option value="">-- নতুন সদস্য যোগ করুন --</option>
              </select>
            </div>

            <div class="form-group" id="new-member-name-group">
              <label for="member-name">সদস্যের নাম</label>
              <input type="text" id="member-name" class="form-control" placeholder="যেমন: বাঁধন চন্দ্র রায়" required>
            </div>

            <div class="form-group">
              <label for="deposit-amount">জমার পরিমাণ (টাকা)</label>
              <input type="number" id="deposit-amount" class="form-control" placeholder="যেমন: 2000" min="0" step="any" required>
            </div>

            <button type="submit" id="submit-member-btn" class="btn btn-primary">💾 জমা সেভ করুন</button>
          </form>
        </section>

        <!-- ফর্ম ২: ফিক্সড খরচ যোগ -->
        <section class="card" style="border-top: 4px solid var(--orange); margin-bottom: 0;">
          <div class="section-header">
            <h3>🏠 ফিক্সড খরচ যোগ করুন</h3>
          </div>
          <p style="font-size: 0.85rem; color: var(--muted); margin-bottom: 12px;">
            বাসা ভাড়া, বুয়া বিল বা ইউটিলিটি বিল যোগ করুন (সকল সদস্যের মধ্যে সমানভাবে ভাগ হবে)।
          </p>

          <form id="fixed-cost-form">
            <div class="form-group">
              <label for="fixed-title">খরচের খাত</label>
              <input type="text" id="fixed-title" class="form-control" placeholder="যেমন: বাসা ভাড়া" required>
              <div class="quick-tags">
                <button type="button" class="tag-btn" onclick="setFixedTitle('বাসা ভাড়া')">+ বাসা ভাড়া</button>
                <button type="button" class="tag-btn" onclick="setFixedTitle('বুয়া বিল')">+ বুয়া বিল</button>
                <button type="button" class="tag-btn" onclick="setFixedTitle('বিদ্যুৎ বিল')">+ বিদ্যুৎ বিল</button>
                <button type="button" class="tag-btn" onclick="setFixedTitle('গ্যাস বিল')">+ গ্যাস বিল</button>
                <button type="button" class="tag-btn" onclick="setFixedTitle('ওয়াইফাই বিল')">+ ওয়াইফাই বিল</button>
                <button type="button" class="tag-btn" onclick="setFixedTitle('ময়লা বিল')">+ ময়লা বিল</button>
              </div>
            </div>

            <div class="form-group">
              <label for="fixed-amount">মোট বিল (টাকা)</label>
              <input type="number" id="fixed-amount" class="form-control" placeholder="যেমন: 12000" min="1" step="any" required>
            </div>

            <button type="submit" id="submit-fixed-btn" class="btn btn-primary">💾 ফিক্সড খরচ সেভ করুন</button>
          </form>
        </section>

      </div>
    </div>

    <!-- লোডিং ইন্ডিকেটর -->
    <div id="loading-spinner" class="loading-box">
      ⏳ সদস্য ও খরচের তালিকা লোড হচ্ছে...
    </div>

    <!-- তালিকা সেকশন (সবার জন্য দৃশ্যমান) -->
    <div class="two-col-grid" id="lists-section" style="display: none;">
      
      <!-- বর্তমান সদস্যদের তালিকা -->
      <section class="card" style="margin-bottom: 0;">
        <div class="section-header">
          <h3>বর্তমান সদস্য ও মোট জমা</h3>
          <button onclick="loadSettingsData()" class="btn btn-sm btn-secondary">🔄 রিফ্রেশ</button>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>ক্রম</th>
                <th>সদস্যের নাম</th>
                <th>মোট জমা (টাকা)</th>
              </tr>
            </thead>
            <tbody id="members-list-tbody"></tbody>
          </table>
        </div>
      </section>

      <!-- ফিক্সড খরচের তালিকা -->
      <section class="card" style="margin-bottom: 0;">
        <div class="section-header">
          <h3>মাসিক ফিক্সড খরচের তালিকা</h3>
          <span style="font-size: 0.9rem;">মোট: <strong class="text-orange" id="total-fixed-badge">৳ ০</strong></span>
        </div>
        <div class="table-responsive">
          <table>
            <thead>
              <tr>
                <th>খরচের খাত</th>
                <th>টাকা</th>
              </tr>
            </thead>
            <tbody id="fixed-list-tbody"></tbody>
          </table>
        </div>
      </section>

    </div>

  </main>

  <footer class="main-footer">
    <p>&copy; ২০২৬ অরুণি ছাত্রাবাস (ARUNI CHATRABAS), গোমস্তাপাড়া, রংপুর।</p>
  </footer>

  <script src="assets/js/config.js"></script>
  <script src="assets/js/api.js"></script>
  <script src="assets/js/settings.js"></script>
</body>
</html>
