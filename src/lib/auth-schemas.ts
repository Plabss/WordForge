import { z } from 'zod';
import { ExportBundleSchema } from './schemas';

export const EmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .email('Please enter a valid email address');

export const PasswordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .max(128, 'Password must be 128 characters or fewer')
  .regex(/[A-Za-z]/, 'Password must include at least one letter')
  .regex(/[0-9]/, 'Password must include at least one number');

export const SignUpSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters')
    .max(80, 'Name must be 80 characters or fewer'),
  email: EmailSchema,
  password: PasswordSchema,
});

export const LoginSchema = z.object({
  email: EmailSchema,
  password: z.string().min(1, 'Password is required'),
});

export const ForgotPasswordSchema = z.object({
  email: EmailSchema,
});

export const ResetPasswordSchema = z.object({
  token: z.string().min(16, 'Invalid or missing reset token'),
  password: PasswordSchema,
});

export const VerifyEmailSchema = z.object({
  token: z.string().min(16, 'Invalid or missing verification token'),
});

export const ResendVerificationSchema = z.object({
  email: EmailSchema,
});

export const SyncPushSchema = z.object({
  bundle: ExportBundleSchema,
});
