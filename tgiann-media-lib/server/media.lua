-- Files other scripts store through this resource: a photo of a player's view (TakePlayerPhoto) or any photo, video or
-- recording they made themselves (UploadMedia). Each goes where configs/configStorageServer.lua says for the calling
-- script and needs an upload provider ("server" keeps nothing). Nothing is kept here: the calling script keeps the URL
-- it gets back and gives it to DeleteMedia when the file goes.

local MAX_BYTES = 15 * 1024 * 1024
local MAX_PHOTO_BYTES = 3 * 1024 * 1024
local NAME_MAX = 60
-- the photo is paced to the client's latent rate, so a 2 MB one is a good twenty seconds on the wire alone
local PHOTO_TIMEOUT = 60000

---@type table<string, string> content type -> file extension
local EXTENSIONS = {
    ["image/webp"] = "webp",
    ["image/avif"] = "avif",
    ["image/jpeg"] = "jpg",
    ["image/png"] = "png",
    ["video/webm"] = "webm",
    ["video/mp4"] = "mp4",
    ["application/json"] = "json",
    ["application/gzip"] = "gz",
}
local DATA_TYPES = { ["application/json"] = true, ["application/gzip"] = true }

local fileCounter = 0
local photoCounter = 0
---@type table<integer, { src: number, p: promise, taken: boolean }>
local photoRequests = {}

-- What the console says for each reason a player's game gives for having no photo
---@type table<MediaPhotoFailure, string>
local PHOTO_FAILURES = {
    busy = "the player's game was still taking another photo",
    noPicture = "the player's game could not capture its screen (see the player's F8 console)",
    encode = "the player's game captured its screen but could not make a picture file of it in time",
}

---@return string
local function callingScript()
    return GetInvokingResource() or cache.resource
end

---Why files of this script cannot be stored now, or nil when they can
---@param script string
---@param storage MediaScriptStorage
---@return string?
local function storageError(script, storage)
    local where = "tgiann-media-lib/configs/configStorageServer.lua"
    if storage.provider == "server" then
        return ("%s stores its files on an upload service: set fivemstats, fivemanage, discord or custom for it in %s"):format(script, where)
    end
    if storage.provider == "fivemstats" and not IsFivemStatsReady() then
        return ("FiveM Stats is selected for %s but tgiann-fivem-stats-script is not running (%s)"):format(script, where)
    end
    if storage.provider == "fivemanage" and not IsFivemanageReady() then
        return ("Fivemanage is selected for %s but config.mediaStorage.fivemanage.apiKey is empty (%s)"):format(script, where)
    end
    if storage.provider == "discord" and not IsDiscordReady() then
        return ("Discord is selected for %s but config.mediaStorage.discord.webhook is not a Discord webhook (%s)"):format(script, where)
    end
end

---@param script string
---@param name string
---@param base64 string without the data URI prefix
---@param contentType string
---@return boolean ok
---@return string result the URL, or why it was not stored
local function store(script, name, base64, contentType)
    local storage = GetScriptStorage(script)
    local err = storageError(script, storage)
    if err then return false, err end
    fileCounter = fileCounter + 1
    local fileName = ("%s_%s%s.%s"):format(SanitizeMediaName(name, NAME_MAX), os.time(), fileCounter, EXTENSIONS[contentType])
    local url = StoreMediaPhoto(fileName, nil, base64, storage, contentType)
    if not url then return false, ("upload to %s failed, see the lines above"):format(storage.provider) end
    return true, url
end

-- Stores one file of the calling script under a new name (<name>_<time><n>.<extension>)
---@param name string file name prefix, e.g. "gallery_12"
---@param base64 string the file, with or without the data URI prefix
---@param contentType string image/webp, image/avif, image/jpeg, image/png, video/webm, video/mp4, application/json or application/gzip (JSON
--- and gzip: FiveM Stats and custom storages, Fivemanage and Discord refuse them)
---@return boolean ok
---@return string result the URL, or why it was not stored. Never a nil in between: an export drops the values after a nil
local function uploadMedia(name, base64, contentType)
    if not EXTENSIONS[contentType] then return false, ("unsupported content type '%s'"):format(tostring(contentType)) end
    if type(name) ~= "string" or name == "" then return false, "no file name" end
    if type(base64) ~= "string" then return false, "no file data" end
    base64 = base64:gsub("^data:[%w%.%-+/]+;base64,", "")
    if #base64 == 0 then return false, "no file data" end
    if #base64 > MAX_BYTES * 4 / 3 + 16 then
        return false, ("file is %d KB, the limit is %d KB"):format(math.floor(#base64 * 3 / 4 / 1024), MAX_BYTES // 1024)
    end
    -- A photo or video a player sent must not reach the storage as a data file
    if not DATA_TYPES[contentType] then
        local head = MediaBase64Decode(base64:sub(1, 16)) or ""
        if head:sub(1, 2) == "\31\139" or head:match("^%s*[%[{]") then
            return false, ("the data is not %s"):format(contentType)
        end
    end
    return store(callingScript(), name, base64, contentType)
end

-- Takes a picture of the player's game view (HUD hidden, config.imageFormat) and stores it like UploadMedia
---@param src number
---@param name string file name prefix
---@param options? MediaPlayerPhotoOptions
---@return boolean ok
---@return string result the URL, or why there is no photo
local function takePlayerPhoto(src, name, options)
    local script = callingScript()
    src = tonumber(src) --[[@as number]]
    if not src or not DoesPlayerExist(tostring(src)) then return false, "player not found" end
    if type(name) ~= "string" or name == "" then return false, "no file name" end
    local err = storageError(script, GetScriptStorage(script))
    if err then return false, err end

    photoCounter = photoCounter + 1
    local token = photoCounter
    local p = promise.new()
    photoRequests[token] = { src = src, p = p, taken = false }
    TriggerClientEvent("tgiann-media-lib:client:takePlayerPhoto", src, token, type(options) == "table" and options or {}, MediaImageFormat(script))
    SetTimeout(PHOTO_TIMEOUT, function()
        local request = photoRequests[token]
        if not request then return end
        photoRequests[token] = nil
        request.p:resolve({ reason = request.taken
            and ("the player's game took the photo but it did not reach the server in %d seconds (slow connection, or an anti-cheat blocks the event)"):format(PHOTO_TIMEOUT // 1000)
            or ("the player's game did not answer in %d seconds (an anti-cheat may block the events of tgiann-media-lib, or its client side has an error)"):format(PHOTO_TIMEOUT // 1000) })
    end)

    local answer = Citizen.Await(p) --[[@as { base64: string?, reason: string? }]]
    local base64 = answer.base64
    if not base64 then return false, answer.reason or "the player's game sent no photo" end
    if #base64 > MAX_PHOTO_BYTES * 4 / 3 + 16 then
        return false, ("the photo is %d KB, the limit is %d KB"):format(#base64 * 3 // 4 // 1024, MAX_PHOTO_BYTES // 1024)
    end
    local binary = MediaBase64Decode(base64)
    local format = binary and MediaImageFormatOf(binary)
    if not format then return false, "the player's game sent no picture" end
    return store(script, name, base64, MediaImageTypes[format])
end

-- Only the player a photo was asked from can answer it
RegisterNetEvent("tgiann-media-lib:server:playerPhoto")
AddEventHandler("tgiann-media-lib:server:playerPhoto", function(token, base64, reason)
    local src = source
    local request = photoRequests[token]
    if not request or request.src ~= src then return end
    photoRequests[token] = nil
    if type(base64) == "string" and #base64 > 0 then
        request.p:resolve({ base64 = base64 })
    else
        request.p:resolve({ reason = PHOTO_FAILURES[reason] })
    end
end)

RegisterNetEvent("tgiann-media-lib:server:playerPhotoTaken")
AddEventHandler("tgiann-media-lib:server:playerPhotoTaken", function(token)
    local request = photoRequests[token]
    if request and request.src == source then request.taken = true end
end)

AddEventHandler("playerDropped", function()
    local src = source
    for token, request in pairs(photoRequests) do
        if request.src == src then
            photoRequests[token] = nil
            request.p:resolve({ reason = "the player left before the photo arrived" })
        end
    end
end)

Export("UploadMedia", uploadMedia)
Export("TakePlayerPhoto", takePlayerPhoto)
-- Deletes a file a script stored (only inside a configured folder; Discord links cannot be deleted, they expire)
Export("DeleteMedia", function(url)
    return type(url) == "string" and DeleteMediaPhoto(url)
end)
