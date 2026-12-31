
/*
 * Gear Works Tutorial Playback
 */

const TutorialRange = ace.require("ace/range").Range;

let tutorialPlayback = {
    actions: [],
    index: 0,
    elapsed: 0,
    startedAt: 0,
    timer: null,
    playing: false,
    paused: false
};

let tutorialIsPlaying = false;


/*
 * Start playback from a recording object.
 */
function startTutorialPlayback(recording) {
    stopTutorialPlayback();

    if (!recording || !Array.isArray(recording.actions)) {
        console.error("Invalid tutorial recording.");
        return;
    }

    tutorialPlayback.actions = recording.actions;
    tutorialPlayback.index = 0;
    tutorialPlayback.elapsed = 0;
    tutorialPlayback.playing = true;
    tutorialPlayback.paused = false;

    tutorialIsPlaying = true;

    resumeTutorialPlayback();
}


/*
 * Resume playback from its current position.
 */
function resumeTutorialPlayback() {
    if (!tutorialPlayback.playing || !tutorialPlayback.paused &&
        tutorialPlayback.startedAt !== 0) {
        return;
    }

    tutorialPlayback.paused = false;
    tutorialPlayback.startedAt = performance.now() - tutorialPlayback.elapsed;

    tutorialScheduleNextAction();
}


/*
 * Schedule the next recorded action.
 */
function tutorialScheduleNextAction() {
    if (!tutorialPlayback.playing || tutorialPlayback.paused) {
        return;
    }

    if (tutorialPlayback.index >= tutorialPlayback.actions.length) {
        stopTutorialPlayback();
        return;
    }

    const action = tutorialPlayback.actions[tutorialPlayback.index];

    const elapsed = performance.now() - tutorialPlayback.startedAt;
    const delay = Math.max(0, action.time - elapsed);

    tutorialPlayback.timer = setTimeout(function() {
        tutorialPlayback.elapsed = performance.now() - tutorialPlayback.startedAt;

        tutorialExecuteAction(action);
        tutorialPlayback.index++;

        tutorialScheduleNextAction();
    }, delay);
}


/*
 * Execute an individual recorded action.
 */
function tutorialExecuteAction(action) {
    switch (action.type) {

        case "set_cursor":
            editor.selection.clearSelection();
            editor.moveCursorTo(action.line, action.column);
            break;

        case "select_text":
            editor.selection.setSelectionRange(
                new TutorialRange(
                    action.start.line,
                    action.start.column,
                    action.end.line,
                    action.end.column
                )
            );
            break;

        case "insert_text":
            editor.session.insert(
                {
                    row: action.line,
                    column: action.column
                },
                action.text
            );
            break;

        case "delete_text":
            editor.session.remove(
                new TutorialRange(
                    action.start.line,
                    action.start.column,
                    action.end.line,
                    action.end.column
                )
            );
            break;

        case "run_project":
            gw_run();
            break;

        case "stop_project":
            gw_stop();
            break;

        default:
            console.warn("Unknown tutorial action:", action.type);
            break;
    }
}


/*
 * Pause playback.
 */
function pauseTutorialPlayback() {
    if (!tutorialPlayback.playing || tutorialPlayback.paused) {
        return;
    }

    tutorialPlayback.elapsed =
        performance.now() - tutorialPlayback.startedAt;

    tutorialPlayback.paused = true;

    clearTimeout(tutorialPlayback.timer);
    tutorialPlayback.timer = null;
}


/*
 * Stop playback completely.
 */
function stopTutorialPlayback() {
    clearTimeout(tutorialPlayback.timer);

    tutorialPlayback.actions = [];
    tutorialPlayback.index = 0;
    tutorialPlayback.elapsed = 0;
    tutorialPlayback.startedAt = 0;
    tutorialPlayback.timer = null;
    tutorialPlayback.playing = false;
    tutorialPlayback.paused = false;

    tutorialIsPlaying = false;
}
