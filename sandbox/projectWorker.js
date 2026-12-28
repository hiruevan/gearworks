
/*
 * Gear Works Project Worker
 *
 * Executes student JavaScript in a dedicated Web Worker.
 */

importScripts("./acorn.js"); // JS syntax validation
importScripts("./gearworks-library.js"); // gearworks library

var running = false;
var projectFailed = false;

var canvas = null;
var ctx = null;

var imageAssets = new Map();
var soundAssets = new Map();

var mouse = {
    x: 0,
    y: 0
};

var keyboard = [];

// Preserve the existing Gear Works project interface.
var forever = function() {};

var draw;
var gearWorks;


/* Utilities */

function gw_string(value) {
    if (typeof value === "string") {
        return value;
    }

    try {
        return JSON.stringify(value);
    } catch (error) {
        return String(value);
    }
}

function gw_send(type, data = {}) {
    self.postMessage({
        type: type,
        data: data
    });
}

function gw_log(message, type = "log") {
    gw_send("GW_CONSOLE", {
        message: gw_string(message),
        level: type
    });
}

function gw_validateProject(source) {
    try {
        acorn.parse(source, {
            ecmaVersion: "latest",
            sourceType: "script",
            locations: true
        });

        return null;
    } catch (error) {
        if (error instanceof SyntaxError && error.loc) {
            return (
                error.message +
                " in main.js at line " +
                error.loc.line +
                ", column " +
                (error.loc.column + 1)
            );
        }

        return error.message;
    }
}

function gw_formatProjectError(error) {
    const name = error?.name || "Error";
    const message = error?.message || String(error);

    const stack = String(error?.stack || "");

    // Look for the project source location.
    const patterns = [
        /main\.js:(\d+):(\d+)/,
        /blob:[^\s)]+:(\d+):(\d+)/
    ];

    for (const pattern of patterns) {
        const match = stack.match(pattern);

        if (match) {
            return (
                name +
                ": " +
                message + 
                " in main.js at line " +
                match[1] + 
                ", column " + 
                match[2]
            );
        }
    }

    return name + ": " + message;
}

function gw_failProject(error) {
    if (projectFailed) return;

    projectFailed = true;
    running = false;

    gw_send("GW_PROJECT_ERROR", {
        message: gw_formatProjectError(error)
    });
}

function gw_error(message) {
    const error = message instanceof Error
        ? message
        : new Error(gw_string(message));

    gw_failProject(error);

    throw error;
}

function gw_dataURLToBlob(dataURL) {
    const parts = dataURL.split(",");

    if (parts.length !== 2) {
        throw new Error("Invalid asset data URL.");
    }

    const header = parts[0];
    const encoded = parts[1];

    const mimeMatch = header.match(/^data:([^;]+);base64$/);

    if (!mimeMatch) {
        throw new Error("Unsupported asset encoding.");
    }

    const binary = atob(encoded);
    const bytes = new Uint8Array(binary.length);

    for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
    }

    return new Blob([bytes], {
        type: mimeMatch[1]
    });
}


/* Asset loading */

async function gw_loadAssets(assets) {
    imageAssets.clear();
    soundAssets.clear();

    for (const asset of assets.images || []) {
        if (
            !asset ||
            typeof asset.name !== "string" ||
            typeof asset.url !== "string"
        ) {
            continue;
        }

        const blob = gw_dataURLToBlob(asset.url);
        const bitmap = await createImageBitmap(blob);

        imageAssets.set(asset.name, bitmap);
    }

    for (const asset of assets.sounds || []) {
        if (
            !asset ||
            typeof asset.name !== "string" ||
            typeof asset.url !== "string"
        ) {
            continue;
        }

        soundAssets.set(asset.name, asset.url);
    }
}

/* Project execution */

function gw_startLoop() {
    let lastHeartbeat = 0;

    function frame(now) {
        if (!running) return;

        try {
            forever();
        } catch (error) {
            running = false;

            gw_send("GW_PROJECT_ERROR", {
                message: error && error.stack
                    ? error.stack
                    : String(error)
            });

            return;
        }

        if (now - lastHeartbeat >= 1000) {
            lastHeartbeat = now;
            gw_send("GW_HEARTBEAT");
        }

        if (running) {
            requestAnimationFrame(frame);
        }
    }

    requestAnimationFrame(frame);
}

async function gw_startProject(data) {
    if (running) {
        return;
    }

    projectFailed = false;

    if (
        !data ||
        typeof data.source !== "string" ||
        !data.canvas
    ) {
        throw new Error("Invalid project initialization.");
    }

    canvas = data.canvas;

    gw_initializeDrawing();
    gw_initializeGearWorks();

    await gw_loadAssets(data.assets || {});

    /*
     * The project code is imported as a classic script.
     * This allows normal global declarations such as:
     *
     * function forever() { ... }
     *
     * It also avoids eval() and Function().
     */
    const syntaxError = gw_validateProject(data.source);

    if (syntaxError) {
        gw_failProject(new Error(syntaxError));
        return;
    }

    const projectBlob = new Blob(
        [
            data.source,
            "\n//# sourceURL=main.js"
        ],
        { type: "text/javascript" }
    );
    const projectURL = URL.createObjectURL(projectBlob);

    try {
        importScripts(projectURL);
    } finally {
        URL.revokeObjectURL(projectURL);
    }

    running = true;

    gw_send("GW_PROJECT_STARTED");

    gw_startLoop();
}


/* Worker message handling */

self.onmessage = async function(event) {
    const message = event.data;

    if (!message || typeof message.type !== "string") {
        return;
    }

    if (message.type === "GW_START") {
        try {
            await gw_startProject(message.data);
        } catch (error) {
            gw_failProject(error);
        }

        return;
    }

    if (message.type === "GW_INPUT") {
        if (!projectFailed && running) {
            gw_updateInput(message.data);
        }
    }
};

/* Global error handling */

self.addEventListener("error", function(event) {
    event.preventDefault();

    gw_failProject(
        event.error || new Error(event.message || "Unknown error.")
    );
});

self.addEventListener("unhandledrejection", function(event) {
    event.preventDefault();

    gw_failProject(
        event.reason instanceof Error
            ? event.reason
            : new Error(String(event.reason))
    );
});