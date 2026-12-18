# NodeRED for Lynx

## About

Lynx is a general purpose IoT Platform with a lot of integrations. This package
provides integration for NodeRED.

## Requirements

- Node-RED 3.0 or later
- Node.js 20.19 or later

## Provided Nodes

### Lynx Server

The configuration node used to set the server URL and the API-Key used to
authenticate the client on both MQTT and in API:s.

### Selecting a function

`lynx-in`, `lynx-out`, `lynx-get-status` and `lynx-get-meta` list the functions
of the selected installation. Two fields above the list narrow it down:

- **Device** shows only the functions linked to one device (`meta.device_id`).
  A function does not have to belong to a device; functions without a device,
  or linked to a device that no longer exists, are listed under "No device".
- **Search** filters on function name, type, ID, device name and topics. Every
  word must match.

### Lynx-in

The node let users select a function and one of the topics specified for that
function. If a value is published on that topic it will be sent to the output of
the node as an object.

### Lynx-out

The node let users select a function and one of the topics specified for that
function. The object accepts a value as a number or an object containing the
following data.

| Key                  | Type   |
|----------------------|--------|
| value                | number |
| msg                  | string |
| timestamp (optional) | number |

### Lynx Get Metadata

The node injects metadata into the flow. Can be used to attach values from lynx
to the msg object. All data is injected as `msg.meta`. The node can be chained
after the `lynx-in` node so that the same functions meta is added as the input
function.

### Lynx-get-status

The node fetches the latest known value for a function when a message is
received. Can be used to compare values between different functions.

### Lynx-notification

Implementation for editing and sending notifications in the IoT Open Lynx
platform.
See [Lynx documentation](https://lynx.iotopen.se/tech/docs/notifications/).

## Examples

Example flows are included and can be imported in Node-RED from the menu,
*Import* → *Examples* → `@iotopen/node-red-contrib-lynx`:

1. Read and control a function (`lynx-in`, `lynx-out`)
2. Latest value and metadata (`lynx-get-status`, `lynx-get-meta`)
3. Functions by metadata (`lynx-in` with a meta filter)
4. Send a notification (`lynx-notification`)

Example 1 contains a `lynx-server` node without an API key; the other examples
use that server node. Add your API key and select installation and function in
each Lynx node before deploying.

## Running

### With `master` branch in NodeRED

Using NPM:s `link` feature it is possible to run NodeRED with this plugin from
the source folder.

1. Run `npm install`
2. Run `npm run build` (compiles `nodes/` into `lib/`; repeat after each change)
3. Run `npm link`
4. Navigate to NodeRED config folder, on linux this is usually `~/.node-red`
5. In that folder, install plugin with
   link `npm link @iotopen/node-red-contrib-lynx`
6. Start/Restart NodeRED

`npm pack` and `npm publish` run the build automatically (`prepack`), so the
published package always contains `lib/`.