import { and, eq, inArray, max } from "drizzle-orm";

export default defineEventHandler(async (event) => {
  const access = event.context.access;
  const body = await readBody(event);

  // Validation
  // An empty prefix gives plain numbers (1, 2, 3…), as most libraries use.
  const prefix = typeof body.prefix === "string" ? body.prefix.trim() : "";
  if (prefix.length > 10) {
    throw createError({
      statusCode: 400,
      statusMessage: "Prefix is too long",
    });
  }

  const startNumber = parseInt(body.startNumber);
  const endNumber = parseInt(body.endNumber);

  if (!Number.isInteger(startNumber) || !Number.isInteger(endNumber)) {
    throw createError({
      statusCode: 400,
      statusMessage: "Start and end numbers must be integers",
    });
  }

  if (startNumber > endNumber) {
    throw createError({
      statusCode: 400,
      statusMessage: "Start number must be less than or equal to end number",
    });
  }

  if (startNumber < 0 || endNumber - startNumber + 1 > 300) {
    throw createError({
      statusCode: 400,
      statusMessage: "Cannot create more than 300 seats at once",
    });
  }

  // Get next display order
  const [result] = await db
    .select({ maxOrder: max(schema.librarySeats.displayOrder) })
    .from(schema.librarySeats)
    .where(eq(schema.librarySeats.orgId, access.orgId));
  let displayOrder = (result.maxOrder || 0) + 1;

  // Generate seats
  const seatsToCreate = [];
  for (let i = startNumber; i <= endNumber; i++) {
    seatsToCreate.push({
      orgId: access.orgId,
      seatNumber: `${prefix}${i}`,
      seatLabel: null,
      timePreference: body.timePreference || null,
      genderPreference: body.genderPreference || null,
      displayOrder: displayOrder++,
      notes: null,
      createdAt: new Date().toISOString(),
    });
  }

  // Refuse seat numbers that already exist (active seats only; deleted
  // seats are soft-deleted and their numbers can be reused).
  const requestedNumbers = seatsToCreate.map((s) => s.seatNumber);
  const duplicates = await db
    .select({ seatNumber: schema.librarySeats.seatNumber })
    .from(schema.librarySeats)
    .where(and(
      eq(schema.librarySeats.orgId, access.orgId),
      eq(schema.librarySeats.isActive, true),
      inArray(schema.librarySeats.seatNumber, requestedNumbers),
    ));
  if (duplicates.length > 0) {
    const list = duplicates.slice(0, 5).map((d) => d.seatNumber).join(", ");
    throw createError({
      statusCode: 409,
      statusMessage: `Seat numbers already exist: ${list}${duplicates.length > 5 ? "…" : ""}`,
    });
  }

  // Bulk insert in chunks — D1 limits bound parameters to 100 per query
  // Each row has 9 params, so max 10 rows per chunk (90 params)
  const CHUNK_SIZE = 10;
  const chunks: (typeof seatsToCreate)[] = [];
  for (let i = 0; i < seatsToCreate.length; i += CHUNK_SIZE) {
    chunks.push(seatsToCreate.slice(i, i + CHUNK_SIZE));
  }

  const results = await db.batch(
    chunks.map((chunk) =>
      db.insert(schema.librarySeats).values(chunk).returning()
    )
  );
  const seats = results.flat();


  // Auto-complete onboarding step
  await autoCompleteOnboardingStep(access.orgId, 'businessSetupCompleted');

  return { seats, count: seats.length };
});
