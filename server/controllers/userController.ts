import type { Response } from 'express';
import type { AuthenticatedRequest } from '../middleware/auth';
import { HttpError } from '../middleware/errorHandler';
import { store } from '../services/store';
import { hashPassword, sanitizeUser, verifyPassword } from '../utils/security';
import { changePasswordSchema, updateProfileSchema } from '../utils/validators';

export async function updateProfile(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const data = updateProfileSchema.parse(req.body);

  const user = await store.findUserById(req.user.id, true);
  if (!user) throw new HttpError(404, 'Account not found.');

  // Changing email requires current password verification
  if (data.email && data.email !== user.email) {
    if (!data.currentPassword) {
      throw new HttpError(
        400,
        'Enter your current password to update your email address.'
      );
    }
    const verified = await verifyPassword(data.currentPassword, user.passwordHash);
    if (!verified) {
      throw new HttpError(401, 'Current password is incorrect.');
    }
    const existing = await store.findUserByEmail(data.email);
    if (existing && existing.id !== user.id) {
      throw new HttpError(409, 'This email address is already registered.');
    }
  }

  const patch: {
    name?: string;
    email?: string;
    currency?: string;
    theme?: 'light' | 'dark';
  } = {};
  if (data.name !== undefined) patch.name = data.name;
  if (data.email !== undefined) patch.email = data.email;
  if (data.currency !== undefined) patch.currency = data.currency;
  if (data.theme !== undefined) patch.theme = data.theme;

  const updated = await store.updateUser(req.user.id, patch);
  if (!updated) throw new HttpError(404, 'Account not found.');

  res.status(200).json({ user: sanitizeUser(updated) });
}

export async function changePassword(
  req: AuthenticatedRequest,
  res: Response
): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required.');
  const data = changePasswordSchema.parse(req.body);

  const user = await store.findUserById(req.user.id, true);
  if (!user) throw new HttpError(404, 'Account not found.');

  const verified = await verifyPassword(data.currentPassword, user.passwordHash);
  if (!verified) {
    throw new HttpError(401, 'Current password is incorrect.');
  }

  if (data.currentPassword === data.newPassword) {
    throw new HttpError(
      400,
      'New password must be different from your current password.'
    );
  }

  const passwordHash = await hashPassword(data.newPassword);
  await store.updateUser(req.user.id, { passwordHash });

  res.status(200).json({ message: 'Password updated successfully.' });
}
