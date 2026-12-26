/** The site's own address. Netlify sets URL by itself; SITE_URL can override it. */
export const siteUrl = () =>
  process.env["SITE_URL"] || process.env["URL"] || "https://dspn.lovable.app";
