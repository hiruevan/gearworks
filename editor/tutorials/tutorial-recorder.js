
// ========================================
// Gear Works Tutorial Recorder Controller
// ========================================

let tutorialRecording = false;
let tutorialRecordingStart = 0;
let tutorialActions = [];

let tutorialLastInsertAt = 0;

function tutorialTime() {
    return Math.round(performance.now() - tutorialRecordingStart);
}

function tutorialRecordAction(action) {
    if (!tutorialRecording || tutorialIsPlaying) return;

    action.time = tutorialTime();
    tutorialActions.push(action);
}

function startTutorialRecording() {
    if (tutorialIsPlaying) return;
    tutorialActions = [];
    tutorialRecordingStart = performance.now();
    tutorialLastInsertAt = 0;
    tutorialRecording = true;

    console.log("Tutorial recording started.");
}

function stopTutorialRecording() {
    if (!tutorialRecording || tutorialIsPlaying) return;

    let duration = tutorialTime();
    tutorialRecording = false;

    let recording = {
        doctype: "gwit-recording",
        docversion: 1,
        duration: duration,
        actions: tutorialActions
    };

    let blob = new Blob(
        [JSON.stringify(recording, null, 4)],
        { type: "application/json" }
    );

    let url = URL.createObjectURL(blob);
    let link = document.createElement("a");

    link.href = url;
    link.download = "actions.json";
    link.click();

    setTimeout(() => URL.revokeObjectURL(url), 1000);

    console.log("Tutorial recording saved.", recording);

    return recording;
}

// ========================================
// Cursor and selection recording
// ========================================

function tutorialRecordSelection() {
    if (!tutorialRecording) return;

    let range = editor.getSelectionRange();

    if (range.isEmpty()) {
        let position = editor.getCursorPosition();

        tutorialRecordAction({
            type: "set_cursor",
            line: position.row,
            column: position.column
        });

    } else {
        tutorialRecordAction({
            type: "select_text",
            start: {
                line: range.start.row,
                column: range.start.column
            },
            end: {
                line: range.end.row,
                column: range.end.column
            }
        });
    }
}

// Record mouse clicks and completed mouse selections.
editor.container.addEventListener("mouseup", function() {
    setTimeout(tutorialRecordSelection, 0);
});

// Record keyboard navigation and completed keyboard selections.
editor.container.addEventListener("keyup", function(event) {
    let navigationKeys = [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Home",
        "End",
        "PageUp",
        "PageDown"
    ];

    if (
        navigationKeys.includes(event.key) ||
        event.key === "Shift"
    ) {
        tutorialRecordSelection();
    }
});

// ========================================
// Text editing recording
// ========================================

function tutorialGetEndPosition(start, text) {
    let lines = text.split("\n");

    if (lines.length === 1) {
        return {
            line: start.line,
            column: start.column + lines[0].length
        };
    }

    return {
        line: start.line + lines.length - 1,
        column: lines[lines.length - 1].length
    };
}

editor.session.on("change", function(delta) {
    if (!tutorialRecording) return;

    let position = {
        line: delta.start.row,
        column: delta.start.column
    };

    if (delta.action === "insert") {
        let text = delta.lines.join("\n");
        let previous = tutorialActions[tutorialActions.length - 1];
        let now = tutorialTime();

        let canCombine = false;

        if (
            previous &&
            previous.type === "insert_text" &&
            now - tutorialLastInsertAt <= 350
        ) {
            let expected = tutorialGetEndPosition(
                {
                    line: previous.line,
                    column: previous.column
                },
                previous.text
            );

            canCombine =
                expected.line === position.line &&
                expected.column === position.column;
        }

        if (canCombine) {
            previous.text += text;
        } else {
            tutorialRecordAction({
                type: "insert_text",
                line: position.line,
                column: position.column,
                text: text
            });
        }

        tutorialLastInsertAt = now;
    }

    else if (delta.action === "remove") {
        tutorialRecordAction({
            type: "delete_text",
            start: {
                line: delta.start.row,
                column: delta.start.column
            },
            end: {
                line: delta.end.row,
                column: delta.end.column
            }
        });

        tutorialLastInsertAt = 0;
    }
});

// ========================================
// Project execution recording
// ========================================

function tutorialRecordRun() {
    
    tutorialRecordAction({
        type: "run_project"
    });
}

function tutorialRecordStop() {

    tutorialRecordAction({
        type: "stop_project"
    });
}
