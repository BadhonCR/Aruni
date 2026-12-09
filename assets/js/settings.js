// কুইক ট্যাগ বাটনে ক্লিক করলে ফিক্সড খরচের খাত ইনপুটে বসবে
function setFixedTitle(title) {
  const input = document.getElementById("fixed-title");
  input.value = title;
  document.getElementById("fixed-amount").focus();
}

// ড্রপডাউন থেকে পুরনো সদস্য সিলেক্ট করলে নাম ইনপুট বক্স অটো-ফিল হবে
document.getElementById("existing-member-select").addEventListener("change", (e) => {
  const selectedName = e.target.value;
  const nameInput = document.getElementById("member-name");
  if (selectedName) {
    nameInput.value = selectedName;
    nameInput.readOnly = true;
  } else {
    nameInput.value = "";
    nameInput.readOnly = false;
  }
});

// Google Sheet থেকে সদস্য ও ফিক্সড খরচের ডাটা লোড করা
async function loadSettingsData() {
  const loader = document.getElementById("loading-spinner");
  const listsSec = document.getElementById("lists-section");

  loader.style.display = "block";
  listsSec.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  const members = data.members || [];
  const fixedCosts = data.fixed || [];

  // ১. সদস্যদের ড্রপডাউন ও টেবিল আপডেট
  const memberSelect = document.getElementById("existing-member-select");
  const membersTbody = document.getElementById("members-list-tbody");

  memberSelect.innerHTML = `<option value="">-- নতুন সদস্য যোগ করুন --</option>`;
  membersTbody.innerHTML = "";

  if (members.length === 0) {
    membersTbody.innerHTML = `<tr><td colspan="3" style="text-align:center; color:var(--muted);">কোনো সদস্য যোগ করা হয়নি।</td></tr>`;
  } else {
    members.forEach((m, index) => {
      const name = m[0];
      const deposit = parseFloat(m[1]) || 0;

      memberSelect.insertAdjacentHTML("beforeend", `<option value="${name}">${name} (বর্তমান জমা: ৳ ${deposit})</option>`);
      membersTbody.insertAdjacentHTML("beforeend", `
        <tr>
          <td>${index + 1}</td>
          <td><strong>${name}</strong></td>
          <td class="text-green"><strong>৳ ${deposit.toFixed(0)}</strong></td>
        </tr>
      `);
    });
  }

  // ২. ফিক্সড খরচের টেবিল আপডেট
  const fixedTbody = document.getElementById("fixed-list-tbody");
  fixedTbody.innerHTML = "";
  let totalFixed = 0;

  if (fixedCosts.length === 0) {
    fixedTbody.innerHTML = `<tr><td colspan="2" style="text-align:center; color:var(--muted);">কোনো ফিক্সড খরচ যোগ করা হয়নি।</td></tr>`;
  } else {
    fixedCosts.forEach(f => {
      const title = f[0];
      const amount = parseFloat(f[1]) || 0;
      totalFixed += amount;

      fixedTbody.insertAdjacentHTML("beforeend", `
        <tr>
          <td>${title}</td>
          <td class="text-orange"><strong>৳ ${amount.toFixed(0)}</strong></td>
        </tr>
      `);
    });
  }

  document.getElementById("total-fixed-badge").textContent = `৳ ${totalFixed.toFixed(0)}`;

  loader.style.display = "none";
  listsSec.style.display = "grid";
}

// ফর্ম ১ সাবমিট: সদস্য যোগ বা টাকা জমা
document.getElementById("member-deposit-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btn = document.getElementById("submit-member-btn");
  const name = document.getElementById("member-name").value.trim();
  const deposit = document.getElementById("deposit-amount").value;

  btn.disabled = true;
  btn.textContent = "⏳ সেভ হচ্ছে...";

  const result = await postMessData({
    sheet: "Members",
    name: name,
    deposit: parseFloat(deposit)
  });

  btn.disabled = false;
  btn.textContent = "💾 জমা সেভ করুন";

  if (result && result.status === "success") {
    alert(`✅ ${name}-এর ৳ ${deposit} জমা সফলভাবে সেভ হয়েছে!`);
    document.getElementById("existing-member-select").value = "";
    document.getElementById("member-name").value = "";
    document.getElementById("member-name").readOnly = false;
    document.getElementById("deposit-amount").value = "";
    loadSettingsData();
  }
});

// ফর্ম ২ সাবমিট: ফিক্সড খরচ যোগ
document.getElementById("fixed-cost-form").addEventListener("submit", async (e) => {
  e.preventDefault();

  const btn = document.getElementById("submit-fixed-btn");
  const title = document.getElementById("fixed-title").value.trim();
  const amount = document.getElementById("fixed-amount").value;

  btn.disabled = true;
  btn.textContent = "⏳ সেভ হচ্ছে...";

  const result = await postMessData({
    sheet: "Fixed",
    title: title,
    amount: parseFloat(amount)
  });

  btn.disabled = false;
  btn.textContent = "💾 ফিক্সড খরচ সেভ করুন";

  if (result && result.status === "success") {
    alert(`✅ ${title} (৳ ${amount}) সফলভাবে সেভ হয়েছে!`);
    document.getElementById("fixed-title").value = "";
    document.getElementById("fixed-amount").value = "";
    loadSettingsData();
  }
});

document.addEventListener("DOMContentLoaded", loadSettingsData);
