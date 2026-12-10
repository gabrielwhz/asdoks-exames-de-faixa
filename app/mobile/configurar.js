const fs = require("fs");

let url = (process.env.SITE_URL || "").trim();

if (!/^https:\/\/.+/.test(url)) {
  console.error("Defina SITE_URL com o endereço do site (começando com https://).");
  process.exit(1);
}

if (!url.endsWith("/")) {
  url += "/";
}

const host = new URL(url).host;

const config = {
  appId: "br.com.examedefaixa.app",
  appName: "Exame de Faixa",
  webDir: "www",
  server: {
    url,
    androidScheme: "https",
    allowNavigation: [host, "*.supabase.co", "cdn.jsdelivr.net", "fonts.googleapis.com", "fonts.gstatic.com"],
    errorPath: "offline.html"
  },
  android: { allowMixedContent: false },
  ios: { contentInset: "never" },
  plugins: {
    StatusBar: { overlaysWebView: false, style: "DARK", backgroundColor: "#15203B" }
  }
};

fs.writeFileSync("capacitor.config.json", JSON.stringify(config, null, 2));
fs.writeFileSync("www/site.js", `window.SITE_URL = ${JSON.stringify(url)};\n`);
console.log("capacitor.config.json criado para", url);
