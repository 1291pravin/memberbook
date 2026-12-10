export default defineNuxtRouteMiddleware((to) => {
  const { loggedIn, session } = useUserSession();
  if (!loggedIn.value) {
    // Come back to the page they opened (e.g. "Pay by UPI" in a bill email) after logging in.
    return navigateTo(to.fullPath && to.fullPath !== "/dashboard" ? { path: "/login", query: { redirect: to.fullPath } } : "/login");
  }
  if (!session.value?.currentOrg) {
    return navigateTo("/onboarding");
  }
});
