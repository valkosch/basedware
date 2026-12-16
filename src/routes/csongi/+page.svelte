<script lang="ts">
    import { onDestroy } from "svelte";
    import Button from "#lib/Button.svelte";
    import Card from "#lib/Card.svelte";

    const TARGET_MS = 3000;
    const RELEASE_MS = 400;
    const REVEAL_MS = 1500;

    // style = halvány kártyaháttér, accent = ugyanannak a színnek az erős változata az ítélethez
    type Outcome = {
        title: string;
        quips: string[];
        style: string;
        accent: string;
    };
    let outcomeLevel = $state(0);
    const OUTCOMES: Outcome[] = [
        {
            title: "Józan",
            quips: [
                "Ilyen tiszta leheletet utoljára a Mikulás produkált 1987-ben.",
                "Valentin elégedett.",
                "Mehet még egy kör.",
                "Ha így folytatod, talán most nem lesz a WC széthányva.",
                "Nem vagy önmagad Csongi, de legalább nem vagy részeg.",
            ],
            style: "card-green",
            accent: "var(--color-green)",
        },
        {
            title: "Pityókás",
            quips: [
                "3 bejgli and forget.",
                "Alakul!",
                "Maradj közel a WC-hez!",
                "Talán ez már elég lesz.",
            ],
            style: "card-yellow",
            accent: "var(--color-yellow)",
        },
        {
            title: "Spicces",
            quips: [
                "A 'még egy utolsót' fázison már túl vagy.",
                "Es ist über für dich.",
                "Mindend út a WC-hez vezet.",
                "Befogsz okádni.",
            ],
            style: "card-orange",
            accent: "var(--color-orange)",
        },
        {
            title: "Részeg",
            quips: [
                "Ez egy szonda, nem lepárló.",
                "35 12 5 55 1 ötös lottó nyerőszámok, de úgyse fogsz rájuk emlékezni.",
                "Mit ittál Gyuluska? Bármi is, sztem elég lesz.",
                "Kicsit részeg lett a szonda is már ettől.",
            ],
            style: "card-pink",
            accent: "var(--color-pink)",
        },
    ];

    function randomIndex(n: number) {
        const max = Math.floor(0x1_0000_0000 / n) * n;
        const buf = new Uint32Array(1);
        do crypto.getRandomValues(buf);
        while (buf[0] >= max);
        return buf[0] % n;
    }

    let canvas = $state<HTMLCanvasElement>();
    let running = $state(false);
    let status = $state("");
    let totalBlow = $state(0);
    let currentBlow = $state(0);
    let levelDb = $state<number | null>(null);
    let thresholdDb = $state<number | null>(null);
    let blowState = $state<"idle" | "calibrating" | "listening">("idle");

    const blowProgress = $derived(
        Math.min((totalBlow + currentBlow) / TARGET_MS, 1),
    );
    const done = $derived(blowProgress >= 1);

    let outcome = $state<Outcome | null>(null);
    let analyzing = $state(false);
    let revealTimer: ReturnType<typeof setTimeout> | undefined;

    $effect(() => {
        if (done && running) finish();
    });

    function finish() {
        session?.stop();
        running = false;
        blowState = "idle";
        levelDb = null;
        analyzing = true;
        revealTimer = setTimeout(() => {
            outcome = OUTCOMES[randomIndex(OUTCOMES.length)];
            analyzing = false;
        }, REVEAL_MS);
    }

    const hint = $derived(
        outcome
            ? outcome.title
            : analyzing
              ? "Elemzés…"
              : done
                ? "Kész."
                : blowState === "calibrating"
                  ? "Kalibrálás..."
                  : blowState === "listening"
                    ? blowProgress > 0.5
                        ? "Még egy kicsit!"
                        : "Fújd meg jól!!"
                    : "Nyomd meg az Indítás gombot, majd fújj a mikrofonba.",
    );

    class Session {
        private ctx?: AudioContext;
        private stream?: MediaStream;
        private raf = 0;

        async start() {
            this.ctx = new AudioContext();
            const resumed = this.ctx.resume();
            status = "Mikrofon engedélyre vár…";
            this.stream = await navigator.mediaDevices.getUserMedia({
                audio: {
                    echoCancellation: false,
                    noiseSuppression: false,
                    autoGainControl: false,
                },
            });
            await resumed;
            status = this.stream.getAudioTracks()[0]?.label || "";

            const source = this.ctx.createMediaStreamSource(this.stream);
            const analyser = this.ctx.createAnalyser();
            analyser.fftSize = 2048;
            analyser.smoothingTimeConstant = 0;
            source.connect(analyser);

            let noise: number | null = null,
                threshold = 0,
                blowMs = 0,
                lastLoud = 0,
                last = performance.now();
            const calib: number[] = [];

            const freqDb = new Uint8Array(analyser.frequencyBinCount);
            const time = new Float32Array(analyser.fftSize);

            const css = getComputedStyle(canvas!);
            const ink = css.getPropertyValue("--color-ink").trim() || "#000";
            const accent =
                css.getPropertyValue("--color-pink").trim() || "#ff6b6b";

            const tick = () => {
                this.raf = requestAnimationFrame(tick);
                analyser.getByteFrequencyData(freqDb);
                analyser.getFloatTimeDomainData(time);

                const now = performance.now();
                const dt = Math.min(now - last, 1000);
                last = now;
                let sq = 0;
                for (const v of time) sq += v * v;
                const db = 10 * Math.log10(sq / time.length + 1e-12);
                levelDb = db;

                let loud = false;
                if (noise === null) {
                    blowState = "calibrating";
                    calib.push(db);
                    if (calib.length > 100) {
                        noise = calib.sort((a, b) => a - b)[calib.length >> 1];
                        threshold = noise + 25;
                        thresholdDb = threshold;
                    }
                } else {
                    blowState = "listening";
                    loud = db > (blowMs > 0 ? threshold - 10 : threshold);
                    if (loud) {
                        lastLoud = now;
                        blowMs += dt;
                    } else if (now - lastLoud > RELEASE_MS) {
                        totalBlow += blowMs;
                        blowMs = 0;
                    }
                    currentBlow = blowMs;
                }

                const c = canvas;
                if (!c) return;
                const g = c.getContext("2d");
                if (!g) return;

                const dpr = window.devicePixelRatio || 1;
                const w = c.clientWidth;
                const h = c.clientHeight;
                const pw = Math.round(w * dpr);
                const ph = Math.round(h * dpr);
                if (c.width !== pw || c.height !== ph) {
                    c.width = pw;
                    c.height = ph;
                }
                g.setTransform(dpr, 0, 0, dpr, 0, 0);
                g.clearRect(0, 0, w, h);

                const bars = 40;
                const gap = 3;
                const usable = Math.floor(freqDb.length * 0.4);
                const bw = (w - gap * (bars - 1)) / bars;

                // csendben: tömör tinta; fújásnál: pink kitöltés tinta kontúrral
                g.beginPath();
                for (let i = 0; i < bars; i++) {
                    const from = Math.floor((i / bars) * usable);
                    const to = Math.max(
                        from + 1,
                        Math.floor(((i + 1) / bars) * usable),
                    );
                    let peak = 0;
                    for (let j = from; j < to; j++)
                        peak = Math.max(peak, freqDb[j]);
                    const bh = Math.max(3, (peak / 255) * h);
                    g.rect(i * (bw + gap), h - bh, bw, bh);
                }
                g.fillStyle = loud ? accent : ink;
                g.fill();
                if (loud) {
                    g.strokeStyle = ink;
                    g.lineWidth = 1.5;
                    g.stroke();
                }
            };
            tick();
        }

        stop() {
            cancelAnimationFrame(this.raf);
            this.stream?.getTracks().forEach((t) => t.stop());
            void this.ctx?.close().catch(() => {});
        }
    }

    let session: Session | undefined;

    async function toggle() {
        if (running) {
            session?.stop();
            running = false;
            blowState = "idle";
            levelDb = null;
            return;
        }
        clearTimeout(revealTimer);
        outcome = null;
        analyzing = false;
        totalBlow = 0;
        currentBlow = 0;
        thresholdDb = null;
        session = new Session();
        try {
            await session.start();
            running = true;
        } catch (err) {
            console.error("Could not start microphone", err);
            status = `Hiba: ${err instanceof Error ? err.message : String(err)}`;
            session.stop();
        }
    }

    onDestroy(() => {
        clearTimeout(revealTimer);
        session?.stop();
    });
</script>

<svelte:head>
    <title>Szonda</title>
</svelte:head>

<section class="probe">
    <Card class={outcome ? outcome.style : "card-white"}>
        <header>
            <h1>Csongi ivó orákulum</h1>
            {#if outcome}
                <div
                    class="verdict"
                    style:--accent={outcome.accent}
                    aria-live="polite"
                >
                    <span class="verdict-label">Ítélet</span>
                    <p class="verdict-title">{outcome.title}</p>
                </div>
                <p class="detail">
                    {outcome.quips[randomIndex(outcome.quips.length)]}
                </p>
            {:else}
                <p class="hint" aria-live="polite">{hint}</p>
            {/if}
        </header>

        <div class="meter">
            <div class="readout">
                <span class="value">{Math.round(blowProgress * 100)}%</span>
            </div>
            <div
                class="track"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={Math.round(blowProgress * 100)}
            >
                <div
                    class="fill"
                    class:done
                    style:transform="scaleX({blowProgress})"
                ></div>
            </div>
        </div>

        <canvas bind:this={canvas} class:active={running}></canvas>

        <Button
            class={running ? "btn-pink" : "btn-yellow"}
            onclick={toggle}
            disabled={analyzing}
        >
            {running ? "Leállítás" : outcome ? "Új mérés" : "Indítás"}
        </Button>
    </Card>
</section>

<style>
    .probe {
        box-sizing: border-box;
        width: 100%;
        max-width: 28rem;
        min-height: 100dvh;
        margin: 0 auto;
        padding: 4rem 1.5rem;
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2.5rem;
    }

    /* fekete "címke" a címnek — teljes kontraszt, nem halványított */
    h1 {
        display: inline-block;
        font-family: var(--font-heading);
        font-weight: 700;
        font-size: 0.85rem;
        letter-spacing: 0.14em;
        text-transform: uppercase;
        margin: 0 0 1rem;
        padding: 0.2rem 0.6rem;
        background: var(--color-ink);
        color: var(--color-bg);
    }

    .hint {
        font-size: 1.375rem;
        line-height: 1.35;
        font-weight: 600;
        color: var(--color-ink);
        margin: 0;
        min-height: 2.7em; /* keep layout steady as the text changes */
    }

    /* Ítélet: erős színű blokk vastag kerettel + árnyékkal, nagy Syne betűvel */
    .verdict {
        margin: 0.25rem 0 0;
        padding: 0.75rem 1rem 0.9rem;
        background: var(--accent);
        color: var(--color-black);
        border: var(--border-thick);
        box-shadow: var(--shadow);
    }

    .verdict-label {
        display: block;
        font-family: var(--font-heading);
        font-size: 0.75rem;
        font-weight: 700;
        letter-spacing: 0.16em;
        text-transform: uppercase;
    }

    .verdict-title {
        margin: 0.1rem 0 0;
        font-family: "Syne", var(--font-display);
        font-weight: 800;
        font-size: clamp(2.75rem, 12vw, 3.75rem);
        line-height: 1;
        letter-spacing: -0.02em;
        text-transform: uppercase;
        overflow-wrap: anywhere;
    }

    .detail {
        margin: 1.25rem 0 0;
        font-size: 1.125rem;
        font-weight: 600;
        color: var(--color-ink);
    }

    .readout {
        display: flex;
        align-items: baseline;
        gap: 0.25rem;
        margin-bottom: 0.75rem;
        font-variant-numeric: tabular-nums;
    }

    .value {
        font-family: "Syne", var(--font-display);
        font-size: 4.5rem;
        font-weight: 800;
        line-height: 1;
        letter-spacing: -0.03em;
        color: var(--color-ink);
    }

    /* vastag, keretes sáv: üres = felület, töltés = pink, kész = zöld */
    .track {
        height: 14px;
        border: var(--border-thin);
        background: var(--color-surface);
        overflow: hidden;
    }

    .fill {
        height: 100%;
        background: var(--color-pink);
        transform-origin: left;
        transition: transform 120ms linear;
    }

    .fill.done {
        background: var(--color-green);
    }

    canvas {
        display: block;
        width: 100%;
        height: 6rem;
        margin-bottom: 1.5rem;
        border-bottom: var(--border);
        opacity: 0.4;
        transition: opacity 300ms ease;
    }

    .card {
        border: var(--border-thick);
        box-shadow: var(--shadow);
        background-color: var(--color-bg);
        color: var(--color-ink);
        padding: var(--space-md);
        margin-top: var(--space-sm);
        margin-bottom: var(--space-md);
        display: flex;
        flex-direction: column;
        justify-content: center;
        gap: 2.5rem;

        transition:
            transform 0.15s ease,
            box-shadow 0.15s ease;
    }

    canvas.active {
        opacity: 1;
    }
</style>
