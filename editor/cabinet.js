// Cabinet
let gw_cabinet = {
    imageNames: [],
    imageUrls: [],
    soundNames: [],
    soundUrls: []
};

// Remove from cabinet
function gw_cabinetRemove(url, type) {
    if (type == "image") {
        if (!gw_cabinet.imageNames.includes(url)) return false;
        let idx = gw_cabinet.imageNames.indexOf(url);
        let img = document.getElementsByClassName("imported-image")[idx];
        let txt = document.getElementsByClassName("image-text")[idx];
        let gridItem = document.getElementsByClassName("grid-item")[idx];
        img.remove();
        txt.remove();
        gridItem.remove();
        gw_cabinet.imageNames.splice(idx, 1);
        gw_cabinet.imageUrls.splice(idx, 1);
    } else if (type == "sound") {
        if (!gw_cabinet.soundNames.includes(url)) return false;
        let idx = gw_cabinet.soundNames.indexOf(url);
        let audio = document.getElementsByClassName("imported-sound")[idx];
        let txt = document.getElementsByClassName("sound-text")[idx];
        let gridItem = document.getElementsByClassName("grid-item")[idx];
        audio.remove();
        txt.remove();
        gridItem.remove();
        gw_cabinet.soundNames.splice(idx, 1);
        gw_cabinet.soundUrls.splice(idx, 1);
    }
}

// Images
document.getElementById('img-upload').addEventListener('change', function() {
    const file = this.files[0];
    if (!file) return;

    const ext = file.name.split(".").pop().toLowerCase();
    if (!["png", "jpg", "jpeg", "svg", "gif", "webp"].includes(ext)) {
        alert("Sorry, that's not a valid image!");
        return;
    }

    const reader = new FileReader();
    reader.onload = () => {
        const url = reader.result;
        document.getElementById('add-img').src = url;
        gw_cabinet.imageNames.push(file.name);
        gw_cabinet.imageUrls.push(url);
        gw_addCabinetItem({ name: file.name, url }, "image");
    };
    reader.onerror = () => alert("Could not read that image.");
    reader.readAsDataURL(file);
    this.value = "";
});

// Sounds
document.getElementById('sound-upload').addEventListener('change', function() {
    if (this.files && this.files[0]) {
        const ext = this.files[0].name.split(".")[1];
        gw_cabinet.soundNames.push(this.files[0].name);

        if (ext != "wav" && ext != "mp3" && ext != "m4a" && ext != "wma" && ext != "ogg") {
            alert("Sorry, that's not a valid audio file!");
            return;
        }

        gw_audioToBase64(this.files[0]).then(result => gw_addResult(result));
    }
});

function gw_addResult(r) {
    let url = r;
    document.getElementsByClassName("cabinet-upload")[0].innerHTML += "<div class='grid-item'><audio class='imported-sound' src='" + url + "' controls></audio><p class='sound-text'>" + gw_cabinet.soundNames[gw_cabinet.soundNames.length - 1] + " <a style='font-size:15px;' href='" + url + "' download='" + gw_cabinet.soundNames[gw_cabinet.soundNames.length - 1] + "'>Download</a> <a style='font-size:15px;' href='javascript:gw_cabinetRemove(" + '"' + gw_cabinet.soundNames[gw_cabinet.soundNames.length - 1] + '", "sound")' + ";'>Remove</a></p></div>";
    gw_cabinet.soundUrls.push(url);
}

async function gw_audioToBase64(audioFile) {
    return new Promise((resolve, reject) => {
        let reader = new FileReader();
        reader.onerror = reject;
        reader.onload = (e) => resolve(e.target.result);
        reader.readAsDataURL(audioFile);
    });
}
