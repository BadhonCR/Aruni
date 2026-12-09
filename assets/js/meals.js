let allMealRows = [];

// আজকের তারিখ সেট করা
function setTodayDate() {
  const dateInput = document.getElementById("meal-date");
  if (dateInput) {
    dateInput.value = new Date().toISOString().split("T")[0];
  }
}

// তারিখ সুন্দর ফরম্যাটে দেখানো
function formatDate(rawDate) {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (isNaN(d)) return rawDate;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// + এবং - বাটনে ক্লিক করে মিল কমানো বা বাড়ানো (০.৫ করে)
function changeMealCount(index, delta) {
  const input = document.getElementById(`meal-input-${index}`);
  let val = parseFloat(input.value) || 0;
  val = Math.max(0, val + delta);
  input.value = val;
  updateTodayMealSum();
}

// ফর্মে আজকের মোট মিল কত হলো তা লাইভ দেখানো
function updateTodayMealSum() {
  const inputs = document.querySelectorAll(".meal-input");
  let sum = 0;
  inputs.forEach(inp => {
    sum += parseFloat(inp.value) || 0;
  });
  document.getElementById("today-meal-sum").textContent = sum;
}

// Google Sheet থেকে ডাটা লোড করা
async function loadMealsData() {
  const loader = document.getElementById("loading-spinner");
  const contentSec = document.getElementById("meals-content-section");

  loader.style.display = "block";
  contentSec.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  const members = data.members || [];
  allMealRows = data.meals || [];

  // ১. এন্ট্রি ফর্ম ও ফিল্টার ড্রপডাউনে সদস্যদের লোড করা
  const entryList = document.getElementById("meal-entry-list");
  const filterSelect = document.getElementById("filter-meal-member");
  const summaryTbody = document.getElementById("member-meal-summary-tbody");

  entryList.innerHTML = "";
  filterSelect.innerHTML = `<option value="ALL">সকল সদস্য</option>`;
  summaryTbody.innerHTML = "";

  let grandTotalMeals = 0;

  members.forEach((m, index) => {
    const name = m[0];
    if (!name) return;

    // এন্ট্রি ফর্মের রো (ডিফল্ট ২ মিল সেট করা)
    entryList.insertAdjacentHTML("beforeend", `
      <div class="meal-entry-row">
        <span style="font-weight: 600;">${name}</span>
        <div class="meal-counter">
          <button type="button" class="step-btn" onclick="changeMealCount(${index}, -0.5)">-</button>
          <input type="number" id="meal-input-${index}" data-member="${name}" class="meal-input" value="2" min="0" step="0.5" oninput="updateTodayMealSum()">
          <button type="button" class="step-btn" onclick="changeMealCount(${index}, 0.5)">+</button>
        </div>
      </div>
    `);

    // ফিল্টার অপশন
    filterSelect.insertAdjacentHTML("beforeend", `<option value="${name}">${name}</option>`);

    // সদস্যের মোট মিল হিসাব
    const memberTotal = allMealRows
      .filter(r => r[1] === name)
      .reduce((sum, r) => sum + (parseFloat(r[2]) || 0), 0);
    grandTotalMeals += memberTotal;

    summaryTbody.insertAdjacentHTML("beforeend", `
      <tr>
        <td><strong>${name}</strong></td>
        <td class="text-blue"><strong>${memberTotal}</strong></td>
      </tr>
    `);
  });

  document.getElementById("grand-total-meals").textContent = grandTotalMeals;
  updateTodayMealSum();
  renderMealHistory("ALL");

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
    tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--muted);">কোনো মিলের তথ্য পাওয়া যায়নি।</td></tr>`;
    return;
  }

  reversed.forEach(row => {
    tbody.insertAdjacentHTML("beforeend", `
      <tr>
        <td style="white-space: nowrap;">${formatDate(row[0])}</td>
        <td><strong>${row[1]}</strong></td>
        <td class="text-blue"><strong>${row[2]}</strong></td>
      </tr>
    `);
  });
}

// ফিল্টার পরিবর্তন হলে ইতিহাস আপডেট
document.getElementById("filter-meal-member").addEventListener("change", (e) => {
  renderMealHistory(e.target.value);
});

// সবার মিল একসাথে সাবমিট করা
document.getElementById("meals-bulk-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btn = document.getElementById("submit-meals-btn");
  const date = document.getElementById("meal-date").value;
  const inputs = document.querySelectorAll(".meal-input");

  const records = [];
  inputs.forEach(inp => {
    const member = inp.getAttribute("data-member");
    const count = parseFloat(inp.value) || 0;
    if (count > 0) {
      records.push({ member, count });
    }
  });

  if (records.length === 0) {
    alert("কমপক্ষে একজনের মিল সংখ্যা ০-এর বেশি হতে হবে।");
    return;
  }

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
    alert("✅ প্রতিদিনের মিল সফলভাবে সেভ হয়েছে!");
    loadMealsData();
  }
});

document.addEventListener("DOMContentLoaded", () => {
  setTodayDate();
  loadMealsData();
});
