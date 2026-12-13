// ctrl-h/j/k/l pane navigation (keys.json: "ctrl-h": "ctrl-nav.left", ...).
// Lives in an empty floating block of the layout so it always hears its
// commands. When the focused pane runs nvim, the key is passed through and
// nvim moves between its own windows (and calls `herdr-app do pane.go` at an
// edge); anywhere else, Herdr moves to the neighbouring pane.

import { View, div } from "gpui-kit";
import { focused, nextCommand, panes, run } from "herdr";

const KEYS = { left: "ctrl-h", down: "ctrl-j", up: "ctrl-k", right: "ctrl-l" };
const PASS_THROUGH = new Set(["nvim", "vim"]);

export default class CtrlNav extends View {
  init(_props, cx) {
    cx.spawn(async () => {
      for (;;) {
        const dir = await nextCommand();
        const key = KEYS[dir];
        if (!key) continue;
        const id = focused()?.pane;
        const pane = id ? panes().find((p) => p.pane === id) : null;
        if (pane?.terminal && PASS_THROUGH.has(pane.program?.key)) {
          run("terminal.send_key", { keys: key, terminal: pane.terminal });
        } else {
          run("pane.go", { direction: dir });
        }
      }
    });
  }

  render() {
    return div();
  }
}
