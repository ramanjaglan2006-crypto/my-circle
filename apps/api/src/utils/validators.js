const { z } = require('zod');
const { badRequest } = require('./errors');

const uuidSchema = z.string().uuid('Must be a valid UUID.');

const privacySchema = z.enum(['open', 'approval'], {
  errorMap: () => ({ message: 'Privacy setting must be either "open" or "approval".' }),
});

const emailSchema = z
  .string()
  .trim()
  .min(3, 'Email is required.')
  .max(254, 'Email must be 254 characters or fewer.')
  .email('Enter a valid email address.')
  .transform((val) => val.toLowerCase());

const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters long.')
  .max(128, 'Password must be 128 characters or fewer.');

const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Name is required.')
    .max(100, 'Name must be 100 characters or fewer.'),
  email: emailSchema,
  password: passwordSchema,
  bio: z.string().trim().max(500, 'Bio must be 500 characters or fewer.').optional().default(''),
  location: z
    .string()
    .trim()
    .max(120, 'Location must be 120 characters or fewer.')
    .optional()
    .default(''),
  privacySetting: privacySchema.optional().default('open'),
});

const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, 'Password is required.').max(128, 'Invalid credentials.'),
});

const updateProfileSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(1, 'Name cannot be empty.')
      .max(100, 'Name must be 100 characters or fewer.')
      .optional(),
    bio: z.string().trim().max(500, 'Bio must be 500 characters or fewer.').optional(),
    location: z.string().trim().max(120, 'Location must be 120 characters or fewer.').optional(),
    privacySetting: privacySchema.optional(),
  })
  .refine(
    (data) =>
      data.name !== undefined ||
      data.bio !== undefined ||
      data.location !== undefined ||
      data.privacySetting !== undefined,
    { message: 'Provide at least one profile field to update.' }
  );

const createRelationshipSchema = z.object({
  targetUserId: uuidSchema,
});

const searchUsersQuerySchema = z.object({
  q: z.string().trim().max(100, 'Search query must be 100 characters or fewer.').optional().default(''),
  limit: z.coerce.number().int().min(1).max(50).optional().default(24),
  offset: z.coerce.number().int().min(0).max(5000).optional().default(0),
});

const activityQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

function parseOrThrow(schema, input) {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const details = parsed.error.issues.map((issue) => ({
      field: issue.path.join('.') || 'body',
      message: issue.message,
    }));
    throw badRequest(details[0]?.message || 'Validation failed.', details, 'VALIDATION_ERROR');
  }
  return parsed.data;
}

module.exports = {
  uuidSchema,
  registerSchema,
  loginSchema,
  updateProfileSchema,
  createRelationshipSchema,
  searchUsersQuerySchema,
  activityQuerySchema,
  parseOrThrow,
};
