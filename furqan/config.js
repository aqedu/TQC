// Madrasa Darul Furqan. Supabase project URL and PUBLISHABLE key only; never a secret key (this repository is public).
const CONFIG = {
  // Admission Officer role, test papers, final results (needs update_4.0.sql).
  v4: true,
  code: "Darul Furqan", apk: "https://github.com/aqedu/TQC/releases/latest/download/DarulFurqan.apk",
  colors: { navy: "#0a1f55", brand: "#0c3487", accent: "#f6c65b" },
  // The madrasa's own donation receipt design (donations.js).
  // Short receipt form: three ways to pay, a Madrasa fund, no account numbers (needs update_6.2.sql).
  simplePay: true,
  receipt: {
    phone: "03024958001", bank: "U.B.L.  PK80UNIL0109000254576625", jazz: "JAZZ CASH  03024958001",
    ur: { name: "مدرسہ دارالفرقان و مدرسہ خدیجۃ الکبریٰ للبنین والبنات", address: "آبادی خالق آباد جسوکے شیلر حجرہ شاہ مقیم ضلع اوکاڑہ", head: "حافظ عبدالرحمن اسحق", title: "(فاضل مدینہ یونیورسٹی، سعودی عرب)" },
    en: { name: "Madrasa Darul Furqan & Madrasa Khadija-tul-Kubra", address: "Abadi Khaliqabad, Jassoke Sheller, Hujra Shah Muqeem, District Okara", head: "Hafiz Abdul Rehman Ishaq", title: "(Graduate of Madinah University, KSA)" }
  },
  school: {
    en: { name: "Madrasa Darul Furqan", address: "Abadi Khaliqabad, Jassoke Sheller, Hujra Shah Muqeem, Tehsil Depalpur, District Okara." },
    ur: { name: "مدرسہ دارالفرقان", address: "آبادی خالق آباد، جسوکے شیلر، حجرہ شاہ مقیم، تحصیل دیپالپور، ضلع اوکاڑہ" }
  },
  url: "https://frgwjtpiqoqrpglmdukk.supabase.co",
  key: "sb_publishable_QVYspGZ7M_uBcDsR1_FilQ_G6Ut0bDI"
};
// The same "cream glass" look as TQC (cream.css).
document.documentElement.classList.add("cream");
document.querySelector("meta[name=theme-color]").content = "#f6f2ed";
