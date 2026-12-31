
function gw_addConsoleMessage(message, type = "log") {

    const container = document.getElementsByClassName(
        "console-logs"
    )[0];

    const element = document.createElement("div");

    element.classList.add("log");

    if (type === "error") {
        element.classList.add("error");
    } else if (type === "warn") {
        element.classList.add("warn");
    }

    element.textContent = String(message);

    container.appendChild(element);

    // Keep console from growing indefinitely.
    while (container.children.length > 1000) {
        container.firstElementChild.remove();
    }

    container.scrollTop = container.scrollHeight;

}

function gw_error(message) {
    gw_audioStopProject(); // Stop sounds

    gw_addConsoleMessage(message, "error");
    gw_switchToConsole();

    if (typeof gw_escapeFullscreen === "function") {
        gw_escapeFullscreen();
    }

}

function gw_log(message) {

    gw_addConsoleMessage(message, "log");

}

function gw_warn(message) {

    gw_addConsoleMessage(message, "warn");

}

function gw_clearConsole() {

    document.getElementsByClassName(
        "console-logs"
    )[0].replaceChildren();

}
