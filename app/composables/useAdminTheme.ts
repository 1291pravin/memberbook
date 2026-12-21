/**
 * Admin look: "day" (light, default) or "night" (dark). Kept in a cookie so the
 * server renders the right colours on the first paint (no flash).
 */
export function useAdminTheme() {
  const theme = useCookie<"day" | "night">("mb_admin_theme", {
    default: () => "day",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
    path: "/",
  });
  const night = computed(() => theme.value === "night");
  function toggle() {
    theme.value = night.value ? "day" : "night";
  }
  return { theme, night, toggle };
}
