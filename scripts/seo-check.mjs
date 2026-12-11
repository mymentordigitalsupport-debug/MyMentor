const base = (process.env.SEO_BASE_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const routes = ["/", "/about", "/about/craig-petersen", "/articles", "/books", "/courses", "/courses/uprooting-drug-abuse", "/faq", "/contact", "/editorial-policy", "/privacy", "/terms", "/threads", "/robots.txt", "/sitemap.xml", "/llms.txt"];
let failed = false;
for (const route of routes) {
  try {
    const response = await fetch(`${base}${route}`);
    const body = await response.text();
    const isText = route.endsWith(".txt") || route.endsWith(".xml");
    const ok = response.status === 200 && (isText || /<title>[^<]+<\/title>/i.test(body));
    console.log(`${ok ? "PASS" : "FAIL"} ${response.status} ${route}`);
    if (!ok) failed = true;
  } catch (error) {
    failed = true;
    console.error(`FAIL ${route}: ${error instanceof Error ? error.message : error}`);
  }
}
if (failed) process.exitCode = 1;
