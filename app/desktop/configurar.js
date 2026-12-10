const fs = require("fs");

let url = (process.env.SITE_URL || "").trim();

if (!/^https:\/\/.+/.test(url)) {
  console.error("Defina SITE_URL com o endereço do site (começando com https://).");
  process.exit(1);
}

if (!url.endsWith("/")) {
  url += "/";
}

fs.writeFileSync("site.json", JSON.stringify({ url }, null, 2));
console.log("site.json criado para", url);
