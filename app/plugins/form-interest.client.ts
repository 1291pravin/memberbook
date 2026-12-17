/**
 * A visitor who looked at a membership/admission form page (the free form maker or a
 * form-format guide) came for a form. Remember that page, so after sign-up they land
 * on the online joining form (members fill in their own details) instead of being
 * asked to type members in. Only the page path is kept, in localStorage.
 */
export default defineNuxtPlugin(() => {
  const router = useRouter();
  const note = (path: string) => {
    if (!cameForAForm({ from: path })) return;
    saveSignupPrefill({ type: businessTypeForPath(path) ?? "gym", from: path.split(/[?#]/)[0] });
  };
  note(router.currentRoute.value.path);
  router.afterEach(to => note(to.path));
});
