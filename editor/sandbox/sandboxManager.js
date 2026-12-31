
"use strict";

// ========================================
// CONFIGURATION
// ========================================

const GW_SANDBOX_ORIGIN = "https://sandbox.gearworks.org";
//const GW_SANDBOX_ORIGIN = "http://127.0.0.1:8001";

const GW_SANDBOX_URL = GW_SANDBOX_ORIGIN + "/runtime.html";

let gw_sandboxFrame = null;
let gw_sandboxToken = null;
let gw_sandboxReady = false;
let gw_sandboxInitSent = false;
let gw_sandboxPendingProject = null;
let gw_sandboxTimeout = null;


// ==============================
// Helpers
// ==============================

/* Token */

function gw_createSandboxToken() {
    const bytes = new Uint8Array(32);
    crypto.getRandomValues(bytes);

    return Array.from(bytes)
        .map(byte => byte.toString(16).padStart(2, "0"))
        .join("");
}


/* Messaging */

function gw_sendSandboxMessage(type, data = {}) {
    if (!gw_sandboxFrame || !gw_sandboxToken) {
        return false;
    }

    gw_sandboxFrame.contentWindow.postMessage({
        type,
        token: gw_sandboxToken,
        data
    }, GW_SANDBOX_ORIGIN);

    return true;
}


/* Cleanup */

function gw_destroySandbox() {
    if (gw_sandboxTimeout !== null) {
        clearTimeout(gw_sandboxTimeout);
        gw_sandboxTimeout = null;
    }

    if (gw_sandboxFrame) {
        gw_sandboxFrame.remove();
    }

    gw_audioStopProject();

    gw_sandboxFrame = null;
    gw_sandboxToken = null;
    gw_sandboxReady = false;
    gw_sandboxInitSent = false;
    gw_sandboxPendingProject = null;
}


/* Create iframe */

function gw_createSandbox() {
    gw_destroySandbox();

    const container = document.getElementById("sandbox-container");

    if (!container) {
        throw new Error("Missing #sandbox-container.");
    }

    const frame = document.createElement("iframe");

    frame.id = "gw-sandbox";
    frame.title = "Gear Works Project Runtime";

    frame.setAttribute(
        "sandbox",
        "allow-scripts allow-same-origin"
    );

    frame.referrerPolicy = "no-referrer";

    frame.style.width = "100%";
    frame.style.height = "100%";
    frame.style.display = "block";
    frame.style.border = "none";

    frame.src = GW_SANDBOX_URL;

    gw_sandboxFrame = frame;
    gw_sandboxToken = gw_createSandboxToken();

    container.replaceChildren(frame);

    frame.addEventListener('load', function() {
        frame.focus();
        frame.contentWindow.focus();
    });

    gw_sandboxTimeout = setTimeout(function() {
        if (!gw_sandboxReady) {
            gw_error(
                "Sandbox initialization timed out. " +
                "Check the sandbox URL and browser console."
            );

            gw_destroySandbox();
        }
    }, 15000);
}


/* Receive messages */

window.addEventListener("message", function(event) {
    if (event.origin !== GW_SANDBOX_ORIGIN) return;
    if (!gw_sandboxFrame) return;
    if (event.source !== gw_sandboxFrame.contentWindow) return;

    const message = event.data;

    if (!message || typeof message.type !== "string") {
        return;
    }

    /* Initial handshake */

    if (message.type === "GW_RUNTIME_LOADED") {
        if (gw_sandboxInitSent) return;

        gw_sandboxInitSent = true;

        gw_sandboxFrame.contentWindow.postMessage({
            type: "GW_INIT",
            token: gw_sandboxToken
        }, GW_SANDBOX_ORIGIN);

        return;
    }

    if (message.token !== gw_sandboxToken) {
        return;
    }

    const data = message.data || {};

    switch (message.type) {
        case "GW_READY":
            gw_sandboxReady = true;

            if (gw_sandboxTimeout !== null) {
                clearTimeout(gw_sandboxTimeout);
                gw_sandboxTimeout = null;
            }

            if (gw_sandboxPendingProject) {
                gw_sendSandboxMessage(
                    "GW_RUN",
                    gw_sandboxPendingProject
                );

                gw_sandboxPendingProject = null;
            }

            break;

        case "GW_STARTED":
            break;

        case "GW_STOPPED":
            break;

        case "GW_CONSOLE":
            if (typeof data.message !== "string") return;

            if (data.level === "error") {
                gw_error(data.message);
            } else if (data.level === "warn") {
                gw_warn(data.message);
            } else {
                gw_log(data.message);
            }

            break;

        case "GW_CLEAR_CONSOLE":
            gw_clearConsole();
            break;

        case "GW_ERROR":
            gw_error(
                typeof data.message === "string"
                    ? data.message
                    : "Unknown sandbox error."
            );
            break;

        case "GW_AUDIO_UNLOCK":
            gw_audioUnlock();
            break;

        case "GW_PLAY_SOUND":
            if (
                !data ||
                typeof data.name !== "string" ||
                typeof data.repeat !== "boolean"
            ) {
                return;
            }

            gw_audioPlay(data.name, data.repeat);
            break;
    }
});


/* Start project */

function gw_sandboxStart(source, assets = {}) {
    if (typeof source !== "string") {
        gw_error("Invalid project source.");
        return false;
    }

    if (source.length > 1000000) {
        gw_error("Project source is too large.");
        return false;
    }

    if (
        !assets ||
        !Array.isArray(assets.images) ||
        !Array.isArray(assets.sounds)
    ) {
        gw_error("Invalid project assets.");
        return false;
    }

    let totalAssetSize = 0;

    for (const asset of [...assets.images, ...assets.sounds]) {
        if (
            !asset ||
            typeof asset.name !== "string" ||
            typeof asset.url !== "string" ||
            !asset.name ||
            !asset.url.startsWith("data:")
        ) {
            gw_error("Invalid project asset.");
            return false;
        }

        totalAssetSize += asset.url.length;
    }

    if (totalAssetSize > 25 * 1024 * 1024) {
        gw_error("Project assets exceed the 25 MB limit.");
        return false;
    }

    try {
        gw_createSandbox();

        gw_audioSetAssets(assets.sounds);

        gw_sandboxPendingProject = {
            source,
            assets
        };

        return true;
    } catch (error) {
        gw_error(error.message);
        return false;
    }
}


/* Stop project */

function gw_sandboxStop() {
    gw_audioStopProject();
    gw_destroySandbox();
}
