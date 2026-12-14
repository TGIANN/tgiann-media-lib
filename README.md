# TGIANN Media Lib

The shared photo and media library of the TGIANN FiveM scripts. It takes photos and short clips of the game, uploads
them, stores them where the server owner wants, deletes them when nothing uses them any more, and runs a photo
studio for catalog pictures (furniture, shell models, vehicles). Housing, motel, clothing, emotes, vehicleshop,
phone, multichar, nails, postcard, bodycam and the other TGIANN scripts that keep pictures or videos all go through it.

Licensed under the [LGPL-3.0](COPYING.LESSER): use it from any script, open or closed; changes to the library itself
stay open.

## Features

- **Photos from the game view:** HUD hidden, an optional flash, the player and nearby peds hidden on request, WebP
  output with a size cap. A server script can also ask a player's client for a photo (`TakePlayerPhoto`).
- **Animated clips:** short animated WebP clips with the background cut out, cropped to the subject, with a soft
  shadow. Encoding runs in a web worker; the WebP container is written by hand, with no library.
- **Storage per script:** every script gets its own provider and folder:
  - FiveM Stats (`fivemstats`);
  - a local resource folder (`server`);
  - [Fivemanage](https://fivemanage.com) (`fivemanage`);
  - a Discord webhook (`discord`, for testing only, because its links expire);
  - your own service (`custom`, `server/storageCustom.lua`).
- **Owners and clean-up:** scripts register the photo references they keep. A file is deleted only when no script uses
  it any more.
- **Moving to Fivemanage:** one command moves the local photos of every script to Fivemanage and rewrites the
  references they keep.
- **Catalog studio:** furniture photos on a green screen with automatic chroma key, shell model photos framed with a
  free camera, and vehicle pictures from a front three-quarter camera fitted to the model size. Shots are taken in a
  private routing bucket high above the map.
- **Photo manager UI:** browse, retake and delete the photos of a script from its own admin panel.

## Requirements

- [ox_lib](https://github.com/overextended/ox_lib)
- [tgiann-lib](https://github.com/TGIANN/tgiann-lib) (free and open source, LGPL-3.0).
- Optional, depending on the providers you use: `tgiann-fivem-stats-script` (provider `fivemstats`),
  `tgiann-property-images` (local housing and motel photos), `tgiann-vehicle-images` (local vehicle pictures).

## Installation

1. Download `tgiann-media-lib.zip` from the [latest release](../../releases/latest) and put `tgiann-media-lib` in
   your resources folder.
2. Start it before the scripts that use it:

   ```cfg
   ensure ox_lib
   ensure tgiann-lib
   ensure tgiann-media-lib
   ```

3. Pick the storage of each script in `configs/configStorageServer.lua`. This file is server only, so keys put there
   never reach the players.
4. With provider `server`, let the lib write into the folder resources it uses:

   ```cfg
   add_filesystem_permission tgiann-media-lib write tgiann-property-images
   add_filesystem_permission tgiann-media-lib write tgiann-vehicle-images
   add_filesystem_permission tgiann-media-lib write tgiann-clothing-images
   add_filesystem_permission tgiann-media-lib write tgiann-emotes-assets
   ```

## Configuration

| File | What it holds |
|---|---|
| `configs/config.lua` | language, admin ACE, studio, vehicle shoot and clip settings, commands |
| `configs/configStorageServer.lua` | provider and folder of every script, Fivemanage key, Discord webhook (server only) |
| `client/editable.lua`, `server/editable.lua` | hooks for notifications and framework specific code |
| `server/storageCustom.lua` | upload and delete functions for `provider = "custom"` |
| `languages/*.lua` | texts (`en`, `tr`) |

`/mediaphotostofivemanage` (admins or the server console) moves the local photos of every script whose provider is
`fivemanage`.

## API

All functions are exports of `tgiann-media-lib`. The calling script is found with `GetInvokingResource()`, so a
script's photos always go to the storage set for it.

### Client

| Export | Returns |
|---|---|
| `TakePhoto(name, { hideSubjects?, width?, quality?, maxSizeKb? })` | `ref, dataUri`: a photo of the game view, uploaded to the caller's storage |
| `UploadPhoto(name, dataUri)` | `ref` |
| `TakeScreenshot(quality, maxWidth, maxBytes)` | `dataUri` |
| `TakeProcessedClip(fileName, { duration, fps?, maxSize?, webpQuality?, shadowSize?, tint?, area? })` | animated WebP data URI |
| `OpenPhotoManager({ title, catalogs, onClose })` | opens the photo manager. Close your own panel first and open it again in `onClose` |
| `ShootCatalog({ kind, mode, models, model })` | catalog photos, `kind` = `furniture` or `shellmodel` |
| `ShootVehicles({ mode, models?, model?, imageBase? })` | vehicle pictures, `mode` = `missing`, `all` or `one` |
| `SaveCatalogPhoto(kind, model, dataUri)` | saves a catalog photo under its fixed name |
| `StartGameRender()`, `StopGameRender()` | the game view canvas of the NUI |
| `BeginSubjectHiding()`, `EndSubjectHiding()` | hide the player and nearby peds (counted per resource) |
| `IsBusy()` | `true` while a shot is running |

### Server

| Export | Returns |
|---|---|
| `TakePlayerPhoto(src, name, { width?, quality?, maxSizeKb?, hideSubjects? })` | `ok, urlOrReason` |
| `UploadMedia(name, base64, contentType)` | `ok, urlOrReason` (webp, jpeg, png, webm, mp4, json, up to 15 MB) |
| `DeleteMedia(url)` | `ok` |
| `RegisterPhotoOwner({ getRefs, replaceRef })` | registers the references a script keeps. Call it again on `onResourceStart` of the lib |
| `ReleasePhotos(refs)` | deletes the files no registered owner uses any more |
| `SaveResourceImage(resource, fileName, base64, allowRemote)` | `saved, reason`: a picture under a fixed name |
| `ListResourceImages(resource)` | file names in `<resource>/images/` |
| `CheckResourceImages(resource, allowRemote)` | `ok, reason`: whether the storage can be written |
| `FindUploadedImages(fileNames, base)` | the fixed-name pictures that exist in the storage |
| `GetStorageProvider()` | the caller's provider |
| `EnterStudio(src)`, `ExitStudio(src)` | moves a player into the private studio bucket and back |

Return values are always `boolean, string`, because an export drops everything after a `nil`.

## Building the UI

The NUI source is in `tgiann-media-lib/ui/project` (React 19, Vite, Tailwind v4).

```sh
cd tgiann-media-lib/ui/project
bun install
bun run build   # writes tgiann-media-lib/ui/build
```

FiveM runs the NUI in Chromium 144.

## Third-party code

The UI build bundles [React](https://react.dev) (MIT), [Redux Toolkit](https://redux-toolkit.js.org) (MIT),
[Radix UI](https://www.radix-ui.com) (MIT), [Motion](https://motion.dev) (MIT), [TanStack Virtual](https://tanstack.com/virtual)
(MIT), [Font Awesome Free](https://fontawesome.com) icons (CC BY 4.0, code MIT) and the [Inter](https://rsms.me/inter/) font
(SIL OFL 1.1).

## License

Copyright (C) TGIANN.

This program is free software: you can redistribute it and/or modify it under the terms of the GNU Lesser General
Public License as published by the Free Software Foundation, version 3 ([COPYING.LESSER](COPYING.LESSER), which
builds on the GNU General Public License in [COPYING](COPYING)).

Contributions: see [CONTRIBUTING.md](CONTRIBUTING.md).
