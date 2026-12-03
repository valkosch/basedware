//import { dev } from '$app/env';
import { PROSODY_HOST } from '$app/env/private';
import { form } from '$app/server';
import { invalid } from '@sveltejs/kit';
import { StatusCodes } from 'http-status-codes';

import { registerSchema } from './schema';

const SERVER_ERROR_MESSAGE = 'An internal server error occurred. Try again later.';

export const register = form(registerSchema, async ({ JID, _password, token }) => {
  //if (dev) return { message: 'Registered successfully.' };

  let response: Response;
  try {
    response = await fetch(new URL('/register_api/register', PROSODY_HOST), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username: JID, password: _password, token }),
    });
  } catch {
    invalid(SERVER_ERROR_MESSAGE);
  }

  if (response.ok) return { message: 'Registered successfully.' };
  if (response.status === StatusCodes.NOT_FOUND) invalid('The provided token is not valid or expired. Try again.');
  if (response.status === StatusCodes.CONFLICT) invalid('The provided JID is already registered. Try again.');
  return invalid(SERVER_ERROR_MESSAGE);
});
