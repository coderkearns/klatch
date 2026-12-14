# Klatch

Klatch is a third-party GroupMe client with one shared interface for the tinyjs desktop app and an installable iPhone web app. Features include conversations, group and direct messages, media and files, reactions, replies, polls, events, themes (including Dracula), and device-local scheduled sending.

## Run the desktop app

Install tinyjs 0.82.0 or newer, then run from the repository root:

```sh
tinyjs dev
```

Build a packaged app with:

```sh
tinyjs build
```

## Install on iPhone

Open <https://coderkearns.github.io/klatch/> in Safari, sign in with GroupMe, then choose **Share → Add to Home Screen**. You can also sign in with an access token from the GroupMe developer site. Scheduled sends are local to the device: the PWA must be open at the scheduled time; if it was closed, the message is held for your decision when you return. Desktop scheduling continues while Klatch is running in the tray.

## Write a plugin

Plugins default-export `{ id, name, description, setup(ctx) }` and register capabilities through `ctx`. Useful API includes `ctx.api`, `ctx.state`, `ctx.services`, `ctx.platform`, `ctx.events`, `ctx.toast`, namespaced `ctx.settings`, `ctx.hooks.beforeSend`, and `ctx.ui` registries for message renderers/actions, composer actions, panels, banners and settings. Components use the shared Preact/htm exports in `web/app/ui/h.js`.

```js
import { definePlugin } from '../../app/plugins.js';
import { html } from '../../app/ui/h.js';

export default definePlugin({
  id: 'example',
  name: 'Example',
  setup(ctx) {
    ctx.ui.settingsPanel({
      id: 'example-settings',
      title: 'Example',
      Component: () => html`<p>Hello from a Klatch plugin.</p>`,
    });
    ctx.events.on('message:new', ({ message }) => {
      if (message.text) ctx.toast(`New message: ${message.text}`);
    });
  },
});
```

## Protocol notes

Klatch calls GroupMe endpoints directly from the client. Official API documentation: <https://dev.groupme.com/docs/v3>, <https://dev.groupme.com/docs/image_service>, <https://dev.groupme.com/tutorials/oauth>, and <https://dev.groupme.com/tutorials/push>. Where needed, implementation also follows observed web-client behavior and community references: [wire capture](https://raw.githubusercontent.com/Shalom-Karr/GroupMe-Windows/main/docs/groupme-api.md), [OpenGM community docs](https://groupme-js.github.io/GroupMeCommunityDocs/api/), [uploads notes](https://api.tangled.org/xrpc/org.tangled.temp.git.getBlob?path=docs%2Fuploads.md&repo=did%3Aplc%3Agy5tydlljehugpcqb5p2ucjq), and [groupme.js](https://github.com/coderkearns/groupme.js).
