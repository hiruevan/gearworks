/* File button controls */
function gw_toggleFileBox() {
    if (document.getElementsByClassName("file-button")[0].textContent.includes("▼")) {
        document.getElementsByClassName("file-box")[0].classList.remove("hidden");
        document.getElementsByClassName("file-button")[0].textContent = "File ▲";
    } else {
        document.getElementsByClassName("file-box")[0].classList.add("hidden");
        document.getElementsByClassName("file-button")[0].textContent = "File ▼";
    }
}


/* Sidebar controls */

function gw_toggleSideBar() {
    const control = document.getElementsByClassName('side-bar-control')[0];
    const sidebar = document.getElementsByClassName('side-bar')[0];
    const editorElement = document.getElementById('editor');

    if (control.textContent === "◀") {
        sidebar.classList.add('side-bar-in');
        sidebar.classList.remove('side-bar-out');
        editorElement.style.left = "2%";
        control.textContent = "▶";
    } else {
        sidebar.classList.add('side-bar-out');
        sidebar.classList.remove('side-bar-in');
        editorElement.style.left = "17%";
        control.textContent = "◀";
    }
}


/* Sidebar tabs */

function gw_switchToConsole() {
    document.getElementsByClassName("tab")[1].classList.add("selected");
    document.getElementsByClassName("tab")[0].classList.remove("selected");
    document.getElementsByClassName("docs")[0].classList.add("hidden");
    document.getElementsByClassName("console")[0].classList.remove("hidden");
}

function gw_switchToDocs() {
    document.getElementsByClassName("tab")[0].classList.add("selected");
    document.getElementsByClassName("tab")[1].classList.remove("selected");
    document.getElementsByClassName("console")[0].classList.add("hidden");
    document.getElementsByClassName("docs")[0].classList.remove("hidden");
}


/* Editor utilities */

function gw_stripHTMLTags(str) {
    str = str.toString();
    str = str.replaceAll("<br><div>", "\n");
    str = str.replaceAll("<div><br>", "\n");
    str = str.replaceAll("<div><div>", "\n");
    str = str.replaceAll("<br>", "\n");
    str = str.replaceAll("<div>", "\n");
    str = str.replaceAll("&nbsp;", " ");
    str = str.replaceAll("&lt;", "<");
    str = str.replaceAll("&gt;", ">");
    return str.replaceAll(/<[^>]*>/g, '');
}


/* Text editor zoom */

let gw_codeZoom = 2;

const gw_zoomClasses = [
    "xsmall",
    "small",
    "norm",
    "large",
    "xlarge"
];

function gw_updateZoomButtons() {
    document.getElementsByClassName("zoom")[0]
        .classList.toggle("disabled", gw_codeZoom === 0);

    document.getElementsByClassName("zoom")[1]
        .classList.toggle("disabled", gw_codeZoom === 2);

    document.getElementsByClassName("zoom")[2]
        .classList.toggle("disabled", gw_codeZoom === 4);
}

function gw_setZoom(newZoom) {
    newZoom = Math.max(0, Math.min(4, newZoom));

    const editorText = document.getElementsByClassName("editor-text")[0];

    editorText.classList.remove(gw_zoomClasses[gw_codeZoom]);

    gw_codeZoom = newZoom;

    editorText.classList.add(gw_zoomClasses[gw_codeZoom]);

    gw_updateZoomButtons();
}

function gw_zoomIn() {
    gw_setZoom(gw_codeZoom + 1);
}

function gw_zoomOut() {
    gw_setZoom(gw_codeZoom - 1);
}

function gw_zoomEqual() {
    gw_setZoom(2);
}


// Place starting console
gw_log("The logs your programs make will appear here in the console. This also includes errors that GearWorks catches, to make bug fixing easier for you!");
gw_warn("Keep in mind that not all errors will register and be logged in this console. The program just may not even work in the first place.");
