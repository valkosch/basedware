<script lang="ts">
  import { page } from "$app/state";
  import { onMount } from "svelte";
  import { slide } from "svelte/transition";

  import AppCard from "#lib/apps/AppCard.svelte";
  import { applications } from "#lib/apps/index.ts";
  import Button from "#lib/Button.svelte";
  import Card from "#lib/Card.svelte";
  import { Platform, platforms } from "#lib/platforms/index.ts";
  import Toast from "#lib/Toast.svelte";
  import { zxcvbn } from "#lib/zxcvbn.ts";

  import { register } from "./register.remote";
  import { registerSchema } from "./schema";

  let currentStep = $state(1);

  const goToStep = (step: number) => (currentStep = step);

  const { JID, _password, token } = register.fields;
  const passwordResult = $derived(
    zxcvbn.check(_password.value() ?? "", [JID.value() ?? ""]),
  );
  const passwordStrength = $derived(passwordResult.score);
  const passwordFeedback = $derived(
    passwordResult.feedback.suggestions.join("\n"),
  );
  const passwordStrengthColors = [
    "bg-red-500",
    "bg-orange-500",
    "bg-yellow-500",
    "bg-green-500",
    "bg-blue-500",
  ];
  const passwordStrengthColor = $derived(
    passwordStrengthColors[passwordStrength] ?? "bg-gray-500",
  );
  const passwordStrengthBarWidth = $derived(((passwordStrength + 1) / 5) * 100);

  const formIssues = $derived(register.fields.allIssues() ?? []);
  let toastError = $state<string | null>(null);
  let toastKey = $state(0);

  function detectOS(): Platform | undefined {
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes("win")) return Platform.Windows;
    if (ua.includes("android")) return Platform.Android;
    if (ua.includes("linux")) return Platform.Linux;
    if (ua.includes("iphone") || ua.includes("ipad")) return Platform.iOS;
    if (ua.includes("mac")) return Platform.macOS;
    return undefined;
  }

  let userOS: Platform | undefined = $state.raw(undefined);
  let filterOS: Platform | "All platforms" = $state.raw("All platforms");

  onMount(() => {
    userOS = detectOS();
    if (userOS) filterOS = userOS;
  });

  const filteredApplications = $derived.by(() => {
    if (filterOS === "All platforms") {
      return applications;
    }
    return applications.filter((app) =>
      app.platforms.some((platform) => platform === filterOS),
    );
  });
</script>

{#snippet errors(issues: { message: string }[] | undefined)}
  {#each issues ?? [] as issue (issue.message)}
    <p class="nb-label mt-2 block text-sm text-red-500">{issue.message}</p>
  {/each}
{/snippet}

<svelte:head>
  <title>Register - ALTERCOM.</title>
  <meta
    name="description"
    content="Create your Jabbra ID and get set up with an XMPP client to start chatting on decentralized, open platforms."
  />
</svelte:head>

<div class="flex min-h-full flex-col px-6 py-12 lg:px-8">
  <div class="timeline md:w-3/4">
    <div class="timeline-item">
      <div class="timeline-dot"></div>
      {#if currentStep == 1}
        <div transition:slide>
          <span class="timeline-step bg-blue-800">Step 1:</span>
          <h3 class="timeline-title">Create Your Account</h3>
          <p class="timeline-text">
            Your Jabbra ID is your unique identifier on the platform. It should
            be memorable and easy to share with others.
          </p>
          <Card class="mt-10 bg-white dark:bg-mist-800">
            {#if register.result?.message}
              <Toast class="nb-toast-success" icon="✓">
                {register.result.message}
              </Toast>
            {:else if formIssues.length}
              {#key toastKey}
                <Toast class="nb-toast-error" icon="✗">
                  {formIssues[0].message}
                </Toast>
              {/key}
            {/if}
            <form
              class="space-y-6"
              {...register
                .preflight(registerSchema)
                .enhance(async ({ submit }) => {
                  await submit();
                  if (formIssues.length > 0) {
                    toastKey += 1;
                    return;
                  }
                  if (register.result) {
                    setTimeout(() => goToStep(2), 1750);
                  }
                })}
            >
              <div>
                <label for="JID" class="nb-label block">Jabbra ID</label>
                <div class="mt-2">
                  <div
                    class="flex flex-row flex-wrap items-center justify-center gap-2"
                  >
                    <input
                      id="JID"
                      {...JID.as("text")}
                      placeholder="Enter your Jabbra ID"
                      class="nb-input block min-w-40 flex-1 text-sm placeholder:text-sm"
                    />
                    <div
                      class="font-weight-700 m-0 block text-sm text-gray-600 dark:text-gray-400"
                    >
                      @basedware.xyz
                    </div>
                  </div>
                </div>
                {@render errors(JID.issues())}
              </div>

              <div>
                <label for="_password" class="nb-label block">Password</label>
                <div class="mt-2">
                  <input
                    id="_password"
                    {..._password.as("password")}
                    class="nb-input block w-full text-sm placeholder:text-sm"
                    autocomplete="new-password"
                    placeholder="Enter your password"
                  />
                </div>
                {@render errors(_password.issues())}
                <div class="mt-2 h-2 w-full bg-gray-200">
                  <div
                    class={["h-full", passwordStrengthColor]}
                    style:width="{passwordStrengthBarWidth}%"
                  ></div>
                </div>
                <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
                  {passwordFeedback}
                </p>
              </div>

              <div>
                <label for="token" class="nb-label block">
                  Invitation Token
                </label>
                <div class="mt-2">
                  <input
                    id="token"
                    {...token.as("text", page.url.searchParams.get("t") ?? "")}
                    readonly
                    class="nb-input block w-full text-sm text-gray-600 placeholder:text-sm dark:text-gray-400"
                  />
                </div>
                {@render errors(token.issues())}
              </div>

              <Button
                type="submit"
                class="btn-blue disabled:cursor-not-allowed disabled:bg-gray-500 disabled:opacity-50"
                disabled={!!register.pending}
              >
                {register.pending ? "Submitting..." : "Register"}
              </Button>
            </form>
          </Card>
        </div>
      {/if}
    </div>
    <div class="timeline-item">
      <div class="timeline-dot"></div>
      {#if currentStep == 2}
        <div transition:slide>
          <span class="timeline-step bg-purple-800">Step 2:</span>
          <h3 class="timeline-title">Choose a Client and Download it</h3>
          <p class="timeline-text">
            After registering, you can choose a Jabber client that suits your
            needs. Since XMPP is an open protocol, there are many clients
            available for different platforms. Here is our recommendation:
          </p>
          {#if userOS}
            <div class="flex flex-row items-center gap-2">
              <p>Your detected platform: {userOS.name}</p>
              <userOS.icon size={24} />
            </div>
          {/if}
          <label for="platform-filter" class="sr-only">
            Filter clients by platform
          </label>
          <select
            id="platform-filter"
            bind:value={filterOS}
            class="nb-select ml-auto bg-white dark:bg-mist-800"
          >
            <option value="All platforms">All Platforms</option>
            {#each platforms as platform (platform.name)}
              <option value={platform}>{platform.name}</option>
            {/each}
          </select>

          <div
            class="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3"
          >
            {#each filteredApplications as app (app.name)}
              <AppCard {app} />
            {/each}
          </div>
          <Button class="btn-yellow mt-5" onclick={() => goToStep(3)}>
            I have a client! Whats next?
          </Button>
        </div>
      {/if}
    </div>
    <div class="timeline-item">
      <div class="timeline-dot"></div>
      {#if currentStep == 3}
        <div transition:slide>
          <span class="timeline-step bg-rose-800">Step 3:</span>
          <h3 class="timeline-title">Say Hello!</h3>
          <p class="timeline-text">
            Once you've downloaded and set up your client, you can login with
            your registered account and start chatting with your friends and
            family. Enjoy your new Jabbra ID!
          </p>
          <p class="timeline-text">
            You will also receive a little welcome message from us to get you
            started. If you have any questions or need help, feel free to reach
            out to me.
          </p>
        </div>

        <Button class="btn-pink mt-5" onclick={() => goToStep(2)}>
          Go back
        </Button>
      {/if}
    </div>
  </div>
</div>
