// File (Saving, loading, etc)

// extensions
let xtns = [];

// The project as last opened. Keeps what the editor has no controls for
// (settings, package, project id, extra script files) so saving doesn't lose it.
let gw_project = null;

function gw_toggleFileBox() { // Slated for removall ----------------------------------------------------------------
    const box = document.getElementsByClassName("file-box")[0];
    const button = document.getElementsByClassName("file-button")[0];
    const opening = button.textContent.includes("▼");
    box.classList.toggle("hidden", !opening);
    button.textContent = opening ? "File ▲" : "File ▼";
}

function gw_openProject() {
    if (!confirm("Are you sure you want to replace the current contents of the Editor?")) {
        return;
    }
    document.getElementById("project-uploader").click();
}

function gw_packageProject() {

}

// ---------- Saving ----------

// Works for data:, blob: and normal URLs
async function gw_urlToBytes(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Could not read asset: " + url);
    return new Uint8Array(await response.arrayBuffer());
}

function gw_collectAssets(names, urls) {
    return Promise.all(names.map(async (name, i) => ({ name, data: await gw_urlToBytes(urls[i]) })));
}

// Editor state -> project object
async function gw_buildProject() {
    const base = gw_project || {};
    const baseCabinet = base.cabinet || {};
    const title = document.getElementById("name-input").value || "Untitled Project";

    const metadata = { ...base.metadata, title, modified: new Date().toISOString().replace("Z", "000+00:00") };
    const pkg = { ...base.package };
    if (base.metadata && base.metadata.title !== title) {
        // Renamed: let the exporter rebuild these from the new title
        delete pkg.NAME;
        delete pkg.TARGET;
    }

    // The editor holds the entrance script; other script files are kept as they were
    const entrance = baseCabinet["entrance-script"] || "files/main.js";
    const files = (baseCabinet.files || [{ path: entrance }]).map((f) =>
        f.path === entrance ? { path: f.path, content: editor.getValue() } : f
    );

    // Each extension is stored as its own .gwx file
    const extensions = xtns.map((x, i) => ({
        name: x.name,
        path: "extensions/" + i + "_" + x.name.replace(/[\s\/\\:*?"<>|]+/g, "_") + ".gwx"
    }));
    const oldExtensionPaths = (baseCabinet.extensions || []).map((x) => x.path);
    const extraFiles = (base.extraFiles || [])
        .filter((f) => !oldExtensionPaths.includes(f.path))
        .concat(extensions.map((x, i) => ({ path: x.path, data: gw_getExtensionFile(xtns[i]) })));

    return {
        metadata,
        settings: base.settings,
        package: pkg,
        cabinet: {
            ...baseCabinet,
            "entrance-script": entrance,
            files,
            images: await gw_collectAssets(gw_cabinet.imageNames, gw_cabinet.imageUrls),
            sounds: await gw_collectAssets(gw_cabinet.soundNames, gw_cabinet.soundUrls),
            extensions
        },
        extraFiles
    };
}

// Resolves to the bytes of the .gw1 file
async function gw_getDownloadFile() {
    gw_project = await gw_buildProject();
    return exportGW1(gw_project);
}

async function gw_downloadProject() {
    gw_toggleFileBox();
    try {
        const bytes = await gw_getDownloadFile();
        const name = gw_project.metadata.title.replace(/[\s\/\\:*?"<>|]+/g, "_");
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([bytes], { type: "application/zip" }));
        link.download = name + ".gw1";
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch (e) {
        console.error(e);
        alert("Could not save the project: " + e.message);
    }
}

// ---------- Loading ----------

document.getElementById("project-uploader").addEventListener("change", async function() {
    const file = this.files[0];
    if (!file) return;
    gw_toggleFileBox();

    if (!file.name.toLowerCase().endsWith(".gw1")) {
        alert("Sorry, that isn't a valid Gearworks project file (.gw1)!");
    } else {
        await gw_loadProjectFile(file);
    }
    this.value = ""; // allows opening the same file again
});

const GW_MIME = {
    png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp",
    svg: "image/svg+xml", mp3: "audio/mpeg", wav: "audio/wav", ogg: "audio/ogg", m4a: "audio/mp4"
};

function gw_bytesToUrl(bytes, name) {
    const type = GW_MIME[name.split(".").pop().toLowerCase()] || "application/octet-stream";
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(new Blob([bytes], { type }));
    });
}

// New (ZIP) format -> what the editor needs
async function gw_readZipProject(blob) {
    const project = await importGW1(await blob.arrayBuffer());
    const cab = project.cabinet;
    const entrance = cab.files.find((f) => f.path === cab["entrance-script"]);

    const assets = (list) => Promise.all(
        list.map(async (a) => ({ name: a.name, url: await gw_bytesToUrl(a.data, a.name) }))
    );
    const extensionTexts = cab.extensions.map((x) => {
        const file = project.extraFiles.find((f) => f.path === x.path);
        if (!file) throw new Error("Missing extension file: " + x.path);
        return new TextDecoder().decode(file.data);
    });

    return {
        project,
        title: project.metadata.title,
        code: entrance ? entrance.content : "",
        images: await assets(cab.images),
        sounds: await assets(cab.sounds),
        extensionTexts
    };
}

// Old single-text-file format, so earlier saves still open
function gw_readLegacyProject(text) {
    if (!text.startsWith("⇇!DOCTYPE⇔gw1⇉") || !text.includes("⇇END⇉")) {
        throw new Error("Not a Gearworks project file");
    }
    const txt = text.replaceAll("↯", "#").replaceAll("↴", "\n");
    const result = { project: null, title: "", code: "", images: [], sounds: [], extensionTexts: [] };

    for (const [, tag, body = ""] of txt.matchAll(/⇇([^⇔⇉]+)(?:⇔([^⇉]*))?⇉/g)) {
        const parts = body.split("⇔");
        const asset = { name: parts[0], url: parts.slice(1).join("⇔") };
        if (tag === "TITLE") result.title = parts[0];
        else if (tag === "JSCONTENT") result.code = body;
        else if (tag === "IMAGE") result.images.push(asset);
        else if (tag === "SOUND") result.sounds.push(asset);
        else if (tag === "XTEN") result.extensionTexts.push(body);
    }
    return result;
}

// Accepts a File/Blob (either format) or the text of an old project
async function gw_loadProjectFile(source) {
    let loaded;
    try {
        const blob = new Blob([source]);
        const isZip = (await blob.slice(0, 2).text()) === "PK";
        loaded = isZip ? await gw_readZipProject(blob) : gw_readLegacyProject(await blob.text());
    } catch (e) {
        console.error(e);
        alert("An error occured! " + e.message);
        return; // the current project is left untouched
    }

    gw_project = loaded.project;
    document.getElementById("name-input").value = loaded.title;
    editor.setValue(loaded.code);

    gw_cabinet = {
        imageNames: loaded.images.map((a) => a.name),
        imageUrls: loaded.images.map((a) => a.url),
        soundNames: loaded.sounds.map((a) => a.name),
        soundUrls: loaded.sounds.map((a) => a.url)
    };
    document.getElementsByClassName("cabinet-upload")[0].innerHTML = "";
    loaded.images.forEach((a) => gw_addCabinetItem(a, "image"));
    loaded.sounds.forEach((a) => gw_addCabinetItem(a, "sound"));

    // Clear the previous project's extensions
    xtns = [];
    document.querySelectorAll(".ext-docs, .ext-script").forEach((el) => el.remove());
    loaded.extensionTexts.forEach((t) => gw_loadExtension(gw_readExtensionFile(t)));
}

// Built with DOM calls so quotes in names (Floria's.png) don't break the links
function gw_makeLink(text, onClick) {
    const a = document.createElement("a");
    a.textContent = text;
    a.href = "#";
    a.style.fontSize = "15px";
    a.addEventListener("click", (e) => {
        e.preventDefault();
        onClick();
    });
    return a;
}

function gw_addCabinetItem(asset, type) {
    const item = document.createElement("div");
    item.className = "grid-item";

    const media = document.createElement(type === "image" ? "img" : "audio");
    media.className = "imported-" + type;
    media.src = asset.url;
    if (type === "sound") media.controls = true;

    const label = document.createElement("p");
    label.className = type + "-text";
    const download = document.createElement("a");
    download.textContent = "Download";
    download.href = asset.url;
    download.download = asset.name;
    download.style.fontSize = "15px";
    label.append(asset.name + " ", download, " ",
        gw_makeLink("Remove", () => gw_cabinetRemove(asset.name, type)));

    item.append(media, label);
    document.getElementsByClassName("cabinet-upload")[0].appendChild(item);
}

// ---------- Extensions (.gwx) ----------

/*
.gwx File format

Special Symbols:
←→↭

META
Extension Title + Author
Overveiw + Color
Js Content
Docs (Overveiw of objs + Function Docs)
END
*/

function gw_getExtensionFile(obj) {
    const esc = (s) => s.replaceAll("#", "↯");
    const escLines = (s) => esc(s).replaceAll("\n", "↴").replaceAll("\r", "↴");

    let txt = "←!DOCTYPE↭gwx→";
    txt += "←META↭" + obj.date + "→";
    txt += "←TITLE↭" + esc(obj.name) + "↭" + esc(obj.author) + "→";
    txt += "←OVERVEIW↭" + escLines(obj.overveiw) + "↭" + esc(obj.color) + "→";
    txt += "←JSCONTENT↭" + escLines(obj.js) + "→";
    txt += "←DOCUMENTATION↭" + escLines(obj.docs) + "→";
    txt += "←END→";
    return txt;
}

document.getElementById("ext-uploader").addEventListener("change", async function() {
    const file = this.files[0];
    if (!file) return;

    if (!file.name.toLowerCase().endsWith(".gwx")) {
        alert("Sorry, that isn't a valid Gearworks extension file (.gwx)!");
    } else {
        gw_loadExtension(gw_readExtensionFile(await file.text()));
    }
    this.value = "";
});

function gw_extensionId(ext) {
    return (ext.name + "-" + ext.author).replaceAll(" ", "_");
}

function gw_loadExtension(ext) {
    if (xtns.some((x) => gw_extensionId(x) === gw_extensionId(ext))) {
        alert("You already loaded that extension.");
        return false;
    }
    xtns.push(ext);

    const d = document.createElement("div");
    d.classList.add("ext-docs");
    d.dataset.ext = gw_extensionId(ext);
    d.style.backgroundColor = ext.color;

    const heading = document.createElement("p");
    const title = document.createElement("b");
    title.textContent = ext.name;
    heading.append(title, " ",
        gw_makeLink("Download", () => gw_download(ext.name + ".gwx", gw_getExtensionFile(ext))), " ",
        gw_makeLink("Remove", () => gw_xtnRemove(ext.name)));

    // Overview and docs may contain HTML, as before
    const overview = document.createElement("p");
    overview.innerHTML = "<em>" + ext.overveiw + "</em>";
    const docs = document.createElement("p");
    docs.innerHTML = ext.docs;

    d.append(heading, overview, docs);
    document.getElementsByClassName("extension-docs-holder")[0].appendChild(d);

    const s = document.createElement("script");
    s.textContent = ext.js;
    s.classList.add("ext-script");
    s.dataset.ext = gw_extensionId(ext);
    document.body.appendChild(s);
    return true;
}

function gw_xtnRemove(xtnName) {
    const idx = xtns.findIndex((x) => x.name === xtnName);
    if (idx === -1) return false;

    const id = gw_extensionId(xtns[idx]);
    document.querySelectorAll(".ext-docs, .ext-script").forEach((el) => {
        if (el.dataset.ext === id) el.remove();
    });
    xtns.splice(idx, 1);
    return true;
}