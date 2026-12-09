let allMealRows = [];
let allMembersList = [];

// যেকোনো তারিখকে YYYY-MM-DD ফরম্যাটে রূপান্তর (তুলনা করার জন্য)
function toYMD(rawDate) {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (isNaN(d)) return rawDate.toString().trim();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// প্রদর্শনের জন্য সুন্দর তারিখ ফরম্যাট (যেমন: 09 Dec 2026)
function formatDate(rawDate) {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (isNaN(d)) return rawDate;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// আজকের তারিখ সেট করা
function setTodayDate() {
  const dateInput = document.getElementById("meal-date");
  if (dateInput) {
    dateInput.value = toYMD(new Date());
  }
}

// + এবং - বাটনে ক্লিক করে ১ করে (পূর্ণ সংখ্যা) মিল কমানো বা বাড়ানো
function changeMealCount(index, delta) {
  const input = document.getElementById(`meal-input-${index}`);
  let val = parseInt(input.value, 10) || 0;
  val = Math.max(0, val + delta);
  input.value = val;
  updateTodayMealSum();
}

// ফর্মে নির্বাচিত তারিখের মোট মিল লাইভ দেখানো
function updateTodayMealSum() {
  const inputs = document.querySelectorAll(".meal-input");
  let sum = 0;
  inputs.forEach(inp => {
    sum += parseInt(inp.value, 10) || 0;
  });
  document.getElementById("today-meal-sum").textContent = sum;
}

// নির্বাচিত তারিখে আগে থেকে মিল এন্ট্রি থাকলে তা ফর্মে লোড করা, নাহলে ডিফল্ট ৪ বসানো
function populateFormForSelectedDate() {
  const selectedDate = document.getElementById("meal-date").value;
  const noticeEl = document.getElementById("edit-mode-notice");
  const submitBtn = document.getElementById("submit-meals-btn");

  // ওই তারিখের পুরনো রেকর্ডগুলো খোঁজা
  const existingRecords = allMealRows.filter(r => toYMD(r[0]) === selectedDate);
  const isEditMode = existingRecords.length > 0;

  if (noticeEl) noticeEl.style.display = isEditMode ? "block" : "none";
  if (submitBtn) submitBtn.textContent = isEditMode ? "🔄 পরিবর্তিত মিল আপডেট করুন" : "💾 সবার মিল সেভ করুন";

  const inputs = document.querySelectorAll(".meal-input");
  inputs.forEach(inp => {
    const memberName = inp.getAttribute("data-member");
    if (isEditMode) {
      const found = existingRecords.find(r => r[1].toString().trim() === memberName);
      inp.value = found ? (parseInt(found[2], 10) || 0) : 0;
    } else {
      // নতুন তারিখ হলে ডিফল্ট ৪ মিল সেট হবে
      inp.value = 4;
    }
  });

  updateTodayMealSum();
}

// ইতিহাস টেবিলের Edit বাটনে ক্লিক করলে ওই তারিখের হিসাব ফর্মে তুলে আনা
function editDateMeals(ymdDate) {
  const dateInput = document.getElementById("meal-date");
  dateInput.value = ymdDate;
  populateFormForSelectedDate();
  document.getElementById("meal-form-card").scrollIntoView({ behavior: "smooth" });
}

// Google Sheet থেকে ডাটা লোড করা
async function loadMealsData() {
  const loader = document.getElementById("loading-spinner");
  const contentSec = document.getElementById("meals-content-section");

  loader.style.display = "block";
  contentSec.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  allMembersList = data.members || [];
  allMealRows = data.meals || [];

  const entryList = document.getElementById("meal-entry-list");
  const filterSelect = document.getElementById("filter-meal-member");
  const summaryTbody = document.getElementById("member-meal-summary-tbody");

  entryList.innerHTML = "";
  filterSelect.innerHTML = `<option value="ALL">সকল সদস্য</option>`;
  summaryTbody.innerHTML = "";

  let grandTotalMeals = 0;

  allMembersList.forEach((m, index) => {
    const name = m[0];
    if (!name) return;

    // এন্ট্রি ফর্মের রো (ডিফল্ট ৪ এবং step="1")
    entryList.insertAdjacentHTML("beforeend", `
      <div class="meal-entry-row">
        <span style="font-weight: 600;">${name}</span>
        <div class="meal-counter">
          <button type="button" class="step-btn" onclick="changeMealCount(${index}, -1)">-</button>
          <input type="number" id="meal-input-${index}" data-member="${name}" class="meal-input" value="4" min="0" step="1" oninput="this.value = Math.max(0, Math.floor(this.value || 0)); updateTodayMealSum();">
          <button type="button" class="step-btn" onclick="changeMealCount(${index}, 1)">+</button>
        </div>
      </div>
    `);

    filterSelect.insertAdjacentHTML("beforeend", `<option value="${name}">${name}</option>`);

    const memberTotal = allMealRows
      .filter(r => r[1] === name)
      .reduce((sum, r) => sum + (parseInt(r[2], 10) || 0), 0);
    grandTotalMeals += memberTotal;

    summaryTbody.insertAdjacentHTML("beforeend", `
      <tr>
        <td><strong>${name}</strong></td>
        <td class="text-blue"><strong>${memberTotal}</strong></td>
      </tr>
    `);
  });

  document.getElementById("grand-total-meals").textContent = grandTotalMeals;
  
  populateFormForSelectedDate();
  renderMealHistory(filterSelect.value);
  updateAdminUI(); // অ্যাডমিন কলাম দেখানো বা লুকানোর জন্য

  loader.style.display = "none";
  contentSec.style.display = "grid";
}

// দৈনিক মিলের ইতিহাস টেবিল রেন্ডার করা
function renderMealHistory(filterName) {
  const tbody = document.getElementById("meal-history-tbody");
  tbody.innerHTML = "";

  const filtered = filterName === "ALL"
    ? allMealRows
    : allMealRows.filter(r => r[1] === filterName);

  const reversed = [...filtered].reverse();

  if (reversed.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--muted);">কোনো মিলের তথ্য পাওয়া যায়নি।</td></tr>`;
    return;
  }

  reversed.forEach(row => {
    const ymd = toYMD(row[0]);
    const adminCellDisplay = isAdmin() ? "table-cell" : "none";
    tbody.insertAdjacentHTML("beforeend", `
      <tr>
        <td style="white-space: nowrap;">${formatDate(row[0])}</td>
        <td><strong>${row[1]}</strong></td>
        <td class="text-blue"><strong>${row[2]}</strong></td>
        <td class="admin-only" style="display: ${adminCellDisplay};">
          <button type="button" class="btn btn-sm btn-secondary" onclick="editDateMeals('${ymd}')" title="এই তারিখের মিল সংশোধন করুন">✏️</button>
        </td>
      </tr>
    `);
  });
}

// তারিখ পরিবর্তন হলে ওই তারিখের ডাটা চেক করা
document.getElementById("meal-date").addEventListener("change", populateFormForSelectedDate);

// ফিল্টার পরিবর্তন হলে ইতিহাস আপডেট
document.getElementById("filter-meal-member").addEventListener("change", (e) => {
  renderMealHistory(e.target.value);
});

// সবার মিল একসাথে সেভ বা আপডেট করা
document.getElementById("meals-bulk-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btn = document.getElementById("submit-meals-btn");
  const date = document.getElementById("meal-date").value;
  const inputs = document.querySelectorAll(".meal-input");

  const records = [];
  inputs.forEach(inp => {
    const member = inp.getAttribute("data-member");
    const count = parseInt(inp.value, 10) || 0;
    records.push({ member, count });
  });

  btn.disabled = true;
  btn.textContent = "⏳ সেভ হচ্ছে...";

  const result = await postMessData({
    sheet: "Meals",
    date: date,
    records: records
  });

  btn.disabled = false;
  btn.textContent = "💾 সবার মিল সেভ করুন";

  if (result && result.status === "success") {
    alert("✅ প্রতিদিনের মিল সফলভাবে সংরক্ষিত ও আপডেট হয়েছে!");
    loadMealsData();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  setTodayDate();
  loadMealsData();
});
