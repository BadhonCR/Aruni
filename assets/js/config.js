const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxtBSK1I0F-rMQg_5GoMaPPkP-7NtjB0zdaw4kfGBF9Sjj0DJYl-8EUmwIlXNs7Bjlw/exec",
  ADMIN_PIN: "1234", // আপনার পছন্দমতো পিন পরিবর্তন করতে পারেন
  MESS_NAME: "অরুণি ছাত্রাবাস (ARUNI CHATRABAS)",
  LOCATION: "গোমস্তাপাড়া, রংপুর"
};

function isAdmin() {
  return sessionStorage.getItem("aruni_admin") === "true";
}

function updateAdminUI() {
  const btn = document.getElementById("admin-toggle-btn");
  const adminElements = document.querySelectorAll(".admin-only");

  if (btn) {
    // ছোট লেবেল, যাতে মোবাইলের হেডারে ধরে। পূর্ণ বর্ণনা aria-label এ।
    if (isAdmin()) {
      btn.textContent = "🔓 Logout";
      btn.setAttribute("aria-label", "Admin হিসেবে লগইন আছে, লগআউট করতে চাপুন");
      btn.classList.add("unlocked");
    } else {
      btn.textContent = "🔒 Admin";
      btn.setAttribute("aria-label", "Admin লগইন");
      btn.classList.remove("unlocked");
    }
  }

  adminElements.forEach(el => {
    el.style.display = isAdmin() ? "block" : "none";
  });
}

document.addEventListener("DOMContentLoaded", () => {
  updateAdminUI();
  const btn = document.getElementById("admin-toggle-btn");
  if (btn) {
    btn.addEventListener("click", () => {
      if (isAdmin()) {
        sessionStorage.removeItem("aruni_admin");
        updateAdminUI();
      } else {
        const pin = prompt("অ্যাডমিন পিন দিন:");
        if (pin === CONFIG.ADMIN_PIN) {
          sessionStorage.setItem("aruni_admin", "true");
          updateAdminUI();
        } else if (pin !== null) {
          alert("ভুল পিন দিয়েছেন!");
        }
      }
    });
  }
});
