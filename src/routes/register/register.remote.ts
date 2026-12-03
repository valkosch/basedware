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
  } catch(err) {
    console.error('[register] Failed to reach Prosody registration endpoint', {
			jid: JID,
			error: err instanceof Error ? err.message : String(err),
      url: new URL('/register_api/register', PROSODY_HOST).toString()
		});
    invalid(SERVER_ERROR_MESSAGE);
  }

  if (response.ok) return { message: 'Registered successfully.' };
  if (response.status === StatusCodes.NOT_FOUND) {
    console.warn('[register] Invalid or expired token', { jid: JID, status: response.status });
    invalid('The provided token is not valid or expired. Try again.');
  }
  if (response.status === StatusCodes.CONFLICT) {
    console.warn('[register] JID already registered', { jid: JID, status: response.status });
    invalid('The provided JID is already registered. Try again.');
  }

  const bodyText = await response.text().catch(() => '');
	console.error('[register] Unexpected Prosody response', {
		jid: JID,
		status: response.status,
		body: bodyText.slice(0, 500)
	});
  return invalid(SERVER_ERROR_MESSAGE);
});
