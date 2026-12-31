
/* ========================================
 * GEAR WORKS AUDIO MANAGER
 * ======================================== */

const GW_AUDIO_MAX_INSTANCES = 16;
const GW_AUDIO_MAX_LOOPING = 4;
const GW_AUDIO_MAX_PROJECT_REQUESTS = 100;

const GW_AUDIO_BUCKET_CAPACITY = 30;
const GW_AUDIO_REFILL_RATE = 20;
const GW_AUDIO_MAX_PENDING = 8;

let gw_audioContext = null;
let gw_audioUnlocked = false;

let gw_audioAssets = new Map();
let gw_audioInstances = new Set();
let gw_audioPending = [];

let gw_audioTokens = GW_AUDIO_BUCKET_CAPACITY;
let gw_audioLastRefill = Date.now();

let gw_audioProjectRequests = 0;
let gw_audioWarningTime = 0;
let gw_audioGeneration = 0;


/* Reset project limits */

function gw_audioResetLimits() {
    gw_audioTokens = GW_AUDIO_BUCKET_CAPACITY;
    gw_audioLastRefill = Date.now();
    gw_audioProjectRequests = 0;
    gw_audioWarningTime = 0;
}


/* Warnings */

function gw_audioWarning(message) {
    const now = Date.now();

    if (now - gw_audioWarningTime < 2000) {
        return;
    }

    gw_audioWarningTime = now;
    gw_warn(message);
}


/* Token bucket */

function gw_audioConsumeToken() {
    const now = Date.now();
    const elapsed = Math.max(0, now - gw_audioLastRefill);

    gw_audioTokens = Math.min(
        GW_AUDIO_BUCKET_CAPACITY,
        gw_audioTokens +
            elapsed / 1000 * GW_AUDIO_REFILL_RATE
    );

    gw_audioLastRefill = now;

    if (gw_audioTokens < 1) {
        return false;
    }

    gw_audioTokens--;
    return true;
}


/* Register project assets */

function gw_audioSetAssets(sounds) {
    gw_audioStopProject();

    if (!gw_audioContext) {
        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) {
            gw_audioWarning(
                "Web Audio API is not supported by this browser."
            );
            return;
        }

        try {
            gw_audioContext = new AudioContextClass();
        } catch (error) {
            gw_audioWarning(
                "Unable to initialize audio: " + error.message
            );
            return;
        }
    }

    if (!Array.isArray(sounds)) {
        return;
    }

    const generation = gw_audioGeneration;

    for (const sound of sounds) {
        if (
            !sound ||
            typeof sound.name !== "string" ||
            typeof sound.url !== "string" ||
            !sound.url.startsWith("data:")
        ) {
            continue;
        }

        // Avoid duplicate names.
        if (gw_audioAssets.has(sound.name)) {
            continue;
        }

        const asset = {
            buffer: null,
            promise: null
        };

        asset.promise = fetch(sound.url)
            .then(response => {
                if (!response.ok) {
                    throw new Error("Unable to load audio asset.");
                }

                return response.arrayBuffer();
            })
            .then(buffer => {
                if (generation !== gw_audioGeneration) {
                    return null;
                }

                if (!gw_audioContext) {
                    return null;
                }

                return gw_audioContext.decodeAudioData(buffer);
            })
            .then(buffer => {
                if (
                    !buffer ||
                    generation !== gw_audioGeneration
                ) {
                    return;
                }

                asset.buffer = buffer;
                gw_audioFlushPending();
            })
            .catch(error => {
                if (generation !== gw_audioGeneration) {
                    return;
                }

                gw_audioWarning(
                    "Unable to load sound " +
                    sound.name + ": " + error.message
                );
            });

        gw_audioAssets.set(sound.name, asset);
    }
}


/* Unlock audio */

function gw_audioUnlock() {
    if (!gw_audioContext) {
        const AudioContextClass =
            window.AudioContext ||
            window.webkitAudioContext;

        if (!AudioContextClass) {
            gw_audioWarning(
                "Web Audio API is not supported by this browser."
            );
            return;
        }

        try {
            gw_audioContext = new AudioContextClass();
        } catch (error) {
            gw_audioWarning(
                "Unable to initialize audio: " + error.message
            );
            return;
        }
    }

    if (gw_audioContext.state === "running") {
        gw_audioUnlocked = true;
        gw_audioFlushPending();
        return;
    }

    // Call resume directly from the user-activation message handler.
    gw_audioContext.resume().then(function() {
        if (gw_audioContext.state === "running") {
            gw_audioUnlocked = true;
            gw_audioFlushPending();
        }
    }).catch(function(error) {
        gw_audioWarning(
            "Unable to unlock audio: " + error.message
        );
    });
}


/* Count looping sounds */

function gw_audioLoopingCount() {
    let count = 0;

    for (const instance of gw_audioInstances) {
        if (instance.loop) count++;
    }

    for (const request of gw_audioPending) {
        if (request.repeat) count++;
    }

    return count;
}


/* Start playback */

function gw_audioStartPlayback(name, repeat, buffer) {
    if (
        !gw_audioContext ||
        gw_audioContext.state !== "running" ||
        !buffer
    ) {
        return false;
    }

    const source = gw_audioContext.createBufferSource();

    source.buffer = buffer;
    source.loop = repeat;

    source.onended = function() {
        gw_audioInstances.delete(source);

        try {
            source.disconnect();
        } catch (error) {}
    };

    try {
        source.connect(gw_audioContext.destination);
        gw_audioInstances.add(source);
        source.start(0);

        return true;
    } catch (error) {
        gw_audioInstances.delete(source);

        try {
            source.disconnect();
        } catch (disconnectError) {}

        gw_audioWarning(
            "Unable to play sound " + name + ": " + error.message
        );

        return false;
    }
}


/* Play pending requests */

function gw_audioFlushPending() {
    if (
        !gw_audioUnlocked ||
        !gw_audioContext ||
        gw_audioContext.state !== "running"
    ) {
        return;
    }

    const remaining = [];

    for (const request of gw_audioPending) {
        const asset = gw_audioAssets.get(request.name);

        if (!asset) continue;

        if (!asset.buffer) {
            remaining.push(request);
            continue;
        }

        gw_audioStartPlayback(
            request.name,
            request.repeat,
            asset.buffer
        );
    }

    gw_audioPending = remaining;
}


/* Request playback */

function gw_audioPlay(name, repeat) {
    if (
        typeof name !== "string" ||
        typeof repeat !== "boolean"
    ) {
        return;
    }

    const asset = gw_audioAssets.get(name);

    if (!asset) {
        gw_audioWarning("Sound not found: " + name);
        return;
    }

    if (
        gw_audioInstances.size +
        gw_audioPending.length >= GW_AUDIO_MAX_INSTANCES
    ) {
        gw_audioWarning(
            "Maximum simultaneous audio playback limit reached."
        );
        return;
    }

    if (
        repeat &&
        gw_audioLoopingCount() >= GW_AUDIO_MAX_LOOPING
    ) {
        gw_audioWarning(
            "Maximum simultaneous looping sound limit reached."
        );
        return;
    }

    if (
        !gw_audioConsumeToken()
    ) {
        gw_audioWarning(
            "Audio playback rate limit exceeded."
        );
        return;
    }

    if (
        gw_audioProjectRequests >=
        GW_AUDIO_MAX_PROJECT_REQUESTS
    ) {
        gw_audioWarning(
            "Audio request limit exceeded. Further playback requests are blocked."
        );
        return;
    }

    gw_audioProjectRequests++;

    if (
        !gw_audioUnlocked ||
        !gw_audioContext ||
        gw_audioContext.state !== "running" ||
        !asset.buffer
    ) {
        if (gw_audioPending.length >= GW_AUDIO_MAX_PENDING) {
            gw_audioWarning(
                "Audio pending queue is full."
            );
            return;
        }

        gw_audioPending.push({
            name,
            repeat
        });

        return;
    }

    gw_audioStartPlayback(name, repeat, asset.buffer);
}


/* Stop all project audio */

function gw_audioStopProject() {
    gw_audioGeneration++;

    gw_audioPending.length = 0;

    for (const source of gw_audioInstances) {
        try {
            source.onended = null;
            source.stop();
            source.disconnect();
        } catch (error) {}
    }

    gw_audioInstances.clear();
    gw_audioAssets.clear();

    gw_audioResetLimits();
}
