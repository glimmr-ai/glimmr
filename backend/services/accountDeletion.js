import User from '../models/User.js';
import StyleSession from '../models/StyleSession.js';
import NailDesign from '../models/NailDesign.js';
import HennaDesign from '../models/HennaDesign.js';
import DesignRating from '../models/DesignRating.js';
import UsageLog from '../models/UsageLog.js';
import ArtistSubmission from '../models/ArtistSubmission.js';
import NailSalon from '../models/NailSalon.js';
import { deleteStoredImage } from './imageGeneration.js';

export const DELETION_GRACE_DAYS = 30;
const PURGE_INTERVAL_MS = 24 * 60 * 60 * 1000;

/**
 * Lock the account and schedule it for permanent deletion. Shared designs are
 * made private right away so public links stop working immediately.
 */
export async function scheduleAccountDeletion(user) {
  const now = new Date();
  const scheduledFor = new Date(now.getTime() + DELETION_GRACE_DAYS * 24 * 60 * 60 * 1000);

  user.deletion = { requestedAt: now, scheduledFor };
  await user.save();

  await Promise.all([
    NailDesign.updateMany({ userId: user._id }, { $set: { isPublic: false } }),
    HennaDesign.updateMany({ userId: user._id }, { $set: { isPublic: false } })
  ]);

  console.log(`[User: ${user._id}] Account deletion scheduled for ${scheduledFor.toISOString()}`);
  return scheduledFor;
}

// Collect every string in a document so stored image refs are found wherever
// they're nested (input photos, generated designs, edit history, ...).
function collectStrings(value, out = []) {
  if (typeof value === 'string') {
    out.push(value);
  } else if (Array.isArray(value)) {
    value.forEach(v => collectStrings(v, out));
  } else if (value && Object.getPrototypeOf(value) === Object.prototype) { // skip ObjectId, Date, etc.
    Object.values(value).forEach(v => collectStrings(v, out));
  }
  return out;
}

/**
 * Permanently delete a user and everything tied to them. Usage logs and
 * directory submissions are kept but unlinked from the user.
 */
export async function purgeUser(userId) {
  const [sessions, nailDesigns, hennaDesigns] = await Promise.all([
    StyleSession.find({ userId }).select('photos').lean(),
    NailDesign.find({ userId }).lean(),
    HennaDesign.find({ userId }).lean()
  ]);

  // Outfit analyses are cached by photo hash and can be reused across users,
  // so only the user's own uploaded photos are deleted for style sessions.
  // Nail/henna designs are never shared, so all their stored images go.
  const refs = new Set([
    ...sessions.flatMap(s => s.photos || []),
    ...collectStrings(nailDesigns),
    ...collectStrings(hennaDesigns)
  ]);

  let filesDeleted = 0;
  for (const ref of refs) {
    try {
      if (await deleteStoredImage(ref)) filesDeleted++;
    } catch (error) {
      console.warn(`[User: ${userId}] Failed to delete file ${ref}:`, error.message);
    }
  }

  await Promise.all([
    StyleSession.deleteMany({ userId }),
    NailDesign.deleteMany({ userId }),
    HennaDesign.deleteMany({ userId }),
    DesignRating.deleteMany({ userId }),
    UsageLog.updateMany({ userId }, { $unset: { userId: 1 } }),
    ArtistSubmission.updateMany({ submittedBy: userId }, { $unset: { submittedBy: 1 } }),
    NailSalon.updateMany({ submittedBy: userId }, { $unset: { submittedBy: 1 } })
  ]);

  // Delete the user last so a failure part-way is retried on the next run.
  await User.deleteOne({ _id: userId });

  console.log(`[User: ${userId}] Account purged (${filesDeleted} files deleted)`);
}

export async function purgeExpiredAccounts() {
  const users = await User.find({ 'deletion.scheduledFor': { $lte: new Date() } }).select('_id');
  for (const { _id } of users) {
    try {
      await purgeUser(_id);
    } catch (error) {
      console.error(`[User: ${_id}] Account purge failed:`, error);
    }
  }
  return users.length;
}

export function startAccountPurgeScheduler() {
  const run = () => purgeExpiredAccounts().catch(error => {
    console.error('Account purge run failed:', error);
  });
  setTimeout(run, 60 * 1000); // first run shortly after startup
  setInterval(run, PURGE_INTERVAL_MS);
}
