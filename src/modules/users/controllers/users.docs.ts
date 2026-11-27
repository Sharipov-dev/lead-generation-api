import { defineApiDocs } from '../../../common/swagger/api-docs.js';
import { userResponseSchema } from '../dto/user.response.js';
import { UsersController } from './users.controller.js';

export const usersDocs = defineApiDocs(UsersController, {
  me: {
    summary: 'Current user profile (created on first call)',
    ok: userResponseSchema,
  },
  update: { summary: 'Update current user profile', ok: userResponseSchema },
});
