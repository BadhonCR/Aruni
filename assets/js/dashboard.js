async function loadDashboardData() {
  const loader = document.getElementById("loading-spinner");
  const summarySec = document.getElementById("summary-section");
  const infoBar = document.getElementById("info-bar");
  const balanceSec = document.getElementById("balance-section");

  loader.style.display = "block";
  summarySec.style.display = "none";
  infoBar.style.display = "none";
  balanceSec.style.display = "none";

  const data = await fetchMessData();
  if (!data) return;

  const members = data.members || [];   // [Name, Deposit]
  const bazaar = data.bazaar || [];     // [Date, Shopper, Items, Amount]
  const meals = data.meals || [];       // [Date, MemberName, MealCount]
  const fixedCosts = data.fixed || [];  // [Title, Amount]

  // ১. মোট বাজার ও ফিক্সড খরচ হিসাব
  const totalBazaar = bazaar.reduce((sum, row) => sum + (parseFloat(row[3]) || 0), 0);
  const totalFixed = fixedCosts.reduce((sum, row) => sum + (parseFloat(row[1]) || 0), 0);

  // ২. মোট মিল হিসাব
  const totalMeals = meals.reduce((sum, row) => sum + (parseFloat(row[2]) || 0), 0);

  // ৩. মিল রেট ও জনপ্রতি ফিক্সড খরচ
  const mealRate = totalMeals > 0 ? (totalBazaar / totalMeals) : 0;
  const memberCount = members.length;
  const perHeadFixed = memberCount > 0 ? (totalFixed / memberCount) : 0;

  // ৪. প্রতিটি সদস্যের ব্যক্তিগত হিসাব
  let totalDeposit = 0;
  const tbody = document.getElementById("member-balance-tbody");
  tbody.innerHTML = "";

  if (members.length === 0) {
    tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; color:var(--muted);">কোনো সদস্যের তথ্য পাওয়া যায়নি।</td></tr>`;
  } else {
    members.forEach(member => {
      const name = member[0];
      const deposit = parseFloat(member[1]) || 0;
      totalDeposit += deposit;

      // ওই সদস্যের মোট মিল বের করা
      const memberMeals = meals
        .filter(m => m[1] === name)
        .reduce((sum, m) => sum + (parseFloat(m[2]) || 0), 0);

      const memberMealCost = memberMeals * mealRate;
      const memberTotalCost = memberMealCost + perHeadFixed;
      const balance = deposit - memberTotalCost;

      const statusText = balance >= 0
        ? `<span class="text-green">+ ৳ ${balance.toFixed(0)} (পাবে)</span>`
        : `<span class="text-red">- ৳ ${Math.abs(balance).toFixed(0)} (দিবে)</span>`;

      const rowHTML = `
        <tr>
          <td><strong>${name}</strong></td>
          <td>৳ ${deposit.toFixed(0)}</td>
          <td>${memberMeals}</td>
          <td>৳ ${memberMealCost.toFixed(0)}</td>
          <td>৳ ${perHeadFixed.toFixed(0)}</td>
          <td><strong>৳ ${memberTotalCost.toFixed(0)}</strong></td>
          <td>${statusText}</td>
        </tr>
      `;
      tbody.insertAdjacentHTML("beforeend", rowHTML);
    });
  }

  // ৫. সামারি কার্ড আপডেট
  const cashInHand = totalDeposit - (totalBazaar + totalFixed);

  document.getElementById("total-deposit").textContent = `৳ ${totalDeposit.toFixed(0)}`;
  document.getElementById("total-bazaar").textContent = `৳ ${totalBazaar.toFixed(0)}`;
  document.getElementById("total-meals").textContent = totalMeals;
  document.getElementById("meal-rate").textContent = `৳ ${mealRate.toFixed(2)}`;
  document.getElementById("total-fixed").textContent = `৳ ${totalFixed.toFixed(0)}`;
  document.getElementById("per-head-fixed").textContent = `৳ ${perHeadFixed.toFixed(0)}`;
  
  const cashEl = document.getElementById("cash-in-hand");
  cashEl.textContent = `৳ ${cashInHand.toFixed(0)}`;
  cashEl.className = cashInHand >= 0 ? "text-green" : "text-red";

  loader.style.display = "none";
  summarySec.style.display = "grid";
  infoBar.style.display = "flex";
  balanceSec.style.display = "block";
}

document.addEventListener("DOMContentLoaded", loadDashboardData);
