/**
 * One-time privacy migration.
 *
 * The shipped app never wrote sample/seed herds, counts, positions or photos into
 * storage (the only personal strings were grey placeholder hints in the "Сүрэг нэмэх"
 * form, which are not saved). So there are no seeded records to recognise, and this
 * migration deliberately deletes nothing: every stored record was entered by the
 * person using that phone. It only records that it ran, once per device.
 */
const FLAG = "malchin.privacy.migration.v1";

export function runPrivacyMigration(storage = globalThis.localStorage) {
  try {
    if (!storage || storage.getItem(FLAG)) return { ran: false, removed: 0 };
    storage.setItem(FLAG, new Date().toISOString());
    return { ran: true, removed: 0 };
  } catch {
    return { ran: false, removed: 0 };
  }
}
