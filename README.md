# sv

Everything you need to build a Svelte project, powered by [`sv`](https://github.com/sveltejs/cli).

## Creating a project

If you're seeing this, you've probably already done this step. Congrats!

```sh
# create a new project
npx sv create my-app
```

To recreate this project with the same configuration:

```sh
# recreate this project
bun x sv@0.16.3 create --template minimal --types ts --install bun my-app
```

## Developing

Once you've created a project and installed dependencies with `npm install` (or `pnpm install` or `yarn`), start a development server:

```sh
npm run dev

# or start the server and open the app in a new browser tab
npm run dev -- --open
```

## Building

To create a production version of your app:

```sh
npm run build
```

You can preview the production build with `npm run preview`.

> To deploy your app, you may need to install an [adapter](https://svelte.dev/docs/kit/adapters) for your target environment.

## Testing registration against a local Prosody

Starts a throwaway Prosody (HTTP API on port 5280) built from [dev/prosody/Containerfile](dev/prosody/Containerfile), with the invite-based registration API the `/register` page calls:

```sh
docker build -t basedware-prosody dev/prosody && docker run -d --rm --name basedware-prosody -p 5280:5280 basedware-prosody
```

Create an invite token, then open `/register?t=<token>` (the token is the part after `preauth=`):

```sh
docker exec basedware-prosody prosodyctl shell invite create_account localhost
```

Set `PROSODY_HOST=http://127.0.0.1:5280` in `.env`. When running the production build over plain HTTP, set `ORIGIN` (e.g. `ORIGIN=http://localhost:3000 bun build/index.js`): without it adapter-bun assumes HTTPS and rejects form submissions with a 403 ("Cross-site remote requests are forbidden"). Behind a TLS proxy set `ORIGIN` to the public URL or `PROTOCOL_HEADER=x-forwarded-proto`.
Stop and wipe the server with `docker stop basedware-prosody`.
