let allBazaarRows = [];

// ফর্মে আজকের তারিখ স্বয়ংক্রিয়ভাবে সেট করা
function setTodayDate() {
  const dateInput = document.getElementById("bazaar-date");
  if (dateInput) {
    const today = new Date().toISOString().split("T")[0];
    dateInput.value = today;
  }
}

// কুইক ট্যাগ বাটনে ক্লিক করলে আইটেম ইনপুট বক্সে যোগ হবে
function addItemTag(itemName) {
  const input = document.getElementById("bazaar-items");
  const currentVal = input.value.trim();
  input.value = currentVal ? `${currentVal}, ${itemName}` : itemName;
  input.focus();
}

// তারিখ সুন্দর ফরম্যাটে দেখানোর ফাংশন (যেমন: 2026-12-09 -> 09 Dec 2026)
function formatDate(rawDate) {
  if (!rawDate) return "";
  const d = new Date(rawDate);
  if (isNaN(d)) return rawDate;
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

// Google Sheet থেকে ডাটা লোড করা
async function loadBazaarData() {
  const loader = document.getElementById("loading-spinner");
  const listSection = document.getElementById("bazaar-list-section");

  loader.style.display = "block";
  listSection.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  const members = data.members || [];
  allBazaarRows = data.bazaar || [];

  // ড্রপডাউনে সদস্যদের নাম লোড করা (এন্ট্রি ফর্ম ও ফিল্টার উভয়ের জন্য)
  const shopperSelect = document.getElementById("bazaar-shopper");
  const filterSelect = document.getElementById("filter-shopper");

  shopperSelect.innerHTML = `<option value="">-- বাজারকারী নির্বাচন করুন --</option>`;
  filterSelect.innerHTML = `<option value="ALL">সকল বাজারকারী</option>`;

  members.forEach(m => {
    const name = m[0];
    if (name) {
      shopperSelect.insertAdjacentHTML("beforeend", `<option value="${name}">${name}</option>`);
      filterSelect.insertAdjacentHTML("beforeend", `<option value="${name}">${name}</option>`);
    }
  });

  renderBazaarTable("ALL");

  loader.style.display = "none";
  listSection.style.display = "block";
}

// টেবিলে বাজারের তালিকা দেখানো
function renderBazaarTable(filterName) {
  const tbody = document.getElementById("bazaar-tbody");
  const totalEl = document.getElementById("filtered-total");
  tbody.innerHTML = "";

  const filtered = filterName === "ALL"
    ? allBazaarRows
    : allBazaarRows.filter(row => row[1] === filterName);

  // সাম্প্রতিক বাজার আগে দেখানোর জন্য রিভার্স করা হলো
  const reversedRows = [...filtered].reverse();

  let totalAmount = 0;

  if (reversedRows.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="text-align:center; color:var(--muted);">কোনো বাজারের তথ্য পাওয়া যায়নি।</td></tr>`;
  } else {
    reversedRows.forEach(row => {
      const dateStr = formatDate(row[0]);
      const shopper = row[1] || "-";
      const items = row[2] || "-";
      const amount = parseFloat(row[3]) || 0;
      totalAmount += amount;

      const tr = `
        <tr>
          <td style="white-space: nowrap;">${dateStr}</td>
          <td><strong>${shopper}</strong></td>
          <td>${items}</td>
          <td class="text-orange"><strong>৳ ${amount.toFixed(0)}</strong></td>
        </tr>
      `;
      tbody.insertAdjacentHTML("beforeend", tr);
    });
  }

  totalEl.textContent = `৳ ${totalAmount.toFixed(0)}`;
}

// ফিল্টার পরিবর্তন হলে টেবিল আপডেট
document.getElementById("filter-shopper").addEventListener("change", (e) => {
  renderBazaarTable(e.target.value);
});

// নতুন বাজার ফর্ম সাবমিট হলে Google Sheet-এ পাঠানো
document.getElementById("bazaar-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btn = document.getElementById("submit-bazaar-btn");
  const date = document.getElementById("bazaar-date").value;
  const shopper = document.getElementById("bazaar-shopper").value;
  const items = document.getElementById("bazaar-items").value.trim();
  const amount = document.getElementById("bazaar-amount").value;

  btn.disabled = true;
  btn.textContent = "⏳ সেভ হচ্ছে...";

  const payload = {
    sheet: "Bazaar",
    date: date,
    shopper: shopper,
    items: items,
    amount: parseFloat(amount)
  };

  const result = await postMessData(payload);

  btn.disabled = false;
  btn.textContent = "💾 বাজার সেভ করুন";

  if (result && result.status === "success") {
    alert("✅ বাজারের হিসাব সফলভাবে সেভ হয়েছে!");
    document.getElementById("bazaar-items").value = "";
    document.getElementById("bazaar-amount").value = "";
    loadBazaarData(); // তালিকা রিফ্রেশ করা
  }
});

document.addEventListener("DOMContentLoaded", () => {
  setTodayDate();
  loadBazaarData();
});
