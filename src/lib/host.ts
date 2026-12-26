/** Set in netlify.toml. Without it the app runs on Lovable and uses Lovable's Google and Apple login. */
export const ON_LOVABLE = import.meta.env["VITE_OWN_SERVICES"] !== "true";
