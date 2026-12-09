<!DOCTYPE html>
<html lang="bn">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>বাজার তালিকা | অরুণি ছাত্রাবাস (ARUNI CHATRABAS)</title>
  <link rel="stylesheet" href="assets/css/style.css">
  <style>
    /* বাজার পেজের ফর্মের জন্য অতিরিক্ত স্টাইল */
    .form-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 14px;
      margin-bottom: 14px;
    }
    .form-group label {
      display: block;
      font-size: 0.88rem;
      font-weight: 600;
      margin-bottom: 5px;
      color: var(--text);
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
        <a href="bazaar.html" class="active">🛒 বাজার</a>
        <a href="meals.html">🍽️ মিল</a>
        <a href="settings.html">⚙️ সদস্য ও সেটিংস</a>
      </div>
    </nav>
  </header>

  <main class="container">

    <!-- [Admin Only] নতুন বাজার এন্ট্রি ফর্ম -->
    <section class="card admin-only" style="display: none; border-top: 4px solid var(--primary);">
      <div class="section-header">
        <h3>➕ নতুন বাজার যোগ করুন</h3>
      </div>

      <form id="bazaar-form">
        <div class="form-grid">
          <div class="form-group">
            <label for="bazaar-date">তারিখ</label>
            <input type="date" id="bazaar-date" class="form-control" required>
          </div>

          <div class="form-group">
            <label for="bazaar-shopper">বাজারকারীর নাম</label>
            <select id="bazaar-shopper" class="form-control" required>
              <option value="">লোড হচ্ছে...</option>
            </select>
          </div>

          <div class="form-group">
            <label for="bazaar-amount">মোট খরচ (টাকা)</label>
            <input type="number" id="bazaar-amount" class="form-control" placeholder="যেমন: 450" min="1" step="any" required>
          </div>
        </div>

        <div class="form-group" style="margin-bottom: 14px;">
          <label for="bazaar-items">বাজারের পণ্যের বিবরণ</label>
          <input type="text" id="bazaar-items" class="form-control" placeholder="যেমন: চাল ৫ কেজি, ডাল ১ কেজি, আলু ২ কেজি, ডিম ১ হালি" required>
          <!-- দ্রুত আইটেম যোগ করার বাটন -->
          <div class="quick-tags">
            <button type="button" class="tag-btn" onclick="addItemTag('চাল')">+ চাল</button>
            <button type="button" class="tag-btn" onclick="addItemTag('ডাল')">+ ডাল</button>
            <button type="button" class="tag-btn" onclick="addItemTag('তেল')">+ তেল</button>
            <button type="button" class="tag-btn" onclick="addItemTag('আলু')">+ আলু</button>
            <button type="button" class="tag-btn" onclick="addItemTag('পেঁয়াজ')">+ পেঁয়াজ</button>
            <button type="button" class="tag-btn" onclick="addItemTag('ডিম')">+ ডিম</button>
            <button type="button" class="tag-btn" onclick="addItemTag('মুরগি')">+ মুরগি</button>
            <button type="button" class="tag-btn" onclick="addItemTag('মাছ')">+ মাছ</button>
            <button type="button" class="tag-btn" onclick="addItemTag('সবজি')">+ সবজি</button>
          </div>
        </div>

        <button type="submit" id="submit-bazaar-btn" class="btn btn-primary">💾 বাজার সেভ করুন</button>
      </form>
    </section>

    <!-- লোডিং ইন্ডিকেটর -->
    <div id="loading-spinner" class="loading-box">
      ⏳ বাজারের তালিকা লোড হচ্ছে...
    </div>

    <!-- বাজারের তালিকা টেবিল -->
    <section class="card" id="bazaar-list-section" style="display: none;">
      <div class="section-header">
        <div>
          <h3>প্রতিদিনের বাজার তালিকা</h3>
          <p style="font-size: 0.9rem; color: var(--muted);">
            নির্বাচিত তালিকার মোট খরচ: <strong class="text-orange" id="filtered-total">৳ ০</strong>
          </p>
        </div>

        <div class="action-buttons" style="display: flex; gap: 8px; align-items: center;">
          <select id="filter-shopper" class="form-control" style="padding: 6px 10px; font-size: 0.85rem;">
            <option value="ALL">সকল বাজারকারী</option>
          </select>
          <button onclick="loadBazaarData()" class="btn btn-sm btn-secondary">🔄 রিফ্রেশ</button>
        </div>
      </div>

      <div class="table-responsive">
        <table>
          <thead>
            <tr>
              <th>তারিখ</th>
              <th>বাজারকারী</th>
              <th>পণ্যের বিবরণ</th>
              <th>খরচ (টাকা)</th>
            </tr>
          </thead>
          <tbody id="bazaar-tbody">
            <!-- জাভাস্ক্রিপ্ট দিয়ে ডাটা বসবে -->
          </tbody>
        </table>
      </div>
    </section>

  </main>

  <footer class="main-footer">
    <p>&copy; ২০২৬ অরুণি ছাত্রাবাস (ARUNI CHATRABAS), গোমস্তাপাড়া, রংপুর।</p>
  </footer>

  <script src="assets/js/config.js"></script>
  <script src="assets/js/api.js"></script>
  <script src="assets/js/bazaar.js"></script>
</body>
</html>
