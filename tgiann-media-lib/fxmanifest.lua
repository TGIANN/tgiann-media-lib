fx_version "cerulean"
games { "gta5", "gta5enhanced" }
lua54 "yes"
version '1.10.0'
author 'TGIANN'

dependencies {
    "ox_lib",
    "tgiann-lib",
}

ui_page "ui/build/index.html"

files {
    "ui/build/**.*",
}

escrow_ignore {
    "*.lua",
    "**/*.lua",
}

shared_scripts {
    "@ox_lib/init.lua",
    "@tgiann-lib/init.lua",
    "@tgiann-lib/shared/functions/export.lua",
    "configs/config.lua",
    "languages/*.lua",
    "shared/*.lua",
}

client_scripts {
    "client/main.lua",
    "client/editable.lua",
    "client/utilty/*.lua",
    "client/classes/*.lua",
    "client/gameRender.lua",
    "client/photo.lua",
    "client/catalogShoot.lua",
    "client/vehicleShoot.lua",
    "client/manager.lua",
}

server_scripts {
    "configs/configStorageServer.lua",
    "server/main.lua",
    "server/editable.lua",
    "server/storageCustom.lua",
    "server/utilty/*.lua",
    "server/storage.lua",
    "server/owners.lua",
    "server/photos.lua",
    "server/studio.lua",
    "server/resourceImages.lua",
    "server/vehiclePhotos.lua",
    "server/media.lua",
    "server/upload.js",
    "server/migration.lua",
}
