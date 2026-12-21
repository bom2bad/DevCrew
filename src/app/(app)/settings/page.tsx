// Client-only page (data comes from the browser store), so skip Next's
// instant-navigation prerender validation for this segment.
export const instant = false;

export { default } from "./client";
