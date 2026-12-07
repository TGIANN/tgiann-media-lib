-- SERVER ONLY: players never receive this file
-- Where every script stores the photos (and videos, recordings) it takes through this resource
--   provider = "fivemstats"  FiveM Stats (tgiann-fivem-stats-script), stored on your own server, new files show right away
--                            and stay reachable at <public address>/f/<path>/<file name> (https://fivemstats.net)
--   provider = "server"      a local folder of this server, new files show after that resource restarts (housing and motel:
--                            tgiann-property-images/images/, needs add_filesystem_permission tgiann-media-lib write tgiann-property-images)
--                            (only clothing, emotes, vehicleshop, housing, motel and bodycam can use it)
--   provider = "fivemanage"  your Fivemanage storage, new files show right away (set the apiKey below)
--   provider = "discord"     a Discord channel through the webhook below. WARNING: Discord serves files from its CDN with
--                            links that expire, a link stops working a few days after the upload (2-3 days), so old
--                            photos and videos disappear. Use it only for testing. It cannot keep pictures under a
--                            fixed name either, so clothing, emotes and vehicleshop cannot use it
--   provider = "custom"      your own service (server/storageCustom.lua)
--   path                     folder in FiveM Stats / Fivemanage / your service ("" = root), not used by "server" and "discord"
--   folder                   vehicle pictures with provider "server": "<resource>/<folder>" they are written into. That
--                            resource needs "add_filesystem_permission tgiann-media-lib write <resource>" in server.cfg,
--                            its fxmanifest.lua must serve the folder, and tgiann-lib config.vehicleImages must point to
--                            the same place (that is the address every script shows them from)
-- Without tgiann-fivem-stats-script running, "fivemstats" photos cannot be saved (the console says why)
-- Furniture and shell model photos of the catalog studio always stay in tgiann-property-images/images/
---@type MediaConfigStorage
config.mediaStorage = {
    fivemanage = {
        -- https://refer.fivemanage.com/tgiann
        apiKey = "", -- Fivemanage API key (dashboard > API keys), keep it secret
    },
    discord = {
        webhook = "", -- Discord webhook URL (channel settings > Integrations > Webhooks), keep it secret
    },
    default = { provider = "fivemstats", path = "tgiann" }, -- Scripts that are not listed below
    scripts = {
        ["tgiann-housing"] = { provider = "fivemstats", path = "tgiann/housing" }, -- House, shell, room and interior photos
        ["tgiann-motel"] = { provider = "fivemstats", path = "tgiann/motel" }, -- Motel room photos
        ["tgiann-emotes"] = { provider = "fivemstats", path = "tgiann/emotes" }, -- Animation previews ("server" = tgiann-emotes-assets/images/)
        ["tgiann-clothing"] = { provider = "fivemstats", path = "tgiann/clothing" }, -- Clothing pictures ("server" = tgiann-clothing-images/images/)
        ["tgiann-vehicleshop"] = { provider = "fivemstats", path = "tgiann/vehicleshop", folder = "tgiann-vehicle-images/images" }, -- Vehicle pictures
        ["tgiann-phone"] = { provider = "fivemstats", path = "tgiann/phone" }, -- Camera photos and videos of the phone and its apps
        ["tgiann-phone-accessories"] = { provider = "fivemstats", path = "tgiann/phone-accessories" }, -- Saved design photos
        ["tgiann-nails"] = { provider = "fivemstats", path = "tgiann/nails" }, -- Nail studio photos
        ["tgiann-multichar"] = { provider = "fivemstats", path = "tgiann/multichar" }, -- Character photos
        ["tgiann-animpos-photo-cam"] = { provider = "fivemstats", path = "tgiann/animpos-photo-cam" }, -- Photo camera shots
        ["tgiann-postcard"] = { provider = "fivemstats", path = "tgiann/postcard" }, -- Postcard photos
        ["tgiann-bodycam"] = { provider = "server", path = "tgiann/bodycam" }, -- Recordings ("server" = kept only on this server, sent to viewers from it)
    },
}
