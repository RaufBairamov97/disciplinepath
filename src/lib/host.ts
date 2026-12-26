/** Set in netlify.toml. On Lovable it is missing, and Lovable's own services work there. */
export const SOCIAL_SETTING = import.meta.env["VITE_SOCIAL_LOGINS"] as string | undefined;

/** Translations run through Lovable, so they are only offered there. */
export const ON_LOVABLE = SOCIAL_SETTING === undefined;
