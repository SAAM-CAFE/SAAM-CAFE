import type { Request, Response, NextFunction } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { adminUsers } from '../db/schema.ts';
import { ensureSeeded, getAllowedOwnerEmails } from '../server/seed.ts';

export interface AdminAuthRequest extends Request {
  user?: DecodedIdToken;
  adminRecord?: typeof adminUsers.$inferSelect;
}

export const requireAdmin = async (
  req: AdminAuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Please sign in as admin.' });
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    return res.status(401).json({ error: 'Missing authentication token.' });
  }

  try {
    await ensureSeeded();
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email || '').trim().toLowerCase();

    if (!email || !decoded.email_verified) {
      return res.status(403).json({
        error: 'Access denied. A verified owner email is required for Admin Dashboard access.',
      });
    }

    const allowedOwners = getAllowedOwnerEmails();

    // Check existing admin_users record
    const existingRows = await db
      .select()
      .from(adminUsers)
      .where(eq(adminUsers.email, email));

    let adminRecord = existingRows[0];

    if (!adminRecord && allowedOwners.includes(email)) {
      const upserted = await db
        .insert(adminUsers)
        .values({
          uid: decoded.uid,
          email,
          displayName: decoded.name || 'Restaurant Owner',
          role: 'owner',
          isActive: true,
          lastLoginAt: new Date(),
        })
        .onConflictDoUpdate({
          target: adminUsers.email,
          set: {
            uid: decoded.uid,
            displayName: decoded.name || 'Restaurant Owner',
            isActive: true,
            lastLoginAt: new Date(),
          },
        })
        .returning();
      adminRecord = upserted[0];
    } else if (adminRecord && adminRecord.isActive) {
      const updated = await db
        .update(adminUsers)
        .set({
          uid: decoded.uid,
          displayName: decoded.name || adminRecord.displayName,
          lastLoginAt: new Date(),
        })
        .where(eq(adminUsers.id, adminRecord.id))
        .returning();
      adminRecord = updated[0];
    }

    if (!adminRecord || !adminRecord.isActive) {
      return res.status(403).json({
        error: `Access denied for ${email}. Only the authorized restaurant owner can access the Admin Dashboard.`,
      });
    }

    req.user = decoded;
    req.adminRecord = adminRecord;
    return next();
  } catch (error) {
    console.error('Admin token verification failed:', error);
    return res.status(401).json({ error: 'Invalid or expired session. Please sign in again.' });
  }
};
