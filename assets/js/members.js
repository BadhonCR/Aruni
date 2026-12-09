let allMembersData = [];

async function loadMembersPage() {
  const loader = document.getElementById("loading-spinner");
  const container = document.getElementById("member-cards-container");

  loader.style.display = "block";
  container.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  allMembersData = data.members || [];
  document.getElementById("total-members-count").textContent = allMembersData.length;

  renderMemberCards(allMembersData);

  loader.style.display = "none";
  container.style.display = "grid";
}

function renderMemberCards(membersList) {
  const container = document.getElementById("member-cards-container");
  container.innerHTML = "";

  if (membersList.length === 0) {
    container.innerHTML = `<p style="color: var(--muted);">কোনো সদস্যের তথ্য পাওয়া যায়নি।</p>`;
    return;
  }

  membersList.forEach(m => {
    const name = m[0] || "নাম নেই";
    const deposit = parseFloat(m[1]) || 0;
    const phone = m[2] ? m[2].toString().trim() : "";
    const room = m[3] ? m[3].toString().trim() : "উল্লেখ নেই";
    const inst = m[4] ? m[4].toString().trim() : "উল্লেখ নেই";
    const initial = name.charAt(0);

    const phoneHTML = phone
      ? `<a href="tel:${phone}" class="call-link">📞 ${phone}</a>`
      : `<span style="color: var(--muted); font-size: 0.84rem;">📞 নম্বর যুক্ত নেই</span>`;

    const editBtnHTML = isAdmin()
      ? `<button type="button" class="btn btn-sm btn-secondary" onclick="fillProfileForm('${name.replace(/'/g, "\\'")}', '${phone}', '${room.replace(/'/g, "\\'")}', '${inst.replace(/'/g, "\\'")}')">✏️ এডিট</button>`
      : "";

    const cardHTML = `
      <div class="member-profile-card">
        <div>
          <div class="member-card-top">
            <div class="avatar-circle">${initial}</div>
            <div>
              <h3 style="font-size: 1.08rem; line-height: 1.3;">${name}</h3>
              <span style="font-size: 0.82rem; color: var(--primary-dark); font-weight: 600;">🚪 ${room}</span>
            </div>
          </div>

          <div class="member-meta">
            <div>🎓 ${inst}</div>
            <div>${phoneHTML}</div>
          </div>
        </div>

        <div class="member-card-footer">
          <div>
            <span style="font-size: 0.8rem; color: var(--muted); display: block;">মোট জমা</span>
            <strong class="text-green" style="font-size: 1.05rem;">৳ ${deposit.toFixed(0)}</strong>
          </div>
          ${editBtnHTML}
        </div>
      </div>
    `;
    container.insertAdjacentHTML("beforeend", cardHTML);
  });
}

// এডিট বাটনে ক্লিক করলে তথ্য ওপরের ফর্মে চলে যাবে
function fillProfileForm(name, phone, room, inst) {
  document.getElementById("prof-name").value = name;
  document.getElementById("prof-phone").value = phone;
  document.getElementById("prof-room").value = room === "উল্লেখ নেই" ? "" : room;
  document.getElementById("prof-inst").value = inst === "উল্লেখ নেই" ? "" : inst;
  document.getElementById("member-info-form-card").scrollIntoView({ behavior: "smooth" });
}

// লাইভ সার্চ ফিল্টার
document.getElementById("search-member-input").addEventListener("input", (e) => {
  const q = e.target.value.toLowerCase().trim();
  const filtered = allMembersData.filter(m =>
    (m[0] && m[0].toLowerCase().includes(q)) ||
    (m[3] && m[3].toString().toLowerCase().includes(q)) ||
    (m[4] && m[4].toString().toLowerCase().includes(q))
  );
  renderMemberCards(filtered);
});

// ফর্ম সাবমিট করলে সদস্যের তথ্য সেভ বা আপডেট হবে
document.getElementById("member-profile-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const btn = document.getElementById("save-prof-btn");
  const name = document.getElementById("prof-name").value.trim();
  const phone = document.getElementById("prof-phone").value.trim();
  const room = document.getElementById("prof-room").value.trim();
  const institution = document.getElementById("prof-inst").value.trim();

  btn.disabled = true;
  btn.textContent = "⏳ সেভ হচ্ছে...";

  const result = await postMessData({
    sheet: "Members",
    name: name,
    deposit: 0, // শুধু প্রোফাইল তথ্য আপডেট হবে, জমা অপরিবর্তিত থাকবে
    phone: phone,
    room: room,
    institution: institution
  });

  btn.disabled = false;
  btn.textContent = "💾 তথ্য সংরক্ষণ করুন";

  if (result && result.status === "success") {
    alert(`✅ ${name}-এর তথ্য সফলভাবে সংরক্ষিত হয়েছে!`);
    document.getElementById("member-profile-form").reset();
    loadMembersPage();
  }
});

document.addEventListener("DOMContentLoaded", loadMembersPage);
