const CONFIG = {
  SCRIPT_URL: "https://script.google.com/macros/s/AKfycbxnGAaTZA0rdM4Ggfe5ZqGRcMruRBzYIxGpvSyYecclu7oFBBpCStGpD2ieYpB7S58m/exec",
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
    if (isAdmin()) {
      btn.textContent = "🔓 Admin Active (Logout)";
      btn.classList.add("unlocked");
    } else {
      btn.textContent = "🔒 Admin Login";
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
