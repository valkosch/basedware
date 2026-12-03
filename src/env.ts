import { building } from '$app/env';
import { defineEnvVars } from '@sveltejs/kit/env';

export const variables = defineEnvVars({
  PROSODY_HOST: {
    schema: (input) => {
      if (building && !input) return '';
      if (typeof input !== 'string' || !URL.canParse(input)) throw new Error('PROSODY_HOST must be a valid URL');
      return input;
    },
  },
});
