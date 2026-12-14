import { parseOrgContact } from "../../utils/org-contact";
import { ORG_TYPES, createOrganization } from "../../utils/org-setup";
import { isOnboardingGoal } from "~~/shared/utils/onboarding-goal";

export default defineEventHandler(async (event) => {
  const user = await requireAuth(event);
  const body = await readBody(event);
  const { name, type } = body;

  let contact;
  try {
    contact = parseOrgContact(body.ownerWhatsapp, body.setupHelpConsent);
  } catch (error) {
    throw createError({ statusCode: 400, statusMessage: (error as Error).message });
  }

  if (!name || !type) {
    throw createError({ statusCode: 400, statusMessage: "Name and type are required" });
  }

  if (!(ORG_TYPES as readonly string[]).includes(type)) {
    throw createError({ statusCode: 400, statusMessage: "Invalid organization type" });
  }

  // One tap at sign-up: what they want first. Optional; anything else is ignored.
  const onboardingGoal = isOnboardingGoal(body.goal) ? body.goal : null;
  const org = await createOrganization({ name, type, ownerUserId: user.id, ...contact, onboardingGoal });

  await setUserSession(event, {
    user: { id: user.id, email: user.email, name: user.name },
    currentOrg: { orgId: org.id, name: org.name, slug: org.slug, type: org.type, role: "owner" },
  });

  sendWelcomeEmail(event, { to: user.email, ownerName: user.name ?? null, businessName: org.name, type: org.type, goal: onboardingGoal });

  return { org };
});
