
/*
 * Gear Works Sandbox Runtime
 */

// const EDITOR_ORIGIN = "https://gearworks.org";
const EDITOR_ORIGIN = "http://127.0.0.1:8000";

const canvas = document.getElementById("cvs");

let sessionToken = null;
let initialized = false;

let projectWorker = null;
let projectRunning = false;

let watchdog = null;
let lastHeartbeat = 0;

let logicalWidth = 800;
let logicalHeight = 800;

const audioInstances = new Set();
const soundAssets = new Map();


/* Messaging */

function gw_send(type, data = {}) {
    if (!sessionToken) return;

    parent.postMessage({
        type: type,
        token: sessionToken,
        data: data
    }, EDITOR_ORIGIN);
}

function gw_sendConsole(message, level = "log") {
    gw_send("GW_CONSOLE", {
        message: String(message),
        level: level
    });
}


/* Audio */

function gw_stopAudio() {
    for (const audio of audioInstances) {
        audio.pause();
        audio.currentTime = 0;
    }

    audioInstances.clear();
}

function gw_playSound(data) {
    if (
        !data ||
        typeof data.name !== "string" ||
        typeof data.repeat !== "boolean"
    ) {
        return;
    }

    const url = soundAssets.get(data.name);

    if (!url) {
        gw_sendConsole("Sound not found: " + data.name, "error");
        return;
    }

    const audio = new Audio(url);

    audio.loop = data.repeat;

    audioInstances.add(audio);

    audio.addEventListener("ended", function() {
        audioInstances.delete(audio);
    });

    audio.addEventListener("error", function() {
        audioInstances.delete(audio);
        gw_sendConsole("Unable to play sound: " + data.name, "error");
    });

    audio.play().catch(function(error) {
        gw_sendConsole(
            "Audio playback failed: " + error.message,
            "warn"
        );
    });
}


/* Project lifecycle */

function gw_stopWorker(sendStopped = true) {
    projectRunning = false;

    if (watchdog !== null) {
        clearInterval(watchdog);
        watchdog = null;
    }

    if (projectWorker) {
        projectWorker.terminate();
        projectWorker = null;
    }

    gw_stopAudio();
    soundAssets.clear();

    if (sendStopped) {
        gw_send("GW_STOPPED");
    }
}

function gw_startWorker(data) {
    if (
        !data ||
        typeof data.source !== "string" ||
        !data.assets
    ) {
        gw_send("GW_ERROR", {
            message: "Invalid project data."
        });
        return;
    }

    gw_stopWorker(false);

    if (typeof canvas.transferControlToOffscreen !== "function") {
        gw_send("GW_ERROR", {
            message: "This browser does not support OffscreenCanvas."
        });
        return;
    }

    try {
        for (const sound of data.assets.sounds || []) {
            soundAssets.set(sound.name, sound.url);
        }

        const offscreen = canvas.transferControlToOffscreen();

        projectWorker = new Worker("./projectWorker.js");

        projectWorker.onmessage = function(event) {
            gw_handleWorkerMessage(event.data);
        };

        projectWorker.onerror = function(event) {
            gw_send("GW_ERROR", {
                message: event.message || "Worker execution failed."
            });

            gw_stopWorker(false);
        };

        projectWorker.onmessageerror = function() {
            gw_send("GW_ERROR", {
                message: "Unable to receive a message from the project."
            });

            gw_stopWorker(false);
        };

        projectRunning = true;
        lastHeartbeat = Date.now();

        projectWorker.postMessage({
            type: "GW_START",
            data: {
                source: data.source,
                assets: data.assets,
                canvas: offscreen
            }
        }, [offscreen]);

        /*
         * A Worker can be terminated even if it is stuck executing
         * synchronous JavaScript. If it stops sending heartbeats,
         * this watchdog terminates it.
         */
        watchdog = setInterval(function() {
            if (!projectRunning) return;

            if (Date.now() - lastHeartbeat > 15000) {
                gw_send("GW_ERROR", {
                    message:
                        "Your project stopped responding. " +
                        "It may contain an infinite loop."
                });

                gw_stopWorker(false);
            }
        }, 1000);

    } catch (error) {
        gw_send("GW_ERROR", {
            message: error.message || String(error)
        });

        gw_stopWorker(false);
    }
}


/* Worker messages */

function gw_handleWorkerMessage(message) {
    if (!message || typeof message.type !== "string") {
        return;
    }

    const data = message.data || {};

    switch (message.type) {
        case "GW_DEBUG":
            console.debug(
                `[Gear Works Sandbox] ${data.fps} FPS (${data.elapsed}ms)`
            );
            break;
        case "GW_CONSOLE":
            gw_sendConsole(data.message, data.level);
            break;

        case "GW_CLEAR_CONSOLE":
            gw_send("GW_CLEAR_CONSOLE");
            break;

        case "GW_PLAY_SOUND":
            gw_playSound(data);
            break;

        case "GW_CANVAS_STYLE":
            if (
                Number.isInteger(data.width) &&
                Number.isInteger(data.height)
            ) {
                logicalWidth = data.width;
                logicalHeight = data.height;
            }

            if (Array.isArray(data.radii)) {
                const [main, topRight, bottomLeft, bottomRight] =
                    data.radii;

                if (main !== null && topRight !== null) {
                    canvas.style.borderTopLeftRadius = main + "%";
                    canvas.style.borderTopRightRadius = topRight + "%";
                    canvas.style.borderBottomLeftRadius = bottomLeft + "%";
                    canvas.style.borderBottomRightRadius = bottomRight + "%";
                } else if (main !== null) {
                    canvas.style.borderRadius = main + "%";
                }
            }

            break;

        case "GW_HEARTBEAT":
            lastHeartbeat = Date.now();
            break;

        case "GW_PROJECT_STARTED":
            gw_send("GW_STARTED");
            break;

        case "GW_PROJECT_ERROR":
            gw_send("GW_ERROR", {
                message: data.message || "Unknown project error."
            });

            gw_stopWorker(false);
            break;
    }
}


/* Input */

function gw_sendInput(data) {
    if (!projectWorker || !projectRunning) return;

    projectWorker.postMessage({
        type: "GW_INPUT",
        data: data
    });
}

canvas.addEventListener("mousemove", function(event) {
    const rect = canvas.getBoundingClientRect();

    const x = Math.floor(
        ((event.clientX - rect.left) / rect.width) * logicalWidth
    );

    const y = Math.floor(
        ((event.clientY - rect.top) / rect.height) * logicalHeight
    );

    gw_sendInput({
        type: "mouse",
        x: Math.max(0, Math.min(logicalWidth, x)),
        y: Math.max(0, Math.min(logicalHeight, y))
    });
});

canvas.addEventListener("keydown", function(event) {
    gw_sendInput({
        type: "keydown",
        key: event.key
    });
});

canvas.addEventListener("keyup", function(event) {
    gw_sendInput({
        type: "keyup",
        key: event.key
    });
});

canvas.addEventListener("pointerdown", function() {
    canvas.focus();
});

window.addEventListener("blur", function() {
    gw_sendInput({
        type: "clear"
    });
});


/* Parent communication */

window.addEventListener("message", function(event) {
    if (event.origin !== EDITOR_ORIGIN) return;
    if (event.source !== parent) return;

    const message = event.data;

    if (
        !message ||
        typeof message.type !== "string"
    ) {
        return;
    }

    if (message.type === "GW_INIT") {
        if (initialized) return;

        if (
            typeof message.token !== "string" ||
            message.token.length < 32 ||
            message.token.length > 256
        ) {
            return;
        }

        sessionToken = message.token;
        initialized = true;

        gw_send("GW_READY");
        return;
    }

    if (!initialized || message.token !== sessionToken) {
        return;
    }

    if (message.type === "GW_RUN") {
        gw_startWorker(message.data);
    }

    if (message.type === "GW_STOP") {
        gw_stopWorker();
    }
});


/* Announce runtime availability */

parent.postMessage({
    type: "GW_RUNTIME_LOADED"
}, EDITOR_ORIGIN);
