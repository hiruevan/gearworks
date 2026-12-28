
/*
 * Gear Works Library
 *
 * Provides the Gear Works project API.
 * Loaded into projectWorker.js using importScripts().
 *
 * This file runs in the Worker's global scope and
 * has access to its global variables and functions.
 */


/* Asset helpers */

function gw_findAsset(map, name) {
    if (map.has(name)) {
        return name;
    }

    // Accept both "player.png" and "/player.png".
    const normalized = String(name).replace(/^\/+/, "");

    if (map.has(normalized)) {
        return normalized;
    }

    return null;
}


/* Drawing API */

function gw_initializeDrawing() {
    ctx = canvas.getContext("2d");

    if (!ctx) {
        throw new Error("Unable to initialize the canvas.");
    }

    draw = ctx;

    draw.background = function(color) {
        const previousColor = this.fillStyle;

        this.fillStyle = color;
        this.fillRect(0, 0, canvas.width, canvas.height);

        this.fillStyle = previousColor;
    };

    /*
     * Preserve the original argument order:
     *
     * draw.image(name, x, y)
     * draw.image(name, x, y, width, height)
     * draw.image(name, x, y, width, height,
     *            cropX, cropY, cropWidth, cropHeight)
     */
    draw.image = function(
        pUrl,
        x,
        y,
        h = null,
        w = null,
        c = null,
        d = null,
        e = null,
        f = null
    ) {
        let image = pUrl;

        if (typeof pUrl === "string") {
            const name = gw_findAsset(imageAssets, pUrl);

            if (name === null) {
                gw_error(
                    "URL Converter: The requested image '" +
                    pUrl +
                    "' does not exist."
                );
                return;
            }

            image = imageAssets.get(name);
        }

        if (!image) {
            gw_error("The requested image is unavailable.");
            return;
        }

        if (h === null && w === null) {
            this.drawImage(image, x, y);
        } else if (
            c === null &&
            d === null &&
            e === null &&
            f === null
        ) {
            this.drawImage(image, x, y, h, w);
        } else {
            this.drawImage(
                image,
                x,
                y,
                h,
                w,
                c,
                d,
                e,
                f
            );
        }
    };
}


/* Gear Works API */

function gw_initializeGearWorks() {
    gearWorks = {
        log: function(message) {
            gw_log(message);
        },

        warn: function(message) {
            gw_log(message, "warn");
        },

        error: function(message) {
            gw_error(message);
        },

        clear: function() {
            gw_send("GW_CLEAR_CONSOLE");
        },

        url: function(url) {
            const imageName = gw_findAsset(imageAssets, url);

            if (imageName !== null) {
                return imageAssets.get(imageName);
            }

            const soundName = gw_findAsset(soundAssets, url);

            if (soundName !== null) {
                return soundAssets.get(soundName);
            }

            gw_error(
                "URL Converter: The requested asset '" +
                url +
                "' does not exist."
            );

            return null;
        },

        playSound: function(name, repeat = false) {
            const soundName = gw_findAsset(soundAssets, name);

            if (soundName === null) {
                gw_error(
                    "URL Converter: The requested sound '" +
                    name +
                    "' does not exist."
                );
                return;
            }

            gw_send("GW_PLAY_SOUND", {
                name: soundName,
                repeat: Boolean(repeat)
            });
        },

        morph: function(
            resolution = 800,
            mainRem = null,
            trRem = null,
            blRem = null,
            brRem = null
        ) {
            resolution = Number(resolution);

            if (
                !Number.isInteger(resolution) ||
                resolution < 1 ||
                resolution > 4096
            ) {
                gw_error("Invalid canvas resolution.");
                return;
            }

            canvas.width = resolution;
            canvas.height = resolution;

            gw_send("GW_CANVAS_STYLE", {
                width: resolution,
                height: resolution,
                radii: [
                    mainRem,
                    trRem,
                    blRem,
                    brRem
                ]
            });
        }
    };
}

/* Input */

function gw_updateInput(data) {
    if (data.type === "mouse") {
        mouse.x = data.x;
        mouse.y = data.y;
    }

    if (data.type === "keydown") {
        if (!keyboard.includes(data.key)) {
            keyboard.push(data.key);
        }
    }

    if (data.type === "keyup") {
        const index = keyboard.indexOf(data.key);

        if (index !== -1) {
            keyboard.splice(index, 1);
        }
    }

    if (data.type === "clear") {
        keyboard = [];
    }
}