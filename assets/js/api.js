async function fetchMessData() {
  try {
    const response = await fetch(CONFIG.SCRIPT_URL);
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("Data fetch error:", error);
    alert("Google Sheet থেকে ডাটা আনতে সমস্যা হচ্ছে। ইন্টারনেট সংযোগ চেক করুন।");
    return null;
  }
}

async function postMessData(payload) {
  try {
    const response = await fetch(CONFIG.SCRIPT_URL, {
      method: "POST",
      body: JSON.stringify(payload)
    });
    return await response.json();
  } catch (error) {
    console.error("Data post error:", error);
    alert("ডাটা সেভ করতে সমস্যা হয়েছে!");
    return { status: "error" };
  }
}
